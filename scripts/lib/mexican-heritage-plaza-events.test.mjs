import assert from "node:assert/strict";
import test from "node:test";
import { eventSourceDefinitions, fetchMexicanHeritagePlazaEvents } from "../generate-events.mjs";
import { buildSourceHealth } from "./event-source-health.mjs";
import { fetchMhpItems, parseMhpCalendar, parseMhpDetail, MHP_CALENDAR_URL } from "./mexican-heritage-plaza-events.mjs";

// The October 23 calendar preview repeated Avenida de Altares; the dated
// Fiesta Navideña detail page has its own program and free family admission.
const url = `${MHP_CALENDAR_URL}/avenida26-8yrsy`;
const listing = { title: "Fiesta Navideña", date: "2026-12-12", url };
const calendar = `<div class="eventlist--upcoming">
  <article class="eventlist-event eventlist-event--upcoming">
    <a href="${url}" class="eventlist-title-link">Fiesta Navideña</a>
    <time class="event-date" datetime="2026-12-12">December 12</time>
    <div class="eventlist-excerpt">October 31: Avenida de Altares, with altars.</div>
  </article></div>`;
// December 13 Mini response, reduced to the empty upcoming slot, the final
// Fiesta card and a multi-day card. Squarespace omitted the upcoming div.
const pastOnly = `<!-- Upcoming Events -->

  <!-- Past Events -->
  <div class="eventlist eventlist--past">
    <hr class="eventlist-past-upcoming-divider">
    <article class="eventlist-event eventlist-event--past eventlist-event--hasimg eventlist-hasimg">
      <div class="eventlist-column-info">
        <h1 class="eventlist-title"><a href="/allevents/avenida26-8yrsy" class="eventlist-title-link">Fiesta Navideña</a></h1>
        <time class="event-date" datetime="2026-12-12">Saturday, December 12, 2026</time>
      </div>
    </article>
    <article class="eventlist-event eventlist-event--past eventlist-event--hasimg eventlist-hasimg eventlist-event--multiday">
      <a href="/allevents/theramayana" class="eventlist-title-link">The Ramayana</a>
      <time class="event-date" datetime="2026-06-04">Thu, Jun 4, 2026</time>
      <time class="event-date" datetime="2026-06-07">Sun, Jun 7, 2026</time>
    </article>
  </div>`;
const fiestaCopy = "<p>See an 18-foot tree and holiday decorations at the Mexican Heritage Plaza.</p>"
  + "<p>This free community event invites families to celebrate the season.</p>";
const detail = `<script type="application/ld+json">${JSON.stringify({
  "@type": "Event", name: "Free Family-Friendly Holiday Event San Jose: Fiesta Navideña — MHP",
  startDate: "2026-12-12T17:30:00-0800", endDate: "2026-12-12T21:30:00-0800",
  location: { name: "School of Arts and Culture at MHP" },
})}</script>
<h1 class="eventitem-title">Fiesta Navideña</h1>
<div class="eventitem-column-content">
  <div class="sqs-html-content">${fiestaCopy}</div>
  <style>.sqs-html-content { color: blue; }</style>
  <div class="eventitem-content-footer">Navigation and tags</div>
</div><footer><div class="sqs-html-content">Unrelated footer copy</div></footer>`;

test("MHP reads public HTML details instead of the stale preview or excluded JSON export", async () => {
  const requests = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (requested) => {
    requests.push(String(requested));
    assert.ok([MHP_CALENDAR_URL, url].includes(String(requested)));
    return new Response(String(requested) === MHP_CALENDAR_URL ? calendar : detail);
  };
  try {
    const [event] = await fetchMexicanHeritagePlazaEvents({ now: new Date("2026-10-23T20:00:00Z") });
    assert.deepEqual(requests, [MHP_CALENDAR_URL, url]);
    assert.equal(event.title, "Fiesta Navideña");
    assert.equal(event.date, "2026-12-12");
    assert.equal(event.time, "5:30 PM");
    assert.equal(event.endTime, "9:30 PM");
    assert.equal(event.venue, "School of Arts and Culture at MHP");
    assert.equal(event.cost, "free");
    assert.equal(event.kidFriendly, true);
    assert.match(event.description, /^See an 18-foot tree and holiday decorations/);
  } finally { globalThis.fetch = originalFetch; }
});

test("MHP requires a dated public occurrence and matching detail metadata", () => {
  assert.deepEqual(parseMhpCalendar(calendar, "2026-10-23"), [listing]);
  assert.deepEqual(parseMhpCalendar(calendar, "2026-12-13"), []);
  assert.throws(() => parseMhpCalendar("<p>Temporary error</p>", "2026-10-23"), /not recognized/);
  assert.throws(() => parseMhpCalendar(calendar.replace(url, "https://elsewhere.test/other"), "2026-10-23"), /public detail/);
  assert.throws(() => parseMhpCalendar(calendar.replace('datetime="2026-12-12"', ""), "2026-10-23"), /missing/);
  assert.throws(() => parseMhpDetail(detail, { ...listing, date: "2026-12-13" }), /incomplete/);
  assert.equal(parseMhpDetail(detail.replace("sqs-html-content", "other-content"), listing).body, "");
  assert.throws(() => parseMhpDetail(detail.replace("eventitem-column-content", "other-content"), listing), /incomplete/);
  assert.throws(() => parseMhpDetail(detail, { ...listing, title: "Other event" }), /title mismatch/);
});

test("MHP reports a verified past-only calendar as empty without requesting past details", async () => {
  const source = eventSourceDefinitions().find(({ fn }) => fn === fetchMexicanHeritagePlazaEvents);
  const requests = [];
  const fetchImpl = async (requested) => {
    requests.push(requested);
    return new Response(pastOnly);
  };
  const result = await Promise.allSettled([source.fn({ now: new Date("2026-12-13T08:00:00Z"), fetchImpl })]);
  assert.deepEqual(requests, [MHP_CALENDAR_URL]);
  assert.deepEqual(result, [{ status: "fulfilled", value: [] }]);
  const [health] = buildSourceHealth([source], result);
  assert.equal(health.status, "empty");
  assert.equal(health.error, null);
  const mixed = pastOnly.replace("<!-- Upcoming Events -->", `<!-- Upcoming Events -->${calendar}`);
  assert.deepEqual(parseMhpCalendar(mixed, "2026-12-12"), [listing]);
});

test("MHP requires a complete, unambiguous calendar before returning zero events", () => {
  const invalid = [
    '<div class="eventlist--past"></div>',
    '<div class="eventlist--upcoming"><p>Temporarily unavailable</p></div>',
    calendar.replace("eventlist-event--upcoming", "eventlist-event--changed"),
    calendar.replace("</article>", ""),
    calendar + calendar,
    pastOnly.replace("<!-- Upcoming Events -->", ""),
    pastOnly.replace("<!-- Past Events -->", "<p>Unable to load</p><!-- Past Events -->"),
    pastOnly.replace("eventlist-event--past", "eventlist-event--upcoming"),
    pastOnly.replace("eventlist-event--past", "eventlist-event--unknown"),
    pastOnly.replace("</article>", ""),
    pastOnly.slice(0, pastOnly.lastIndexOf("</div>")),
    pastOnly.replace("event-date", "event-date-label"),
    pastOnly.replace("eventlist-title-link", "eventlist-title-link-disabled"),
    pastOnly.replace('datetime="2026-12-12"', ""),
    pastOnly.replace("2026-12-12", "2026-02-30"),
    pastOnly.replace("2026-12-12", "2026-12-13"),
    pastOnly.replace("2026-06-07", "2026-12-14"),
    pastOnly.replace("2026-06-07", "2026-06-03"),
    pastOnly.replace(/<time [^>]*datetime="2026-06-07".*?<\/time>/, ""),
    pastOnly.replace("/allevents/theramayana", "https://elsewhere.test/allevents/other"),
    pastOnly.replace("Fiesta Navideña", ""),
    pastOnly + '<article class="eventlist-event--upcoming"></article>',
    `<script>${pastOnly}</script>`,
  ];
  for (const html of invalid) assert.throws(() => parseMhpCalendar(html, "2026-12-13"), /MHP|invalid ISO calendar date/, html);
});

test("MHP fetch and parser failures remain failures rather than successful empty feeds", async () => {
  await assert.rejects(fetchMhpItems({ fetchImpl: async () => new Response("Denied", { status: 403 }) }), /HTTP 403/);
  await assert.rejects(fetchMhpItems({ fetchImpl: async () => new Response("<p>Challenge</p>") }), /not recognized/);
  const source = eventSourceDefinitions().find(({ fn }) => fn === fetchMexicanHeritagePlazaEvents);
  const result = await Promise.allSettled([source.fn({ fetchImpl: async () => new Response("<p>Challenge</p>") })]);
  const [health] = buildSourceHealth([source], result);
  assert.equal(health.status, "error");
  assert.match(health.error, /not recognized/);
});

test("Mercadito's dated headings identify a community grocery distribution", async (t) => {
  const mercaditoUrl = `${MHP_CALENDAR_URL}/mercadito-november-25`;
  const mercaditoDetail = detail
    .replaceAll("Fiesta Navideña", "Mercadito")
    .replace("2026-12-12T17:30:00", "2026-11-25T12:00:00")
    .replace("2026-12-12T21:30:00", "2026-11-25T14:00:00")
    .replace(fiestaCopy,
      "<h1>Free food distribution</h1><h1>Walk-up | En persona de 12-2 PM</h1><h2>Line starts at 11 AM</h2>");
  const mercaditoCalendar = calendar.replace(url, mercaditoUrl).replace("Fiesta Navideña", "Mercadito")
    .replace('datetime="2026-12-12"', 'datetime="2026-11-25"');
  t.mock.method(globalThis, "fetch", async (requested) => {
    if (requested === MHP_CALENDAR_URL) return new Response(mercaditoCalendar);
    assert.equal(requested, mercaditoUrl);
    return new Response(mercaditoDetail);
  });

  const [event] = await fetchMexicanHeritagePlazaEvents({ now: new Date("2026-11-23T12:00:00Z") });
  assert.equal(event.title, "Mercadito");
  assert.equal(event.category, "community");
  assert.equal(event.cost, "free");
  assert.equal(event.time, "12:00 PM");
  assert.equal(event.endTime, "2:00 PM");
  assert.equal(event.description, "Pick up free groceries at this walk-up distribution. The line starts at 11 AM.");

  const withoutQueue = parseMhpDetail(mercaditoDetail.replace("<h2>Line starts at 11 AM</h2>", ""),
    { title: "Mercadito", date: "2026-11-25", url: mercaditoUrl });
  assert.equal(withoutQueue.excerpt, "Pick up free groceries at this walk-up distribution.");
});
