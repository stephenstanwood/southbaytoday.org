import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fetchStanfordEvents } from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { resolveEventBlurbs } from "../../src/lib/south-bay/eventBlurbs.mjs";

const fixture = JSON.parse(fs.readFileSync(new URL("../lib/fixtures/fact-check-2026-11-10-stream.json", import.meta.url)));

test("Stanford preserves stream registration instructions without guessing a price or gating hybrid attendance", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-11T05:07:05Z") });
  const source = fixture.stanford;
  const cases = [
    {},
    { stream_info: "<p>Registration is full.</p>" },
    { stream_info: "<p>Registration is closed.</p>" },
    { stream_info: "<p>Registration is optional.</p>" },
    { stream_info: "", ticket_url: source.ticket_url },
    { experience: "hybrid" },
    { stream_info: `<p>Register in advance for this webinar:</p>
<p><a href="${source.ticket_url}">${source.ticket_url}</a></p>` },
    { stream_info: "<p>Register in advance for this webinar if you would like a reminder.</p>" },
  ];
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(String(url), "https://events.stanford.edu/api/2/events?days=60&pp=200");
    return Response.json({ events: cases.map((changes, index) => ({ event: {
      ...structuredClone(source), id: source.id + index,
      event_instances: [source.event_instances[0]], ...changes,
    } })) });
  });
  const events = await fetchStanfordEvents();
  assert.equal(events.length, cases.length);
  assert.equal(events[0].registration, "required");
  assert.equal(events[0].attendanceNote, "Register to receive a Zoom link via email.");
  assert.equal(events[0].cost, null, "an unset Localist free flag and a signup URL do not establish a price");
  assert.equal(events[0].virtual, true);
  assert.equal(events[0].date, "2026-11-12");
  assert.equal(events[0].time, "8:30 AM");
  assert.equal(events[0].endTime, "9:30 AM");
  assert.equal(events[1].registration, "full");
  assert.equal(events[2].registration, "closed");
  for (const index of [3, 4, 5, 7]) assert.equal(events[index].registration, undefined);
  assert.equal(events[5].virtual, undefined);
  assert.equal(events[6].registration, "required");
  assert.equal(events[6].attendanceNote, "Register in advance through the event page.");
  assert.equal(events[6].cost, null);
  await resolveEventBlurbs(events, { enabled: false });
  assert.equal(events[0].registration, "required");
  assert.equal(events[0].attendanceNote, "Register to receive a Zoom link via email.");
  assert.equal(events[1].registration, "full");
  assert.equal(events[2].registration, "closed");
  assert.equal(events[6].registration, "required");
  assert.equal(events[6].attendanceNote, "Register in advance through the event page.");
});

test("Stanford retains an online-only talk's registration form from the description", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-11T05:07:05Z") });
  const source = fixture.stanford;
  const joinForm = "https://stanford.zoom.us/meeting/register/example#/registration";
  const signup = `<a href="${joinForm}">Register for the talk over Zoom with Nataliia Laba</a>`;
  const cases = [
    { description: `<p>About the speaker.</p><p>${signup}</p>`, expected: "required" },
    { description: `<p>For an optional reminder, ${signup}</p>`, expected: undefined },
    { description: `<p>${signup}</p>`, experience: "hybrid", expected: undefined },
    { description: `<p>${signup.replace("/register/example", "/join/example")}</p>`, expected: undefined },
    { description: `<p>${signup}</p><p>Registration is closed.</p>`, expected: "closed" },
  ];
  t.mock.method(globalThis, "fetch", async () => Response.json({ events: cases.map((row, index) => ({ event: {
    ...source, id: source.id + index, event_instances: [source.event_instances[0]],
    description: row.description, description_text: "", experience: row.experience ?? "virtual",
    stream_info: null, ticket_cost: null, ticket_url: null,
  } })) }));

  const events = await fetchStanfordEvents();
  assert.equal(events.length, cases.length);
  await resolveEventBlurbs(events, { enabled: false });
  assert.deepEqual(events.map(event => event.registration), cases.map(row => row.expected));
  assert.equal(events[0].attendanceNote, "Sign up through the event page to receive the Zoom link.");
  assert.equal(events[0].venue, "Online (Zoom)");
  assert.equal(events[0].cost, null);
});

test("the exact SCU basketball occurrence keeps its source finish through cached publication", async () => {
  const source = fixture.events.find(event => event.id === "scu-64af2bba1e9e8b22");
  assert.equal(fixture.scuSchema.endDate, "2026-11-18T05:00:00+00:00");
  const event = applyVerifiedEventFacts(source);
  assert.equal(event.endTime, "9:00 PM");
  assert.equal(event.time, "7:00 PM");
  assert.equal(event.date, "2026-11-17");
  assert.equal(event.cost, source.cost);
  assert.equal(event.registration, source.registration);
  await resolveEventBlurbs([event], { enabled: false });
  assert.equal(event.endTime, "9:00 PM");
  assert.deepEqual(applyVerifiedEventFacts(event), event);
  for (const changes of [{ date: "2027-11-17" }, { url: "https://example.org/another-game" }, { venue: "Another venue" }, { time: "6:00 PM" }]) {
    const other = { ...source, ...changes };
    assert.deepEqual(applyVerifiedEventFacts(other), other);
  }
});
