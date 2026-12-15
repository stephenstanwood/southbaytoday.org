import test from "node:test";
import assert from "node:assert/strict";
import { capUpcomingEventSources, cleanTitle, fetchTicketmasterEvents, mapTicketmasterEvent } from "../generate-events.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { resolveEventBlurbs } from "../../src/lib/south-bay/eventBlurbs.mjs";

// Minimal public Discovery fields from the reviewed San Jose Improv shows.
const source = {
  id: "reviewed-comedy-show",
  name: "Mark Normand",
  dates: { start: { localDate: "2026-11-07", localTime: "19:00:00" }, status: { code: "onsale" } },
  url: "https://www.ticketweb.com/event/mark-normand-san-jose-improv-tickets/14742663",
  _embedded: { venues: [{ name: "San Jose Improv", city: { name: "San Jose" }, address: { line1: "62 S Second St" } }] },
  priceRanges: [{ min: 0, max: 0 }],
  info: "There is a ticket delivery delay in place until two days prior to the event. Tickets will not be emailed until then. Tickets are only available online until the delivery delay is lifted. DO NOT PURCHASE TICKETS FROM ANYONE OR ANY OTHER SITE OTHER THAN IMPROV.COM. EVENT INFO: There is a two-item minimum purchase requirement in the showroom for all guests.",
  pleaseNote: "This event is 21 and over. • ALL SALES ARE FINAL, unless the event is canceled. • Mandatory two-item minimum purchase per person in the showroom. • No photography during the show.",
};

test("both Max Amini shows retain the Civic's west-side address and their own verified ticket times", () => {
  const venue = { name: "San Jose Civic", city: { name: "San Jose" }, address: { line1: "135 San Carlos St." } };
  const rows = [
    ["G5vYZ_b33D_-9", "18:00:00", "1C00658492ED9857"],
    ["G5vYZ_bUHuQ9L", "21:00:00", "1C00658DBC35A5DF"],
  ].map(([id, localTime, ticket]) => ({
    id, name: "Max Amini Live in San Jose!",
    dates: { start: { localDate: "2027-02-26", localTime } },
    url: "https://www.ticketmaster.com/max-amini-live-in-san-jose-san-jose-california-02-26-2027/event/" + ticket,
    _embedded: { venues: [venue] },
  }));
  const raw = rows.map(mapTicketmasterEvent);
  const shows = raw.map(applyVerifiedEventFacts);
  assert.deepEqual(shows.map(e => e.title), [rows[0].name, rows[1].name + " (Late Show)"]);
  assert.deepEqual(shows.map(e => e.time), ["6:00 PM", "9:00 PM"]);
  for (const [index, show] of shows.entries()) {
    assert.equal(show.address, "135 West San Carlos Street, San Jose, CA 95113");
    assert.equal(show.url, rows[index].url);
    assert.equal(show.attendanceNote, "Ages 13 and up.");
    assert.deepEqual(show.occurrenceEvidence, {
      kind: "first-party-occurrence-page", sourceUrl: show.url, date: "2027-02-26", time: show.time,
    });
    assert.deepEqual(applyVerifiedEventFacts(show), show);
    const swapped = { ...raw[index], url: rows[1 - index].url };
    assert.equal(applyVerifiedEventFacts(swapped).occurrenceEvidence, undefined);
  }
  const earlier = Array.from({ length: 200 }, (_, i) => ({
    source: "Ticketmaster", date: "2027-02-25", time: "7:00 PM", venue: "Other venue " + i,
  }));
  assert.deepEqual(capUpcomingEventSources([...earlier, ...shows]), [...earlier, ...shows]);
  for (const other of [{ ...venue, name: "Another venue" }, { ...venue, address: { line1: "135 E San Carlos St." } }]) {
    const moved = mapTicketmasterEvent({ ...rows[0], _embedded: { venues: [other] } });
    assert.equal(moved.address, other.address.line1);
  }
});

test("conditional NFC Championship tickets require confirmation for the game and museum", () => {
  const listings = [
    {
      id: "G5vYZ_4CWvd9X",
      name: "San Francisco 49ers v TBD — NFC Championship Game",
      pleaseNote: "If the NFC Championship playoff game is not played at Levi's Stadium, your payment will be refunded in full.",
    },
    {
      id: "G5vYZ_9-BxgKQ",
      name: "49ers Museum - NFC Championship Game",
      pleaseNote: "If the event does not take place, your payment will be refunded in full.",
    },
  ].map(listing => ({
    ...listing,
    dates: { start: { localDate: "2027-01-31", localTime: "12:00:00" }, status: { code: "onsale" } },
    _embedded: { venues: [{ name: "Levi's® Stadium", city: { name: "Santa Clara" } }] },
  }));

  for (const listing of listings) {
    const verified = applyVerifiedEventFacts(mapTicketmasterEvent(listing));
    assert.match(verified.title, /\(if necessary\)$/);
    assert.equal(verified.attendanceStatus, "needs-confirmation");
    assert.match(verified.attendanceNote, /before going/);
    assert.deepEqual(applyVerifiedEventFacts(verified), verified);
  }
  const museum = applyVerifiedEventFacts(mapTicketmasterEvent(listings[1]));
  assert.equal(
    museum.blurb,
    "The 49ers Museum plans to open for ticketed visits if the team hosts the NFC Championship Game. Ticketmaster will issue full refunds if the museum event doesn't take place.",
  );
  const confirmedGame = { ...listings[0], name: "San Francisco 49ers vs. Seattle Seahawks — NFC Championship Game" };
  assert.equal(applyVerifiedEventFacts(mapTicketmasterEvent(confirmedGame)).attendanceStatus, undefined);
});

test("a missing regional museum ticket is recovered only from its live conditional record", async () => {
  const museum = {
    id: "G5vYZ_9-BxgKQ",
    name: "49ers Museum - NFC Championship Game",
    dates: { start: { localDate: "2027-01-31", localTime: "09:00:00" }, status: { code: "onsale" } },
    _embedded: { venues: [{ name: "Levi's® Stadium", city: { name: "Santa Clara" } }] },
    pleaseNote: "If the event does not take place, your payment will be refunded in full.",
  };
  let exactRequests = 0;
  let regionalRows = [];
  let detail = museum;
  const options = {
    now: new Date("2026-12-07T23:18:00Z"),
    apiKey: "sample-key",
    fetchImpl: async (url) => {
      const path = new URL(url).pathname;
      if (path === "/discovery/v2/events.json") {
        return Response.json({ _embedded: { events: regionalRows } });
      }
      assert.equal(path, "/discovery/v2/events/G5vYZ_9-BxgKQ.json");
      exactRequests++;
      return Response.json(detail);
    },
  };
  const [restored] = await fetchTicketmasterEvents(options);
  assert.equal(restored?.time, "9:00 AM");
  assert.equal(applyVerifiedEventFacts(restored).attendanceStatus, "needs-confirmation");
  assert.equal(exactRequests, 1);
  regionalRows = [museum];
  assert.equal((await fetchTicketmasterEvents(options)).length, 1);
  assert.equal(exactRequests, 1);
  regionalRows = [];
  detail = { ...museum, dates: { ...museum.dates, status: { code: "cancelled" } } };
  assert.deepEqual(await fetchTicketmasterEvents(options), []);
  assert.equal(exactRequests, 2);
  assert.deepEqual(await fetchTicketmasterEvents({ ...options, now: new Date("2027-02-01T00:00:00Z") }), []);
  assert.equal(exactRequests, 2);
});

test("the Improv's murder mystery keeps its category and exact ticket minimum", () => {
  const title = "The Answer is Murder 2: Trivia Night Meets Murder Mystery";
  const show = {
    ...source,
    name: title,
    url: "https://www.ticketweb.com/event/the-answer-is-murder-2-san-jose-improv-tickets/14346604",
    classifications: [{ segment: { name: "Miscellaneous" }, genre: { name: "Other" } }],
    priceRanges: [{ min: 31.14, max: 101.65 }],
  };
  const mapped = mapTicketmasterEvent(show);
  assert.equal(mapped.category, "arts");
  assert.equal(mapped.costNote, "From $31.14");
  assert.equal(mapTicketmasterEvent({ ...show, name: "Trivia Night" }).category, "community");
});

test("ticket purchase minimum survives truncated policy copy, normalization and cached blurbs", async () => {
  const e = mapTicketmasterEvent(source);
  assert.doesNotMatch(e.description, /minimum/);
  assert.equal(e.attendanceNote, "Ages 21+. Two-item minimum purchase per person.");
  assert.equal(e.cost, "paid", "a zero placeholder never establishes free Improv admission");
  assert.equal(e.costNote, undefined);
  assert.deepEqual(applyVerifiedEventFacts(e), e);
  const before = structuredClone(e);
  await resolveEventBlurbs([e], { enabled: false });
  for (const field of ["id", "date", "time", "venue", "url", "cost", "attendanceNote"]) {
    assert.equal(e[field], before[field], field);
  }
});

test("each complete source field can establish the requirement before display truncation", () => {
  for (const fields of [
    { info: source.info, pleaseNote: "" },
    { info: "", pleaseNote: source.pleaseNote },
    { info: "", pleaseNote: "Mandatory 2-item minimum purchase per person." },
  ]) {
    assert.match(mapTicketmasterEvent({ ...source, ...fields }).attendanceNote, /Two-item minimum purchase per person\./);
  }
  const soldOut = mapTicketmasterEvent({ ...source, name: "SOLD OUT Mark Normand" });
  assert.equal(soldOut.registration, "full");
  assert.match(soldOut.attendanceNote, /^Tickets are sold out.*Ages 21\+.*Two-item minimum/s);
});

test("conditional, historical, optional and limited-group minimums do not become universal rules", () => {
  for (const pleaseNote of [
    "If you choose the dinner package, mandatory two-item minimum purchase per person.",
    "If you choose the dinner package:\nMandatory two-item minimum purchase per person.",
    "Previously, mandatory two-item minimum purchase per person.",
    "The following applied last season:\nMandatory two-item minimum purchase per person.",
    "Mandatory two-item minimum purchase per person for VIP guests only.",
    "A two-item purchase is optional.",
    "No two-item minimum purchase per person.",
    "Without a two-item minimum purchase per person.",
    "The two-item minimum is waived for this show.",
    'The biography quotes "Mandatory two-item minimum purchase per person."',
    "Bags must fit under your seat.",
    "",
  ]) {
    const mapped = mapTicketmasterEvent({ ...source, info: "", pleaseNote });
    assert.equal(mapped.attendanceNote, undefined, pleaseNote);
  }
  assert.equal(mapTicketmasterEvent({ ...source, info: "No two-item minimum for this show." }).attendanceNote, "Ages 21+.", "a conflicting exception prevents a universal minimum");
});

test("fresh source text can remove the requirement without a dated or venue-based override", () => {
  const mapped = mapTicketmasterEvent({ ...source, info: "A comedy show.", pleaseNote: "This event is 18 and over." });
  assert.equal(mapped.attendanceNote, "Ages 18+.");
  assert.equal(mapped.date, source.dates.start.localDate);
  assert.equal(mapped.time, "7:00 PM");
  assert.equal(mapped.venue, "San Jose Improv");
});

test("an explicit ticket holder ID requirement survives alongside event copy", () => {
  // Ticketmaster Discovery, Shrek Rave at The Ritz on February 6, 2027.
  const info = "VIP ticket holders receive early entry and access to a reserved front section.";
  const ageOnly = "This event is 18 and over.";
  const idRequired = "Any ticket holder unable to present valid identification indicating that they are at least 18 years of age will not be admitted to this event.";
  const event = mapTicketmasterEvent({ ...source, info, pleaseNote: `${ageOnly} ${idRequired}` });

  assert.equal(event.description, info);
  assert.equal(event.attendanceNote, "Ages 18+. Valid ID required.");
  assert.equal(mapTicketmasterEvent({ ...source, info, pleaseNote: ageOnly }).attendanceNote, "Ages 18+.");
  const conflictingAge = idRequired.replace("18 years", "21 years");
  assert.equal(mapTicketmasterEvent({ ...source, info, pleaseNote: `${ageOnly} ${conflictingAge}` }).attendanceNote, "Ages 18+.");
});

test("a TicketWeb zero range can appear on a paid show still marked on sale", () => {
  const raw = {
    id: "rZ7HnEZ1Afa7O7",
    name: "Suicide Silence, Emmure, AngelMaker, Synestia",
    url: "https://www.ticketweb.com/event/suicide-silence-emmure-angelmaker-synestia-the-ritz-tickets/14244804",
    dates: { start: { localDate: "2026-12-12", localTime: "18:00:00" }, status: { code: "onsale" } },
    priceRanges: [{ type: "standard", currency: "USD", min: 0, max: 0 }],
    _embedded: { venues: [{ name: "The Ritz", city: { name: "San Jose" } }] },
  };
  const mapped = mapTicketmasterEvent(raw);
  assert.equal(mapped.cost, null);
  assert.equal(mapped.registration, undefined);
  for (const cost of [null, "free"]) {
    const fixed = applyVerifiedEventFacts({ ...mapped, cost });
    assert.deepEqual(fixed, { ...mapped, cost: "paid" });
    assert.deepEqual(applyVerifiedEventFacts(fixed), fixed);
  }
  assert.equal(applyVerifiedEventFacts({ ...mapped, date: "2026-12-13" }).cost, null);
  assert.equal(applyVerifiedEventFacts({ ...mapped, url: raw.url + "1" }).cost, null);
  assert.equal(mapTicketmasterEvent({ ...raw, info: "Free admission." }).cost, "free");
  assert.equal(mapTicketmasterEvent({ ...raw, info: "Free admission for children." }).cost, null);
  assert.equal(mapTicketmasterEvent({ ...raw, info: "No free admission." }).cost, null);
  assert.equal(mapTicketmasterEvent({ ...raw, info: "Buy a ticket at the door." }).cost, "paid");
  assert.equal(mapTicketmasterEvent({ ...raw, info: "No need to buy a ticket." }).cost, null);
  assert.equal(mapTicketmasterEvent({ ...raw, info: "Ticket prices are $0." }).cost, null);
  assert.equal(mapTicketmasterEvent({ ...raw, info: "Ticket prices are $35." }).cost, "paid");
});

test("the Ritz's booth and room rentals do not establish an admission price", () => {
  const ritz = {
    ...source,
    name: "Teenage Wrist",
    url: "https://www.ticketweb.com/event/teenage-wrist-the-ritz-tickets/14429594",
    info: "",
    pleaseNote: "",
    _embedded: { venues: [{ name: "The Ritz", city: { name: "San Jose" } }] },
  };
  for (const [min, max] of [[263.35, 520.85], [263.40, 520.90]]) {
    const mapped = mapTicketmasterEvent({ ...ritz, priceRanges: [{ type: "standard", currency: "USD", min, max }] });
    assert.equal(mapped.cost, "paid");
    assert.equal(mapped.costNote, undefined);
    assert.equal(mapped.kidFriendly, false, "the band's name does not establish a teen audience");
  }
  assert.equal(mapTicketmasterEvent({
    ...ritz, priceRanges: [{ type: "standard", currency: "USD", min: 25.73, max: 520.90 }],
  }).costNote, "From $25.73");
});

test("a music tour ticket at a theatre excludes the non-admission upgrade from its price", () => {
  const listing = {
    id: "rZ7HnEZ1A4efaN",
    name: "2027 ONEWE WORLD TOUR 'O! NEW E!volution VI' IN USA Live in San Jose, CA!",
    url: "https://www.ticketweb.com/event/2027-onewe-world-tour-o-hammer-theater-center-tickets/15094263",
    dates: { start: { localDate: "2027-02-02", localTime: "19:00:00" }, status: { code: "offsale" } },
    _embedded: { venues: [{ name: "Hammer Theater Center ", city: { name: " San Jose" } }] },
    classifications: [{ segment: { name: "Music" }, genre: { name: "Pop" } }],
    priceRanges: [{ type: "standard", currency: "USD", min: 25.23, max: 535.33 }],
    info: "Korean rock band ONEWE returns to the United States. General Admission: $50 - First-come, first-served. UPGRADES: Skip The Line: $20 (This does not include a concert ticket)",
  };
  const event = mapTicketmasterEvent(listing);
  assert.match(cleanTitle(event.title), /\bONEWE\b/);
  assert.equal(event.category, "music");
  assert.equal(event.cost, "paid");
  assert.equal(event.costNote, "General admission is $50 before fees.");
  assert.equal(event.attendanceNote, event.costNote);
  assert.equal(mapTicketmasterEvent({ ...listing, info: "Standard tickets are available." }).costNote, "From $25.23");
});
