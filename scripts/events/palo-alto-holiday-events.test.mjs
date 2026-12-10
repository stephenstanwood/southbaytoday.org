import assert from "node:assert/strict";
import test from "node:test";
import { eventSourceDefinitions, isPublicEvent, polishAttendanceNote } from "../generate-events.mjs";
import { CHRISTMAS_CRECHE_VISIT_URL } from "../lib/christmas-creche-events.mjs";
import { MOAH_CALENDAR_URL } from "../lib/squarespace-public-events.mjs";
import { isEventPublishable } from "../../src/lib/south-bay/eventOccurrence.mjs";

const sources = new Map(eventSourceDefinitions().map(({ id, fn }) => [id, fn]));
const museumUrl = `${MOAH_CALENDAR_URL}/baylug-holiday-lego-show`;
const museumTitle = "BayLUG Holiday LEGO® Show";

function museumResponse(url, body) {
  if (url === MOAH_CALENDAR_URL) return new Response(`
    <div class="eventlist--upcoming"><article class="eventlist-event--upcoming eventlist-event--multiday">
      <a href="${new URL(museumUrl).pathname}" class="eventlist-title-link">${museumTitle}</a>
      <time class="event-date" datetime="2026-12-05"></time>
      <time class="event-date" datetime="2027-01-09"></time>
    </article></div>`);
  assert.equal(url, museumUrl);
  return new Response(`
    <h1 class="eventitem-title">${museumTitle}</h1>
    <script type="application/ld+json">{
      "@type":"Event","name":"${museumTitle}",
      "startDate":"2026-12-05T11:00:00-08:00","endDate":"2027-01-09T15:30:00-08:00",
      "location":{"name":"Museum of American Heritage","address":"351 Homer Avenue, Palo Alto, CA 94301"}
    }</script>
    <div class="eventitem-column-content"><div class="sqs-html-content">${body}</div>
      <div class="eventitem-content-footer"></div></div>`);
}

const museumBody = "<p>Saturdays and Sundays, 11am-3:30pm<br>Tickets $4/person<br>Museum members = free admission</p>";
const fetchMuseum = (now, body = museumBody) => sources.get("fetchMuseumOfAmericanHeritageEvents")({
  now: new Date(now),
  fetchImpl: async (url) => museumResponse(url, body),
  wait: async () => {},
});

test("the museum's BayLUG range publishes only open weekend dates past the first timestamp", async () => {
  const rows = await fetchMuseum("2026-12-06T19:28:44Z");
  assert.deepEqual(rows.map((r) => r.date), [
    "2026-12-06", "2026-12-12", "2026-12-13", "2026-12-19", "2026-12-20",
    "2026-12-26", "2026-12-27", "2027-01-02", "2027-01-03", "2027-01-09",
  ]);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  const costNote = "$4 per person. Museum members enter free. "
    + "Children under 3 enter free when carried by an adult, one child per adult.";
  for (const row of rows) {
    assert.deepEqual([row.time, row.endTime], ["11:00 AM", "4:00 PM"]);
    assert.equal(row.attendanceNote, `Last admission at 3:30 PM. ${costNote}`);
    assert.deepEqual([row.city, row.cost, row.kidFriendly, row.ongoing, row.url], ["palo-alto", "low", true, undefined, museumUrl]);
    assert.equal(row.costNote, costNote);
    assert.ok(isEventPublishable(row) && isPublicEvent(row.title, row.source, row.description, row.venue));
  }
  assert.deepEqual((await fetchMuseum("2026-12-05T20:00:00Z")).map((r) => r.date), ["2026-12-05", ...rows.map((r) => r.date)]);
  assert.deepEqual(await fetchMuseum("2027-01-10T08:00:00Z"), []);
});

test("a BayLUG hours change or closure does not silently publish the original weekend schedule", async () => {
  await assert.rejects(fetchMuseum("2026-12-06T19:28:44Z", museumBody.replace("3:30pm", "2:30pm")), /unrecognized BayLUG/i);
  await assert.rejects(fetchMuseum("2026-12-06T19:28:44Z", museumBody + "<p>Closed December 26.</p>"), /unrecognized BayLUG/i);
});

test("BayLUG prices use the museum's published amount and member terms", async () => {
  const body = museumBody.replace("$4/person", "$18/person").replace("<br>Museum members = free admission", "");
  const [row] = await fetchMuseum("2026-12-06T19:28:44Z", body);
  assert.equal(row.cost, "paid");
  assert.equal(row.costNote, "$18 per person.");
});

const crecheVisit = `<main>
  <h2>Plan Your Visit</h2><p>Our exhibit is free and open to all.</p>
  <p><a href="mailto:info@example.org">Saturday, December 5 - Wednesday, December 9, 2026&nbsp;</a></p>
  <p>12:30 - 8:30 p.m.</p>
  <h2>Schedule of Events</h2><h6>Daily</h6>
  <p><strong>4:30, 5:30, 6:30pm:</strong> <strong>Live Marionette Shows</strong>&nbsp;<em>(for all ages)</em></p>
  <h6>Saturday, December 5</h6><p>7:00pm: Voices of Joy | <a>iSing Silicon Valley</a><br>Jennah Delp Somers, Director</p>
  <h6>Sunday, December 6</h6><p>7:00pm: Bells of Peace | Redwood Ringers Handbell Choir</p>
  <h6>Monday, December 7</h6><p>7:00pm: Songs of Peace | Gunn High School Chamber Singers</p>
  <h6>Tuesday, December 8</h6><p>7:00pm: Reflections by Linda Etherington &amp; Leroy Transfield | Featured Artists, with music by CRANDAL Chamber Group</p>
  <h6>Wednesday, December 9</h6><p>7:00pm: Carols of the Season | Mountain View High School Madrigals</p>
  <h2>Location</h2><p>Visit us at the Palo Alto chapel of The Church of Jesus Christ of Latter-day Saints at 3865 Middlefield Road.</p>
  <h3>Parking</h3><p>Free ample parking, including accessible spaces.</p>
</main>`;

const fetchCreche = (today, html = crecheVisit, status = 200) => sources.get("fetchChristmasCrecheEvents")({
  today,
  fetchImpl: async (url) => {
    assert.equal(url, CHRISTMAS_CRECHE_VISIT_URL);
    return new Response(html, { status });
  },
});

test("the Crèche visit page produces dated exhibit hours with the right program on each day", async () => {
  const rows = await fetchCreche("2026-12-05");
  assert.deepEqual(rows.map((r) => r.date), ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
  const programs = ["iSing Silicon Valley", "Redwood Ringers", "Gunn High School", "CRANDAL Chamber Group", "Mountain View High School"];
  for (const [index, row] of rows.entries()) {
    assert.deepEqual([row.time, row.endTime, row.city, row.address, row.cost, row.kidFriendly], [
      "12:30 PM", "8:30 PM", "palo-alto", "3865 Middlefield Road, Palo Alto, CA", "free", true,
    ]);
    const attendanceNote = polishAttendanceNote(row.attendanceNote);
    assert.match(attendanceNote, /4:30 PM, 5:30 PM, and 6:30 PM/);
    assert.match(attendanceNote, /7:00 PM/);
    assert.match(attendanceNote, /Free admission and parking/);
    assert.deepEqual(programs.filter((program) => attendanceNote.includes(program)), [programs[index]]);
    assert.ok(!row.description.includes(attendanceNote), "the event page shows an attendance note separate from the description");
    assert.ok(isEventPublishable(row) && isPublicEvent(row.title, row.source, row.description, row.venue));
  }
  assert.deepEqual(await fetchCreche("2026-12-06"), rows.slice(1));
  assert.deepEqual(await fetchCreche("2026-12-10"), []);
});

test("the Crèche source rejects mismatched seasons, incomplete hours and access failures", async () => {
  await assert.rejects(fetchCreche("2026-12-05", crecheVisit.replace("Sunday, December 6", "Saturday, December 6")), /unrecognized weekday/);
  await assert.rejects(fetchCreche("2026-12-05", crecheVisit.replace("p.m.</p>", "</p>")), /unrecognized public hours/);
  await assert.rejects(fetchCreche("2026-12-05", "Access denied", 403), /403/);
});

test("the Crèche source follows the year and hours on the organizer page", async () => {
  const nextSeason = crecheVisit
    .replace("Saturday, December 5 - Wednesday, December 9, 2026", "December 4–8, 2027")
    .replace(/, December ([5-9])/g, (_, day) => `, December ${Number(day) - 1}`)
    .replace("12:30 - 8:30 p.m.", "1:00–8:00 p.m.");
  const rows = await fetchCreche("2027-12-07", nextSeason);
  assert.deepEqual(rows.map(({ date, time, endTime }) => [date, time, endTime]), [
    ["2027-12-07", "1:00 PM", "8:00 PM"],
    ["2027-12-08", "1:00 PM", "8:00 PM"],
  ]);
});
