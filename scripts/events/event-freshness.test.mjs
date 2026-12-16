import assert from "node:assert/strict";
import test from "node:test";
import { updateFirstSeenCache } from "../../src/lib/south-bay/eventFreshness.mjs";

const now = new Date("2026-12-16T09:30:42.331Z");
const original = {
  id: "64b95cd99ac5", title: "Greg Ito: To Give and Take", source: "ICA San José",
  url: "https://www.icasanjose.org/current-exhibitions/gregito-togiveandtake/",
  city: "san-jose", venue: "ICA San José", ongoing: true,
  startDate: "2026-09-18", endDate: "2027-02-21", date: "2026-10-14",
  firstSeenAt: "2026-10-15T03:49:31.059Z",
};
const yesterday = { ...original, id: "df27f1729db6", date: "2026-12-17", firstSeenAt: "2026-12-15T10:04:38.459Z" };
const current = { ...yesterday, id: "3d6bd9408902", firstSeenAt: undefined };

test("a rotating exhibit ID keeps its first publication across daily refreshes and gaps", () => {
  for (const cached of [{}, { [current.id]: now.toISOString() }]) {
    const cache = { byId: { [yesterday.id]: yesterday.firstSeenAt, ...cached } };
    const listing = { ...current };
    const stats = updateFirstSeenCache([listing], cache, [yesterday, original], now);
    assert.equal(stats.fresh, 0);
    assert.equal(listing.firstSeenAt, original.firstSeenAt);
    assert.equal(cache.byId[listing.id], original.firstSeenAt);
    const next = { ...current, id: "next", date: "2026-12-18" };
    updateFirstSeenCache([next], cache, [listing], now);
    assert.equal(next.firstSeenAt, original.firstSeenAt);
    updateFirstSeenCache([next], cache, [yesterday], now);
    assert.equal(next.firstSeenAt, original.firstSeenAt);
  }
});

test("distinct runs, timed sessions and incomplete evidence cannot inherit a timestamp", () => {
  const changes = [
    { ongoing: false }, { time: "5:00 PM" }, { timedEntry: true }, { endTime: "9:00 PM" },
    { title: "Opening reception" }, { url: null }, { url: original.url + "other" },
    { venue: "Another gallery" }, { source: "Another source" }, { city: "campbell" },
    { startDate: "2026-10-01" }, { endDate: "2027-01-01" }, { startDate: null },
    { endDate: null }, { date: "2027-02-22" },
  ];
  for (const change of changes) {
    const listing = { ...current, ...change };
    const cache = { byId: { [original.id]: original.firstSeenAt } };
    const stats = updateFirstSeenCache([listing], cache, [original], now);
    assert.equal(stats.fresh, 1, JSON.stringify(change));
    assert.equal(listing.firstSeenAt, now.toISOString());
  }
  const listing = { ...current };
  updateFirstSeenCache([listing], { byId: {} }, [
    { ...original, firstSeenAt: "bad" }, { ...original, firstSeenAt: "2027-01-01T00:00:00Z" },
    { ...original, time: "5:00 PM" },
  ], now);
  assert.equal(listing.firstSeenAt, "2026-12-09T09:30:42.331Z");
});

const show = {
  id: "sanjosetheaters-6ebc33d5e8604db7", title: "The ABBA Concert Experience",
  source: "San Jose Theaters", city: "san-jose", venue: "Montgomery Theater",
  date: "2027-05-23", time: "3:00 PM", firstSeenAt: "2026-12-15T21:17:57.662Z",
  url: "https://www.sanjose.org/theaters/events/abba-concert-experience",
};

function firstSeenAfterChange(past, changes) {
  const event = { ...past, firstSeenAt: undefined, id: "new", ...changes };
  const cache = { byId: { [past.id]: past.firstSeenAt } };
  const stats = updateFirstSeenCache([event], cache, [past], now);
  assert.equal(cache.byId[event.id], event.firstSeenAt);
  assert.equal(stats.fresh, Number(event.firstSeenAt === now.toISOString()));
  return event.firstSeenAt;
}

test("replacement links and new campus feed IDs keep the original first sighting", () => {
  assert.equal(firstSeenAfterChange(show, { url: show.url + "-0" }), show.firstSeenAt);
  const campus = {
    ...show, source: "Santa Clara University", city: "santa-clara", venue: "Mission Santa Clara",
    title: "A Chanticleer Christmas", date: "2026-12-23", time: "4:00 PM", url: "https://www.chanticleer.org/concert",
  };
  assert.equal(firstSeenAfterChange(campus, {}), campus.firstSeenAt);
  assert.equal(firstSeenAfterChange(campus, { url: campus.url + "-other" }), now.toISOString());
  for (const change of [
    { time: "7:00 PM" }, { time: null }, { time: "TBD" }, { date: "2027-05-24" }, { url: null },
    { venue: "California Theatre" }, { city: "campbell" }, { title: "Opening act" },
    { ongoing: true }, { timedEntry: true }, { virtual: true }, { source: null },
  ]) {
    assert.equal(firstSeenAfterChange(show, change), now.toISOString(), JSON.stringify(change));
  }
});

test("the city and Heritage Theatre share a first sighting only for the same Campbell performance", () => {
  const city = {
    id: "campbell-8eaf1b15a431ae8c", title: "World Ballet Company: The Nutcracker",
    date: "2026-12-16", time: "7:00 PM", venue: "Heritage Theatre", city: "campbell",
    source: "City of Campbell", url: "https://www.campbellca.gov/Calendar.aspx?EID=3974",
    firstSeenAt: "2026-09-02T02:19:46.191Z",
  };
  const theatre = {
    ...city, source: "Heritage Theatre", id: "heritage-51e7fade9187c393",
    url: "https://www.heritagetheatre.org/events/world-ballet-company-the-nutcracker",
  };
  for (const [past, next] of [[city, theatre], [theatre, city]]) {
    const cache = { byId: { [next.id]: "2026-12-03T08:14:41.327Z" } };
    const event = { ...next, firstSeenAt: undefined };
    updateFirstSeenCache([event], cache, [past], now);
    assert.equal(event.firstSeenAt, city.firstSeenAt);
    assert.equal(cache.byId[event.id], city.firstSeenAt);
  }
  for (const change of [
    { title: "A different ballet" }, { time: "2:00 PM" }, { date: "2026-12-17" },
    { source: "Another presenter" }, { venue: "Another theatre" }, { city: "san-jose" },
  ]) {
    assert.equal(firstSeenAfterChange(city, { ...theatre, ...change }), now.toISOString());
  }
});

test("matinees and evening shows retain separate dates through billing and ticket seller changes", () => {
  const matinee = {
    ...show, source: "Ticketmaster", venue: "San Jose Center for the Performing Arts",
    title: "Mrs. Doubtfire (Touring)", date: "2027-02-20", time: "2:00 PM", firstSeenAt: "2026-12-04T10:00:00Z",
  };
  const evening = { ...matinee, id: "evening", time: "7:30 PM", firstSeenAt: "2026-12-05T10:00:00Z" };
  const next = [matinee, evening].map(e => ({
    ...e, title: "Mrs. Doubtfire", source: "San Jose Theaters", venue: "Center for the Performing Arts",
    url: "https://www.sanjose.org/theaters/events/mrs-doubtfire", id: "new-" + e.id, firstSeenAt: undefined,
  }));
  const cache = { byId: { [next[0].id]: now.toISOString() } };
  const stats = updateFirstSeenCache(next, cache, [evening, matinee], now);
  assert.equal(stats.fresh, 0);
  assert.deepEqual(next.map(e => e.firstSeenAt), [matinee.firstSeenAt, evening.firstSeenAt]);
  assert.equal(firstSeenAfterChange(show, { title: show.title + " (Touring)" }), now.toISOString());
});

test("a game keeps its date across sellers without matching unrelated games on a shared schedule", () => {
  const sharks = {
    ...show, source: "NHL", venue: "SAP Center", category: "sports", title: "Sharks vs. Avalanche",
    url: "https://www.nhl.com/sharks/schedule", date: "2027-03-05", time: "7:00 PM",
  };
  const tickets = {
    source: "Ticketmaster", venue: "SAP Center at San Jose", title: "San Jose Sharks vs. Colorado Avalanche",
    url: "https://www.ticketmaster.com/sharks-avalanche",
  };
  assert.equal(firstSeenAfterChange(sharks, tickets), sharks.firstSeenAt);
  assert.equal(firstSeenAfterChange(sharks, { title: "Sharks vs. Stars" }), now.toISOString());
  const game = {
    ...sharks, city: "palo-alto", source: "City Newsletter", venue: "Maples Pavilion",
    title: "Stanford Men's Basketball vs. San Jose State", url: "https://tickets.gostanford.com/events/mens-basketball-vs-san-jose-state-4od63v",
  };
  const promotion = { title: "Stanford Holiday Toy Drive Game vs. San Jose State" };
  assert.equal(firstSeenAfterChange(game, promotion), game.firstSeenAt);
  assert.equal(firstSeenAfterChange({ ...game, url: "https://gostanford.com/promotions/" }, promotion), now.toISOString());
});
