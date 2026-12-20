import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseBooksIncEvents } from "../lib/booksinc-events.mjs";
import { deduplicateEventSlots, deduplicateEventTitles, deduplicateEventUrls } from "../lib/event-url-dedup.mjs";
import { capUpcomingEventSources, cleanTitle, deduplicateSameDaySports, fetchPlaywrightEvents, isEventTimeBackfillCandidate, stripRedundantVenueSuffix } from "../generate-events.mjs";
import { applyVerifiedEventFacts, verifiedExhibitSchedule } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { fuzzyDedupEvents } from "../../src/lib/south-bay/eventFuzzyDedup.mjs";
import { resolveRetired, retireSlugs } from "../../src/lib/south-bay/eventSlugLedger.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { missingVerifiedDecemberEvents } from "../lib/verified-december-events-2026.mjs";

const fixture = JSON.parse(readFileSync(new URL("../lib/fixtures/booksinc-calendar-2026-11-17.json", import.meta.url)));
const books = () => parseBooksIncEvents([JSON.stringify(fixture.events)], { today: "2026-11-03" });

test("McClellan Ranch's open house and blacksmith demonstrations share a clock but have separate city pages", () => {
  const base = "https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/";
  const common = {
    source: "City of Cupertino", city: "cupertino", venue: "McClellan Ranch Preserve",
    date: "2027-01-30", time: "11:00 AM", endTime: "03:00 PM", category: "family",
  };
  const openHouse = { ...common, id: "ad2fa9c3f2ae", title: "Environmental Education Center Open House",
    url: base + "Environmental-Education-Center-Open-House" };
  const forge = { ...common, id: "a25be007b4ce", title: "Baer Blacksmith Shop Demonstrations",
    url: base + "Baer-Blacksmith-Shop-Demonstrations" };
  const copy = { ...forge, source: "City Newsletter", title: "Visit the forge", url: forge.url + "/?ref=news" };
  for (const pair of [[openHouse, forge], [forge, openHouse]]) {
    const slots = deduplicateEventSlots([...pair, copy]);
    assert.deepEqual(slots, pair);
    assert.deepEqual(fuzzyDedupEvents(deduplicateEventTitles(slots)).kept, pair);
  }
  const index = [openHouse, forge].map(event => ({ ...event, url: base + "?id=" + event.id }));
  assert.deepEqual(deduplicateEventSlots(index), [index[0]]);
});

test("Books Inc.'s calendar retains simultaneous events at its Palo Alto and Mountain View stores", () => {
  const events = fetchPlaywrightEvents({ events: books(), today: "2026-11-03" })
    .map((event) => ({ ...event, title: cleanTitle(stripRedundantVenueSuffix(cleanTitle(event.title), event.venue)) }));
  assert.equal(events.length, 2);
  assert.equal(events[0].url, events[1].url);
  assert.equal(events[0].time, events[1].time);
  assert.deepEqual(deduplicateEventUrls(events), events);
  assert.deepEqual(events.map((event) => event.city), ["palo-alto", "mountain-view"]);
  assert.match(events[1].title, /^All Things Romance Book Club/);
});

test("calendar copies at one venue still deduplicate while a missing venue establishes no shared destination", () => {
  const [event] = books();
  const unknownVenue = { ...event, title: "Another calendar entry", venue: "", address: "" };
  const copy = { ...event, title: "Alternate title", venue: event.venue.toUpperCase(), time: "6:00PM" };
  assert.deepEqual(deduplicateEventUrls([event, copy, unknownVenue]), [event, unknownVenue]);
});

test("event detail URLs still collapse differently titled and venue-less copies", () => {
  const event = { title: "Community academy", url: "https://example.org/events/community-academy", date: "2026-11-17", time: "6:00 PM" };
  const copy = { ...event, title: "Police community academy", venue: "Town Hall", time: "6:00PM" };
  const later = { ...event, time: "7:00 PM" };
  const nextDay = { ...event, date: "2026-11-18" };
  assert.deepEqual(deduplicateEventUrls([event, copy, later, nextDay]), [event, later, nextDay]);
});

test("an event identifier in a calendar query remains an occurrence link", () => {
  const event = { title: "Workshop", url: "https://example.org/calendar.aspx?EID=123", date: "2026-11-17", time: "6:00 PM", venue: "Library" };
  assert.deepEqual(deduplicateEventUrls([event, { ...event, venue: "Community Room" }]), [event]);
});

test("URL matching leaves incomplete records and the original inputs intact", () => {
  const events = [{ title: "No clock", date: "2026-11-17", url: fixture.sourceUrl }, { title: "No URL", date: "2026-11-17", time: "6:00 PM" }];
  const original = structuredClone(events);
  assert.deepEqual(deduplicateEventUrls(events), original);
  assert.deepEqual(events, original);
});

test("a venue-less newsletter cannot displace the theater's dated performance", () => {
  const newsletter = {
    title: "Come From Away at CMT San Jose", source: "City Newsletter",
    date: "2026-12-04", time: "7:00 PM", city: "san-jose", venue: null,
    url: "https://cmt.vbotickets.com/event/Come_From_Away/198526",
  };
  const theater = {
    title: "Come From Away", source: "San Jose Theaters", date: newsletter.date, time: newsletter.time,
    venue: "Montgomery Theater", url: "https://www.sanjose.org/theaters/events/come-away",
    occurrenceEvidence: {
      kind: "first-party-occurrence-page", date: newsletter.date, time: newsletter.time,
      sourceUrl: "https://www.sanjose.org/theaters/events/come-away",
    },
  };
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots([newsletter, theater])), [theater]);
  assert.deepEqual(deduplicateEventTitles([theater, newsletter]), [theater]);
  const corrected = applyVerifiedEventFacts(newsletter);
  assert.equal(corrected.venue, theater.venue);
  assert.equal(corrected.cost, "paid");
  assert.deepEqual(deduplicateEventSlots([corrected, theater]), [theater]);
  const oldSlug = "2026-12-04-come-from-away-at-cmt-san-jose";
  const retired = resolveRetired({ entries: [{ slug: oldSlug, event: newsletter }] },
    [theater], [], "2026-11-27");
  assert.equal(retired.redirects.get(oldSlug), "2026-12-04-come-from-away");

});

test("same-named December tree lightings at the same clock time survive in separate cities", () => {
  const title = "Holiday Tree Lighting";
  const date = "2026-12-04";
  const time = "5:30 PM";
  const santaClara = {
    title, date, time, venue: "Central Park", city: "santa-clara", source: "City Newsletter",
    url: "https://www.santaclaraca.gov/our-city/departments-g-z/parks-recreation/special-events/holiday-tree-lighting",
  };
  const paloAlto = {
    title, date, time, venue: "Lytton Plaza", city: "palo-alto", source: "City of Palo Alto",
    url: "https://www.paloalto.gov/Events-Directory/Community-Services/Holiday-Tree-Lighting",
    occurrenceEvidence: { kind: "first-party-occurrence-page", date, time },
  };
  assert.deepEqual(deduplicateEventTitles([paloAlto, santaClara]), [paloAlto, santaClara]);
  const earlierTitle = { ...santaClara, title: "Annual Holiday Tree Lighting", kidFriendly: true };
  assert.deepEqual(applyVerifiedEventFacts(santaClara), earlierTitle);
  const copies = [paloAlto, santaClara, earlierTitle].map(applyVerifiedEventFacts);
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots(copies)), [paloAlto, earlierTitle]);
});

test("the Mountain View newsletter's public matinee gets its ticket link and duration", () => {
  const listing = {
    title: "The Night Before Christmas (Peninsula Youth Theatre)", source: "City Newsletter",
    city: "mountain-view", venue: "Mountain View Center for the Performing Arts",
    date: "2026-12-12", time: "11:30 AM", url: "", endTime: null, cost: null,
  };
  const repaired = applyVerifiedEventFacts(listing);
  assert.deepEqual(repaired, {
    ...listing, url: "https://tickets.mvcpa.com/eventperformances.asp?evt=769",
    endTime: "12:15 PM", cost: "paid",
  });
  assert.deepEqual(applyVerifiedEventFacts(repaired), repaired);
  const otherShow = { ...listing, time: "1:30 PM" };
  assert.deepEqual(applyVerifiedEventFacts(otherShow), otherShow);
});

test("the Seahawks game keeps the stadium's exact event link and paid admission", () => {
  const newsletter = {
    title: "49ers vs. Seahawks", source: "City Newsletter", city: "santa-clara",
    date: "2026-11-29", time: "1:25 PM", venue: "Levi's Stadium", cost: null,
    url: "https://levisstadium.com/",
  };
  const corrected = applyVerifiedEventFacts(newsletter);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.time, "1:25 PM");
  assert.equal(corrected.url, "https://levisstadium.com/event/seahawks-vs-49ers-week-12-2026/");
  assert.equal(corrected.occurrenceEvidence.sourceUrl, corrected.url);
  const rescheduled = { ...newsletter, time: "5:20 PM" };
  assert.deepEqual(applyVerifiedEventFacts(rescheduled), rescheduled);
});

test("either source for the Rams game keeps the stadium's dated ticket guide", () => {
  const newsletter = {
    id: "inbound-cca9bf5e1e4d524a", source: "City Newsletter", title: "49ers vs. Rams",
    city: "santa-clara", venue: "Levi's Stadium", date: "2026-12-13", time: "1:25 PM",
    cost: null, url: "https://levisstadium.com/",
  };
  const discovery = {
    ...newsletter, id: "tm-G5vYZ_k28I7fZ", source: "Ticketmaster", cost: "paid",
    title: "San Francisco 49ers vs. Los Angeles Rams",
    url: "https://www.ticketmaster.com/event/1C006463D0A04500",
  };
  const corrected = [newsletter, discovery].map((event) => applyVerifiedEventFacts(event));
  assert.deepEqual(deduplicateEventSlots(corrected), [corrected[0]]);
  for (const event of corrected) {
    assert.equal(event.title, discovery.title);
    assert.equal(event.cost, "paid");
    assert.equal(event.url, "https://levisstadium.com/event/rams-vs-49ers-week-14-2026/");
    assert.deepEqual(event.occurrenceEvidence, {
      kind: "first-party-occurrence-page", sourceUrl: event.url, date: event.date, time: event.time,
    });
    assert.deepEqual(applyVerifiedEventFacts(event), event);
  }
  const changedKickoff = { ...newsletter, time: "5:20 PM" };
  assert.deepEqual(applyVerifiedEventFacts(changedKickoff), changedKickoff);
});

test("Stanford's individual game links establish paid admission and their published tipoffs", () => {
  const game = {
    source: "City Newsletter", date: "2026-12-22", time: null, venue: "Maples Pavilion",
    title: "Stanford Men's Basketball vs. St. Thomas",
    url: "https://tickets.gostanford.com/events/mens-basketball-vs-saint-thomas-j5m8o2",
    description: "Stanford hosts St. Thomas. Start time not listed in the newsletter.",
  };
  const corrected = applyVerifiedEventFacts(game);
  assert.equal(corrected.cost, "paid");
  assert.equal(corrected.time, "5:00 PM");
  assert.equal(corrected.description, "Stanford hosts St. Thomas.");
  const otherGame = { ...game, date: "2027-01-09" };
  assert.deepEqual(applyVerifiedEventFacts(otherGame), otherGame);
});

test("reposted newsletters leave room for a later occurrence under the source cap", () => {
  const listing = { source: "City Newsletter", date: "2026-11-19", time: "7:30 PM", venue: "Bing Concert Hall" };
  const earlier = Array.from({ length: 199 }, (_, i) => ({
    ...listing, url: `https://example.edu/event/${i}`,
  }));
  const copy = { ...earlier[0], description: "The current bulletin has the performer details." };
  const later = { ...listing, date: "2027-03-13", url: "https://example.edu/event/march-concert" };
  const outsideCap = { ...later, date: "2027-04-01" };
  assert.deepEqual(capUpcomingEventSources([...earlier, copy, later, outsideCap]), [
    ...earlier.slice(1), copy, later,
  ]);
});

test("Saratoga Library's two travel finale records use one slot and keep both published links working", () => {
  const today = "2026-12-17";
  const [original, expanded] = ["clubs-concerts-and-games", "afternoon-programs"].map(batch => {
    const file = new URL(`../lib/fixtures/reviewed-event-copy-2026-12-17-${batch}.json`, import.meta.url);
    const { event } = JSON.parse(readFileSync(file)).find(row => row.event.title.startsWith("Grand Finale:"));
    return { ...event, id: "sccl-" + event.url.split("/").pop() };
  });
  const cap = rows => capUpcomingEventSources(rows, today);
  for (const single of [original, expanded]) {
    assert.deepEqual(cap([single]), [single]);
    const published = polishReviewedEventCopy(single);
    assert.doesNotMatch(published.blurb + published.description, /Sherr[iy]/);
  }
  assert.deepEqual(cap([original, expanded]), [expanded]);
  assert.deepEqual(cap([expanded, original]), [expanded]);
  for (const change of [{ time: "6:15 PM" }, { venue: "Campbell Library" }, { title: "A separate panel" }, { virtual: true }]) {
    const pair = [original, { ...expanded, ...change }];
    assert.deepEqual(cap(pair), pair);
  }
  const others = Array.from({ length: 199 }, (_, i) => ({ source: original.source, date: today, id: String(i) }));
  const other = { ...original, id: "other", title: "Book club", url: "https://example.org/book-club" };
  assert.deepEqual(cap([...others, original, other, expanded]), [...others, expanded]);
  assert.deepEqual(cap([...others.slice(1), original, expanded, other]), [...others.slice(1), expanded, other]);
  const ledger = retireSlugs({}, [original, expanded], [expanded], today);
  const { redirects } = resolveRetired(ledger, [expanded], [], today);
  assert.equal(redirects.get("2027-01-19-grand-finale-thirty-years-of-travel-celebration"),
    "2027-01-19-grand-finale-30-years-of-travel-celebration");
});

test("the verified Alum Rock conversation swap survives a full library calendar", () => {
  const today = "2026-12-08";
  const swap = missingVerifiedDecemberEvents([], today).find(event => event.title === "Language and Culture Swap");
  const earlier = Array.from({ length: 200 }, (_, i) => ({
    id: "earlier-library-event-" + i, source: swap.source, date: today,
  }));
  const differentOccurrence = { ...swap, date: "2026-12-19" };
  assert.deepEqual(capUpcomingEventSources([...earlier, swap, differentOccurrence], today), [...earlier, swap]);
});

test("Polar Play Days keeps the December 20 opening when the source advances to the next weekend", () => {
  const date = "2026-12-20";
  const nextWeekend = { date: "2026-12-26", source: "The Tech Interactive", title: "Polar Play Days" };
  const restored = missingVerifiedDecemberEvents([nextWeekend], date)
    .find(event => event.title === nextWeekend.title);
  assert.equal(restored.id, "83b590f86099");
  assert.equal(restored.date, date);
  assert.equal(restored.time, "11:00 AM");
  assert.equal(restored.occurrenceEvidence.date, date);
  assert(!missingVerifiedDecemberEvents([restored], date).some(event => event.id === restored.id));
  assert(!missingVerifiedDecemberEvents([], "2026-12-21").some(event => event.id === restored.id));
});

test("Cantor's December 12 afternoon tour survives the Stanford cap alongside the earlier tour", () => {
  const today = "2026-12-09";
  const date = "2026-12-12";
  const first = {
    id: "stanford-53737430719656-2026-12-12",
    title: "Public Tour | A Closer Look",
    date, time: "1:00 PM", source: "Stanford Events", venue: "Cantor Arts Center", city: "palo-alto",
    url: "https://events.stanford.edu/event/public-tour-a-closer-look",
  };
  const restored = missingVerifiedDecemberEvents([first], today).find(event => event.title === first.title);
  assert.equal(restored.time, "3:00 PM");
  assert.equal(restored.occurrenceEvidence.sourceUrl, restored.url);
  assert.equal("distinctShowtime" in restored, false);
  assert(!missingVerifiedDecemberEvents([first, restored], today).some(event => event.id === restored.id));
  assert(!missingVerifiedDecemberEvents([first, { ...restored, id: "updated", time: "3:15 PM" }], today)
    .some(event => event.id === restored.id));
  const earlier = Array.from({ length: 29 }, (_, i) => ({
    id: "earlier-stanford-event-" + i, source: first.source, date: today,
    title: "Earlier Stanford event " + i,
  }));
  const capped = capUpcomingEventSources([...earlier, first, restored], today);
  assert.deepEqual(deduplicateEventTitles(deduplicateEventSlots(capped)).slice(-2), [first, restored]);
});

test("the March 20 ticket page bridges the 90-day feed window and retains the age restriction", () => {
  const title = "The Bald and the Beautiful Live: Very Bald, Very Beautiful";
  const today = "2026-12-09";
  const fallback = missingVerifiedDecemberEvents([], today).find(event => event.title === title);
  const reviewed = applyVerifiedEventFacts(fallback);
  assert.equal(reviewed.audienceAge, "adult");
  assert.match(reviewed.attendanceNote, /Ages 18 and up/);
  assert.equal(reviewed.occurrenceEvidence.sourceUrl, reviewed.url);
  const discoveryCopy = { ...fallback, url: "https://www.ticketmaster.com/event/1C0064F195F0B0D1" };
  assert.deepEqual(applyVerifiedEventFacts(discoveryCopy), reviewed);
  assert.equal("fallbackThrough" in fallback, false);
  assert(!missingVerifiedDecemberEvents([fallback], today).some(event => event.title === title));
  assert(!missingVerifiedDecemberEvents([], "2026-12-21").some(event => event.title === title));

  const occupiedCap = Array.from({ length: 200 }, (_, index) => ({
    source: "Ticketmaster", date: today, title: "Earlier show " + index,
    time: "6:00 PM", venue: "Venue " + index,
  }));
  assert.deepEqual(capUpcomingEventSources([...occupiedCap, reviewed], today), [...occupiedCap, reviewed]);
});

test("verified Montalvo listings and a canonical recital URL keep both May recitals in the calendar", () => {
  const earlier = Array.from({ length: 198 }, (_, i) => ({
    source: "City Newsletter", date: "2026-12-05", time: "7:30 PM",
    url: `https://example.edu/event/${i}`,
  }));
  const montalvo = { source: "City Newsletter", city: "saratoga", venue: "Montalvo Arts Center" };
  const legends = {
    ...montalvo, date: "2027-01-28", time: null, title: "Keola Beamer & Henry Kapono",
    url: "https://my.montalvoarts.org/3116/3161?promo=",
  };
  const kings = {
    ...montalvo, date: "2027-01-29", time: "7:30 PM", title: "Kings Return",
    url: "https://montalvoarts.org/experience/carriage-house-concerts/kings-return/?promo=",
  };
  const bing = { source: "City Newsletter", city: "palo-alto", venue: "Bing Concert Hall" };
  const jussen = {
    ...bing, date: "2027-05-02", time: "2:30 PM", title: "Lucas & Arthur Jussen Piano Duo Recital",
    url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/lucas-and-arthur-jussen/",
    description: "The pianists perform works for two pianos and four hands.",
  };
  const repost = { ...jussen, url: "https://stanfordlive.stanford.edu", description: "" };
  const sheku = {
    ...bing, date: "2027-05-05", time: "7:30 PM", title: "Sheku Kanneh-Mason and Benjamin Grosvenor Recital",
    url: "https://live.stanford.edu/events/26-27season/bing-concert-hall/sheku-kanneh-mason-and-benjamin-grosvenor-recital/",
  };
  const rows = [...earlier, legends, kings, jussen, repost, sheku];
  assert.deepEqual(capUpcomingEventSources(rows, "2026-12-05").slice(-2), [legends, kings]);

  const corrected = rows.map((event) => applyVerifiedEventFacts(event));
  const kept = capUpcomingEventSources(corrected, "2026-12-05").slice(198);
  assert.deepEqual(kept.map((event) => event.url), [
    "https://my.montalvoarts.org/3116/3161", "https://my.montalvoarts.org/2693/2710", jussen.url, sheku.url,
  ]);
  for (const concert of kept.slice(0, 2)) {
    assert.equal(concert.source, "Montalvo Arts Center");
    assert.equal(concert.category, "music");
    assert.equal(concert.cost, "paid");
    assert.equal(concert.venue, "Carriage House Theatre");
    assert.equal(concert.time, "7:30 PM");
  }
  assert.match(kept[0].title, /Moanalani Beamer/);
});

test("Stanford's source cap keeps an exhibit moved to its verified reopening date", () => {
  const today = "2026-11-28";
  const earlier = Array.from({ length: 30 }, (_, index) => ({
    source: "Stanford Events", date: today, time: "2:00 PM", id: `stanford-${index}`,
  }));
  const exhibit = applyVerifiedEventFacts({
    source: "Stanford Events", date: today, ongoing: true, time: null,
    url: "https://events.stanford.edu/event/emergent-properties",
  });
  assert.equal(exhibit.date, "2026-12-02");
  const other = { ...exhibit, url: "https://events.stanford.edu/event/another-exhibit" };
  const entries = [...earlier, other, exhibit];
  assert.deepEqual(capUpcomingEventSources(entries, today), [...earlier, exhibit]);
  assert.deepEqual(capUpcomingEventSources(entries, "2026-11-25"), earlier);
});

test("the two Stanford library exhibits keep their old links and survive the source cap over December 12–13", () => {
  for (const today of ["2026-12-12", "2026-12-13"]) {
    const earlier = Array.from({ length: 30 }, (_, i) => ({
      source: "Stanford Events", date: today, time: "2:00 PM", id: "stanford-" + i,
    }));
    const previous = [
      ["Branner Library", "branner-library-book-map-exhibit-water"],
      ["Electric Contrasts", "electric-contrasts-the-art-of-the-detail-7315"],
    ].map(([title, slug]) => ({
      id: slug, title, source: "Stanford Events", url: "https://events.stanford.edu/event/" + slug,
      date: today, endDate: "2026-12-18", ongoing: true, time: null,
    }));
    const current = previous.map(event => applyVerifiedEventFacts(event));
    for (const event of current) {
      assert.equal(event.date, "2026-12-14");
      assert.equal(event.displayDate, "Mon, Dec 14");
      assert.deepEqual(applyVerifiedEventFacts(event), event);
    }
    assert.deepEqual(capUpcomingEventSources([...earlier, ...current], today), [...earlier, ...current]);
    const ledger = retireSlugs({}, previous, current, today);
    const { redirects, orphans } = resolveRetired(ledger, current, [], today);
    assert.equal(orphans.length, 0);
    assert.equal(redirects.size, 2);
    for (const [from, to] of redirects) assert.equal(to, from.replace(today, "2026-12-14"));
    const unrelated = current.map(e => ({ ...e, date: "2026-12-15" }));
    assert.ok(retireSlugs({}, previous, unrelated, today).entries.every(e => !e.rolled));
  }
});

test("campus library exhibits retain their links and source slots through the winter break", () => {
  for (const [campus, slug, days, next, label] of [
    ["stanford", "emergent-properties", ["2026-12-12", "2026-12-15"], "2026-12-16", "Wed, Dec 16"],
    ["stanford", "emergent-properties", ["2026-12-19", "2027-01-04", "2027-01-05"], "2027-01-06", "Wed, Jan 6"],
    ["stanford", "a-vision-of-paris-the-roxane-debuisson-collection-at-stanford", ["2026-12-21", "2027-01-03"], "2027-01-04", "Mon, Jan 4"],
    ["stanford", "text-machines-scarlet-thread-of-the-digital-order-1883-2026", ["2026-12-21", "2027-01-03"], "2027-01-04", "Mon, Jan 4"],
    ["sjsu", "something-sensational", ["2026-12-12", "2026-12-13"], "2026-12-14", "Mon, Dec 14"],
    ["sjsu", "renewal", ["2026-12-24", "2026-12-25"], "2026-12-26", "Sat, Dec 26"],
    ["sjsu", "this-room-holds-the-world", ["2026-12-24", "2026-12-25"], "2026-12-26", "Sat, Dec 26"],
    ["sjsu", "this-room-holds-the-world", ["2027-01-01"], "2027-01-02", "Sat, Jan 2"],
    ["sjsu", "kwanzaa-a-celebration-of-culture-and-tradition-7863", ["2026-12-24", "2026-12-25"], "2026-12-26", "Sat, Dec 26"],
    ["sjsu", "kwanzaa-a-celebration-of-culture-and-tradition-7863", ["2027-01-01"], "2027-01-02", "Sat, Jan 2"],
  ]) {
    const source = campus === "stanford" ? "Stanford Events" : "SJSU Events";
    for (const date of days) {
      const previous = {
        id: slug, title: slug, source, date, url: `https://events.${campus}.edu/event/${slug}`,
        // SJSU publishes individual all-day dates. The verified run supplies the end.
        ...(campus === "stanford" ? { endDate: "2027-01-15" } : {}), ongoing: true, time: null,
      };
      const current = applyVerifiedEventFacts(previous);
      assert.deepEqual([current.date, current.displayDate, current.time], [next, label, null]);
      assert.deepEqual(verifiedExhibitSchedule(current, date).hours, {});
      assert.deepEqual(applyVerifiedEventFacts(current), current);
      const earlier = Array.from({ length: 30 }, (_, i) => ({ source, date, time: "1:00 PM", id: "earlier-" + i }));
      const other = { ...current, url: "https://example.org/other" };
      assert.deepEqual(capUpcomingEventSources([...earlier, other, current], date), [...earlier, current]);
      const ledger = retireSlugs({}, [previous], [current], date);
      const { redirects } = resolveRetired(ledger, [current], [], date);
      assert.equal(redirects.get(date + "-" + slug), next + "-" + slug);
    }
  }
});

test("duplicate ticket listings with different links count as one venue slot", () => {
  const listing = { source: "Ticketmaster", date: "2027-01-27", time: "7:30 PM" };
  const earlier = Array.from({ length: 199 }, (_, i) => ({
    ...listing, venue: `Venue ${i}`, url: `https://example.com/event/${i}`,
  }));
  const copy = { ...earlier[0], url: "https://example.com/event/duplicate" };
  const later = { ...listing, date: "2027-01-28", venue: "San Jose Improv" };
  assert.deepEqual(capUpcomingEventSources([...earlier, copy, later]), [...earlier, later]);
});

test("timed-entry copies with a shared booking page leave room for later Ticketmaster events", () => {
  const shared = { source: "Ticketmaster", city: "san-jose", date: "2026-11-25", time: "7:30 PM" };
  const earlier = Array.from({ length: 198 }, (_, i) => ({
    ...shared, id: `earlier-${i}`, venue: `Venue ${i}`, url: `https://example.com/event/${i}`,
  }));
  const timedEntry = {
    ...shared, title: "Holiday pop-up", venue: "The Continental Bar",
    url: "https://www.universe.com/events/holiday-pop-up-tickets",
  };
  const slots = ["6:00 PM", "6:15 PM", "6:30 PM"].map((time, i) => ({ ...timedEntry, time, id: `holiday-${i}` }));
  const later = { ...shared, id: "later-show", title: "Standup", venue: "San Jose Improv", date: "2026-12-08" };
  const kept = capUpcomingEventSources([...earlier, ...slots, later]);
  assert.equal(kept.length, 200);
  assert.equal(kept.filter((event) => event.url === timedEntry.url).length, 1);
  assert.equal(kept.at(-1), later);
});

test("the Ticketmaster cap preserves verified shows and Barracuda home games", () => {
  const earlier = Array.from({ length: 200 }, (_, index) => ({
    source: "Ticketmaster", date: "2027-01-29", time: "7:30 PM", venue: `Venue ${index}`,
    url: `https://example.com/event/${index}`,
  }));
  const shows = [
    ["Kawaii Rave", "8:00 PM", "The Ritz", "kawaii-rave-the-ritz-tickets/14409774"],
    ["Godfrey", "7:00 PM", "San Jose Improv", "godfrey-san-jose-improv-tickets/14893773"],
    ["Godfrey", "9:30 PM", "San Jose Improv", "godfrey-san-jose-improv-tickets/14893783"],
  ].map(([title, time, venue, path]) => ({
    title, time, venue, source: "Ticketmaster", date: "2027-01-30", city: "san-jose",
    url: `https://www.ticketweb.com/event/${path}`,
  }));
  shows.push({
    title: "San Jose Barracuda vs. Ontario Reign", time: "6:00 PM", venue: "Tech CU Arena",
    source: "Ticketmaster", date: "2027-01-30", city: "san-jose", category: "sports",
    url: "https://www.ticketmaster.com/san-jose-barracuda-vs-ontario-reign-san-jose-california-01-30-2027/event/1C00650495EEB7B5",
  }, {
    title: "San Jose Barracuda vs. Chicago Wolves", time: "7:00 PM", venue: "Tech CU Arena",
    source: "Ticketmaster", date: "2027-02-05", city: "san-jose", category: "sports",
    url: "https://www.ticketmaster.com/san-jose-barracuda-vs-chicago-wolves-san-jose-california-02-05-2027/event/1C00650495F3B7C6",
  });

  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows]), earlier);
  const verified = shows.map(applyVerifiedEventFacts);
  const changed = [
    { ...shows[2], time: "10:00 PM" },
    { ...shows.at(-1), time: "8:00 PM" },
  ].map(applyVerifiedEventFacts);
  assert.ok(changed.every(event => event.occurrenceEvidence === undefined));
  assert.deepEqual(capUpcomingEventSources([...earlier, ...verified, ...changed]), [...earlier, ...verified]);
});

test("the ticket cap preserves both verified Mojo Brookzz showtimes at San Jose Civic", () => {
  const earlier = Array.from({ length: 200 }, (_, i) => ({
    source: "Ticketmaster", date: "2027-02-04", time: "7:30 PM", venue: `Venue ${i}`,
    url: `https://example.com/event/${i}`,
  }));
  const shows = [["7:00 PM", "1C006553991FB623"], ["9:45 PM", "1C0065677CAD3FF8"]].map(([time, ticketId]) =>
    applyVerifiedEventFacts({
      source: "Ticketmaster", date: "2027-02-05", time, venue: "San Jose Civic",
      url: `https://www.ticketmaster.com/mojo-brookzz-outta-pocket-tour-san-jose-california-02-05-2027/event/${ticketId}`,
    }));
  const changedTime = { ...shows[1], time: "10:00 PM" };
  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows, changedTime]), [...earlier, ...shows]);
  assert.equal(applyVerifiedEventFacts({ ...changedTime, occurrenceEvidence: undefined }).occurrenceEvidence, undefined);
});

test("the Ticketmaster cap keeps the confirmed February 6 Ritz and Improv shows", () => {
  const earlier = Array.from({ length: 200 }, (_, i) => ({
    source: "Ticketmaster", date: "2027-02-05", time: "7:30 PM", venue: `Venue ${i}`,
    url: `https://example.com/event/${i}`,
  }));
  const shows = [
    ["Shrek Rave", "9:00 PM", "The Ritz", "shrek-rave-the-ritz-tickets/15059553"],
    ["Danny Gonzalez & Friends", "7:00 PM", "San Jose Improv", "danny-gonzalez-friends-san-jose-improv-tickets/14294064"],
  ].map(([title, time, venue, path]) => ({
    title, time, venue, source: "Ticketmaster", date: "2027-02-06", city: "san-jose",
    url: `https://www.ticketweb.com/event/${path}`,
  }));
  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows]), earlier);
  const verified = shows.map(applyVerifiedEventFacts);
  assert.deepEqual(capUpcomingEventSources([...earlier, ...verified]), [...earlier, ...verified]);
  assert.match(verified[1].attendanceNote, /Waitlist only when checked November 27/);
});

test("the Ticketmaster cap keeps both separately ticketed Bodyguard shows", () => {
  const earlier = Array.from({ length: 200 }, (_, i) => ({
    source: "Ticketmaster", date: "2027-02-05", time: "7:30 PM", venue: `Venue ${i}`,
    url: `https://example.com/event/${i}`,
  }));
  const shows = [["2:00 PM", "1C00651FC9B56977"], ["7:30 PM", "1C00651FC9BB6997"]]
    .map(([time, ticketId], index) => applyVerifiedEventFacts({
      id: `bodyguard-${index}`, title: "The Bodyguard (Touring)", city: "san-jose",
      category: "arts", source: "Ticketmaster", date: "2027-02-06", time,
      venue: "San Jose Center for the Performing Arts",
      url: `https://www.ticketmaster.com/the-bodyguard-touring-san-jose-california-02-06-2027/event/${ticketId}`,
    }));
  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows]), [...earlier, ...shows]);
  const changed = applyVerifiedEventFacts({ ...shows[0], time: "3:00 PM", occurrenceEvidence: undefined });
  assert.equal(changed.occurrenceEvidence, undefined);
  assert.deepEqual(capUpcomingEventSources([...earlier, changed]), earlier);
});

test("the Ticketmaster cap keeps the three verified February 26 shows", () => {
  const earlier = Array.from({ length: 200 }, (_, index) => ({
    source: "Ticketmaster", date: "2027-02-25", time: "7:30 PM", venue: `Venue ${index}`,
  }));
  const shows = [
    {
      title: "Disney on Ice presents Jump In!", venue: "SAP Center at San Jose", time: "7:00 PM",
      url: "https://www.ticketmaster.com/disney-on-ice-presents-jump-in-san-jose-california-02-26-2027/event/1C006546AFA486F7",
    },
    {
      title: "Brad Williams", venue: "San Jose Improv", time: "7:00 PM",
      url: "https://www.ticketweb.com/event/brad-williams-san-jose-improv-tickets/14939983",
    },
    {
      title: "Daft Punk Night", venue: "The Ritz", time: "9:00 PM",
      url: "https://www.ticketweb.com/event/daft-punk-night-the-ritz-tickets/14451984",
    },
  ].map(show => ({ ...show, source: "Ticketmaster", date: "2027-02-26", city: "san-jose" }));

  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows]), earlier);
  const verified = shows.map(applyVerifiedEventFacts);
  const revisedShow = applyVerifiedEventFacts({ ...shows[2], time: "10:00 PM" });
  assert.equal(revisedShow.occurrenceEvidence, undefined);
  assert.deepEqual(capUpcomingEventSources([...earlier, ...verified, revisedShow]), [...earlier, ...verified]);
});

test("the Ticketmaster cap keeps the separately confirmed February 27 Disney matinee", () => {
  const earlier = Array.from({ length: 200 }, (_, index) => ({
    source: "Ticketmaster", date: "2027-02-26", time: "7:30 PM", venue: `Venue ${index}`,
  }));
  const listing = {
    source: "Ticketmaster", category: "arts", city: "san-jose", date: "2027-02-27", time: "11:00 AM",
    title: "Disney on Ice presents Jump In!", venue: "SAP Center at San Jose",
    url: "https://www.ticketmaster.com/disney-on-ice-presents-jump-in-san-jose-california-02-27-2027/event/1C006546AFAA872C",
  };
  const verified = applyVerifiedEventFacts(listing);
  assert.deepEqual(capUpcomingEventSources([...earlier, listing]), earlier);
  assert.deepEqual(capUpcomingEventSources([...earlier, verified]), [...earlier, verified]);
  const changed = applyVerifiedEventFacts({ ...listing, time: "12:00 PM" });
  assert.equal(changed.occurrenceEvidence, undefined);
  assert.deepEqual(capUpcomingEventSources([...earlier, changed]), earlier);
});

test("Stanford ticket promotions cannot supply a start time for an individual game", () => {
  const event = { date: "2027-02-19", time: null, url: "https://tickets.gostanford.com/p/cardinal-friday" };
  assert.equal(isEventTimeBackfillCandidate(event), false);
  assert.equal(isEventTimeBackfillCandidate({
    ...event,
    url: "https://tickets.gostanford.com/events/baseball-vs-rhode-island-fri-p36ckn/6affa8fc3e1cc40f43713918",
  }), true);
});

test("same-day sports dedup retains both verified events at Maples Pavilion", () => {
  const shared = { category: "sports", source: "City Newsletter", date: "2026-11-22", venue: "Maples Pavilion" };
  const volleyball = {
    ...shared, time: "12:00 PM", title: "Stanford Women's Volleyball vs. Boston College & Cooler Bag Giveaway",
    url: "https://gostanford.com/promotions/womens-volleyball-promotions",
  };
  const wrestling = {
    ...shared, time: "5:00 PM", title: "No. 6 Stanford Wrestling vs. No. 2 Oklahoma State (California Combat Night)",
    url: "https://gostanford.com/news/2026/11/19/card-cowboys-clash-in-maples",
  };
  const verified = [volleyball, wrestling].map(applyVerifiedEventFacts);
  assert.deepEqual(deduplicateSameDaySports([...verified, { ...verified[0], title: "Fan Appreciation Day" }]), verified);
  assert.deepEqual(deduplicateSameDaySports([verified[0], wrestling]), verified.slice(0, 1));
});
