import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, canonicalCity, displayName, rateLabel, siteKey, summerWeeks, weekLabel } from "./camp-finder.mjs";
import { artTopic, formatAges, formatCutoffTime, formatRegistration, formatPriceRange, matchesAge, sessionLength } from "../../src/lib/south-bay/campFormat.ts";

const checked = "2026-11-23";
const src = (url) => ({ url, checked });

function record(overrides = {}) {
  return {
    id: "robot-lab-sunnyvale-ca",
    name: "Robot Lab",
    operator: "Example Science Camps",
    kind: "day",
    address: { street: "1 Main St", city: "Sunnyvale", state: "CA", zip: "94087" },
    ages: { min: 7, max: 9, unit: "years" },
    season: 2027,
    dates: [{ start: "2027-07-12", end: "2027-07-16" }],
    price: { currency: "USD", unit: "session", rates: { "Posted camp rate": 61900 } },
    registration: { opens: "2026-12-01" },
    financialAid: "yes",
    topics: ["stem", "not-a-topic"],
    url: "https://camp.example/robot-lab",
    sources: {
      ages: src("https://camp.example/robot-lab"),
      dates: src("https://camp.example/robot-lab"),
      price: src("https://camp.example/rates"),
      financialAid: src("https://camp.example/aid"),
    },
    ...overrides,
  };
}

test("all-caps camp names get title case; acronyms and mixed case stay", () => {
  assert.equal(displayName("STEAM: OUTER SPACE ( 5-6 YEAR OLDS)"), "STEAM: Outer Space (5-6 Year Olds)");
  assert.equal(displayName("AROUND THE WORLD, PHOTOGRAPHY AND MAKERS MARKET"), "Around the World, Photography and Makers Market");
  assert.equal(displayName("Camp Galileo"), "Camp Galileo");
  assert.equal(displayName("iD Tech  Camp"), "iD Tech Camp");
});

test("San Jose and San José are one city, written the site's way", () => {
  assert.deepEqual(canonicalCity("San Jose"), { slug: "san-jose", name: "San José" });
  assert.deepEqual(canonicalCity("San José"), { slug: "san-jose", name: "San José" });
  assert.deepEqual(canonicalCity("Los Altos Hills"), { slug: "los-altos-hills", name: "Los Altos Hills" });
  assert.equal(canonicalCity(""), null);
});

test("a camp can't take the address of a school-break page", () => {
  const { snapshot, problems } = buildSnapshot([record(), record({ id: "winter-break" }), record({ id: "winter-break-camp-sunnyvale-ca" })], { region: "r", regionName: "R" });
  assert.deepEqual(snapshot.programs.map((p) => p.id), ["robot-lab-sunnyvale-ca", "winter-break-camp-sunnyvale-ca"]);
  assert.deepEqual(problems, ["winter-break: that address is a school-break page"]);
});

test("rate labels read as words, with dates spelled out", () => {
  assert.equal(rateLabel("full_day_early_bird_5_day_week_through_2027-03-01"), "Full day early bird 5 day week through Mar 1, 2027");
  assert.equal(rateLabel("YMCA member"), "YMCA member");
});

test("weeks run Monday to Friday, starting in June through August", () => {
  assert.equal(weekLabel("2027-06-28", "2027-07-02"), "Jun 28–Jul 2");
  const programs = [
    { season: 2027, sessions: [{ start: "2027-06-14", end: "2027-06-25" }] },
    { season: 2027, sessions: [{ start: "2027-08-30", end: "2027-09-03" }] },
    { season: 2027, sessions: [{ start: "2027-09-06", end: "2027-09-10" }] },
    { season: 2027, sessions: [{ start: "2027-05-17", end: "2027-05-21" }] },
    { season: 2026, sessions: [{ start: "2026-07-06", end: "2026-07-10" }] },
  ];
  assert.deepEqual(summerWeeks(programs, 2027).map((w) => w.start), ["2027-06-14", "2027-06-21", "2027-08-30"]);
});

test("a snapshot keeps facts and their sources, and the index stays slim", () => {
  const { snapshot, index, problems } = buildSnapshot([JSON.stringify(record())], {
    dataCommit: "abc123",
    region: "santa-clara-county-ca",
    regionName: "Santa Clara County",
  });
  assert.deepEqual(problems, []);
  const [p] = snapshot.programs;
  assert.equal(p.city, "Sunnyvale");
  assert.deepEqual(p.topics, ["stem"]);
  assert.deepEqual(p.price, { unit: "session", rates: [{ label: "Posted camp rate", cents: 61900 }] });
  assert.equal(snapshot.urls[p.src.price[0]], "https://camp.example/rates");
  assert.equal(p.src.price[1], checked);
  assert.equal(snapshot.checkedThrough, checked);
  const [row] = index.programs;
  // A one-week session reads as a weekly price.
  assert.deepEqual(row.price, [61900, 61900, "week"]);
  assert.equal(row.aid, true);
  assert.equal(row.opens, "2026-12-01");
  assert.equal(index.operators[row.op].name, "Example Science Camps");
  assert.equal("src" in row, false);
});

test("the camp's own eligibility words reach its page, without our data notes", () => {
  const words = "Entering grades K–5. Age 5 by the first day. Prior experience hiking at least 3 miles over a day on varied terrain and independent toileting required.";
  const lines = [
    record({ ages: { min: 5, max: 10, unit: "years", sourceGrade: words } }),
    record({ id: "robot-lab-two-sunnyvale-ca", ages: { min: 14, max: 18, unit: "years", sourceGrade: "Current grades 9–12. U.S. citizens or permanent residents currently living in the U.S. Ages converted from grades." } }),
    record({ id: "robot-lab-three-sunnyvale-ca", ages: { min: 5, max: 11, unit: "years", sourceGrade: "Grades K–5; boys in the posted 2026 sessions" } }),
    record({ id: "robot-lab-four-sunnyvale-ca", ages: { min: 1, max: 2, unit: "grades", sourceGrade: "Rising Grades 1-2" } }),
    record({ id: "robot-lab-five-sunnyvale-ca", ages: { min: 8, max: 12, unit: "years", sourceGrade: "Ages converted from grades." } }),
  ];
  const { snapshot, index, problems } = buildSnapshot(lines.map((line) => JSON.stringify(line)), { region: "r", regionName: "R" });
  assert.deepEqual(problems, []);
  const byId = Object.fromEntries(snapshot.programs.map((p) => [p.id, p]));
  assert.equal(byId["robot-lab-sunnyvale-ca"].eligibility, words);
  assert.deepEqual(byId["robot-lab-sunnyvale-ca"].ages, { min: 5, max: 10, unit: "years" });
  assert.equal(byId["robot-lab-two-sunnyvale-ca"].eligibility, "Current grades 9–12. U.S. citizens or permanent residents currently living in the U.S.");
  assert.equal(byId["robot-lab-three-sunnyvale-ca"].eligibility, "Grades K–5; boys in the 2026 sessions");
  assert.equal(byId["robot-lab-four-sunnyvale-ca"].eligibility, "Rising Grades 1–2");
  assert.equal("eligibility" in byId["robot-lab-five-sunnyvale-ca"], false);
  // The directory list stays slim: the words live on the camp's own page.
  assert.equal(JSON.stringify(index).includes("toileting"), false);
});

test("posted-later fields stay empty instead of guessed", () => {
  const { snapshot } = buildSnapshot(
    [JSON.stringify(record({ dates: "not yet posted", price: "not yet posted", registration: "not stated", financialAid: "not stated" }))],
    { region: "r", regionName: "R" },
  );
  const [p] = snapshot.programs;
  assert.deepEqual(p.sessions, []);
  assert.equal(p.price, null);
  assert.equal(p.registration, null);
  assert.equal(p.financialAid, "not stated");
  assert.equal(snapshot.counts.postedLatestSeason, 0);
});

test("a newer season wins a duplicate id, and broken lines are reported", () => {
  const older = record({ season: 2026, dates: [{ start: "2026-07-13", end: "2026-07-17" }] });
  const newer = record();
  const { snapshot, problems } = buildSnapshot(
    [JSON.stringify(newer), JSON.stringify(older), "{not json", JSON.stringify(record({ id: "Bad Id" }))],
    { region: "r", regionName: "R" },
  );
  assert.equal(snapshot.programs.length, 1);
  assert.equal(snapshot.programs[0].season, 2027);
  assert.equal(problems.length, 2);
});

test("separate dated school-break editions survive a reused ID with their own sources", () => {
  const winter = record({
    season: 2026,
    dates: [{ start: "2026-12-21", end: "2026-12-23" }],
    price: { unit: "session", rates: { Tuition: 15000 } },
    url: "https://camp.example/december",
    sources: { price: src("https://camp.example/december/tuition") },
  });
  const spring = record({
    dates: [{ start: "2027-03-29", end: "2027-04-02" }],
    price: { unit: "session", rates: { Tuition: 25000 } },
    url: "https://camp.example/march",
    sources: { price: src("https://camp.example/march/tuition") },
  });
  const { snapshot, index } = buildSnapshot([winter, spring], { region: "r", regionName: "R" });
  const [latest, previous] = snapshot.programs;
  assert.equal(latest.id, spring.id);
  assert.equal(previous.id, spring.id + "-winter-break-2026");
  assert.equal(latest.term, "spring-break");
  assert.equal(previous.term, "winter-break");
  assert.equal(snapshot.urls[latest.src.price[0]], spring.sources.price.url);
  assert.equal(snapshot.urls[previous.src.price[0]], winter.sources.price.url);
  assert.deepEqual(index.programs.map((r) => r.price), [[25000, 25000, "week"], [15000, 15000, "session"]]);
});

test("a break edition keeps the previous summer under a separate sourced URL", () => {
  const staleSummer = record({ season: 2025, dates: [{ start: "2025-07-07", end: "2025-07-11" }] });
  const lastSummer = record({
    season: 2026,
    dates: [{ start: "2026-07-13", end: "2026-07-17" }],
    price: { unit: "session", rates: { Tuition: 15000 } },
    url: "https://camp.example/summer-2026",
    sources: { dates: src("https://camp.example/summer-2026/dates") },
  });
  const winter = record({
    dates: [{ start: "2027-02-15", end: "2027-02-19" }],
    price: { unit: "session", rates: { Tuition: 25000 } },
    url: "https://camp.example/winter-2027",
    sources: { dates: src("https://camp.example/winter-2027/dates") },
  });
  const opts = { region: "r", regionName: "R" };
  const { snapshot, index } = buildSnapshot([staleSummer, winter, lastSummer], opts);
  const [current, archive] = snapshot.programs;
  assert.deepEqual(snapshot.programs.map((p) => p.id), [winter.id, winter.id + "-summer-2026"]);
  assert.equal(current.term, "winter-break");
  assert.equal(archive.term, "summer");
  assert.equal(snapshot.urls[current.src.dates[0]], winter.sources.dates.url);
  assert.equal(snapshot.urls[archive.src.dates[0]], lastSummer.sources.dates.url);
  assert.deepEqual(index.programs.map((r) => r.price), [[25000, 25000, "week"], [15000, 15000, "week"]]);
  assert.equal(index.programs[1].dateSummary, "Jul\u00a013–17");

  const mixed = { ...winter, dates: [...winter.dates, { start: "2027-07-12", end: "2027-07-16" }] };
  assert.deepEqual(buildSnapshot([lastSummer, mixed], opts).index.programs.map((r) => r.id), [mixed.id]);
});

test("multiple-site camps take their first site's city", () => {
  const { snapshot, index } = buildSnapshot(
    [JSON.stringify(record({
      address: { kind: "multiple", locations: [
        { street: "477 Fremont Avenue", city: "Los Altos", state: "CA", zip: "94024" },
        { street: "327 Fremont Avenue", city: "Sunnyvale", state: "CA", zip: "94024" },
        { street: "771 Ann Street", city: "San Jose", state: "CA", zip: "95131" },
      ] },
    }))],
    { region: "r", regionName: "R" },
  );
  assert.equal(snapshot.programs[0].citySlug, "los-altos");
  assert.equal(snapshot.programs[0].address.multiple.length, 3);
  assert.deepEqual(index.programs[0].cities, ["sunnyvale", "san-jose"]);
  assert.match(index.programs[0].searchText, /771 Ann Street/);
  assert.equal(index.cities.find(({ slug }) => slug === "san-jose").name, "San José");
});

test("a provider-published $0 rate is kept, not dropped as missing", () => {
  const raw = record();
  raw.price = { ...raw.price, rates: Object.fromEntries(Object.keys(raw.price.rates).map((label) => [label, 0])) };
  const { snapshot, index } = buildSnapshot([JSON.stringify(raw)], {
    dataCommit: "abc123",
    region: "santa-clara-county-ca",
    regionName: "Santa Clara County",
  });
  assert.equal(snapshot.programs[0].price.rates[0].cents, 0);
  assert.deepEqual(index.programs[0].price.slice(0, 2), [0, 0]);
});

test("summer overlap, winter dates, and archive summaries stay in their own views", () => {
  const { index, snapshot, problems } = buildSnapshot([
    record({ dates: [
      { start: "2027-01-04", end: "2027-01-04", term: "in-service" },
      { start: "2027-05-31", end: "2027-06-04" },
      { start: "2027-06-07", end: "2027-06-11", term: "in-service" },
      { start: "2027-06-31", end: "2027-07-02" },
    ], price: "not yet posted" }),
    record({ id: "winter", dates: [{ start: "2026-12-21", end: "2026-12-24" }], season: 2026 }),
    record({ id: "spring", dates: [{ start: "2027-04-05", end: "2027-04-09" }] }),
    record({ id: "summer-archive", dates: [{ start: "2026-07-13", end: "2026-07-17" }], season: 2026 }),
  ], { region: "r", regionName: "R" });
  assert.deepEqual(problems, []);
  const [mixed, spring, archive, winter] = index.programs;
  assert.equal(snapshot.programs[0].sessions.length, 3);
  assert.equal(mixed.term, "summer");
  assert.deepEqual(mixed.sessions, [["2027-05-31", "2027-06-04"]]);
  assert.deepEqual(mixed.breakSessions, [["2027-01-04", "2027-01-04"], ["2027-06-07", "2027-06-11"]]);
  assert.equal(spring.term, "spring-break");
  assert.equal(winter.term, "winter-break");
  assert.deepEqual(winter.sessions, [["2026-12-21", "2026-12-24"]]);
  assert.equal(archive.sessions, undefined);
  assert.equal(archive.dateSummary, "Jul\u00a013–17");
  assert.deepEqual(index.weeks.map((week) => week.start), ["2027-05-31"]);
  assert.equal(snapshot.counts.postedLatestSeason, 2);
  assert.equal(snapshot.counts.postedLatestSummer, 1);
});

test("daily, short-session and multiweek rates have a consistent price unit", () => {
  const expected = [
    ["2027-07-12", "day", undefined],
    ["2027-07-13", "session", undefined],
    ["2027-07-14", "session", undefined],
    ["2027-07-15", "week", 61900],
    ["2027-07-16", "week", 61900],
    ["2027-07-18", "week", 61900],
    ["2027-07-23", "session", 30950],
    ["2027-07-30", "session", 20634],
  ];
  for (const [end, per, weeklyCents] of expected) {
    const { index } = buildSnapshot([record({ dates: [{ start: "2027-07-12", end }] })], { region: "r", regionName: "R" });
    const [row] = index.programs;
    assert.deepEqual(row.price, [61900, 61900, per]);
    assert.equal(row.weeklyCents, weeklyCents);
  }
  assert.equal(sessionLength("2027-07-12", "2027-07-12"), "1 day");
  assert.equal(sessionLength("2027-07-06", "2027-07-09"), "4 days");
  assert.equal(sessionLength("2027-06-15", "2027-07-24"), "6 weeks");
});

test("headline tuition excludes application fees, aid and daily drop-ins", () => {
  const scenarios = [
    [{ "Session tuition": 185000, "New student registration fee": 3000 }, [185000, 185000, "week"], "fee"],
    [{ "Four-day session tuition": 27500, "Sliding-scale tuition for eligible campers, minimum": 2000 }, [27500, 27500, "week"], "aid"],
    [{ "Program tuition ($75 application fee separate, waiver may be available)": 0, "Total with $75 application fee, if not waived": 7500 }, [0, 0, "week"], "fee"],
    [{ "All five days, 8:30 a.m.–3 p.m.": 69900, "1–4 days, price per day, 8:30 a.m.–3 p.m.": 15900 }, [69900, 69900, "week"], "drop-in"],
  ];
  for (const [rates, expected, kind] of scenarios) {
    const { index, snapshot } = buildSnapshot([record({ price: { unit: "session", rates } })], { region: "r", regionName: "R" });
    assert.deepEqual(index.programs[0].price, expected);
    assert.equal(snapshot.programs[0].price.rates[1].kind, kind);
  }
  assert.equal(formatPriceRange([0, 0, "session"]), "Free");
});

test("daily-only options and bundled care keep the published rate", () => {
  const dayOnly = record({ price: { unit: "session", rates: { "Morning half day (9 am–1 pm), per day": 7000, "Full day (9 am–5 pm), per day": 12000 } } });
  const bundledCare = record({
    id: "scheduled-robot-lab-sunnyvale-ca",
    price: { unit: "session", rates: { "9 a.m.–4 p.m. with optional care 8–9 a.m. and 4–5 p.m. included · $125 deposit": 86500 } },
  });
  const { index } = buildSnapshot([dayOnly, bundledCare], { region: "r", regionName: "R" });
  const [day, care] = index.programs;
  assert.deepEqual(day.price, [7000, 12000, "day"]);
  assert.equal(day.weeklyCents, undefined);
  assert.equal(day.halfDay, true);
  assert.equal(day.fullDay, true);
  assert.deepEqual(care.price, [86500, 86500, "week"]);
  assert.equal(care.hours, "9 a.m.–4 p.m.");
  assert.equal(care.fullDay, true);
  assert.equal(care.halfDay, undefined);
  assert.equal(care.extendedCare, true);
});

test("venue and track come from the stable source ID", () => {
  const { index } = buildSnapshot([record({
    id: "robot-lab-rinconada-park-sunnyvale-ca-power-league",
    name: "Robot Lab Camp",
    sourceName: "Robot Lab",
  })], { region: "r", regionName: "R" });
  assert.equal(index.programs[0].name, "Robot Lab Camp");
  assert.equal(index.programs[0].venue, "Rinconada Park");
  assert.equal(index.programs[0].variant, "Power League");
});

test("legacy coverage matches the provider across registrars and retains other tenants", () => {
  const entries = [
    { name: "YMCA Silicon Valley Day Camps", city: "Multi-city", url: "https://www.ymcasv.org/day-camps" },
    { name: "Santa Clara Day Camp", city: "Santa Clara", url: "https://apm.activecommunities.com/santaclara/Home" },
    { name: "Cupertino Summer Camps", city: "Cupertino", url: "https://www.cupertino.gov/camps" },
    { name: "Camp Cardinal at Stanford", city: "Stanford / Palo Alto", url: "https://rec.stanford.edu/camp-cardinal" },
    { name: "Mountain View Summer Camps", city: "Mountain View", url: "https://apm.activecommunities.com/mountainview/Home" },
    { name: "Redwood Grove Camps (Los Altos)", city: "Los Altos", url: "https://www.losaltosca.gov/321/Camps-Classes" },
    { name: "Mad Science Camp", city: "Multi-city", url: "https://thebayarea.madscience.org" },
  ];
  const raws = [
    record({ id: "ymca", operator: "YMCA of Silicon Valley", url: "https://ymap.ymcasv.org/register" }),
    record({ id: "santa-clara", operator: "City of Santa Clara Parks & Recreation", url: "https://anc.apm.activecommunities.com/santaclara/activity/search" }),
    record({ id: "cupertino", operator: "City of Cupertino", address: { city: "Cupertino" }, url: "https://anc.apm.activecommunities.com/cupertino/activity/search" }),
    record({ id: "stanford", operator: "Stanford Athletics", address: { city: "Stanford" }, url: "https://rec.stanford.edu/tennis" }),
    record({ id: "redwood-grove", name: "Redwood Grove Summer Camps", operator: "City of Los Altos Parks & Recreation", address: { city: "Los Altos" }, url: "https://www.losaltosca.gov/322/Internal-Summer-Camps" }),
    record({ id: "mad-science", name: "Mad Science: Brixology", operator: "City of Milpitas Recreation and Community Services", address: { city: "Milpitas" }, url: "https://www.milpitas.gov/DocumentCenter/View/9512/" }),
  ];
  const { index } = buildSnapshot(raws, { region: "r", regionName: "R", legacy: entries });
  assert.equal(siteKey(entries[1].url), siteKey(raws[1].url));
  assert.deepEqual(index.stillToCheck.map((l) => l.name), ["Camp Cardinal at Stanford", "Mountain View Summer Camps"]);
});

test("a published lower age bound survives import and reads as 'and up'", () => {
  // validate.py allows ages with only a minimum ("ages 12 and up"); on December 7, 2026 the importer
  // dropped 36 of them, so their pages said the age was not stated.
  const { snapshot, index, problems } = buildSnapshot(
    [JSON.stringify(record({ ages: { min: 12, unit: "years" } }))],
    { region: "r", regionName: "R" },
  );
  assert.deepEqual(problems, []);
  assert.deepEqual(snapshot.programs[0].ages, { min: 12, max: null, unit: "years" });
  assert.deepEqual(index.programs[0].ages, [12, null]);
  assert.equal(formatAges([12, null]), "Ages 12 and up");
  assert.equal(matchesAge([12, null], false, 17), true);
  assert.equal(matchesAge([12, null], false, 11), false);
  const reversed = buildSnapshot(
    [JSON.stringify(record({ ages: { min: 12, max: 9, unit: "years" } }))],
    { region: "r", regionName: "R" },
  );
  assert.equal(reversed.snapshot.programs[0].ages, null);
});

test("match typical ages in grades and honor specific topics in artwork", () => {
  assert.equal(matchesAge([2, 4], false, 2), true);
  assert.equal(matchesAge([0, 2], true, 5), true);
  assert.equal(matchesAge([0, 2], true, 8), true);
  assert.equal(matchesAge([0, 2], true, 9), false);
  assert.equal(matchesAge(null, false, 5), false);
  assert.equal(formatAges([-1, 1], true), "Grades TK–1");
  assert.equal(artTopic("Art Beat: Fairy Gardens Camp", ["arts"]), "arts");
  assert.equal(artTopic("Art Camp - The Great Outdoors", ["general"]), "arts");
  assert.equal(artTopic("Ancestral Survival Skills: The Art of the Scout", ["nature", "adventure"]), "nature");
  assert.equal(artTopic("Emergency Vet", ["stem"]), "stem");
  assert.equal(artTopic("Advanced Sailing", ["sports"]), "swim");
});

test("ages that start partway through a year read as years and months", () => {
  assert.equal(formatAges([4.42, 12]), "Ages 4 yr 5 mo to 12");
  assert.equal(formatAges([11.08, null]), "Ages 11 yr 1 mo and up");
  assert.equal(formatAges([5.5, 11]), "Ages 5½–11");
  assert.equal(formatAges([7, 9]), "Ages 7–9");
  assert.equal(formatAges([6, 6]), "Age 6");
  // A camp that takes children from 4 years 5 months is still one for a 4-year-old.
  assert.equal(matchesAge([4.42, 12], false, 4), true);
  assert.equal(matchesAge([4.42, 12], false, 3), false);
});

test("a sourced cutoff time rides with its deadline; date-only deadlines are unchanged", () => {
  const timed = record({ id: "timed-sunnyvale-ca", registration: { deadline: "2026-12-11", deadlineTime: "20:59" } });
  const plain = record({ id: "plain-sunnyvale-ca", registration: { deadline: "2026-12-11" } });
  const stray = record({ id: "stray-sunnyvale-ca", registration: { opens: "2026-12-01", deadlineTime: "20:59" } });
  const { snapshot, index } = buildSnapshot([timed, plain, stray].map((r) => JSON.stringify(r)), {
    dataCommit: "abc123", region: "santa-clara-county-ca", regionName: "Santa Clara County",
  });
  const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
  const programs = byId(snapshot.programs);
  assert.deepEqual(programs["timed-sunnyvale-ca"].registration, { deadline: "2026-12-11", deadlineTime: "20:59" });
  assert.deepEqual(programs["plain-sunnyvale-ca"].registration, { deadline: "2026-12-11" });
  assert.deepEqual(programs["stray-sunnyvale-ca"].registration, { opens: "2026-12-01" });
  const rows = byId(index.programs);
  assert.equal(rows["timed-sunnyvale-ca"].deadlineTime, "20:59");
  assert.equal("deadlineTime" in rows["plain-sunnyvale-ca"], false);
  assert.equal(formatCutoffTime("20:59"), "8:59 p.m. PT");
  assert.equal(formatCutoffTime("09:00"), "9 a.m. PT");
  assert.equal(formatCutoffTime("23:59"), "11:59 p.m. PT");
  assert.equal(formatRegistration(undefined, "2026-12-11", "2026-12-09", "20:59"), "Register by Dec 11, 2026, 8:59 p.m. PT");
  assert.equal(formatRegistration(undefined, "2026-12-11", "2026-12-09"), "Register by Dec 11, 2026");
});
