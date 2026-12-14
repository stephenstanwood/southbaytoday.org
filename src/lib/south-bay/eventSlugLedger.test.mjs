import { test } from "node:test";
import assert from "node:assert/strict";

import { isEventPublishable } from "./eventOccurrence.mjs";
import { findSuccessor, liveSlugs, resolveRetired, retireSlugs } from "./eventSlugLedger.mjs";

const TODAY = "2026-09-18";
const ev = (over) => ({
  id: "x",
  title: "Storytime",
  date: "2026-09-25",
  time: "10:00 AM",
  venue: "Main Library",
  city: "san-jose",
  url: `https://example.org/events/${over.id ?? "x"}`,
  source: "Test",
  ...over,
});

test("Sharks links follow the same home game when the calendar switches sources", () => {
  const game = ev({
    id: "league", date: "2027-03-05", time: "7:00 PM", title: "Sharks vs. Avalanche",
    category: "sports", source: "NHL", venue: "SAP Center", url: "https://www.nhl.com/sharks/schedule",
  });
  const ticket = ev({
    id: "seller", date: game.date, time: game.time, title: "San Jose Sharks vs. Colorado Avalanche",
    category: "sports", source: "Ticketmaster", venue: "SAP Center at San Jose",
  });
  const venue = ev({
    ...game, id: "arena", source: "SAP Center", date: "2027-01-01", time: "1:00 PM",
    title: "Sharks vs. Flyers — New Year's Day", url: "https://www.sapcenter.com/events/detail/sharks-vs-kings-30",
  });
  const ledger = retireSlugs({}, [ticket], [game], "2026-12-14");
  const { redirects } = resolveRetired(ledger, [game], [], "2026-12-14");
  assert.equal(redirects.get("2027-03-05-san-jose-sharks-vs-colorado-avalanche"), "2027-03-05-sharks-vs-avalanche");
  assert.equal(findSuccessor(game, new Map([["seller", ticket]])), "seller");
  for (const [record, title] of [[ticket, "San Jose Sharks vs. Philadelphia Flyers"], [game, "Sharks vs. Flyers"]]) {
    const prior = { ...record, title, date: venue.date, time: venue.time };
    assert.equal(findSuccessor(prior, new Map([["arena", venue]])), "arena");
  }
  const archived = { ...venue, title: "Sharks vs Kings — Healthcare Heroes", date: "2026-12-11", time: "7:00 PM" };
  const prior = { ...game, title: "Sharks vs. Kings", date: archived.date };
  assert.equal(findSuccessor(prior, new Map([["december", archived]])), "december");
  for (const change of [
    { date: "2027-03-29" }, { time: "6:00 PM" }, { time: null }, { title: "Sharks vs. Ducks" },
    { venue: "Tech CU Arena" }, { category: "music" }, { city: "campbell" }, { source: "Another seller" },
  ]) {
    assert.equal(findSuccessor(ticket, new Map([["other", { ...game, ...change }]])), null);
  }
  assert.equal(findSuccessor(ticket, new Map([["one", game], ["two", { ...game, id: "other" }]])), null);
  // A shared schedule URL by itself cannot establish the opponent.
  assert.equal(findSuccessor(game, new Map([["other", { ...game, id: "other", title: "Sharks vs. Ducks" }]])), null);
});

test("the arena's October promotions identify only their verified Sharks opponents", () => {
  for (const [date, time, title, team] of [
    ["2026-10-01", "7:00 PM", "Home Opener", "Panthers"],
    ["2026-10-03", "7:00 PM", "Opening Weekend", "Kings"],
    ["2026-10-10", "1:00 PM", "Sharks x PWHL San Jose", "Oilers"],
  ]) {
    const arena = ev({ id: "arena", date, time, title, source: "SAP Center", venue: "SAP Center", category: "sports" });
    const league = ev({ ...arena, id: "league", title: "Sharks vs. " + team, source: "NHL" });
    assert.equal(findSuccessor(league, new Map([["game", arena]])), "game");
    assert.equal(findSuccessor({ ...league, title: "Sharks vs. Ducks" }, new Map([["game", arena]])), null);
    const later = "2027-10-01";
    assert.equal(findSuccessor({ ...league, date: later }, new Map([["game", { ...arena, date: later }]])), null);
  }
});

test("retired Symphony San Jose links follow only their own New Hope performance", () => {
  const slots = [
    ["2027-04-10", "2:30 PM", "c6b8f26e01b25b34", "c63176bf39888596"],
    ["2027-04-10", "7:30 PM", "5b39166bdbececd1", "abf7910e878af9ab"],
    ["2027-04-11", "2:30 PM", "8fcf9af98356f12a", "7a74f9be20656387"],
  ];
  const performances = (column, title, url) => slots.map(slot => {
    const [date, time] = slot;
    return ev({
      id: "sanjosetheaters-" + slot[column], date, time, title, url,
      source: "San Jose Theaters", venue: "Center for the Performing Arts", city: "san-jose",
      occurrenceEvidence: { kind: "first-party-occurrence-page", sourceUrl: url, date, time },
    });
  });
  const live = performances(3, "Star Wars: A New Hope [In Concert]",
    "https://www.symphonysanjose.org/attend/2026-2027-season/concerts/star-wars-a-new-hope/");
  const prior = performances(2, "Star Wars: A New Hope [In Concert] – Symphony San Jose",
    "https://www.sanjose.org/theaters/events/star-wars-new-hope-concert-symphony-san-jose");
  const ledger = retireSlugs({}, prior, live, "2026-12-14");
  const { redirects } = resolveRetired(ledger, live, [], "2026-12-14");
  const sat = "2027-04-10-star-wars-a-new-hope-in-concert";
  const sun = "2027-04-11-star-wars-a-new-hope-in-concert";
  assert.equal(redirects.get(sat + "-symphony-san-jose"), sat);
  assert.equal(redirects.get(sat + "-symphony-san-jose-2"), sat + "-2");
  assert.equal(redirects.get(sun + "-symphony-san-jose"), sun);
  const { orphans } = resolveRetired(ledger, [live[0], live[2]], [], "2026-12-14");
  assert.deepEqual(orphans.map(row => row.slug), [sat + "-symphony-san-jose-2"]);
});

test("shortened San Jose theater titles retain the matching performance, regardless of billing or slug order", () => {
  const performances = ["1:00 PM", "6:30 PM"].map((time, i) => ev({
    id: "stage-" + i, title: "Mrs. Doubtfire", date: "2027-02-21", time,
    venue: "Center for the Performing Arts", source: "San Jose Theaters",
    url: "https://www.sanjose.org/theaters/events/mrs-doubtfire",
  }));
  // The original ticket seller listed Sunday's evening performance first.
  const old = performances.map(({ date, time }, i) => ev({
    id: "tm-" + (1 - i), title: "Mrs. Doubtfire (Touring)", date, time,
    venue: "San Jose Center for the Performing Arts", source: "Ticketmaster",
  }));
  const live = liveSlugs(performances, [], TODAY);
  const base = "2027-02-21-mrs-doubtfire";
  const ledger = retireSlugs({}, old, performances, TODAY);
  const { redirects } = resolveRetired(ledger, performances, [], TODAY);
  assert.equal(redirects.get(base + "-touring"), base + "-2");
  assert.equal(redirects.get(base + "-touring-2"), base);
  assert.equal(findSuccessor({ ...old[0], source: "City Newsletter", title: "Mrs. Doubtfire at Broadway San Jose" }, live), base);
  assert.equal(findSuccessor(old[1], liveSlugs([performances[0]], [], TODAY)), null);
  assert.equal(findSuccessor({ ...old[1], venue: "California Theatre" }, live), null);
  assert.equal(findSuccessor({ ...old[1], city: "campbell" }, live), null);
  assert.equal(findSuccessor({ ...old[1], time: undefined }, live), null);
});

test("the Symphony San Jose presenter suffix can disappear without retiring the performance", () => {
  for (const [title, billing] of [["The Sleeping Beauty", "New Ballet & Symphony San Jose"], ["Ode to Joy", "Symphony San Jose"]]) {
    const show = ev({ id: "current", title, source: "San Jose Theaters", venue: "California Theatre", time: "2:00 PM" });
    const prior = { ...show, id: "prior", title: title + " – " + billing, url: "https://www.sanjose.org/theaters/events/prior" };
    assert.equal(findSuccessor(prior, new Map([["live", show]])), "live");
    assert.equal(findSuccessor(prior, new Map([["later", { ...show, time: "7:00 PM" }]])), null);
    assert.equal(findSuccessor(prior, new Map([["one", show], ["two", { ...show, id: "other" }]])), null);
  }
});

test("the phantom December 10 tea URL redirects to the organizer's December 5 occurrence", () => {
  const old = ev({
    id: "historysj-f6db24f857516c7b", title: "History Park Heritage Holiday Tea",
    date: "2026-12-10", time: "11:00 AM", venue: "History Park",
    url: "https://fareharbor.com/embeds/book/historysanjose/items/314593/calendar/2024/12/?full-items=yes",
  });
  const live = { ...old, id: "a18ccd8100ff", date: "2026-12-05", url: "https://historysanjose.org/programs-events/" };
  const ledger = retireSlugs({ entries: [] }, [old], [live], "2026-10-15");
  const { redirects, orphans } = resolveRetired(ledger, [live], [], "2026-10-15");
  assert.equal(redirects.get("2026-12-10-history-park-heritage-holiday-tea"), "2026-12-05-history-park-heritage-holiday-tea");
  assert.equal(orphans.length, 0);
});

test("Montalvo's old World on a String listing redirects to the same box office performance", () => {
  const old = ev({
    id: "inbound-2fc2f72296d27e45", title: "Jazz at Lincoln Center Presents: World on a String",
    date: "2027-01-27", time: "7:30 PM", city: "saratoga", venue: "Montalvo Arts Center",
    url: "https://my.montalvoarts.org/3115/3160?promo=",
  });
  const live = ev({
    ...old,
    id: "montalvo-2376846eb323a302",
    title: "World on a String",
    venue: "Carriage House Theatre, Montalvo Arts Center",
    url: "https://my.montalvoarts.org/3115/3160",
  });
  const ledger = retireSlugs({ entries: [] }, [old], [live], "2026-12-04");
  const { redirects, orphans } = resolveRetired(ledger, [live], [], "2026-12-04");
  assert.equal(redirects.get("2027-01-27-jazz-at-lincoln-center-presents-world-on-a-string"),
    "2027-01-27-world-on-a-string");
  assert.equal(orphans.length, 0);
});

test("an older timed archive link survives the current publication check as a notice", () => {
  const event = ev({ date: "2026-09-17", source: "Palo Alto Players", title: "Fall Play" });
  assert.equal(isEventPublishable(event), false);
  assert.equal(liveSlugs([], [event], TODAY).size, 0);
  const { orphans } = resolveRetired({ entries: [] }, [], [event], TODAY);
  assert.equal(orphans[0]?.slug, "2026-09-17-fall-play");
  assert.equal(orphans[0]?.event.time, undefined);
});

test("a retired TBA game cannot keep advertising the extractor's invented kickoff", () => {
  const game = ev({
    id: "inbound-smu", title: "Stanford Football vs. SMU", date: "2026-11-28",
    time: "7:00 PM", endTime: "10:00 PM", venue: "Stanford Stadium",
    description: "Kickoff time is still to be determined.",
  });
  const next = retireSlugs({ entries: [] }, [game], [], "2026-10-24");
  assert.equal(next.count, 1, "retain the old URL without fabricating a kickoff");
  assert.equal(next.entries[0].event.time, undefined);
  assert.equal(next.entries[0].event.endTime, undefined);
  const oldLedger = { entries: [{ ...next.entries[0], event: game }] };
  const { orphans } = resolveRetired(oldLedger, [], [], "2026-10-24");
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].event.time, undefined, "sanitize an already committed retired snapshot too");
  assert.equal(orphans[0].event.endTime, undefined);
  assert.equal(oldLedger.entries[0].event.time, "7:00 PM", "do not mutate the input ledger");
});

test("Santana Row’s Thanksgiving dining guide retires without restaurant-specific hours", () => {
  const guide = ev({
    id: "6e4bf7d9e134", title: "Thanksgiving on the Row", date: "2026-11-26",
    time: "10:30 AM", endTime: "8:00 PM", venue: "Santana Row", source: "Santana Row",
    url: "https://santanarow.com/event/thanksgiving-on-the-row/",
  });
  assert.equal(isEventPublishable(guide), false);
  assert.equal(isEventPublishable({ ...guide, date: "2027-11-25" }), true);
  assert.equal(isEventPublishable({ ...guide, url: "https://santanarow.com/event/another-event/" }), true);

  const ledger = retireSlugs({ entries: [] }, [guide], [], "2026-11-23");
  const { orphans } = resolveRetired(ledger, [], [], "2026-11-23");
  assert.equal(orphans.length, 1);
  const [{ slug, event }] = orphans;
  assert.equal(slug, "2026-11-26-thanksgiving-on-the-row");
  assert.equal(event.url, guide.url);
  assert.equal(event.time, undefined);
  assert.equal(event.endTime, undefined);
  assert.match(event.description, /Hours and reservations vary by restaurant/);
});

test("Santana Row’s New Year’s Eve guide retires without a shared schedule", () => {
  const guide = ev({
    title: "New Year's Eve on the Row", date: "2026-12-31",
    time: "12:00 AM", endTime: "11:30 AM", venue: "Santana Row", source: "Santana Row",
    url: "https://santanarow.com/event/new-years-eve-on-the-row/",
  });
  assert.equal(isEventPublishable(guide), false);
  assert.equal(isEventPublishable({ ...guide, url: "https://santanarow.com/event/a-restaurant-party/" }), true);

  const ledger = retireSlugs({ entries: [] }, [guide], [], "2026-12-08");
  const { orphans } = resolveRetired(ledger, [], [], "2026-12-08");
  assert.equal(orphans.length, 1);
  const { slug, event } = orphans[0];
  assert.equal(slug, "2026-12-31-new-year-s-eve-on-the-row");
  assert.equal(event.url, guide.url);
  assert.equal(event.time, undefined);
  assert.equal(event.endTime, undefined);
  assert.match(event.description, /separate dinners and parties/);
});

test("Santana Row’s Black Friday guide retires without Hoka’s store hours", () => {
  const guide = ev({
    title: "On Your Mark, Get Set, Shop Black Friday", date: "2026-11-27",
    time: "7:00 AM", endTime: "10:00 PM", venue: "Santana Row", source: "Santana Row",
    url: "https://santanarow.com/event/on-your-mark-get-set-shop-black-friday/",
  });
  assert.equal(isEventPublishable(guide), false);
  assert.equal(isEventPublishable({ ...guide, date: "2027-11-26" }), true);
  assert.equal(isEventPublishable({ ...guide, url: "https://santanarow.com/event/a-store-event/" }), true);

  const ledger = retireSlugs({ entries: [] }, [guide], [], "2026-11-23");
  const { orphans: [retired] } = resolveRetired(ledger, [], [], "2026-11-23");
  assert.equal(retired.slug, "2026-11-27-on-your-mark-get-set-shop-black-friday");
  assert.equal(retired.event.url, guide.url);
  assert.equal(retired.event.time, undefined);
  assert.equal(retired.event.endTime, undefined);
  assert.match(retired.event.description, /Hours and terms vary by store/);
});

test("retired museum event pages cannot publish newsletter wrappers or an unconfirmed demonstration time", () => {
  const demo = ev({
    title: "Robotics Demonstration with Team Quixilver", date: "2026-12-13",
    venue: "Children's Discovery Museum of San Jose", time: "10:00 AM",
    url: "https://secure2.convio.net/cdm/site/R?i=newsletter-link",
    description: "The newsletter gives no start time.", blurb: "Watch a Sunday morning demonstration.",
  });
  const ledger = retireSlugs({ entries: [] }, [demo], [], "2026-11-19");
  assert.equal(ledger.entries[0].event.url, undefined);
  const oldLedger = { entries: [{ ...ledger.entries[0], event: demo }] };
  const { orphans } = resolveRetired(oldLedger, [], [], "2026-11-19");
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].event.url, null);
  assert.equal(orphans[0].event.time, null);
  assert.equal(orphans[0].event.blurb, null);
  assert.match(orphans[0].event.attendanceNote, /time is unconfirmed/i);
});

test("retireSlugs records a future slug that the new run stopped publishing", () => {
  const gone = ev({ id: "a", title: "44th Annual Art & Wine Festival" });
  const kept = ev({ id: "b", title: "Book Club" });
  const ledger = retireSlugs({ entries: [] }, [gone, kept], [kept], TODAY, "2026-09-18T10:00:00.000Z");
  assert.equal(ledger.count, 1);
  assert.equal(ledger.entries[0].slug, "2026-09-25-44th-annual-art-and-wine-festival");
  assert.equal(ledger.entries[0].retiredAt, "2026-09-18T10:00:00.000Z");
  assert.equal(ledger.entries[0].event.title, gone.title);
  assert.equal(ledger.entries[0].event.time, "10:00 AM");
});

test("retireSlugs ignores past and untimed records, drops slugs that come back, and expires old ones", () => {
  const past = ev({ id: "p", title: "Yesterday", date: "2026-09-17" });
  const untimed = ev({ id: "u", title: "Exhibit", time: null });
  const back = ev({ id: "r", title: "Returning Event" });
  const stale = ev({ id: "s", title: "Long Ago", date: "2026-06-01" });
  const ledger = {
    entries: [
      { slug: "2026-09-25-returning-event", retiredAt: "2026-09-10T00:00:00.000Z", event: back },
      { slug: "2026-06-01-long-ago", retiredAt: "2026-06-02T00:00:00.000Z", event: stale },
    ],
  };
  const next = retireSlugs(ledger, [past, untimed], [back], TODAY);
  assert.deepEqual(next.entries, []);
});

test("retireSlugs keeps the original retiredAt for entries already in the ledger", () => {
  const gone = ev({ id: "a", title: "Gone" });
  const first = retireSlugs({ entries: [] }, [gone], [], TODAY, "2026-09-10T00:00:00.000Z");
  const second = retireSlugs(first, [], [], TODAY, "2026-09-18T00:00:00.000Z");
  assert.equal(second.entries[0].retiredAt, "2026-09-10T00:00:00.000Z");
});

test("findSuccessor matches by id, then source URL, then title similarity with an agreeing place", () => {
  const live = liveSlugs(
    [
      ev({ id: "same-id", title: "Cla Presents: Tessa Hulls" }),
      ev({ id: "n2", title: "Santa Clara Art & Wine Festival", url: "https://santaclaraca.gov/art-wine", venue: null, city: "santa-clara" }),
      ev({ id: "n3", title: "Storytime", venue: "Rose Garden Branch" }),
      ev({ id: "n4", title: "Storytime", venue: "Main Library", city: "sunnyvale" }),
    ],
    [],
    TODAY,
  );
  assert.equal(
    findSuccessor(ev({ id: "same-id", title: "Cla Presents: Tessa Hull" }), live),
    "2026-09-25-cla-presents-tessa-hulls",
  );
  assert.equal(
    findSuccessor(ev({ id: "other", title: "Wine Fest", url: "https://www.santaclaraca.gov/art-wine/" }), live),
    "2026-09-25-santa-clara-art-and-wine-festival",
  );
  assert.equal(
    findSuccessor(ev({ id: "inbound-1", title: "44th Annual Santa Clara Art & Wine Festival", url: "https://santaclaraartandwine.com", venue: null, city: "santa-clara" }), live),
    "2026-09-25-santa-clara-art-and-wine-festival",
  );
  // Same title, different branch / different city: not the same event.
  assert.equal(findSuccessor(ev({ id: "z", title: "Storytime", venue: "Cambrian Branch" }), live), null);
  assert.equal(findSuccessor(ev({ id: "z", title: "Storytime", venue: null, city: "campbell" }), live), null);
  // Different date never matches, even on id.
  assert.equal(findSuccessor(ev({ id: "same-id", date: "2026-09-26" }), live), null);
});

test("resolveRetired splits redirects from orphans and skips slugs that are live again", () => {
  const live = ev({ id: "keep", title: "Live Event" });
  const renamed = ev({ id: "keep", title: "Live Evnt" });
  const dropped = ev({ id: "gone", title: "Dropped Event" });
  const ledger = {
    entries: [
      { slug: "2026-09-25-live-evnt", retiredAt: "2026-09-17T00:00:00.000Z", event: renamed },
      { slug: "2026-09-25-dropped-event", retiredAt: "2026-09-17T00:00:00.000Z", event: dropped },
      { slug: "2026-09-25-live-event", retiredAt: "2026-09-17T00:00:00.000Z", event: live },
    ],
  };
  const { redirects, orphans } = resolveRetired(ledger, [live], [], TODAY);
  assert.deepEqual([...redirects], [["2026-09-25-live-evnt", "2026-09-25-live-event"]]);
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].slug, "2026-09-25-dropped-event");
});

test("yesterday in the current snapshot stays live while the archive awaits refresh", () => {
  const yesterday = ev({ id: "yesterday", date: "2026-09-17" });
  const renamed = { ...yesterday, title: "Storytme" };
  const ledger = { entries: [
    { slug: "2026-09-17-storytime", event: yesterday },
    { slug: "2026-09-17-storytme", event: renamed },
  ] };
  const { redirects, orphans } = resolveRetired(ledger, [yesterday], [], TODAY);
  assert.deepEqual(orphans, []);
  assert.deepEqual([...redirects], [["2026-09-17-storytme", "2026-09-17-storytime"]]);
});

test("verified garage-sale date correction redirects the old date without relaxing recurring-event matching", () => {
  const wrongDate = ev({
    id: "inbound-13d9d066cbdfa615", title: "Annual Citywide Garage Sale",
    date: "2026-10-04", city: "campbell", venue: null,
    url: "http://www.campbellca.gov/597/Community-Garage-Sale",
  });
  const corrected = { ...wrongDate, date: "2026-10-03", url: wrongDate.url.replace("http:", "https:") };
  const slug = "2026-10-04-annual-citywide-garage-sale";
  const ledger = { entries: [{ slug, event: wrongDate }] };
  const { redirects, orphans } = resolveRetired(ledger, [corrected], [], "2026-10-04");
  assert.deepEqual([...redirects], [[slug, "2026-10-03-annual-citywide-garage-sale"]]);
  assert.deepEqual(orphans, []);
  // If the successor is unavailable, the old URL still shows the verified date.
  assert.equal(resolveRetired(ledger, [], [], "2026-10-04").orphans[0].event.date, "2026-10-03");
  // An unrelated event with a reused ID still cannot cross dates.
  const unrelated = ev({ id: "recurring", date: "2026-10-03" });
  assert.equal(findSuccessor({ ...unrelated, date: "2026-10-04" }, liveSlugs([unrelated], [], "2026-10-04")), null);
});

test("the book club's old dated URL redirects to its verified December occurrence", () => {
  const old = ev({ id: "9038118f4459", title: "Middle Grade Book Club: The Wish Ring Cipher",
    date: "2026-11-29", city: "los-altos", venue: "Linden Tree Books",
    url: "https://www.lindentreebooks.com/events-calendar/", time: "4:00 PM" });
  const current = { ...old, date: "2026-12-06" };
  const oldSlug = "2026-11-29-middle-grade-book-club-the-wish-ring-cipher";
  const { redirects, orphans } = resolveRetired({ entries: [{ slug: oldSlug, event: old }] },
    [current], [], "2026-10-28");
  assert.equal(redirects.get(oldSlug), "2026-12-06-middle-grade-book-club-the-wish-ring-cipher");
  assert.deepEqual(orphans, []);
});

test("a rolling run's passed night is retired and 301s to the same record's later date", () => {
  // Palo Alto Players lists a production as "today" for its whole run.
  const show = { id: "pap-1", title: "A Gentleman's Guide to Love and Murder", venue: "Lucie Stern Theatre", city: "palo-alto", time: "7:30 PM" };
  const yesterday = ev({ ...show, date: "2026-09-17" });
  const today = ev({ ...show, date: TODAY });
  const ledger = retireSlugs({ entries: [] }, [yesterday], [today], TODAY, "2026-09-18T03:00:00.000Z");
  assert.equal(ledger.count, 1);
  assert.equal(ledger.entries[0].slug, "2026-09-17-a-gentleman-s-guide-to-love-and-murder");
  assert.equal(ledger.entries[0].rolled, true);

  const { redirects, orphans } = resolveRetired(ledger, [today], [], TODAY);
  assert.equal(redirects.get("2026-09-17-a-gentleman-s-guide-to-love-and-murder"), "2026-09-18-a-gentleman-s-guide-to-love-and-murder");
  assert.equal(orphans.length, 0);

  // After the run ends, the archived closing night still catches it.
  const closing = ev({ ...show, date: "2026-09-27" });
  const later = resolveRetired(ledger, [], [closing], "2026-10-09");
  assert.equal(later.redirects.get("2026-09-17-a-gentleman-s-guide-to-love-and-murder"), "2026-09-27-a-gentleman-s-guide-to-love-and-murder");
});

test("a series that lists several sessions under one id is not treated as rolling", () => {
  const series = { id: "meetup-1", title: "Coffee and Conversation", time: "9:00 AM" };
  const past = ev({ ...series, date: "2026-09-17" });
  const next = ev({ ...series, date: "2026-09-24" });
  const ledger = retireSlugs({ entries: [] }, [past, next], [next], TODAY);
  assert.deepEqual(ledger.entries, []);

  // A retired session the rolling rule didn't record never jumps to next week.
  const entry = { slug: "2026-09-17-coffee-and-conversation", retiredAt: "2026-09-17T20:00:00.000Z", event: past };
  const { redirects, orphans } = resolveRetired({ entries: [entry] }, [next], [], TODAY);
  assert.equal(redirects.size, 0);
  assert.equal(orphans.length, 1);
});

test("a verified timed-entry listing only retires when its date leaves the feed", () => {
  const slot = ev({ title: "Holiday pop-up", time: "6:00 PM" });
  const timedEntry = { ...slot, time: null, timedEntry: true };
  const initial = retireSlugs({ entries: [] }, [slot], [timedEntry], TODAY);
  assert.equal(initial.count, 0);
  const removed = retireSlugs(initial, [timedEntry], [], TODAY);
  assert.deepEqual(removed.entries.map(e => e.slug), ["2026-09-25-holiday-pop-up"]);
});
