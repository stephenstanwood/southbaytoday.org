// Offline invariants on the projected-market config in generate-events.mjs.
//
// These markets are the one event source the pipeline projects forward instead
// of scraping per-occurrence, so a config typo doesn't fail loudly — it just
// silently publishes the wrong thing, or nothing. Both happened:
//
//   * Mountain View and Santana Row went dark for weeks because their evidence
//     patterns had drifted off the organizer pages' wording. sourceHealth still
//     showed the farmers-market source as "ok" the whole time, because the
//     other five markets were fine.
//   * Mountain View publishes Sundays when the market moves to the Hope
//     St. lots. A relocation keyed to a date that isn't the market's weekday
//     would never fire and nobody would know.
//
// Nothing here touches the network: verifyMarketScheduleSource still has to
// confirm each page at run time, and these checks only guarantee the config it
// is handed is internally coherent.

import assert from "node:assert/strict";
import test from "node:test";

import { FARMERS_MARKETS, fetchFarmersMarketEvents } from "../generate-events.mjs";
import { farmersMarketsForWeek } from "../../src/data/south-bay/events-data.ts";

test("every projected market carries a complete, verifiable config", () => {
  assert.ok(FARMERS_MARKETS.length > 0);
  for (const m of FARMERS_MARKETS) {
    assert.ok(m.title, "market needs a title");
    assert.match(m.url, /^https:\/\//, `${m.title}: source must be https`);
    assert.ok(Number.isInteger(m.day) && m.day >= 0 && m.day <= 6, `${m.title}: bad weekday`);
    assert.ok(m.city, `${m.title}: needs a city`);
    assert.ok(m.venue && m.address, `${m.title}: needs a venue and address`);
    // verifyMarketScheduleSource refuses to confirm on fewer than three, so a
    // market configured with two would be permanently suppressed.
    assert.ok(
      Array.isArray(m.evidencePatterns) && m.evidencePatterns.length >= 3,
      `${m.title}: needs at least 3 evidence patterns`,
    );
    for (const p of m.evidencePatterns) {
      assert.ok(p instanceof RegExp, `${m.title}: evidence patterns must be regexes`);
    }
    const [from, to] = m.season;
    assert.ok(from >= 1 && to <= 12 && from <= to, `${m.title}: bad season window`);
  }
});

test("date-keyed exceptions land on the market's own weekday", () => {
  const weekdayOf = (iso) => new Date(`${iso}T12:00:00-07:00`).getDay();
  for (const m of FARMERS_MARKETS) {
    for (const date of m.excludedDates ?? []) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `${m.title}: excludedDates must be ISO`);
      assert.equal(weekdayOf(date), m.day, `${m.title}: excluded ${date} is not a market day`);
    }
    for (const [date, alt] of Object.entries(m.relocations ?? {})) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `${m.title}: relocations must be keyed by ISO date`);
      assert.equal(weekdayOf(date), m.day, `${m.title}: relocation ${date} is not a market day`);
      assert.ok(alt.venue, `${m.title}: relocation ${date} needs a venue`);
      assert.ok(alt.address, `${m.title}: relocation ${date} needs an address`);
      assert.notEqual(alt.venue, m.venue, `${m.title}: relocation ${date} repeats the usual venue`);
    }
  }
});

test("Mountain View's published alternate-location Sundays are all configured", () => {
  const mv = FARMERS_MARKETS.find((m) => m.title === "Mountain View Farmers Market");
  assert.ok(mv, "Mountain View market is configured");
  // Dates published by the California Farmers’ Markets Association.
  assert.deepEqual(Object.keys(mv.relocations).sort(), [
    "2026-09-20", "2026-09-27", "2026-10-04",
    "2026-11-08", "2026-11-29", "2026-12-13", "2027-01-03",
  ]);
});

test("Santa Clara suppresses the organizer's Parade of Champions closure", () => {
  const market = FARMERS_MARKETS.find((m) => m.title === "Santa Clara Farmers Market");
  assert.ok(market);
  assert.ok(market.excludedDates.includes("2026-10-03"));
});

test("the Food calendar uses the same dated Mountain View relocations as the event feed", () => {
  const market = FARMERS_MARKETS.find((m) => m.title === "Mountain View Farmers Market");
  for (const today of ["2026-11-23", "2026-12-07", "2026-12-28"]) {
    const sunday = farmersMarketsForWeek(today).find(({ weekday }) => weekday === 0);
    const listing = sunday.markets.find(({ id }) => id === "mv-castro-farmers-market");
    assert.equal(listing.venue, market.relocations[sunday.date].venue);
    assert.equal(listing.address, market.relocations[sunday.date].address);
  }
  const sunday = farmersMarketsForWeek("2026-11-30").find(({ weekday }) => weekday === 0);
  assert.equal(sunday.markets.find(({ id }) => id === "mv-castro-farmers-market").venue, "Mountain View Caltrain Station lot");
});

test("the Food calendar skips Palo Alto's holiday break and excludes monthly fairs", () => {
  for (const [today, downtownMarketOpen] of [
    ["2026-12-14", true],
    ["2026-12-21", false],
    ["2026-12-28", false],
    ["2027-01-04", false],
    ["2027-01-11", true],
  ]) {
    const saturday = farmersMarketsForWeek(today).find(({ weekday }) => weekday === 6);
    const ids = saturday.markets.map(({ id }) => id);
    assert.equal(ids.includes("palo-alto-downtown-market"), downtownMarketOpen, saturday.date);
    assert.equal(ids.includes("santana-row-makers-market"), false, saturday.date);
  }
});

test("the Food calendar skips downtown San Jose's announced winter break", () => {
  for (const [date, open] of [
    ["2026-11-25", true],
    ["2026-12-02", false], ["2026-12-09", false], ["2026-12-16", false],
    ["2026-12-23", false], ["2026-12-30", false], ["2027-01-06", false],
    ["2027-01-13", false], ["2027-01-20", false],
    ["2027-01-27", true],
  ]) {
    const markets = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
    assert.equal(markets.some(({ id }) => id === "sj-downtown-market"), open, date);
  }
});

test("the Food calendar skips the Milpitas market's December 20 closure", () => {
  for (const [date, open] of [
    ["2026-12-13", true],
    ["2026-12-20", false],
    ["2026-12-27", true],
  ]) {
    const markets = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
    assert.equal(markets.some(({ id }) => id === "milpitas-market"), open, date);
  }
});

test("the Food calendar offers the Los Altos market only within published seasons", () => {
  const marketId = "los-altos-village-market";
  for (const [date, open] of [
    ["2026-04-23", false], ["2026-04-30", true], ["2026-10-29", true],
    ["2027-04-29", false], ["2027-05-06", true], ["2027-10-07", true],
    ["2027-10-14", false], ["2028-05-04", false],
  ]) {
    const markets = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
    assert.equal(markets.some(({ id }) => id === marketId), open, date);
  }
});

const santanaRow = FARMERS_MARKETS.find((m) => m.title === "Santana Row Farmers Market");
const scheduleHtml = "Santana Row Farmers Market, every Wednesday, 4pm–8pm through September";

// Exercise the real adapter and verifier without contacting organizers or
// Discord. Record the side effects as well as the published dates: an empty
// result alone would miss the original off-season alert regression.
async function collectMarket(today, { market = santanaRow, status = 200, html = scheduleHtml } = {}) {
  const requests = [];
  const alerts = [];
  const events = await fetchFarmersMarketEvents({
    today,
    markets: [market],
    fetchImpl: async (url) => {
      requests.push(url);
      return new Response(html, { status });
    },
    notify: async (alert) => { alerts.push(alert); },
  });
  return { events, requests, alerts };
}

test("both calendars use the Sunnyvale market operator's Washington Avenue intersection", async () => {
  const market = FARMERS_MARKETS.find(({ title }) => title === "Sunnyvale Farmers Market");
  assert.ok(market);
  const { events, alerts } = await collectMarket("2026-12-12", {
    market,
    html: "Sunnyvale Farmers Market, Saturdays 9AM - 1PM. Location: Murphy Avenue at Washington.",
  });
  assert.deepEqual(alerts, []);
  const projected = events.find(({ date }) => date === "2026-12-12");
  const saturday = farmersMarketsForWeek("2026-12-12").find(({ date }) => date === "2026-12-12");
  const foodListing = saturday.markets.find(({ id }) => id === "sunnyvale-murphy-market");
  for (const { venue, address } of [projected, foodListing]) {
    assert.equal(venue, "Murphy Avenue at West Washington Avenue");
    assert.equal(address, "W Washington Ave & S Murphy Ave, Sunnyvale");
  }
});

// Urban Village's 2027 calendar also lists two confirmed New Year's Day
// closures in 2028. Willow Glen appears only on the Food calendar.
for (const [title, html, weekends] of [
  ["Campbell Farmers Market", "Every Sunday 9am-1pm", [
    ["2027-05-09", true], ["2027-05-16", false], ["2027-05-23", true],
    ["2027-10-10", true], ["2027-10-17", false], ["2027-10-24", true],
  ]],
  ["Sunnyvale Farmers Market", "Saturdays 9am-1pm", [
    ["2027-05-29", true], ["2027-06-05", false], ["2027-06-12", true],
    ["2027-12-18", true], ["2027-12-25", false],
  ]],
  ["Santa Clara Farmers Market", "Saturday 9am-1pm. Jackson Street and Homestead Road", [
    ["2027-12-18", true], ["2027-12-25", false], ["2028-01-01", false], ["2028-01-08", true],
  ]],
  ["Willow Glen Farmers Market", null, [
    ["2027-12-18", true], ["2027-12-25", false], ["2028-01-01", false], ["2028-01-08", true],
  ]],
]) {
  test(`${title} observes the operator's festival and holiday closures`, async () => {
    const market = FARMERS_MARKETS.find((m) => m.title === title);
    if (html) assert.ok(market);
    for (const [date, open] of weekends) {
      const listings = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
      assert.equal(listings.some((m) => m.title === title), open, `Food on ${date}`);
      if (html) {
        const { events, alerts } = await collectMarket(date, { market, html: `${title} ${html}` });
        assert.deepEqual(alerts, []);
        assert.equal(events.some((event) => event.date === date), open, `Events on ${date}`);
      }
    }
  });
}

test("both calendars skip Easter in Los Gatos and retain the neighboring Sundays", async () => {
  const market = FARMERS_MARKETS.find(({ title }) => title === "Los Gatos Farmers Market");
  assert.ok(market);
  for (const [before, easter, after] of [
    ["2025-04-13", "2025-04-20", "2025-04-27"],
    ["2026-03-29", "2026-04-05", "2026-04-12"],
    ["2027-03-21", "2027-03-28", "2027-04-04"],
  ]) {
    const { events, alerts } = await collectMarket(before, {
      market,
      html: "Los Gatos Farmers’ Market, Every Sunday, 9:00 am to 1:00 pm",
    });
    assert.deepEqual(alerts, []);
    for (const date of [before, easter, after]) {
      const listings = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
      assert.equal(listings.some((m) => m.title === market.title), date !== easter, `Food on ${date}`);
      assert.equal(events.some((event) => event.date === date), date !== easter, `Events on ${date}`);
    }
  }
});

test("both calendars skip Saratoga's December 26 closure and retain the neighboring Saturdays", async () => {
  const market = FARMERS_MARKETS.find(({ title }) => title === "Saratoga Farmers Market");
  assert.ok(market);
  const { events, alerts } = await collectMarket("2026-12-19", {
    market,
    html: "Saratoga Farmers’ Market, Every Saturday, 9:00 AM–1:00 PM",
  });
  assert.deepEqual(alerts, []);
  for (const [date, open] of [
    ["2026-12-19", true],
    ["2026-12-26", false],
    ["2027-01-02", true],
  ]) {
    const foodMarkets = farmersMarketsForWeek(date).find((day) => day.date === date)?.markets ?? [];
    assert.equal(foodMarkets.some(({ id }) => id === "saratoga-village-market"), open, date);
    assert.equal(events.some((event) => event.date === date), open, date);
  }
});

test("expired Santana Row season neither verifies nor alerts, including the following year", async () => {
  for (const today of ["2026-10-01", "2027-07-28"]) {
    const result = await collectMarket(today, { status: 500 });
    assert.deepEqual(result, { events: [], requests: [], alerts: [] }, today);
  }
});

test("a season outside the 90-day window is not verified or escalated", async () => {
  // July 22 is 91 days after April 22, outside the inclusive 90-day horizon.
  const result = await collectMarket("2026-04-22", { status: 500 });
  assert.deepEqual(result, { events: [], requests: [], alerts: [] });
  // Also exercise the month bounds without explicit start/end dates.
  const { startDate, endDate, ...seasonOnly } = santanaRow;
  assert.deepEqual(await collectMarket("2026-10-01", { market: seasonOnly, status: 500 }), {
    events: [], requests: [], alerts: [],
  });
});

test("an upcoming season is verified when its first occurrence enters the window", async () => {
  const result = await collectMarket("2026-04-23");
  assert.deepEqual(result.requests, [santanaRow.url]);
  assert.deepEqual(result.alerts, []);
  assert.deepEqual(result.events.map((event) => event.date), ["2026-07-22"]);
});

test("active and final-day occurrences still require verification and carry matching evidence", async () => {
  const result = await collectMarket("2026-09-01");
  assert.deepEqual(result.requests, [santanaRow.url]);
  assert.deepEqual(result.alerts, []);
  assert.deepEqual(result.events.map((event) => event.date), [
    "2026-09-02", "2026-09-09", "2026-09-16", "2026-09-23", "2026-09-30",
  ]);
  for (const event of result.events) {
    assert.equal(event.category, "market");
    assert.equal(event.occurrenceEvidence.kind, "first-party-market-schedule");
    assert.equal(event.occurrenceEvidence.date, event.date);
    assert.equal(event.occurrenceEvidence.sourceUrl, santanaRow.url);
  }
  const finalDay = await collectMarket("2026-09-30");
  assert.deepEqual(finalDay.requests, [santanaRow.url]);
  assert.deepEqual(finalDay.events.map((event) => event.date), ["2026-09-30"]);
});

test("HTTP failures still suppress and alert for upcoming and active seasons", async () => {
  for (const today of ["2026-04-23", "2026-09-01"]) {
    const result = await collectMarket(today, { status: 500 });
    assert.deepEqual(result.requests, [santanaRow.url]);
    assert.deepEqual(result.events, []);
    assert.equal(result.alerts.length, 1);
    assert.equal(result.alerts[0].key, "farmers-market-suppressed");
    assert.match(result.alerts[0].body, /Santana Row Farmers Market \(http-500\)/);
  }
});

test("a market page that times out once can still verify a relocated Sunday", async () => {
  const market = FARMERS_MARKETS.find(({ city }) => city === "mountain-view");
  const requests = [];
  const alerts = [];
  const events = await fetchFarmersMarketEvents({
    today: "2027-01-02",
    markets: [market],
    fetchImpl: async (url) => {
      requests.push(url);
      if (requests.length === 1) throw new DOMException("First request timed out", "TimeoutError");
      return new Response("Mountain View Farmers Market. Sundays, 9:00am-1:00pm");
    },
    notify: async (alert) => { alerts.push(alert); },
  });
  assert.deepEqual(requests, [market.url, market.url]);
  assert.deepEqual(alerts, []);
  assert.equal(events[0].date, "2027-01-03");
  assert.equal(events[0].venue, market.relocations[events[0].date].venue);
  assert.equal(events[0].occurrenceEvidence.sourceUrl, market.url);
});

test("a market that keeps timing out stays unpublished after one retry", async () => {
  const alerts = [];
  let attempts = 0;
  const events = await fetchFarmersMarketEvents({
    today: "2026-09-01",
    markets: [santanaRow],
    fetchImpl: async () => {
      attempts += 1;
      throw new DOMException("Request timed out", "TimeoutError");
    },
    notify: async (alert) => { alerts.push(alert); },
  });
  assert.equal(attempts, 2);
  assert.deepEqual(events, []);
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].body, /Santana Row Farmers Market \(timeout\)/);
});

test("an active market with unconfirmed page wording stays unpublished and alerts", async () => {
  const result = await collectMarket("2026-09-01", { html: "Visit Santana Row" });
  assert.deepEqual(result.events, []);
  assert.deepEqual(result.requests, [santanaRow.url]);
  assert.equal(result.alerts.length, 1);
  assert.match(result.alerts[0].body, /schedule-not-confirmed/);
});

test("closures and weekday bounds can remove the last eligible occurrence before verification", async () => {
  for (const market of [
    { ...santanaRow, excludedDates: ["2026-09-30"] },
    { ...santanaRow, endDate: "2026-09-29" },
  ]) {
    const result = await collectMarket("2026-09-24", { market, status: 500 });
    assert.deepEqual(result, { events: [], requests: [], alerts: [] });
  }
});

test("year-round markets retain date-specific closures and relocations", async () => {
  const market = FARMERS_MARKETS.find((m) => m.title === "Mountain View Farmers Market");
  const result = await collectMarket("2026-10-01", {
    market,
    html: "Mountain View Farmers Market. Sundays, 9:00am-1:00pm",
  });
  assert.deepEqual(result.requests, [market.url]);
  assert.deepEqual(result.alerts, []);
  const relocated = result.events.find((event) => event.date === "2026-10-04");
  assert.equal(relocated.venue, "Hope St. Lots (Lots 4 & 8)");
  assert.equal(relocated.address, "190 Hope St, Mountain View, CA 94041");
  assert.equal(result.events.find((event) => event.date === "2026-10-11").venue, market.venue);
  const santaClara = FARMERS_MARKETS.find((m) => m.title === "Santa Clara Farmers Market");
  const closed = await collectMarket("2026-10-01", {
    market: santaClara,
    html: "Santa Clara Farmers Market Saturday 9am-1pm. Jackson Street and Homestead Road",
  });
  assert.deepEqual(closed.requests, [santaClara.url]);
  assert.deepEqual(closed.alerts, []);
  assert.equal(closed.events[0].date, "2026-10-10");
});
