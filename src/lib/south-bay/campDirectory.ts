import { TOPIC_LABELS, hasUpcomingSession, matchesAge, runsDuringWeek, type AgeRange, type PricePer } from "./campFormat";

export interface CampRow {
  id: string;
  name: string;
  op: number;
  city: string;
  cities?: string[];
  season: number;
  term: string;
  topics: string[];
  ages?: AgeRange;
  grades?: boolean;
  sessions?: Array<[string, string]>;
  breakSessions?: Array<[string, string]>;
  price?: [number, number, PricePer];
  weeklyCents?: number;
  aid?: boolean;
  overnight?: boolean;
  opens?: string;
  deadline?: string;
  deadlineTime?: string;
  fullDay?: boolean;
  halfDay?: boolean;
  extendedCare?: boolean;
  hours?: string;
  venue?: string;
  variant?: string;
  searchText?: string;
  dateSummary?: string;
}

interface Place {
  slug: string;
  name: string;
}
export interface CampIndex {
  latestSeason: number;
  checkedThrough: string | null;
  programs: CampRow[];
  weeks: Array<{ start: string; end: string; label: string }>;
  operators: Place[];
  cities: Place[];
  stillToCheck: Array<{ name: string; city: string; url: string }>;
}

export const PAGE = 24;
export const AGES = Array.from({ length: 17 }, (_, i) => String(i + 2));
export const SORTS = {
  soonest: "Soonest first",
  price: "Lowest weekly cost",
  name: "A to Z",
  opening: "Registration date",
};
export const CARE = { fullDay: "Full day", halfDay: "Half day", extendedCare: "Extended care" };
export type Filters = {
  q: string;
  city: string[];
  topic: string;
  age: string;
  week: string[];
  allWeeks: boolean;
  breaks: boolean;
  aid: boolean;
  posted: boolean;
  overnight: boolean;
  care: keyof typeof CARE | "";
  budget: string;
  opening: boolean;
  sort: keyof typeof SORTS;
};
export const EMPTY: Filters = {
  q: "",
  city: [],
  topic: "",
  age: "",
  week: [],
  allWeeks: false,
  breaks: false,
  aid: false,
  posted: false,
  overnight: false,
  care: "",
  budget: "",
  opening: false,
  sort: "soonest",
};

export function readFilters(search: string, index: CampIndex): Filters {
  const sp = new URLSearchParams(search);
  const pick = (k: string, valid: string[]) => valid.find((v) => v === sp.get(k)) ?? "";
  const many = (k: string, valid: string[]) => [
    ...new Set(sp.getAll(k).filter((v) => valid.includes(v))),
  ];
  return {
    q: sp.get("q") ?? "",
    age: pick("age", [...AGES, "unknown"]),
    topic: pick("topic", Object.keys(TOPIC_LABELS)),
    city: many(
      "city",
      index.cities.map((c) => c.slug),
    ),
    week: many(
      "week",
      index.weeks.map((w) => w.start),
    ),
    breaks: sp.get("term") === "breaks",
    aid: sp.get("aid") === "1",
    posted: sp.get("posted") === "1",
    overnight: sp.get("overnight") === "1",
    opening: sp.get("opening") === "1",
    allWeeks: sp.get("match") === "all",
    sort: (pick("sort", Object.keys(SORTS)) || "soonest") as Filters["sort"],
    care: pick("care", Object.keys(CARE)) as Filters["care"],
    budget: pick("budget", ["free", "300", "500", "700"]),
  };
}

export function writeFilters(f: Filters) {
  const sp = new URLSearchParams();
  for (const k of ["q", "age", "topic", "care", "budget"] as const)
    if (f[k].trim()) sp.set(k, f[k].trim());
  for (const k of ["city", "week"] as const) for (const v of f[k]) sp.append(k, v);
  for (const k of ["aid", "posted", "overnight", "opening"] as const) if (f[k]) sp.set(k, "1");
  if (f.breaks) sp.set("term", "breaks");
  if (f.allWeeks && f.week.length) sp.set("match", "all");
  if (f.sort !== "soonest") sp.set("sort", f.sort);
  return sp.toString();
}

const fold = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(theatre|theater)\b/g, "theater")
    .replace(/\b(equestrian|horseback|horse riding|horseback riding)\b/g, "horse")
    .replace(/\b(coding|programming|computer programming)\b/g, "coding");

/** An official provider link can answer a search while its listing is still being verified. */
export function matchingLeads(index: CampIndex, query: string) {
  const words = fold(query)
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 1 && !["at", "camp", "camps", "summer", "in"].includes(word));
  if (!words.length) return [];
  return index.stillToCheck.filter((lead) => {
    const name = fold(lead.name);
    const location = fold(lead.city);
    return (
      words.some((word) => name.includes(word)) &&
      words.every((word) => name.includes(word) || location.includes(word))
    );
  });
}

const haystacks = new WeakMap<CampIndex, Map<string, string>>();
function haystack(row: CampRow, index: CampIndex) {
  let cache = haystacks.get(index);
  if (!cache) {
    cache = new Map();
    haystacks.set(index, cache);
  }
  if (!cache.has(row.id))
    cache.set(
      row.id,
      fold(
        [
          row.name,
          index.operators[row.op]?.name,
          row.city,
          ...(row.cities ?? []),
          row.venue,
          row.variant,
          row.searchText,
          row.id,
          ...row.topics.map((t) => TOPIC_LABELS[t]),
        ]
          .join(" ")
          .replace(/-/g, " "),
      ),
    );
  return cache.get(row.id)!;
}

export function termRows(index: CampIndex, breaks: boolean) {
  if (!breaks) return index.programs.filter((r) => r.term === "summer");
  return index.programs.flatMap((r) =>
    r.term !== "summer" ? [r] : r.breakSessions?.length ? [{ ...r, sessions: r.breakSessions }] : [],
  );
}
/** Summer listings count as posted once the newest season has dates. School
 *  breaks count while a session is still ahead, whatever season the camp filed
 *  them under: December's winter break belongs to the season before. */
export const posted = (row: CampRow, index: CampIndex, today: string, breaks = false) =>
  breaks
    ? hasUpcomingSession(row.sessions, today)
    : row.season === index.latestSeason && !!row.sessions?.length;
export const openingSoon = (row: CampRow, today: string) => !!row.opens && row.opens > today;
const inWeek = (r: CampRow, w: CampIndex["weeks"][number], latest: number) =>
  r.season === latest && runsDuringWeek(r.sessions, w.start, w.end);

export function findCamps(
  index: CampIndex,
  f: Filters,
  today: string,
  pool = termRows(index, f.breaks),
) {
  const words = fold(f.q.trim()).split(/\s+/).filter(Boolean);
  const base = pool.filter((r) => {
    if (f.city.length && !f.city.some((c) => c === r.city || r.cities?.includes(c))) return false;
    if (f.topic && !r.topics.includes(f.topic)) return false;
    if ((f.aid && !r.aid) || (f.overnight && !r.overnight) || (f.posted && !posted(r, index, today, f.breaks)))
      return false;
    if ((f.opening && !openingSoon(r, today)) || (f.care && !r[f.care])) return false;
    if (f.age === "unknown" ? !!r.ages : f.age && !matchesAge(r.ages, !!r.grades, Number(f.age)))
      return false;
    if (
      f.budget === "free"
        ? r.price?.[1] !== 0
        : f.budget && (r.weeklyCents ?? Infinity) > Number(f.budget) * 100
    )
      return false;
    return !words.length || words.every((w) => haystack(r, index).includes(w));
  });
  const selected = f.breaks ? [] : index.weeks.filter((w) => f.week.includes(w.start));
  const results = base.filter(
    (r) =>
      !selected.length ||
      (f.allWeeks
        ? selected.every((w) => inWeek(r, w, index.latestSeason))
        : selected.some((w) => inWeek(r, w, index.latestSeason))),
  );
  const tier = (r: CampRow) =>
    posted(r, index, today, f.breaks) ? 0 : r.season === index.latestSeason ? 1 : 2;
  const current = (r: CampRow) => (f.breaks ? posted(r, index, today, true) : r.season === index.latestSeason);
  const next = (r: CampRow) => r.sessions?.find((s) => s[1] >= today)?.[0] ?? "9999";
  results.sort((a, b) => {
    if (f.sort === "opening") {
      const cmp = (openingSoon(a, today) ? a.opens! : "9999").localeCompare(
        openingSoon(b, today) ? b.opens! : "9999",
      );
      if (cmp) return cmp;
    }
    if (f.sort === "price") {
      const first = Number(current(b)) - Number(current(a));
      const cmp = (a.weeklyCents ?? Infinity) - (b.weeklyCents ?? Infinity);
      if (first || cmp) return first || cmp;
    }
    if (f.breaks && f.sort === "soonest") {
      const cmp = next(a).localeCompare(next(b));
      if (cmp) return cmp;
    }
    return (
      tier(a) - tier(b) ||
      (f.sort === "soonest" ? next(a).localeCompare(next(b)) : 0) ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id)
    );
  });
  const weekCounts = index.weeks.map((w) => base.filter((r) => inWeek(r, w, index.latestSeason)).length);
  return { results, weekCounts };
}

export function counts(rows: CampRow[], key: (r: CampRow) => string[]) {
  const out: Record<string, number> = {};
  for (const r of rows) for (const k of new Set(key(r))) out[k] = (out[k] ?? 0) + 1;
  return out;
}
export function termStats(rows: CampRow[], index: CampIndex, today: string, breaks = false) {
  return {
    total: rows.length,
    posted: rows.filter((r) => posted(r, index, today, breaks)).length,
    upcoming: rows.some((r) => openingSoon(r, today)),
    topics: counts(rows, (r) => r.topics),
    cityCount: new Set(rows.flatMap((r) => [r.city, ...(r.cities ?? [])])).size,
    cities: counts(rows, (r) => [r.city, ...(r.cities ?? [])]),
    operators: counts(rows, (r) => [index.operators[r.op].slug]),
  };
}
export function makeSeed(index: CampIndex, today: string) {
  const summer = termRows(index, false);
  const { results, weekCounts } = findCamps(index, EMPTY, today, summer);
  return {
    index: { ...index, programs: results.slice(0, PAGE) },
    weekCounts,
    stats: termStats(summer, index, today),
  };
}
export type CampSeed = ReturnType<typeof makeSeed>;
