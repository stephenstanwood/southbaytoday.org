import assert from "node:assert/strict";
import { test } from "node:test";
import { BREAK_CITY_PAGE_MIN, SCHOOL_BREAKS, breakCityRedirects, breakDateLabel, breakDates, breakLists, breakSpan, breakYears } from "./campBreaks";
import { CAMPS, CITY_GROUPS, LATEST_SEASON, type Program } from "./campFinder";
import {
  BREAK_PAGES, breakCoverage, breakInCity, breakPageFor, breakPages, breakSections, campListJsonLd, campListStats,
  campIsOver, campProgramJsonLd, campSearchMetadata, campTrail, cityBreakLinks, operatorBreakLinks,
} from "./campPages";

const camp: Program = {
  id: "sample-winter-camp",
  name: "Winter Camp",
  operator: "Sample Camp Operator",
  operatorSlug: "sample-camp-operator",
  kind: "day",
  city: "Sunnyvale",
  citySlug: "sunnyvale",
  address: { street: "755 S. Mathilda Ave", city: "Sunnyvale", state: "CA", zip: "94087" },
  ages: null,
  season: LATEST_SEASON,
  term: "winter-break",
  sessions: [{ start: "2027-01-02", end: "2027-01-03", term: "winter-break" }],
  price: null,
  summaryPrice: [14400, 15800, "session"],
  registration: null,
  financialAid: "not stated",
  topics: ["sports"],
  url: "https://example.org/holiday-brochure.pdf",
  urlIndex: 0,
  checked: null,
  src: {},
};

const trail = [{ name: "Winter break camps", path: "/camps/winter-break" }];

function programSchema(overrides: Partial<Program>, registrationHref?: string) {
  const json = campProgramJsonLd({ ...camp, ...overrides }, trail, "Camp details.", registrationHref);
  return JSON.parse(json)["@graph"][1];
}

test("each camp week gets its published date range, independent of feed order", () => {
  const weeks = [2, 9].map((day) => ({
    ...camp, id: `camp-${day}`, variant: `Jan ${day}`,
    sessions: [{ ...camp.sessions[0], start: `2027-01-0${day}`, end: day === 2 ? "2027-01-03" : "2027-01-10" }],
  }));
  const metadata = campSearchMetadata(weeks, "2026-12-15");
  assert.match(metadata.get("camp-2")!.title, /Winter Camp · Jan 2–3 · Sunnyvale/);
  assert.match(metadata.get("camp-9")!.title, /Jan 9–10/);
  assert.deepEqual(metadata, campSearchMetadata([...weeks].reverse(), "2026-12-15"));
});

test("a venue plus age group distinguishes parallel tracks at multiple campuses", () => {
  const tracks = ["East", "West"].flatMap((venue) => ["Ages 5–7", "Ages 8–10"].map((variant) => ({
    ...camp, id: venue + variant, venue, variant,
  })));
  const entries = [...campSearchMetadata(tracks, "2026-12-15").values()];
  assert.equal(new Set(entries.map((m) => m.title)).size, tracks.length);
  assert.equal(new Set(entries.map((m) => m.description)).size, tracks.length);
  assert.match(entries[0].title, /Ages 5–7 · East/);
});

test("preserve full names and distinguish day and overnight offers without inventing dates", () => {
  const name = "A program with a long official name that needs all of its words";
  const base = { ...camp, name, sessions: [], season: LATEST_SEASON - 1 };
  const programs: Program[] = [base, { ...base, id: "overnight", kind: "overnight" }];
  const entries = [...campSearchMetadata(programs, "2026-12-15").values()];
  assert.ok(entries[0].title.startsWith(name));
  assert.match(entries[0].title, /Day camp · Sunnyvale$/);
  assert.match(entries[1].title, /Overnight · Sunnyvale$/);
  assert.ok(entries[0].description.includes(String(base.season)));
  assert.match(entries[0].description, /No dates posted/);
});

/** Sample break camps: `on("winter-break", ["2026-12-28", "2026-12-30"])`. */
function on(term: Program["term"], ...sessions: Array<[string, string]>): Partial<Program> {
  return { term, sessions: sessions.map(([start, end]) => ({ start, end, term })) };
}
let made = 0;
const sample = (overrides: Partial<Program>): Program => ({ ...camp, id: `sample-${made += 1}-sunnyvale-ca`, ...overrides });
const ids = (programs: Program[]) => programs.map((p) => p.id);
const dates = (programs: Program[]) => programs.map((p) => p.sessions.map((s) => s.start.slice(5)).join(" "));

test("a break page lists a camp by its sessions and shows only the ones still ahead", () => {
  const both = sample({
    term: "winter-break",
    sessions: [
      { start: "2026-12-21", end: "2026-12-23", term: "winter-break" },
      { start: "2027-02-15", end: "2027-02-19", term: "winter-break" },
      { start: "2027-04-05", end: "2027-04-09", term: "spring-break" },
    ],
  });
  const lists = (slug: "winter-break" | "spring-break", today: string) => breakLists([both], slug, today);
  assert.deepEqual(dates(lists("winter-break", "2026-12-23").current), ["12-21 02-15"]);
  assert.deepEqual(dates(lists("winter-break", "2026-12-24").current), ["02-15"]);
  assert.deepEqual(dates(lists("spring-break", "2026-12-24").current), ["04-05"]);
  // Once its last session ends a camp is past, never current, and drops off after a year.
  assert.deepEqual(lists("winter-break", "2027-02-20").current, []);
  assert.deepEqual(dates(lists("winter-break", "2027-02-20").past), ["12-21 02-15"]);
  assert.deepEqual(lists("winter-break", "2028-02-20").past, []);
});

test("December break and Presidents' Week are separate lists, in calendar order", () => {
  const december = sample({ season: 2026, ...on("winter-break", ["2026-12-28", "2026-12-30"]) });
  const january = sample(on("winter-break", ["2027-01-04", "2027-01-08"]));
  const february = sample(on("winter-break", ["2027-02-16", "2027-02-19"]));
  const programs = [february, january, december];
  const names = (today: string) => breakSections("winter-break", breakLists(programs, "winter-break", today).current, "city")
    .map((list) => [list.name, ...dates(list.groups.flatMap((group) => group.programs))]);
  assert.deepEqual(names("2026-12-24"), [["December break", "12-28", "01-04"], ["Presidents’ Week", "02-16"]]);
  assert.deepEqual(names("2027-01-09"), [["Presidents’ Week", "02-16"]]);
  const coverage = (today: string) => breakCoverage("winter-break", breakLists(programs, "winter-break", today).current, today);
  assert.equal(coverage("2026-12-24"), ", for December break and Presidents’ Week");
  assert.equal(coverage("2027-01-09"), ", for Presidents’ Week");
});

test("a camp without dates is placed by its name and leaves when its break is over", () => {
  const undated = (name: string) => sample({ name, term: "winter-break", sessions: [], season: 2027 });
  const programs = [undated("President’s Day Camp"), undated("Ski Week Camp"), undated("Holiday Camp"), undated("Winter Camp")];
  const names = (today: string) => breakSections("winter-break", breakLists(programs, "winter-break", today).current, "city")
    .map((list) => `${list.name}: ${list.groups.flatMap((group) => group.programs).map((p) => p.name).join(", ")}`).sort();
  assert.deepEqual(names("2027-01-09"), [
    "Dates not posted yet: Winter Camp", "December break: Holiday Camp", "Presidents’ Week: President’s Day Camp, Ski Week Camp",
  ]);
  assert.equal(names("2027-02-19").length, 3);
  assert.deepEqual(names("2027-02-20"), ["Dates not posted yet: Winter Camp", "December break: Holiday Camp"]);
  assert.deepEqual(names("2028-01-01"), []);
});

test("school days off leaves out weekend clinics and evening events", () => {
  const holiday = sample(on("in-service", ["2027-01-18", "2027-01-18"]));
  const longWeekend = sample(on("in-service", ["2027-01-16", "2027-01-18"]));
  const sunday = sample(on("in-service", ["2027-01-17", "2027-01-17"]));
  const evening = sample({ ...on("in-service", ["2027-01-22", "2027-01-22"]), hours: ["5–8 p.m."] });
  const morning = sample({ ...on("in-service", ["2027-01-19", "2027-01-19"]), hours: ["9–11 a.m.", "4–6 p.m."] });
  const programs = [holiday, longWeekend, sunday, evening, morning];
  assert.deepEqual(ids(breakLists(programs, "school-days-off", "2026-12-24").current).sort(), ids([holiday, longWeekend, morning]).sort());
  // They're on no break page, so their own pages point at the directory's filter.
  const pages = breakPages(programs, "2026-12-24");
  assert.equal(breakPageFor(sunday, pages), null);
  assert.deepEqual(campTrail(sunday, pages), [
    { name: "School-break camps", path: "/camps?term=breaks" },
    { name: "Sunnyvale", path: "/camps?term=breaks&city=sunnyvale" },
  ]);
});

test("the date filter offers weeks for a break and named weekdays for days off", () => {
  const week = sample(on("spring-break", ["2027-04-05", "2027-04-09"], ["2027-04-17", "2027-04-18"]));
  assert.deepEqual(breakDates(week, "spring-break", "2027-04-01"), ["2027-04-05", "2027-04-12"]);
  assert.deepEqual(breakDates(week, "spring-break", "2027-04-10"), ["2027-04-12"]);
  assert.equal(breakDateLabel("2027-04-05", "spring-break"), "Week of Apr\u00a05");
  const off = sample(on("in-service", ["2027-01-16", "2027-01-19"]));
  assert.deepEqual(breakDates(off, "school-days-off", "2026-12-24"), ["2027-01-18", "2027-01-19"]);
  assert.equal(breakDateLabel("2027-01-18", "school-days-off"), "Mon, Jan\u00a018 (MLK Day)");
  assert.equal(breakDateLabel("2027-01-19", "school-days-off"), "Tue, Jan\u00a019");
  assert.equal(breakCoverage("school-days-off", [off], "2026-12-24"), ", for MLK Day and other days off");
  assert.equal(breakCoverage("school-days-off", [off], "2027-01-19"), "");
});

test("the year in a break page's title is the year of the dates still ahead", () => {
  const programs = [sample(on("winter-break", ["2026-12-28", "2026-12-30"])), sample(on("winter-break", ["2027-02-15", "2027-02-19"]))];
  const years = (today: string) => breakYears(breakLists(programs, "winter-break", today).current);
  assert.equal(years("2026-12-24"), "2026–27");
  assert.equal(years("2027-01-02"), "2027");
  assert.equal(years("2027-03-01"), null);
  assert.equal(breakSpan([programs[1]]), "Feb\u00a015–19, 2027");
  assert.equal(breakSpan(programs, "2026-12-29"), "Dec 29, 2026 – Feb 19, 2027");
});

test("a city gets a break page at twelve current camps, and its address keeps working below that", () => {
  const december = Array.from({ length: BREAK_CITY_PAGE_MIN }, () => sample(on("winter-break", ["2026-12-28", "2026-12-30"])));
  const february = sample({ ...on("winter-break", ["2027-02-15", "2027-02-19"]), city: "Gilroy", citySlug: "gilroy" });
  const programs = [...december, february];
  const winter = (today: string) => breakPages(programs, today)[0];
  assert.deepEqual(winter("2026-12-24").cities.map((city) => city.slug), ["sunnyvale"]);
  assert.deepEqual(Object.keys(breakCityRedirects(programs, "2026-12-24")), ["/camps/winter-break/gilroy"]);
  assert.deepEqual(winter("2026-12-31").cities, []);
  assert.deepEqual(breakCityRedirects(programs, "2026-12-31")["/camps/winter-break/sunnyvale"], { status: 302, destination: "/camps/winter-break" });

  assert.deepEqual(breakInCity(winter("2026-12-24"), "sunnyvale"), { href: "/camps/winter-break/sunnyvale", count: 12 });
  assert.deepEqual(breakInCity(winter("2026-12-24"), "gilroy"), { href: "/camps/winter-break#presidents-week-gilroy", count: 1 });
  assert.equal(breakInCity(winter("2026-12-31"), "sunnyvale"), null);
});

test("the links above a camp and its structured breadcrumb are the same trail", () => {
  const crumbs = (p: Program, pages = BREAK_PAGES) => JSON.parse(campProgramJsonLd(p, campTrail(p, pages), "Camp details."))["@graph"][0]
    .itemListElement.map((crumb: { name: string; item: string }) => [crumb.name, crumb.item.replace("https://southbaytoday.org", "")]);
  assert.deepEqual(crumbs(sample({ term: "summer" })).slice(0, 2), [["Summer camps", "/camps"], ["Sunnyvale", "/camps/city/sunnyvale"]]);

  const spring = sample({ name: "April Camp", ...on("spring-break", ["2027-04-05", "2027-04-09"]) });
  const pages = breakPages([spring], "2027-01-10");
  assert.deepEqual(campTrail(spring, pages), [
    { name: "Spring break camps", path: "/camps/spring-break" },
    { name: "Sunnyvale", path: "/camps/spring-break#city-sunnyvale" },
  ]);
  // A place on the county page isn't a page of its own, so search engines get the trail without it.
  assert.deepEqual(crumbs(spring, pages), [["Spring break camps", "/camps/spring-break"], ["April Camp", `/camps/${spring.id}`]]);
});

test("a break camp is over once its last session ends, and its search snippet says so", () => {
  const monday = sample({ name: "MLK Day Camp", ...on("in-service", ["2027-01-18", "2027-01-18"]) });
  const describe = (p: Program, today: string) => campSearchMetadata([p], today).get(p.id)!.description;
  assert.equal(campIsOver(monday, "2027-01-18"), false);
  assert.match(describe(monday, "2027-01-18"), /Each detail links to the camp’s own page\.$/);
  assert.equal(campIsOver(monday, "2027-01-19"), true);
  assert.match(describe(monday, "2027-01-19"), new RegExp(`${LATEST_SEASON} details: .* Check the camp’s page for new dates and prices\\.$`));

  // An older season stays current while a session is ahead; a summer waits for the next season.
  const december = sample({ ...on("winter-break", ["2026-12-28", "2026-12-30"]), season: LATEST_SEASON - 1 });
  assert.equal(campIsOver(december, "2026-12-30"), false);
  assert.match(describe(december, "2026-12-31"), new RegExp(`Check the camp’s page for ${LATEST_SEASON} dates and prices`));
  const summer = sample(on("summer", ["2027-06-14", "2027-06-18"]));
  assert.equal(campIsOver(summer, "2027-09-01"), false);
  assert.equal(campIsOver({ ...summer, season: LATEST_SEASON - 1 }, "2027-09-01"), true);
  assert.equal(campIsOver(sample({ term: "winter-break", sessions: [] }), "2027-01-10"), false);
});

test("a camp in two breaks belongs to the next one", () => {
  const both = sample({
    term: "winter-break",
    sessions: [
      { start: "2027-02-15", end: "2027-02-19", term: "winter-break" },
      { start: "2027-04-05", end: "2027-04-09", term: "spring-break" },
    ],
  });
  const slug = (today: string) => breakPageFor(both, breakPages([both], today))?.slug;
  assert.equal(slug("2027-01-10"), "winter-break");
  assert.equal(slug("2027-02-20"), "spring-break");
  assert.equal(slug("2027-05-01"), "spring-break");
});

test("break figures count every camp ahead, whatever season it was filed under", () => {
  const december = sample({ ...on("winter-break", ["2026-12-28", "2026-12-30"]), season: LATEST_SEASON - 1, summaryPrice: [20000, 30000, "week"] });
  const undated = sample({ term: "winter-break", sessions: [], summaryPrice: null });
  assert.equal(campListStats([december, undated], true).posted, 1);
  assert.equal(campListStats([december, undated], true).price, "$200–$300/week");
  assert.equal(campListStats([december, undated]).price, null);
});

test("an organization's link opens a break page searched for it", () => {
  const operator = { slug: "camp-friends", name: "Camp & Friends" };
  const pages = breakPages([sample({ ...on("spring-break", ["2027-04-05", "2027-04-09"]), operator: operator.name, operatorSlug: operator.slug })], "2027-01-10");
  const [link, ...rest] = operatorBreakLinks(operator, pages);
  assert.deepEqual(rest, []);
  assert.equal(link.href, "/camps/spring-break#q=Camp%20%26%20Friends");
  assert.equal(new URLSearchParams(new URL(link.href, "https://southbaytoday.org").hash.slice(1)).get("q"), operator.name);
});

test("a break page's list data names its place under /camps", () => {
  const [breadcrumb, list] = JSON.parse(campListJsonLd("Spring break camps in San José", "/camps/spring-break/san-jose", [camp, camp], [
    { name: "Camps", path: "/camps" }, { name: "Spring break camps", path: "/camps/spring-break" },
  ]))["@graph"];
  assert.deepEqual(breadcrumb.itemListElement.map((crumb: { position: number; name: string }) => `${crumb.position} ${crumb.name}`),
    ["1 Camps", "2 Spring break camps", "3 Spring break camps in San José"]);
  assert.equal(list.numberOfItems, 1);
});

test("the published camps: no camp sits on a break address, and every break link lands on a list", () => {
  const slugs = new Set<string>(SCHOOL_BREAKS.map(({ slug }) => slug));
  assert.deepEqual(CAMPS.programs.filter((p) => slugs.has(p.id)), []);
  assert.ok(BREAK_PAGES.length > 0);

  const targets = new Set(BREAK_PAGES.flatMap((page) => [
    page.path,
    ...page.cities.map((city) => `${page.path}/${city.slug}`),
    ...breakSections(page.slug, page.current, "city").flatMap((list) => list.groups.map((city) => `${page.path}#${list.id}-${city.slug}`)),
  ]));
  for (const page of BREAK_PAGES) {
    for (const city of page.cities) assert.ok(city.programs.length >= BREAK_CITY_PAGE_MIN, `${page.slug} ${city.slug}`);
  }
  for (const city of CITY_GROUPS) for (const { href } of cityBreakLinks(city.slug)) assert.ok(targets.has(href), href);
  for (const p of CAMPS.programs.filter((program) => program.term !== "summer")) {
    for (const { path } of campTrail(p)) assert.ok(targets.has(path) || path.startsWith("/camps?term=breaks"), `${p.id}: ${path}`);
  }
});

test("a scheduled camp includes the reviewed organizer but preserves brochure pricing without a ticket URL", () => {
  const event = programSchema({ operator: "Lifetime Activities", operatorSlug: "lifetime-activities" });
  assert.equal(event["@type"], "Event");
  assert.equal(event.eventStatus, "https://schema.org/EventScheduled");
  assert.deepEqual(event.organizer, {
    "@type": "Organization",
    name: "Lifetime Activities",
    url: "https://www.lifetimeactivities.com/",
  });
  assert.deepEqual(event.offers, { "@type": "AggregateOffer", lowPrice: 144, highPrice: 158, priceCurrency: "USD" });
});

test("a reviewed registration landing can be used when the camp page links to it", () => {
  const url = "https://stanfordmenssoccercamps.totalcamps.com/shop/product/714344";
  const program = { operator: "Stanford Men’s Soccer", operatorSlug: "stanford-men-s-soccer", url };
  const event = programSchema({ ...program, summaryPrice: [33000, 33000, "session"] });
  assert.equal(event.organizer.url, "https://gostanford.com/sports/mens-soccer");
  assert.deepEqual(event.offers, { "@type": "Offer", price: 330, priceCurrency: "USD", url });
  assert.equal(programSchema({ ...program, url: "https://example.org/a-different-camp" }).offers.url, undefined);
});

test("an unreviewed organizer source is omitted and an existing direct registration link is retained", () => {
  const url = "https://example.org/register/sample-winter-camp";
  const event = programSchema({ url }, url);
  assert.equal(event.organizer, undefined);
  assert.equal(event.offers.url, url);
});

test("a camp with repeated sessions retains its Course provider and course instances", () => {
  const course = programSchema({ sessions: [...camp.sessions, { start: "2027-01-09", end: "2027-01-10", term: "winter-break" }] });
  assert.equal(course["@type"], "Course");
  assert.deepEqual(course.provider, { "@type": "Organization", name: camp.operator });
  assert.equal(course.eventStatus, undefined);
  assert.equal(course.hasCourseInstance.length, 2);
});
