import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fetchHistorySanJoseEvents } from "../generate-events.mjs";
import { normalizePlaywrightEvent, scrapeHistorySJ } from "../playwright-scrapers.mjs";
import { VIRTUAL_ADDRESS_SIGNALS } from "../social/lib/content-rules.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";

const actualCard = fs.readFileSync(new URL("../lib/fixtures/historysj-flashback-2026-11-14.html", import.meta.url), "utf8");
const sourceUrl = "https://historysanjose.org/programs-events/";
const card = (title, dates) => `<div class="event_all_box"><div class="event-content">
  <p>${dates}</p><h2>${title}</h2><span class="eventlocation">History Park</span>
  <span class="eventtime">11:00 am</span></div></div>`;

const unreadableCalendar = '<style>.event_all_box { margin: 0 }</style>'
  + card("Invalid date", "02/30/2027");
const upcomingCalendar = [
  card("January exhibition", "01/09/2027 – 05/02/2027"),
  card("January screening", "01/16/2027"),
  card("February screening", "02/13/2027"),
].join("");

for (const { failure, reply, retryLog, finalError } of [
  {
    failure: "unrecognized HTML",
    reply: () => new Response(unreadableCalendar),
    retryLog: /HTTP 200, \d+ bytes, no recognizable dated event cards; retrying once/,
    finalError: /HTTP 200, \d+ bytes, no recognizable dated event cards after retry/,
  },
  {
    failure: "HTTP 503",
    reply: () => new Response(null, { status: 503 }),
    retryLog: /HTTP 503; retrying 2\/2/,
    finalError: /HTTP 503/,
  },
]) {
  test(`History San José retries first-page ${failure} before advancing`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T20:00:00Z") });
    const warn = t.mock.method(console, "warn", () => {});
    let firstPageReads = 0;
    const fetch = t.mock.method(globalThis, "fetch", async (url) => {
      if (url !== sourceUrl) return new Response(null, { status: 404 });
      firstPageReads++;
      return firstPageReads === 1 ? reply() : new Response(upcomingCalendar);
    });

    const events = await fetchHistorySanJoseEvents();
    assert.deepEqual(events.map(({ date }) => date), ["2027-01-09", "2027-01-16", "2027-02-13"]);
    assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [sourceUrl, sourceUrl, `${sourceUrl}page/2`]);
    assert.match(warn.mock.calls[0].arguments[0], /History San Jose page 1/);
    assert.match(warn.mock.calls[0].arguments[0], retryLog);
  });

  test(`History San José reports persistent ${failure} as a first-page error`, async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => reply());
    await assert.rejects(fetchHistorySanJoseEvents(), (error) => {
      assert.match(error.message, /History San Jose page 1/);
      assert.ok(error.message.includes(sourceUrl));
      assert.match(error.message, finalError);
      return true;
    });
    assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [sourceUrl, sourceUrl]);
  });
}

test("History San José revalidates a first page that only contains expired dates", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T20:00:00Z") });
  const warn = t.mock.method(console, "warn", () => {});
  const fetch = t.mock.method(globalThis, "fetch", async (url, { headers }) => {
    if (url !== sourceUrl) return new Response(null, { status: 404 });
    return new Response(headers["Cache-Control"] === "no-cache"
      ? upcomingCalendar
      : card("Welcome in Winter", "12/21/2026 – 12/31/2026"));
  });

  const events = await fetchHistorySanJoseEvents();
  assert.deepEqual(events.map(({ date }) => date), ["2027-01-09", "2027-01-16", "2027-02-13"]);
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [sourceUrl, sourceUrl, `${sourceUrl}page/2`]);
  assert.match(warn.mock.calls[0].arguments[0], /latest listing ends 2026-12-31; retrying once/);
});

test("History San José reports an initial 403 without retrying or requesting later pages", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  await assert.rejects(fetchHistorySanJoseEvents(), /History San Jose page 1.*HTTP 403/);
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [sourceUrl]);
});

test("History San José reports a failed later page without claiming the partial calendar", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T20:00:00Z") });
  const fetch = t.mock.method(globalThis, "fetch", async (url) => url === sourceUrl
    ? new Response(upcomingCalendar)
    : new Response(null, { status: 503 }));
  await assert.rejects(fetchHistorySanJoseEvents(), /History San Jose page 2.*HTTP 503/);
  const pageTwo = `${sourceUrl}page/2`;
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[0]), [sourceUrl, pageTwo, pageTwo]);
});

for (const timezone of ["UTC", "America/Los_Angeles"]) {
  test(`History San José retains today's original occurrence on a ${timezone} host`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-14T12:09:00Z") });
    const previousTimezone = process.env.TZ;
    process.env.TZ = timezone;
    t.after(() => {
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    });
    t.mock.method(globalThis, "fetch", async (url) => {
      assert.match(String(url), /^https:\/\/historysanjose\.org\/programs-events\//);
      return new Response(String(url) === sourceUrl ? actualCard : "");
    });
    const [event] = await fetchHistorySanJoseEvents();
    assert(event, "the 11 AM Pacific event is still upcoming at 4:09 AM Pacific");
    assert.equal(event.id, "historysj-6be015f8a7dd3c6a");
    assert.equal(event.date, "2026-11-14");
    assert.equal(event.displayDate, "Sat, Nov 14");
    assert.equal(event.time.replace(/\s/g, ""), "11:00AM");
    assert.equal(event.endTime.replace(/\s/g, ""), "1:00PM");
    assert.equal(event.venue, "History Park");
    assert.equal(event.cost, "paid");
  });
}

test("History San José expires single dates and the final day of ranges at the Pacific day boundary", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-15T03:00:00Z") });
  t.mock.method(globalThis, "fetch", async (url) => new Response(String(url) === sourceUrl ? [
    actualCard,
    card("Past listing", "11/13/2026"),
    card("Current range", "11/01/2026 – 11/14/2026"),
    card("Past range", "11/01/2026 – 11/13/2026"),
    card("Tomorrow's listing", "11/15/2026"),
  ].join("") : ""));
  const evening = await fetchHistorySanJoseEvents();
  assert.equal(evening.length, 3, "November 14 remains the Pacific date after UTC midnight");
  assert(evening.some(e => e.title === "Current range"));
  t.mock.timers.setTime(new Date("2026-11-15T08:00:00Z").getTime());
  const nextDay = await fetchHistorySanJoseEvents();
  assert.deepEqual(nextDay.map(e => e.title), ["Tomorrow's listing"]);
});

test("both History San José readers emit only the verified Welcome in Winter visits", async (t) => {
  const title = "Welcome in Winter";
  const date = "12/21/2026 – 12/31/2026";
  const location = "History Park – 635 Phelan Ave. San Jose, CA 95112";
  const time = "11:00 am";
  const endTime = "4:00 pm";
  const html = `
    <div class="event-box event_all_box"><div class="event-content">
      <p>12/21/2026 &#8211; <span class="dateend">12/31/2026</span></p>
      <h2>${title}</h2><span class="eventlocation">${location}</span>
      <span class="eventtime">${time}</span> &#8211; <span class="eventtime">${endTime}</span>
    </div></div>`;
  const page = {
    goto: async url => ({ status: () => url === sourceUrl ? 200 : 404 }),
    evaluate: async () => [{ title, date, location, time, endTime }],
    waitForTimeout: async () => {},
  };
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-22T18:00:00Z") });
  t.mock.method(globalThis, "fetch", async url => String(url) === sourceUrl
    ? new Response(html)
    : new Response(null, { status: 404 }));

  for (const [today, expected] of [
    ["2026-12-21", [21, 22, 23, 28, 29, 30, 31]],
    ["2026-12-22", [22, 23, 28, 29, 30, 31]],
    ["2026-12-24", [28, 29, 30, 31]],
    ["2026-12-31", [31]],
    ["2027-01-01", []],
  ]) {
    t.mock.timers.setTime(new Date(`${today}T18:00:00Z`).getTime());
    const direct = await fetchHistorySanJoseEvents();
    const browser = (await scrapeHistorySJ(page, { today })).map(normalizePlaywrightEvent);
    for (const events of [direct, browser]) {
      assert.deepEqual(events.map(e => e.date), expected.map(day => `2026-12-${day}`));
      assert.equal(new Set(events.map(e => e.id)).size, events.length);
      for (const event of events) {
        assert.equal(event.venue, "History Park");
        assert.equal(event.url, sourceUrl);
        assert.match(event.time, /^11:00 ?am$/i);
        assert.match(event.endTime, /^4:00 ?pm$/i);
        const reviewed = applyVerifiedEventFacts(event);
        assert.equal(reviewed.address, "635 Phelan Ave., San Jose, CA 95112");
        assert.match(reviewed.description, /December 21–23 and 28–31/);
      }
    }
  }
});

test("History San José's HTML and browser scrapes skip ticket notices when reading venues", async (t) => {
  const date = "2026-12-19";
  t.mock.timers.enable({ apis: ["Date"], now: new Date(`${date}T22:00:00Z`) });

  // The first location is the organizer's December 19 calendar markup.
  const listings = [
    {
      title: "History Park Heritage Holiday",
      location: `<strong>Online tickets are closed, tickets are available at the gate</strong>
<br>History Park | 635 Phelan Ave., San José
<br>Cost: $5-$10`,
    },
    {
      title: "Downtown Site Tour",
      location: "Advance tickets required<br>Gonzales/Peralta Adobe, 87 N San Pedro St., San José",
    },
    {
      title: "Firehouse Workshop",
      location: "Tickets available at the door<br>History Park, Empire Firehouse<br>635 Phelan Ave., San José",
    },
    { title: "Curator Talk", location: "Tickets required<br>Online (Zoom)" },
    { title: "Location To Be Announced", location: "Online ticket sales open soon<br>Cost: $5" },
  ];
  const html = listings.map(({ title, location }) => `
    <div class="event-box event_all_box"><div class="event-content">
      <p>12/19/2026</p><h2>${title}</h2><span class="eventlocation">${location}</span>
      <span class="eventtime">2:00 pm </span> &#8211; <span class="eventtime">6:00 pm </span>
    </div></div>`).join("");
  t.mock.method(globalThis, "fetch", async url => new Response(String(url) === sourceUrl ? html : ""));
  const page = {
    goto: async url => url === sourceUrl ? { status: () => 200 } : null,
    evaluate: async () => listings.map(({ title, location }) => ({
      title,
      date: "12/19/2026",
      time: "2:00 pm",
      endTime: "6:00 pm",
      location: location.replace(/<br>/g, "\n").replace(/<[^>]+>/g, "").trim(),
      details: location.replace(/<[^>]+>/g, " "),
    })),
    waitForTimeout: async () => {},
  };

  const direct = await fetchHistorySanJoseEvents();
  const browser = await scrapeHistorySJ(page, { today: date });
  for (const events of [direct, browser]) {
    assert.deepEqual(events.map(({ venue, address }) => [venue, address]), [
      ["History Park", "635 Phelan Ave., San José"],
      ["Gonzales/Peralta Adobe", "87 N San Pedro St., San José"],
      ["History Park, Empire Firehouse", "635 Phelan Ave., San José"],
      ["Online (Zoom)", ""],
    ]);
    assert.deepEqual(events.map(({ venue }) => VIRTUAL_ADDRESS_SIGNALS.some(pattern => pattern.test(venue))),
      [false, false, false, true]);
    const [heritage] = events;
    assert.equal(heritage.date, date);
    assert.equal(heritage.cost, "paid");
    assert.equal(heritage.url, sourceUrl);
    assert.match(heritage.time, /^2:00 ?pm$/i);
    assert.match(heritage.endTime, /^6:00 ?pm$/i);
  }
  assert.equal(direct[0].id, "historysj-15dab78f24f4b614");
  assert.equal(normalizePlaywrightEvent(browser[0]).id, "fc8e02e611b6");
  assert.deepEqual(await scrapeHistorySJ(page, { today: "2026-12-20" }), []);
});
