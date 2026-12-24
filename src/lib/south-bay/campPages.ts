import { CITIES } from "./cities";
import { CAMPS, LATEST_SEASON, ageSpan, cityHref, countPosted, groupByCity, groupByOperator, priceRangeFor, programCities, programLine, sessionTuples, type Group, type Program } from "./campFinder";
import { SCHOOL_BREAKS, breakCitySlugs, breakDates, breakLists, breakParts, breakSpan, bySession, holidayName, type BreakPart, type BreakSlug, type SchoolBreak } from "./campBreaks";
import { TOPIC_LABELS, formatPriceRange, formatSessions, type PricePer } from "./campFormat";
import { todayPT } from "./useTodayPT";

export const CAMPS_ORIGIN = "https://southbaytoday.org";
export const CAMPS_OG_IMAGE = CAMPS_ORIGIN + "/og/og-camps.jpg";
export const BREAKS_OG_IMAGE = CAMPS_ORIGIN + "/og/og-camps-breaks.jpg";

// Field citations can point to a brochure or registration vendor. Use the
// organizer's own site and check any additional registration landing directly.
const eventSources = new Map<string, { organizerUrl: string; registrationPage?: string }>([
  ["lifetime-activities", { organizerUrl: "https://www.lifetimeactivities.com/" }],
  ["ramon-moreno-school-of-ballet", {
    organizerUrl: "https://www.ramonmorenoballet.com/",
    registrationPage: "https://www.ramonmorenoballet.com/winter-intensive",
  }],
  ["stanford-men-s-soccer", {
    organizerUrl: "https://gostanford.com/sports/mens-soccer",
    // Stanford Athletics links to the camp's Teamworks store from its Winter ID Clinic announcement.
    registrationPage: "https://stanfordmenssoccercamps.totalcamps.com/shop/product/714344",
  }],
]);

export const CAMP_TERM_LABELS = {
  summer: "Summer",
  "winter-break": "Winter break",
  "spring-break": "Spring break",
  "in-service": "School days off",
};

export const isSummerCamp = (p: Program) => !p.term || p.term === "summer";

/** Whether a listing's dates are behind it: an older season's, or a school
 *  break's once its last session ends. An older season with a session still
 *  ahead (December's winter break) isn't over. */
export function campIsOver(p: Program, today: string): boolean {
  if (p.sessions.some((s) => s.end >= today)) return false;
  return p.season !== LATEST_SEASON || (!isSummerCamp(p) && p.sessions.length > 0);
}

/** The share card for a program's own page. */
export const campOgImage = (p: Program) => isSummerCamp(p) ? CAMPS_OG_IMAGE : BREAKS_OG_IMAGE;

// ── School breaks: /camps/<break> and /camps/<break>/<city> ─────────────────
// campBreaks.ts decides which programs each break lists on a given day.

export interface BreakPage extends SchoolBreak {
  path: string;
  /** Programs with dates ahead or not posted yet, then the past year's that have ended. */
  current: Program[];
  past: Program[];
  /** The cities with a page of their own for this break. */
  cities: Group[];
}

/** A page for each school break that has programs. */
export function breakPages(programs: Program[], today: string): BreakPage[] {
  return SCHOOL_BREAKS.flatMap((school) => {
    const { current, past } = breakLists(programs, school.slug, today);
    if (!current.length && !past.length) return [];
    const withPage = breakCitySlugs(current);
    const cities = groupByCity(current).filter((city) => withPage.has(city.slug));
    return [{ ...school, path: `/camps/${school.slug}`, current, past, cities }];
  });
}

export const BREAK_PAGES = breakPages(CAMPS.programs, todayPT());

export interface BreakSection extends BreakPart {
  groups: Group[];
}

/** A break page's lists, grouped by city or by organization, soonest camps first. */
export function breakSections(slug: BreakSlug, programs: Program[], by: "city" | "operator"): BreakSection[] {
  return breakParts(slug, programs).map((part) => {
    const groups = by === "city" ? groupByCity(part.programs)
      : groupByOperator(part.programs).sort((a, b) => b.programs.length - a.programs.length || a.name.localeCompare(b.name));
    return { ...part, id: part.name ? part.id : by, groups: groups.map((group) => ({ ...group, programs: bySession(group.programs) })) };
  });
}

const inCity = (p: Program, slug: string) => programCities(p).some((city) => city.slug === slug);

/** Where a break's camps in one city are listed: the city's own page, or its
 *  group on the county page (the one holding `near`, when that's there). Null
 *  when the city has none ahead. */
export function breakInCity(page: BreakPage, citySlug: string, near?: Program): { href: string; count: number } | null {
  const programs = page.current.filter((p) => inCity(p, citySlug));
  if (!programs.length) return null;
  if (page.cities.some((city) => city.slug === citySlug)) return { href: `${page.path}/${citySlug}`, count: programs.length };
  const parts = breakParts(page.slug, programs);
  const part = parts.find((list) => list.programs.some((p) => p.id === near?.id)) ?? parts[0];
  return { href: `${page.path}#${part.id}-${citySlug}`, count: programs.length };
}

export interface BreakLink {
  label: string;
  href: string;
}

/** A city's links to each break it has camps for. */
export function cityBreakLinks(citySlug: string, pages = BREAK_PAGES): BreakLink[] {
  return pages.flatMap((page) => {
    const here = breakInCity(page, citySlug);
    return here ? [{ label: page.link, href: here.href }] : [];
  });
}

/** An organization's links to each break it runs camps for. The page opens
 *  already searched for the organization (CampBrowse.astro reads the hash). */
export function operatorBreakLinks(operator: Pick<Group, "slug" | "name">, pages = BREAK_PAGES): BreakLink[] {
  return pages.filter((page) => page.current.some((p) => p.operatorSlug === operator.slug))
    .map((page) => ({ label: page.link, href: `${page.path}#q=${encodeURIComponent(operator.name)}` }));
}

/** The break page that lists a program: the one for its next session, or for
 *  its last once they've all ended. */
export function breakPageFor(p: Program, pages = BREAK_PAGES): BreakPage | null {
  const listedOn = (key: "current" | "past") => pages.flatMap((page) => {
    const listed = page[key].find((other) => other.id === p.id);
    return listed ? [{ page, starts: listed.sessions[0]?.start ?? "9999" }] : [];
  }).sort((a, b) => a.starts.localeCompare(b.starts));
  return (listedOn("current")[0] ?? listedOn("past").at(-1))?.page ?? null;
}

const listNames = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** What a break page's dates cover, to finish its summary line. */
export function breakCoverage(slug: BreakSlug, programs: Program[], today: string): string {
  if (slug === "spring-break") {
    const span = breakSpan(programs, today);
    return span ? `, ${span}` : "";
  }
  const names = slug === "winter-break"
    ? breakParts(slug, programs).flatMap((part) => part.name && part.programs.some((p) => p.sessions.length) ? [part.name] : [])
    : daysOffNames(programs, today);
  return names.length ? `, for ${listNames.format(names)}` : "";
}

/** "MLK Day, Memorial Day and other days off". With no holiday ahead there's
 *  nothing to name. */
function daysOffNames(programs: Program[], today: string): string[] {
  const days = [...new Set(programs.flatMap((p) => breakDates(p, "school-days-off", today)))].sort();
  const holidays = [...new Set(days.flatMap((day) => holidayName(day) ?? []))];
  return holidays.length && days.some((day) => !holidayName(day)) ? [...holidays, "other days off"] : holidays;
}

// Separate sessions can have identical names and cities. Use the same distinction
// across siblings, without making the title depend on their order or URL slugs.
function sessionLabel(p: Program) {
  return p.sessions.length ? formatSessions(sessionTuples(p), p.season).replaceAll("\u00a0", " ") : "";
}

function campQualifier(group: Program[]) {
  const choices = [
    (p: Program) => p.variant,
    (p: Program) => p.venue,
    (p: Program) => p.kind === "overnight" ? "Overnight" : "Day camp",
    (p: Program) => p.operator,
    (p: Program) => [p.variant, p.venue].filter(Boolean).join(" · "),
    sessionLabel,
    (p: Program) => String(p.season),
  ];
  return choices.find((choice) => {
    const labels = group.map(choice);
    return labels.every(Boolean) && new Set(labels).size === group.length;
  });
}

export function campSearchMetadata(programs: Program[], today: string) {
  const metadata = new Map<string, { title: string; description: string }>();
  const entries = [];
  const groups = Map.groupBy(programs, (p) => JSON.stringify([p.name, p.city, isSummerCamp(p)]));
  for (const group of groups.values()) {
    const qualify = group.length > 1 ? campQualifier(group) : undefined;
    for (const p of group) {
      const label = qualify?.(p);
      const dates = sessionLabel(p);
      const detail = label && dates.startsWith(label + "–") ? dates : label;
      const term = isSummerCamp(p) ? "summer camp" : "school-break camp";
      const full = `${p.name}, ${p.city} ${term}`;
      // Keep the full program name and the decision a parent needs to make.
      // Drop the generic label and site suffix first on long search results.
      const core = detail || full.length > 70 ? [p.name, detail, p.city].filter(Boolean).join(" · ") : full;
      const branded = core + " — South Bay Today";
      const title = branded.length <= 70 ? branded : core;
      // Dates and prices that are over must not read like a new offer in search.
      const over = campIsOver(p, today);
      const facts = over ? `${p.season} details: ${programLine(p)}` : programLine(p);
      const note = over ? `Check the camp’s page for ${p.season === LATEST_SEASON ? "new" : LATEST_SEASON} dates and prices.` : "Each detail links to the camp’s own page.";
      const description = `${p.operator} in ${p.city}. ${facts}. ${note}`;
      entries.push({ p, title, core, description, facts });
    }
  }
  // Programs at the same school often share dates, fees and ages. Use their
  // actual names instead of repeating the same generic source sentence.
  for (const peers of Map.groupBy(entries, (entry) => entry.description).values()) {
    const names = new Set(peers.map(({ p }) => p.name));
    for (const { p, title, core, facts, description } of peers) {
      if (peers.length === 1 && description.length <= 165) {
        metadata.set(p.id, { title, description });
        continue;
      }
      const label = names.size === peers.length ? `${p.name} in ${p.city}` : core;
      const specific = `${label}. ${p.operator} · ${facts}.`;
      metadata.set(p.id, { title, description: specific.length <= 165 ? specific : `${label}. ${facts}.` });
    }
  }
  return metadata;
}

export function campCityGuide(slug: string) {
  return CITIES.some((city) => city.id === slug) ? "/city/" + slug : null;
}

export function campListArt(programs: Program[]) {
  return rankedTopics(programs)[0]?.slug ?? "general";
}

export function rankedTopics(programs: Program[]) {
  const counts = new Map<string, number>();
  for (const p of programs) {
    for (const topic of p.topics) {
      if (TOPIC_LABELS[topic]) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }
  return [...counts].map(([slug, count]) => ({ slug, count, name: TOPIC_LABELS[slug] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The figures over a list. A school-break page passes `ahead`: its programs all
 *  still have dates to come, whichever season they were filed under. */
export function campListStats(programs: Program[], ahead = false) {
  const current = ahead ? programs : programs.filter((p) => p.season === LATEST_SEASON);
  const prices = new Map<PricePer, { min: number; max: number; count: number }>();
  for (const p of current) {
    const range = priceRangeFor(p);
    if (!range) continue;
    const [min, max, per] = range;
    const previous = prices.get(per);
    prices.set(per, {
      min: Math.min(previous?.min ?? min, min),
      max: Math.max(previous?.max ?? max, max),
      count: (previous?.count ?? 0) + 1,
    });
  }
  // Report one comparable range. A two-week session is a different unit from a week.
  const mostCommon = [...prices].sort((a, b) => b[1].count - a[1].count)[0];
  const [unit, range] = mostCommon ?? [];
  const price = unit && range
    ? range.min === 0 && range.max > 0
      ? "Free to " + formatPriceRange([range.max, range.max, unit])
      : formatPriceRange([range.min, range.max, unit])
    : null;
  return {
    posted: ahead ? programs.filter((p) => p.sessions.length > 0).length : countPosted(programs),
    price,
    ages: ageSpan(programs),
    aid: programs.filter((p) => p.financialAid === "yes").length,
  };
}

export type Crumb = { name: string; path: string };

const SUMMER_CAMPS: Crumb = { name: "Summer camps", path: "/camps" };

/** The links above a program's name: its season's list, then its city's. */
export function campTrail(p: Program, pages = BREAK_PAGES): Crumb[] {
  if (isSummerCamp(p)) return [SUMMER_CAMPS, { name: p.city, path: cityHref(p.citySlug) }];
  // A weekend clinic or a drop-off evening is on no break page; the directory's filter has it.
  const page = breakPageFor(p, pages);
  const city = page && breakInCity(page, p.citySlug, p);
  return [
    page ? { name: page.link, path: page.path } : { name: "School-break camps", path: "/camps?term=breaks" },
    { name: p.city, path: city?.href ?? `/camps?term=breaks&city=${p.citySlug}` },
  ];
}

function breadcrumb(crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    // A city's group on a longer page isn't a page, so it stays out of the trail search engines read.
    itemListElement: crumbs.filter((crumb) => !crumb.path.includes("#")).map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: CAMPS_ORIGIN + crumb.path,
    })),
  };
}

function campJsonLd(nodes: object[]) {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}

export function campListJsonLd(heading: string, path: string, programs: Program[], parents: Crumb[] = [SUMMER_CAMPS]) {
  const items = [...new Map(programs.map((p) => [p.id, p])).values()];
  return campJsonLd([
    breadcrumb([...parents, { name: heading, path }]),
    {
      "@type": "ItemList",
      name: heading,
      numberOfItems: items.length,
      itemListElement: items.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        url: CAMPS_ORIGIN + "/camps/" + p.id,
      })),
    },
  ]);
}

export function campProgramJsonLd(p: Program, trail: Crumb[], description: string, registrationHref?: string) {
  const url = CAMPS_ORIGIN + "/camps/" + p.id;
  const nodes: object[] = [breadcrumb([...trail, { name: p.name, path: "/camps/" + p.id }])];
  if (p.season !== LATEST_SEASON || p.sessions.length === 0) return campJsonLd(nodes);

  const address = p.address && !("multiple" in p.address) ? p.address : null;
  const location = address?.street && address.city ? {
    "@type": "Place",
    name: p.venue || address.street,
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      addressLocality: address.city,
      addressRegion: address.state,
      postalCode: address.zip,
      addressCountry: "US",
    },
  } : undefined;
  const organization = { "@type": "Organization", name: p.operator };
  const dates = p.sessions.map((s) => ({ startDate: s.start, endDate: s.end }));
  const isEvent = dates.length === 1 && location;
  const source = isEvent ? eventSources.get(p.operatorSlug) : undefined;
  // An additional registration landing must also be linked on the camp page.
  const offerUrl = source?.registrationPage === p.url ? p.url : registrationHref;
  const summaryPrice = priceRangeFor(p);
  const offers = summaryPrice ? {
    ...(summaryPrice[0] === summaryPrice[1]
      ? { "@type": "Offer", price: summaryPrice[0] / 100 }
      : { "@type": "AggregateOffer", lowPrice: summaryPrice[0] / 100, highPrice: summaryPrice[1] / 100 }),
    priceCurrency: "USD",
    url: offerUrl,
  } : undefined;
  const core = { name: p.name, description, url, image: campOgImage(p), offers };
  if (isEvent) {
    nodes.push({
      "@type": "Event",
      ...core,
      ...dates[0],
      location,
      eventStatus: "https://schema.org/EventScheduled",
      ...(source && { organizer: { ...organization, url: source.organizerUrl } }),
    });
  } else {
    nodes.push({
      "@type": "Course",
      ...core,
      provider: organization,
      hasCourseInstance: dates.map((date) => ({ "@type": "CourseInstance", ...date, location })),
    });
  }
  return campJsonLd(nodes);
}
