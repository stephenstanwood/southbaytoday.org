import assert from "node:assert/strict";
import test from "node:test";
import { maintainEventArchive } from "../lib/event-archive.mjs";

const now = new Date("2026-12-14T04:50:50Z"); // Dec 13, 8:50 PM Pacific
const matinee = {
  id: "tm-matinee", date: "2026-12-13", city: "san-jose", venue: "San Jose Improv",
  title: "Nasser Al-Rayess", source: "Ticketmaster", time: "3:00 PM",
  url: "https://www.ticketweb.com/event/special-taping-nasser-al-rayess-san-jose-improv-tickets/15005133",
  audienceAge: "adult", attendanceNote: "Ages 21+. Valid ID required. Two-item minimum purchase per person.",
};
const copy = {
  id: "inbound-taping", date: matinee.date, city: matinee.city, venue: matinee.venue,
  title: "Special Taping: Nasser Al-Rayess", source: "City Newsletter", time: "3pm",
  url: "https://improv.com/sanjose/event/%2aspecial+taping%2a+nasser+al-rayess/15005143/",
  audienceAge: "all",
};

test("a sparse newsletter cannot bring back an archived show without its entry terms", () => {
  const evening = { ...matinee, id: "tm-evening", time: "7:00 PM", url: matinee.url.replace("15005133", "15005143") };
  const result = maintainEventArchive({
    archiveEvents: [matinee], previousEvents: [evening], currentEvents: [copy], now,
  });
  assert.deepEqual(result.currentEvents, []);
  assert.deepEqual(result.events, [evening, matinee]);
  assert.deepEqual(maintainEventArchive({ archiveEvents: result.events, currentEvents: [copy], now }).currentEvents, []);
});

test("the game leaving the ticket feed on this refresh already covers the newsletter slot", () => {
  const game = {
    id: "tm-game", date: matinee.date, time: "1:25 PM", city: "santa-clara", venue: "Levi's Stadium",
    title: "San Francisco 49ers vs. Los Angeles Rams", source: "Ticketmaster",
    url: "https://levisstadium.com/event/rams-vs-49ers-week-14-2026/",
  };
  const duplicate = { ...game, id: "inbound-game", source: "City Newsletter" };
  const result = maintainEventArchive({ previousEvents: [game], currentEvents: [duplicate], now });
  assert.deepEqual(result.events, [game]);
  assert.deepEqual(result.currentEvents, []);
});

test("a second title for the same TicketWeb performance stays out of the archive across refreshes", () => {
  const ticket = {
    ...matinee, id: "tm-open-mic", date: "2026-11-11", time: "7:30 PM", title: "Open Mic",
    url: "https://www.ticketweb.com/event/open-mic-at-the-san-san-jose-improv-tickets/14054294",
    attendanceNote: "Ages 18+. Two-item minimum purchase per person.",
  };
  const alias = { ...ticket, id: "newsletter", source: "City Newsletter", title: "Open Mic Night",
    url: ticket.url + "?pl=sanjoseimprov&REFID=sanjoseWP" };
  const different = { ...alias, id: "other", url: ticket.url.replace("14054294", "14054334") };
  const input = { archiveEvents: [ticket], previousEvents: [alias, different], now };
  const first = maintainEventArchive(input);
  assert.deepEqual(first.events.map(e => e.id), ["other", "tm-open-mic"]);
  assert.equal(first.agingCount, 1);
  assert.deepEqual(maintainEventArchive({ archiveEvents: [ticket, alias, different], now }).events, first.events);
});

test("only a matching, started, publishable ticket can displace a newsletter copy", () => {
  const others = [
    { ...copy, time: "7:00 PM" }, { ...copy, date: "2026-12-14" },
    { ...copy, city: "campbell" }, { ...copy, venue: "The Ritz" },
    { ...copy, title: "Another show" }, { ...copy, source: "Venue" },
    { ...copy, time: "1pm, 3pm" }, { ...copy, time: null }, { ...copy, timedEntry: true },
  ];
  assert.deepEqual(maintainEventArchive({ archiveEvents: [matinee], currentEvents: others, now }).currentEvents, others);
  for (const change of [{ source: "City Newsletter" }, { status: "cancelled" }, { url: null }, { ongoing: true }]) {
    const result = maintainEventArchive({ archiveEvents: [{ ...matinee, ...change }], currentEvents: [copy], now });
    assert.deepEqual(result.currentEvents, [copy]);
  }
  const before = new Date("2026-12-13T22:59:00Z");
  assert.deepEqual(maintainEventArchive({ previousEvents: [matinee], currentEvents: [copy], now: before }).currentEvents, [copy]);
});
