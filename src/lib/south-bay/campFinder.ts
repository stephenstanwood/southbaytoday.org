// ---------------------------------------------------------------------------
// South Bay Today — Camp Finder data for the static camp pages (build time)
// ---------------------------------------------------------------------------
// Reads the committed snapshot written by scripts/sync-camp-finder.mjs. Only
// Astro frontmatter imports this module: the full snapshot carries every
// field's source and must never ship to the browser. The /camps island reads
// the slim camp-finder-index.json instead.

import snapshotJson from "../../data/south-bay/camp-finder.json";
import { summarizePrice } from "./campPricing.mjs";
import { sessionPricePer } from "./campSchedule.mjs";
import {
  CITY_PAGE_MIN,
  OPERATOR_PAGE_MIN,
  TOPIC_LABELS,
  TOPIC_PAGE_MIN,
  formatAges,
  formatCents,
  formatPriceRange,
  formatRange,
  formatSessions,
  type CampTerm,
  type PricePer,
} from "./campFormat";

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
}

export interface CampRate {
  label: string;
  cents: number;
  kind?: "fee" | "aid" | "discount" | "care" | "drop-in";
}

export interface Program {
  id: string;
  name: string;
  operator: string;
  operatorSlug: string;
  kind: "day" | "overnight";
  city: string;
  citySlug: string;
  cities?: string[];
  venue?: string;
  variant?: string;
  address: Address | { multiple: Address[] } | null;
  /** `max` is null when the camp publishes only a minimum ("ages 12 and up"). */
  ages: { min: number; max: number | null; unit: "years" | "grades" } | null;
  /** The camp's own words on who may attend: grades, girls or boys only, auditions, prerequisites. */
  eligibility?: string;
  season: number;
  term: CampTerm;
  sessions: Array<{ start: string; end: string; term: CampTerm }>;
  price: { unit: PricePer; rates: CampRate[] } | null;
  summaryPrice?: [number, number, PricePer] | null;
  weeklyCents?: number;
  hours?: string[];
  fullDay?: boolean;
  halfDay?: boolean;
  extendedCare?: boolean;
  registration: { opens?: string; deadline?: string; deadlineTime?: string } | null;
  financialAid: "yes" | "no" | "not stated";
  topics: string[];
  url: string;
  urlIndex: number;
  checked: string | null;
  src: Record<string, [number, string]>;
}

interface Snapshot {
  schema: number;
  region: string;
  regionName: string;
  dataCommit: string | null;
  checkedThrough: string | null;
  counts: {
    programs: number;
    operators: number;
    cities: number;
    latestSeason: number;
    inLatestSeason: number;
    postedLatestSeason: number;
    postedLatestSummer: number;
  };
  urls: string[];
  programs: Program[];
}

export const CAMPS: Snapshot = snapshotJson as unknown as Snapshot;
export const LATEST_SEASON = CAMPS.counts.latestSeason;

const byId = new Map(CAMPS.programs.map((p) => [p.id, p]));

export function getProgram(id: string): Program | undefined {
  return byId.get(id);
}

/** The page a field came from and the day it was checked, when the record has one. */
export function sourceFor(program: Program, field: string): { url: string; checked: string } | null {
  const s = program.src[field];
  return s ? { url: CAMPS.urls[s[0]], checked: s[1] } : null;
}

export function sessionTuples(program: Program): Array<[string, string]> {
  return program.sessions.map((s) => [s.start, s.end]);
}

/** The billing unit shown beside the normalized headline tuition. */
export function pricePer(program: Program): PricePer {
  return priceRangeFor(program)?.[2] ?? sessionPricePer(program.price?.unit, program.sessions);
}

export function priceRangeFor(program: Program): [number, number, PricePer] | null {
  if (program.summaryPrice !== undefined) return program.summaryPrice;
  return summarizePrice(program.price, program.sessions).summaryPrice;
}

export function priceSummary(program: Program): string | null {
  return formatPriceRange(priceRangeFor(program));
}

/** "$588 YMCA member · $626 Community member" */
export function priceDetail(program: Program): string[] {
  return (program.price?.rates ?? []).map((r) => `${r.cents === 0 ? "Free" : formatCents(r.cents)} ${r.label}`);
}

/** One line for a list row: "Ages 7–9 · Jul 12–16 · $619/week". `eachDate` spells
 *  out every session: "Jan 4, Feb 12" instead of "2 sessions, Jan 4–Feb 12". */
export function programLine(program: Program, eachDate = false): string {
  const ages = formatAges(program.ages ? [program.ages.min, program.ages.max] : null, program.ages?.unit === "grades");
  // "2026 dates not posted yet" would be wrong once that season has passed.
  let dates = "No dates posted";
  if (eachDate && program.sessions.length) dates = program.sessions.map((s) => formatRange(s.start, s.end)).join(", ");
  else if (program.sessions.length || program.season === LATEST_SEASON) dates = formatSessions(sessionTuples(program), program.season);
  const price = priceSummary(program);
  return [ages, dates, price].filter(Boolean).join(" · ");
}

/** The camp's own address as one line, or the list of sites. */
export function addressLines(program: Program): string[] {
  const a = program.address;
  if (!a) return [];
  const one = (x: Address) => [x.street, x.city, [x.state, x.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return "multiple" in a ? a.multiple.map(one) : [one(a)];
}

function posted(program: Program): boolean {
  return program.season === LATEST_SEASON && program.sessions.length > 0;
}

function sortPrograms(list: Program[]): Program[] {
  // Current-year posted programs first, then the current year's undated ones,
  // then older seasons; alphabetical inside each.
  const tier = (p: Program) => p.season === LATEST_SEASON ? (posted(p) ? 0 : 1) : 2;
  return [...list].sort((a, b) => tier(a) - tier(b) || a.name.localeCompare(b.name) || a.city.localeCompare(b.city));
}

export interface Group {
  slug: string;
  name: string;
  programs: Program[];
}

function groupBy(labels: (p: Program) => Array<{ slug: string; name: string }>, list = CAMPS.programs): Group[] {
  const groups = new Map<string, Group>();
  for (const program of list) {
    for (const { slug, name } of labels(program)) {
      if (!groups.has(slug)) groups.set(slug, { slug, name, programs: [] });
      groups.get(slug)!.programs.push(program);
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, programs: sortPrograms(g.programs) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function programCities(program: Program): Array<{ slug: string; name: string }> {
  const city = { slug: program.citySlug, name: program.city };
  if (!program.cities?.length || !program.address || !("multiple" in program.address)) return [city];
  const cities = new Map([[city.slug, city]]);
  for (const location of program.address.multiple) {
    const slug = location.city.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (program.cities.includes(slug)) cities.set(slug, { slug, name: location.city });
  }
  return [...cities.values()];
}

export function groupByCity(list: Program[]): Group[] {
  return groupBy(programCities, list);
}

export const CITY_GROUPS = groupByCity(CAMPS.programs);
const operatorLabels = (p: Program) => [{ slug: p.operatorSlug, name: p.operator }];
export const OPERATOR_GROUPS = groupBy(operatorLabels);
export const TOPIC_GROUPS: Group[] = Object.keys(TOPIC_LABELS)
  .map((slug) => ({
    slug,
    name: TOPIC_LABELS[slug],
    programs: sortPrograms(CAMPS.programs.filter((p) => p.topics.includes(slug))),
  }))
  .filter((g) => g.programs.length > 0);

export const CITY_PAGES = CITY_GROUPS.filter((g) => g.programs.length >= CITY_PAGE_MIN);
export const TOPIC_PAGES = TOPIC_GROUPS.filter((g) => g.programs.length >= TOPIC_PAGE_MIN);
export const OPERATOR_PAGES = OPERATOR_GROUPS.filter((g) => g.programs.length >= OPERATOR_PAGE_MIN);

const cityPageSlugs = new Set(CITY_PAGES.map((g) => g.slug));
const topicPageSlugs = new Set(TOPIC_PAGES.map((g) => g.slug));
const operatorPageSlugs = new Set(OPERATOR_PAGES.map((g) => g.slug));

export const cityHref = (slug: string) => (cityPageSlugs.has(slug) ? `/camps/city/${slug}` : `/camps?city=${slug}`);
export const topicHref = (slug: string) => (topicPageSlugs.has(slug) ? `/camps/topic/${slug}` : `/camps?topic=${slug}`);
export const operatorHref = (slug: string) => (operatorPageSlugs.has(slug) ? `/camps/operator/${slug}` : null);

/** Feature operators with current dates and substantial selections first. */
export function groupByOperator(list: Program[]): Group[] {
  return groupBy(operatorLabels, list).sort((a, b) =>
    Number(b.programs.some(posted)) - Number(a.programs.some(posted)) ||
    b.programs.length - a.programs.length ||
    a.name.localeCompare(b.name),
  );
}

export function countPosted(list: Program[]): number {
  return list.filter(posted).length;
}

/** " 12 already have 2027 dates." for the list pages' intro. */
export function postedSentence(list: Program[]): string {
  const posted = countPosted(list);
  if (posted === 0) return ` None have ${LATEST_SEASON} dates posted yet.`;
  if (posted === 1) return ` One already has ${LATEST_SEASON} dates.`;
  if (posted === list.length) return ` All have ${LATEST_SEASON} dates.`;
  return ` ${posted} already have ${LATEST_SEASON} dates.`;
}

export function ageSpan(list: Program[]): string | null {
  const ages = list.flatMap((p) => p.ages ? [p.ages] : []);
  const spans = (["years", "grades"] as const).flatMap((unit) => {
    const span = ages.filter((a) => a.unit === unit);
    if (!span.length) return [];
    const youngest = Math.min(...span.map((a) => a.min));
    // A summary of many camps speaks in whole years; each camp's own row gives its exact start.
    const min = unit === "years" ? Math.floor(youngest) : youngest;
    const max = span.some((a) => a.max == null) ? null : Math.max(...span.map((a) => a.max as number));
    return [formatAges([min, max], unit === "grades")];
  });
  return spans.length ? spans.join(" · ") : null;
}

/** Camp programs in a city, for the "Summer camps in <City>" line on /city pages. */
export function campCountForCity(citySlug: string): number {
  return CITY_GROUPS.find((group) => group.slug === citySlug)?.programs.length ?? 0;
}
