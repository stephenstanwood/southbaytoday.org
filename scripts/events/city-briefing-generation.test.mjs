import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { generateCityBriefings } from "../generate-city-briefings.mjs";
import { hasUnsupportedNewsletterHost } from "../lib/city-briefing-integrity.mjs";

const firstDraft = "San José has three events on its holiday calendar.";
const secondDraft = "Polar Play Days runs twice at The Tech Interactive.";
const polarPlayDays = {
  city: "san-jose",
  title: "Polar Play Days",
  date: "2026-12-05",
  time: "10:00 AM",
  venue: "The Tech Interactive",
  category: "family",
  attendanceNote: "Museum admission is required. Some activities may cost extra or require a reservation.",
};
const bookSale = {
  city: "san-jose",
  title: "Friends of the Tully Branch Book Sale",
  date: "2026-12-05",
  time: "10:00 AM",
  venue: "Tully Library",
  category: "community",
  registration: "required",
};

function prepareData(t, events, now, meetings = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), "sbt-briefing-test-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  writeFileSync(join(dataDir, "upcoming-events.json"), JSON.stringify({ events }));
  writeFileSync(join(dataDir, "around-town.json"), JSON.stringify({ generatedAt: now.toISOString(), items: [] }));
  writeFileSync(join(dataDir, "upcoming-meetings.json"), JSON.stringify({ meetings }));
  return dataDir;
}

for (const [day, instant] of [
  ["Dec 3", "2026-12-04T05:48:33Z"],
  ["Dec 4", "2026-12-05T05:46:54Z"],
]) {
  test(`${day} San José listings recover after an unsupported count and a rejected retry`, async (t) => {
    const now = new Date(instant);
    const dataDir = prepareData(t, [polarPlayDays, { ...polarPlayDays, date: "2026-12-06" }, bookSale], now);
    const prompts = [];
    const output = await generateCityBriefings({
      dataDir,
      now,
      draft: async (prompt) => {
        prompts.push(prompt);
        return prompts.length === 1 ? firstDraft : secondDraft;
      },
    });
    assert.equal(prompts.length, 2);
    assert.match(prompts[0], /Selected calendar listings, shown as individual occurrences/);
    assert.match(prompts[1], /it inferred an event total from a limited calendar selection/);
    assert.match(prompts[1], /one named event occurrence/);
    assert.ok(!prompts[1].includes(firstDraft));
    assert.deepEqual(Object.keys(output.cities), ["san-jose"]);
    assert.equal(output.cities["san-jose"].summary,
      "The San José calendar lists “Friends of the Tully Branch Book Sale” on Sat, Dec 5 (reserve ahead).");
    assert.deepEqual(JSON.parse(readFileSync(join(dataDir, "city-briefings.json"), "utf8")), output);
  });
}

test("a newsletter's event city identifies the location, even when a neighboring city runs the event", async (t) => {
  // https://www.montesereno.org/civicalerts.aspx?AID=715
  const now = new Date("2026-12-15T04:17:09Z");
  const townHall = {
    city: "los-gatos", title: "Home Fire Safety Education Town Hall", source: "City Newsletter",
    venue: "St. Luke's Episcopal Church", date: "2026-12-16", time: "2:00 PM", category: "community",
    description: "Supervisor Abe-Koga, the City of Monte Sereno, and the Santa Clara County Fire Department share home fire safety tips.",
  };
  const dataDir = prepareData(t, [townHall], now);
  const prompts = [];
  const corrected = "The Home Fire Safety Education Town Hall is at St. Luke's Episcopal Church in Los Gatos on Wednesday at 2 PM.";
  const result = await generateCityBriefings({
    dataDir, now,
    draft: async (prompt) => {
      prompts.push(prompt);
      return prompts.length === 1 ? "Los Gatos holds a Home Fire Safety Education Town Hall on Wednesday." : corrected;
    },
  });
  assert.equal(prompts.length, 2);
  assert.match(prompts[1], /named the city as organizer/);
  assert.equal(result.cities["los-gatos"].summary, corrected);
});

test("newsletter attribution checks respect host evidence and separate civic business", () => {
  const event = { source: "City Newsletter", title: "Community Cleanup" };
  const claim = "San José hosts the Community Cleanup on Saturday.";
  assert.equal(hasUnsupportedNewsletterHost(claim, "San José", [event]), true);
  assert.equal(hasUnsupportedNewsletterHost(claim, "San José", [{ ...event, description: "The City of San Jose hosts Community Cleanup." }]), false);
  assert.equal(hasUnsupportedNewsletterHost("San José holds a public hearing, and Community Cleanup is Saturday.", "San José", [event]), false);
  assert.equal(hasUnsupportedNewsletterHost(claim, "San José", [{ ...event, source: "City of San José" }]), false);
});

test("repeat occurrences of one listing share a briefing slot", async (t) => {
  const now = new Date("2026-12-04T05:48:33Z");
  const first = { ...polarPlayDays, date: "2026-12-04", url: "https://example.com/holiday-program" };
  const repeat = { ...first, date: "2026-12-05" };
  const other = { ...bookSale, date: "2026-12-06", url: first.url };
  const dataDir = prepareData(t, [first, repeat, other], now);
  const output = await generateCityBriefings({
    dataDir,
    now,
    draft: async () => "Polar Play Days is at The Tech Interactive on Friday, December 4.",
  });
  assert.deepEqual(output.cities["san-jose"].highlights.map(({ title }) => title), [
    first.title, other.title,
  ]);
});

test("one eligible city failing after another succeeds keeps the previous artifact intact", async (t) => {
  const now = new Date("2026-12-05T05:46:54Z");
  const campbellEvent = { ...bookSale, city: "campbell", title: "Carol of Lights", venue: "Downtown Campbell" };
  const dataDir = prepareData(t, [campbellEvent, polarPlayDays], now);
  const path = join(dataDir, "city-briefings.json");
  const previous = '{"cities":{"san-jose":{"summary":"Previous published summary"}}}\n';
  writeFileSync(path, previous);
  const prompts = [];

  await assert.rejects(generateCityBriefings({
    dataDir,
    now,
    draft: async (prompt) => {
      prompts.push(prompt);
      return [
        "Carol of Lights is on the Campbell calendar for Dec 5.",
        firstDraft,
        "Polar Play Days is tomorrow at The Tech Interactive.",
      ][prompts.length - 1];
    },
  }), /City briefing generation failed for San José\. Preserving existing city-briefings\.json/);
  assert.equal(prompts.length, 3);
  assert.equal(readFileSync(path, "utf8"), previous);
});

test("a closed or procedural-only agenda does not trigger a draft", async (t) => {
  const now = new Date("2026-12-05T05:46:54Z");
  const dataDir = prepareData(t, [bookSale], now, {
    campbell: {
      date: "2026-12-08",
      displayDate: "Tue, Dec 8",
      closedSession: true,
      agendaItems: [{ title: "Contract award" }],
    },
    cupertino: {
      date: "2026-12-08",
      displayDate: "Tue, Dec 8",
      agendaItems: [{ title: "Adjournment" }],
    },
  });
  const prompts = [];
  const summary = "Friends of the Tully Branch Book Sale is in San José on Dec 5 (reserve ahead).";
  const output = await generateCityBriefings({
    dataDir,
    now,
    draft: async (prompt) => {
      prompts.push(prompt);
      return summary;
    },
  });
  assert.equal(prompts.length, 1);
  assert.deepEqual(Object.keys(output.cities), ["san-jose"]);
  assert.equal(output.cities["san-jose"].summary, summary);
});


test("the Francisco Palou Court briefing displays both issue dates", async (t) => {
  const now = new Date("2026-12-28T04:16:20Z");
  const dataDir = prepareData(t, [], now);
  const item = {
    cityId: "san-jose",
    date: "2026-12-16",
    source: "permit",
    headline: "Four permits issued for new single-family homes on Francisco Palou Court",
    summary: "Permits dated Dec. 15–16 cover new single-family homes at 2227, 2231, 2235 and 2239 Francisco Palou Court.",
    sourceUrl: "https://data.sanjoseca.gov/dataset/last-30-days-building-permits",
  };
  writeFileSync(join(dataDir, "around-town.json"), JSON.stringify({
    generatedAt: now.toISOString(),
    items: [item],
  }));
  const output = await generateCityBriefings({
    dataDir,
    now,
    draft: async (prompt) => {
      assert.ok(prompt.includes(item.headline + " (Dec 15–16)"));
      return "San José issued permits for four homes on Francisco Palou Court on December 15 and 16.";
    },
  });
  assert.equal(output.cities["san-jose"].highlights[0].when, "Dec 15–16");
});
