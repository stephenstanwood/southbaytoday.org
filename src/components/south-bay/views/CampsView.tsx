import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type FormEvent,
  type MouseEvent,
} from "react";
import { track } from "@vercel/analytics";
import {
  EMPTY,
  SORTS,
  CARE,
  PAGE,
  AGES,
  findCamps,
  matchingLeads,
  readFilters,
  writeFilters,
  termRows,
  termStats,
  type CampIndex,
  type CampRow as Row,
  type CampSeed,
  type Filters,
} from "../../../lib/south-bay/campDirectory";
import { SummerPlanner, useSummerPlan } from "../camps/SummerPlanner";
import CampMap from "../camps/CampMap";
import { useTodayPT } from "../../../lib/south-bay/useTodayPT";
import {
  CITY_PAGE_MIN,
  OPERATOR_PAGE_MIN,
  TOPIC_ART,
  TOPIC_COLOR,
  TOPIC_LABELS,
  TOPIC_PAGE_MIN,
  artTopic,
  formatAges,
  formatPriceRange,
  formatRegistration,
  formatSessions,
  fullDate,
  formatCents,
} from "../../../lib/south-bay/campFormat";

// ---------------------------------------------------------------------------
// The /camps directory. Its list is camp-finder-index.json, the slim side of
// the sourced camp records (scripts/sync-camp-finder.mjs); each card links to
// the program's own static page, where every fact shows its source. The art
// is a committed Recraft set (scripts/camps/generate-camp-art.mjs).
// ---------------------------------------------------------------------------

const fmt = (n: number) => n.toLocaleString("en-US");
const REGIONS: Record<string, string[]> = {
  "West Valley": ["campbell", "cupertino", "los-gatos", "monte-sereno", "saratoga"],
  "North County": [
    "palo-alto",
    "stanford",
    "los-altos",
    "los-altos-hills",
    "mountain-view",
    "sunnyvale",
  ],
  "San José": ["san-jose", "alviso"],
  "South County": ["morgan-hill", "san-martin", "gilroy"],
};
const toggleItem = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
// Log short camp searches. Leave contact details, URLs and pasted prose out of analytics.
function searchDemand(query: string) {
  const words = query.toLowerCase().trim().replace(/\s+/g, " ");
  return /[@:/]|(?:\d[\s().+-]*){6,}/.test(words) || words.length > 70 || words.split(" ").length > 8
    ? ""
    : words;
}
function logDemand(name: string, values: Record<string, string | number | boolean>) {
  try {
    track(name, values);
  } catch {
    /* Filtering also works offline. */
  }
}

/** A plain click (no new-tab modifier) that the page can handle in place. */
const plainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function scrollToResults() {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById("camps-results")
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function Hero({
  filters,
  index,
  stats,
  change,
  onFind,
  onPlan,
  saved,
}: {
  filters: Filters;
  index: CampIndex;
  stats: CampSeed["stats"];
  change: (update: Partial<Filters>, typing?: boolean) => void;
  onFind: () => void;
  onPlan: () => void;
  saved: number;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onFind();
  };
  return (
    <section className="camps-hero" aria-labelledby="camps-hero-title">
      <div className="camps-hero-art">
        <img
          src="/images/camps/hero.webp"
          alt=""
          width={1440}
          height={810}
          fetchPriority="high"
          decoding="async"
        />
        <span className="camps-hero-sticker" aria-hidden="true">
          {filters.breaks ? "School breaks" : `Summer ${index.latestSeason}`}
        </span>
      </div>

      <div className="camps-hero-body">
        <div className="camps-hero-copy">
          <h1 id="camps-hero-title" className="camps-hero-title">
            {filters.breaks ? "School Break Camps" : "Summer Camps"}
          </h1>
          <p className="camps-hero-dek">
            Find camp dates, ages and tuition across Santa Clara County, straight from each camp’s own
            website.
          </p>
        </div>

        <div className="camps-mode" role="group" aria-label="Camp season">
          <button
            aria-pressed={!filters.breaks}
            onClick={() => change({ breaks: false, week: [], allWeeks: false })}
          >
            Summer {index.latestSeason}
          </button>
          <button
            aria-pressed={filters.breaks}
            onClick={() => change({ breaks: true, week: [], allWeeks: false })}
          >
            School breaks &amp; single days
          </button>
          <button className="camps-plan-link" onClick={onPlan}>
            My Summer{saved ? ` (${saved})` : ""}
          </button>
        </div>
        <form
          id="camps-search"
          className="camps-hero-search"
          role="search"
          aria-label="Search the camp directory"
          onSubmit={submit}
        >
          <label className="camps-hero-field camps-hero-field--q">
            <span className="camps-sr">Camp, activity or venue</span>
            <input
              type="search"
              placeholder="Camp, activity or venue"
              value={filters.q}
              onChange={(e) => change({ q: e.target.value }, true)}
            />
          </label>
          <label className="camps-hero-field">
            <span className="camps-sr">Age</span>
            <select value={filters.age} onChange={(e) => change({ age: e.target.value })}>
              <option value="">Any age</option>
              <option value="unknown">Ages not stated</option>
              {AGES.map((a) => (
                <option key={a} value={a}>
                  Age {a}
                </option>
              ))}
            </select>
          </label>
          <label className="camps-hero-field">
            <span className="camps-sr">Add a city</span>
            <select
              value=""
              onChange={(e) => {
                const additions = REGIONS[e.target.value] ?? [e.target.value];
                change({
                  city: [
                    ...new Set([
                      ...filters.city,
                      ...additions.filter((c) => index.cities.some((city) => city.slug === c)),
                    ]),
                  ],
                });
              }}
            >
              <option value="">
                {filters.city.length
                  ? filters.city.length === 1
                    ? index.cities.find((c) => c.slug === filters.city[0])?.name
                    : `${filters.city.length} cities`
                  : "Any city"}
              </option>
              <optgroup label="Add an area">
                {Object.keys(REGIONS).map((r) => (
                  <option key={r} value={r}>
                    {r} area
                  </option>
                ))}
              </optgroup>
              {index.cities
                .filter((c) => !filters.city.includes(c.slug))
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <button type="submit" className="camps-hero-go">
            Find camps
          </button>
        </form>

        {filters.city.length > 0 && (
          <div className="camps-chips camps-selected-cities" aria-label="Selected cities">
            {filters.city.map((c) => (
              <button
                key={c}
                onClick={() => change({ city: toggleItem(filters.city, c) })}
                aria-label={`Remove ${c} from selected cities`}
              >
                {index.cities.find((city) => city.slug === c)?.name} ×
              </button>
            ))}
          </div>
        )}
        <ul className="camps-hero-stats" aria-label="In the directory">
          <li>
            <strong>{fmt(stats.total)}</strong> programs
          </li>
          <li>
            <strong>{fmt(stats.posted)}</strong> with {filters.breaks ? "upcoming" : index.latestSeason} dates
          </li>
          <li>
            <strong>{stats.cityCount}</strong> cities
          </li>
        </ul>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Interests: the illustrated way in
// ---------------------------------------------------------------------------

function Interests({
  filters,
  counts,
  onPick,
}: {
  filters: Filters;
  counts: Record<string, number>;
  onPick: (topic: string) => void;
}) {
  const topics = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  return (
    <section className="camps-section" aria-labelledby="camps-interests-title">
      <h2 id="camps-interests-title" className="camps-h2">
        What are they into?
      </h2>
      <ul className="camps-topics">
        {topics.map((t) => {
          const count = counts[t];
          const pressed = filters.topic === t;
          const query = writeFilters({ ...filters, topic: pressed ? "" : t });
          return (
            <li key={t}>
              <a
                className="camps-topic"
                data-color={TOPIC_COLOR[t] ?? "violet"}
                href={`/camps${query ? "?" + query : ""}#camps-results`}
                aria-current={pressed ? "true" : undefined}
                onClick={(e) => {
                  if (!plainClick(e)) return;
                  e.preventDefault();
                  onPick(pressed ? "" : t);
                }}
              >
                <span className="camps-topic-art">
                  <img
                    src={TOPIC_ART(t)}
                    alt=""
                    width={480}
                    height={480}
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="camps-topic-label">
                  <span className="camps-topic-name">{TOPIC_LABELS[t]}</span>
                  <span className="camps-topic-count">
                    {fmt(count)} program{count === 1 ? "" : "s"}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

function CampCard({
  row,
  todayIso,
  index,
  saved,
  onSave,
  weekly,
}: {
  row: Row;
  todayIso: string;
  index: CampIndex;
  saved: boolean;
  onSave: () => void;
  weekly: boolean;
}) {
  const operator = index.operators[row.op];
  const latest = row.season === index.latestSeason;
  const price = formatPriceRange(row.price);
  const upcoming = !!row.sessions?.some(([, end]) => end >= todayIso);
  const over = row.term !== "summer" && !!row.sessions?.length && !upcoming;
  const registration = latest || upcoming ? formatRegistration(row.opens, row.deadline, todayIso, row.deadlineTime) : null;
  const topic = artTopic(row.name, row.topics);
  const dates = row.sessions?.length ? formatSessions(row.sessions, row.season) : row.dateSummary;
  const ages = row.ages ? formatAges(row.ages, row.grades) : "Ages not stated";
  // A variant that only repeats the age line ("Ages 5–8") would print it twice.
  const where = [row.venue, row.variant]
    .filter((s, i, a) => s && s !== ages && a.indexOf(s) === i)
    .join(" · ");

  return (
    <article className="camps-card" data-color={(topic && TOPIC_COLOR[topic]) || "violet"}>
      {topic && (
        <span className="camps-card-art" aria-hidden="true">
          <img src={TOPIC_ART(topic)} alt="" width={480} height={480} loading="lazy" decoding="async" />
        </span>
      )}
      <div className="camps-card-body">
        <p className="camps-card-kicker">
          {(!latest || over) && (
            <span className="camps-archive">
              {row.season} {upcoming ? "dates" : "details"}
            </span>
          )}
          {row.topics.map((t) => TOPIC_LABELS[t] ?? t).join(" · ")}
          {row.overnight ? " · Overnight" : ""}
        </p>
        <h3 className="camps-card-title">
          <a className="camps-card-link" href={`/camps/${row.id}`}>
            {row.name}
          </a>
        </h3>
        <p className="camps-card-where">
          {operator.name}
          <span aria-hidden="true"> · </span>
          {index.cities.find((c) => c.slug === row.city)?.name}
        </p>

        {where && <p className="camps-card-where">{where}</p>}
        <ul className="camps-card-facts">
          <li>{ages}</li>
          <li className={dates ? undefined : "is-missing"}>
            {dates ?? (latest ? `${row.season} dates not posted yet` : "No dates posted")}
          </li>
          {price && <li className="camps-card-price">{price}</li>}
          {weekly && row.weeklyCents != null && row.price?.[2] !== "week" && row.weeklyCents > 0 && (
            <li>≈ {formatCents(row.weeklyCents)}/week</li>
          )}
          {row.hours && <li>{row.hours}</li>}
          {row.extendedCare && <li>Extended care</li>}
          {row.aid && <li className="camps-card-aid">Financial aid</li>}
        </ul>

        <button
          type="button"
          className="camps-save"
          aria-pressed={saved}
          aria-label={`${saved ? "Unsave" : "Save"} ${row.name}`}
          onClick={onSave}
        >
          {saved ? "★ Saved" : "☆ Save camp"}
        </button>
        {registration && <p className="camps-card-note">{registration}</p>}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Directory
// ---------------------------------------------------------------------------

// School breaks, cities, organizations, camps still to check, and where the
// details come from
// ---------------------------------------------------------------------------

/** One school break's own page (src/pages/camps/[break]/[...city].astro). */
export interface CampBreakLink {
  name: string;
  href: string;
  count: number;
}

function Breaks({ pages, breaks }: { pages: CampBreakLink[]; breaks: boolean }) {
  if (!pages.length) return null;
  return (
    <section className="camps-section" aria-labelledby="camps-breaks-title">
      <h2 id="camps-breaks-title" className="camps-h2">
        {breaks ? "Camps by break" : "School break camps"}
      </h2>
      <ul className="camps-cities">
        {pages.map((page) => (
          <li key={page.href}>
            <a href={page.href}>
              {page.name}
              {page.count > 0 && <span>{fmt(page.count)}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cities({
  index,
  counts,
  breaks,
}: {
  index: CampIndex;
  counts: Record<string, number>;
  breaks: boolean;
}) {
  const cities = [...index.cities]
    .filter((c) => counts[c.slug] >= CITY_PAGE_MIN)
    .sort((a, b) => counts[b.slug] - counts[a.slug]);
  return (
    <section className="camps-section" aria-labelledby="camps-cities-title">
      <h2 id="camps-cities-title" className="camps-h2">
        Camps by city
      </h2>
      <ul className="camps-cities">
        {cities.map((c) => (
          <li key={c.slug}>
            <a href={breaks ? `/camps?term=breaks&city=${c.slug}` : `/camps/city/${c.slug}`}>
              {c.name}
              <span>{fmt(counts[c.slug])}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Organizations({
  index,
  counts,
  breaks,
}: {
  index: CampIndex;
  counts: Record<string, number>;
  breaks: boolean;
}) {
  const orgs = index.operators.filter((o) => counts[o.slug] >= OPERATOR_PAGE_MIN);
  const biggest = [...orgs].sort((a, b) => counts[b.slug] - counts[a.slug]).slice(0, 12);
  return (
    <section className="camps-section" aria-labelledby="camps-orgs-title">
      <h2 id="camps-orgs-title" className="camps-h2">
        The biggest camp organizations
      </h2>
      <ul className="camps-orgs">
        {biggest.map((o) => (
          <li key={o.slug}>
            <a
              href={
                breaks
                  ? `/camps?term=breaks&q=${encodeURIComponent(o.name)}`
                  : `/camps/operator/${o.slug}`
              }
            >
              <span className="camps-org-name">{o.name}</span>
              <span className="camps-org-count">{fmt(counts[o.slug])} programs</span>
            </a>
          </li>
        ))}
      </ul>
      <details className="camps-az">
        <summary>All {orgs.length} organizations, A to Z</summary>
        <ul>
          {orgs.map((o) => (
            <li key={o.slug}>
              <a
                href={
                  breaks
                    ? `/camps?term=breaks&q=${encodeURIComponent(o.name)}`
                    : `/camps/operator/${o.slug}`
                }
              >
                {o.name}
              </a>{" "}
              <span>{counts[o.slug]}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function StillToCheck({ index }: { index: CampIndex }) {
  if (!index.stillToCheck.length) return null;
  return (
    <section className="camps-section camps-check" aria-labelledby="camps-check-title">
      <h2 id="camps-check-title" className="camps-h3">
        More camps to check
      </h2>
      <p>
        These camps ran last summer and aren’t in the directory yet. Check their own pages for{" "}
        {index.latestSeason} dates.
      </p>
      <ul>
        {index.stillToCheck.map((c) => (
          <li key={c.url + c.name}>
            <a
              href={c.url}
              onClick={() => logDemand("Camp coverage lead", { provider: c.name, city: c.city })}
              target="_blank"
              rel="noopener noreferrer"
            >
              {c.name}
              <span aria-hidden="true"> ↗</span>
            </a>
            <span>{c.city}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Opens the site's Tips & Feedback panel (ReaderWidget) on a correction; until
// that island has hydrated, an email does the same job.
function openFeedback(type: "correction" | "feedback" = "correction") {
  const w = window as Window & { __sbtFeedbackReady?: boolean };
  if (w.__sbtFeedbackReady) {
    window.dispatchEvent(new CustomEvent("sbt:feedback", { detail: { type } }));
  } else {
    window.location.href = "mailto:hello@southbaytoday.org?subject=Summer%20camp%20listing";
  }
}

function Method({ index }: { index: CampIndex }) {
  return (
    <footer className="camps-method">
      <p>
        Every camp page here shows where each detail came from and the day we checked it
        {index.checkedThrough ? ` (most recently ${fullDate(index.checkedThrough)})` : ""}. Listings
        marked “{index.latestSeason - 1} details” still show last year’s dates and prices, so check the
        camp’s own page for {index.latestSeason}.{" "}
        <button
          type="button"
          className="camps-method-link"
          data-feedback="correction"
          onClick={() => openFeedback("correction")}
        >
          Spot something off, or a camp we're missing?
        </button>
      </p>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

let pendingIndex: Promise<CampIndex> | undefined;
function fetchIndex() {
  pendingIndex ??= fetch("/camps/index.json")
    .then((res) => {
      if (!res.ok) throw new Error("Could not load camp directory");
      return res.json() as Promise<CampIndex>;
    })
    .catch((error) => {
      pendingIndex = undefined;
      throw error;
    });
  return pendingIndex;
}

export default function CampsView({
  buildDayPt,
  seed,
  breakPages = [],
}: {
  buildDayPt?: string;
  seed?: CampSeed;
  breakPages?: CampBreakLink[];
}) {
  const today = useTodayPT(buildDayPt);
  const [full, setFull] = useState<CampIndex>();
  const [loadError, setLoadError] = useState(false);
  const [filters, setFilters] = useState(EMPTY);
  const [shown, setShown] = useState(PAGE);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const mounted = useRef(false);
  const interacted = useRef(false);
  const index = full ?? seed?.index;
  const model = useSummerPlan(index?.latestSeason);
  const load = useCallback(() => {
    if (full) return;
    setLoadError(false);
    fetchIndex()
      .then((data) => {
        if (mounted.current) setFull(data);
      })
      .catch(() => {
        if (mounted.current) setLoadError(true);
      });
  }, [full]);
  useEffect(() => {
    mounted.current = true;
    if (full) return;
    if (!seed || location.search || location.hash) load();
    const idle = window.requestIdleCallback?.(load, { timeout: 1800 });
    const timer = idle == null ? window.setTimeout(load, 700) : undefined;
    return () => {
      mounted.current = false;
      if (idle != null) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, [load, seed, full]);

  const remember = () => {
    if (location.pathname.replace(/\/$/, "") !== "/camps") return;
    try {
      sessionStorage.setItem("sbt:camps:last-search", "/camps" + location.search);
    } catch {
      /* Storage unavailable. */
    }
  };
  useEffect(() => {
    if (!index) return;
    const restore = (event?: PopStateEvent) => {
      if (location.pathname.replace(/\/$/, "") !== "/camps" && location.hash !== "#camps") return;
      const next = readFilters(location.search, index);
      setFilters(next);
      if (event) setShown(PAGE);
      remember();
      const shared = new URLSearchParams(location.hash.slice(1)).has("plan");
      if (shared) setPlannerOpen(true);
      if (
        !event &&
        full &&
        !interacted.current &&
        window.scrollY < 10 &&
        (shared || writeFilters(next))
      ) {
        requestAnimationFrame(() =>
          document
            .getElementById(shared ? "camps-plan" : "camps-results")
            ?.scrollIntoView({ block: "start" }),
        );
      }
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [index, full]);

  const change = (update: Partial<Filters>, typing = false) => {
    load();
    interacted.current = true;
    const next = { ...filters, ...update };
    setFilters(next);
    setShown(PAGE);
    const query = writeFilters(next);
    const url =
      "/camps" + (query ? "?" + query : "") + (location.hash.startsWith("#plan=") ? location.hash : "");
    if (url !== location.pathname + location.search + location.hash)
      history[typing ? "replaceState" : "pushState"](history.state, "", url);
    remember();
  };

  const pool = useMemo(() => (full ? termRows(full, filters.breaks) : []), [full, filters.breaks]);
  const stats = useMemo(
    () => (full ? termStats(pool, full, today, filters.breaks) : seed?.stats),
    [full, pool, today, seed, filters.breaks],
  );
  const found = useMemo(
    () => (full ? findCamps(full, filters, today, pool) : null),
    [full, filters, today, pool],
  );
  useEffect(() => {
    if (!found || !interacted.current) return;
    const event = window.setTimeout(() => {
      const props = {
        age: filters.age,
        cities: filters.city.join(",").slice(0, 220),
        weeks: filters.week.join(","),
        interest: filters.topic,
        season: filters.breaks ? "breaks" : "summer",
        care: filters.care,
        budget: filters.budget,
        query: searchDemand(filters.q),
        results: found.results.length,
      };
      logDemand(found.results.length ? "Camp directory filter" : "Camp search with no results", props);
    }, 650);
    return () => window.clearTimeout(event);
  }, [filters, found]);

  const error = (
    <p role="status">
      The full camp directory couldn’t load.{" "}
      <button className="camps-clear" onClick={load}>
        Try again
      </button>
    </p>
  );
  if (!index || !stats)
    return loadError ? (
      error
    ) : (
      <p className="sb-loading" role="status">
        Loading camps…
      </p>
    );
  const waiting = !full && Boolean(writeFilters(filters));
  const results = found?.results ?? index.programs;
  const leads = !filters.breaks && found?.results.length === 0 ? matchingLeads(index, filters.q) : [];
  const count = found?.results.length ?? stats.total;
  const weekCounts = found?.weekCounts ?? seed?.weekCounts ?? [];
  const max = Math.max(...weekCounts, 1);
  const active: Array<[string, Partial<Filters>]> = [];
  if (filters.q) active.push([filters.q, { q: "" }]);
  if (filters.age)
    active.push([filters.age === "unknown" ? "Ages not stated" : "Age " + filters.age, { age: "" }]);
  for (const c of filters.city)
    active.push([
      index.cities.find((city) => city.slug === c)?.name ?? c,
      { city: toggleItem(filters.city, c) },
    ]);
  if (filters.topic) active.push([TOPIC_LABELS[filters.topic], { topic: "" }]);
  for (const w of filters.week)
    active.push([
      index.weeks.find((week) => week.start === w)?.label ?? w,
      { week: toggleItem(filters.week, w) },
    ]);
  if (filters.care) active.push([CARE[filters.care], { care: "" }]);
  if (filters.budget)
    active.push([filters.budget === "free" ? "Free" : `Up to $${filters.budget}/week`, { budget: "" }]);
  for (const [key, label] of [
    ["posted", "Dates posted"],
    ["aid", "Financial aid"],
    ["overnight", "Overnight"],
    ["opening", "Sign-up opens soon"],
  ] as const)
    if (filters[key]) active.push([label, { [key]: false }]);
  const openPlan = () => {
    load();
    setPlannerOpen(true);
    requestAnimationFrame(() =>
      document.getElementById("camps-plan")?.scrollIntoView({ block: "start" }),
    );
  };
  return (
    <div
      className="camps-view"
      onFocusCapture={full ? undefined : load}
      onPointerDownCapture={full ? undefined : load}
    >
      <Hero
        filters={filters}
        index={index}
        stats={stats}
        change={change}
        onFind={() => {
          load();
          scrollToResults();
        }}
        onPlan={openPlan}
        saved={model.plan.saved.length}
      />
      {plannerOpen && (
        <div id="camps-plan">
          {full ? (
            <SummerPlanner index={full} model={model} open onClose={() => setPlannerOpen(false)} />
          ) : loadError ? (
            error
          ) : (
            <p role="status">Loading your planner…</p>
          )}
        </div>
      )}
      {filters.breaks && <Breaks pages={breakPages} breaks />}
      <Interests
        filters={filters}
        counts={stats.topics}
        onPick={(topic) => {
          change({ topic });
          scrollToResults();
        }}
      />
      <section
        className="camps-section camps-finder"
        id="camps-results"
        aria-labelledby="camps-finder-title"
      >
        <div className="camps-finder-head">
          <h2 className="camps-h2" id="camps-finder-title">
            Every camp
          </h2>
          <p className="camps-finder-count" aria-live="polite">
            <span>
              {waiting ? (
                "Loading matches…"
              ) : (
                <>
                  <strong>{fmt(count)}</strong> {count === 1 ? "program" : "programs"}
                </>
              )}
            </span>
            {active.length > 0 && (
              <button
                className="camps-clear"
                onClick={() => change({ ...EMPTY, breaks: filters.breaks })}
              >
                Clear all
              </button>
            )}
          </p>
        </div>
        <div className="camps-toolbar">
          <label className="camps-field">
            <span>Interest</span>
            <select value={filters.topic} onChange={(e) => change({ topic: e.target.value })}>
              <option value="">Any interest</option>
              {Object.entries(TOPIC_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="camps-field">
            <span>Hours &amp; care</span>
            <select
              value={filters.care}
              onChange={(e) => change({ care: e.target.value as Filters["care"] })}
            >
              <option value="">Any hours</option>
              {Object.entries(CARE).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="camps-field">
            <span>Budget</span>
            <select value={filters.budget} onChange={(e) => change({ budget: e.target.value })}>
              <option value="">Any tuition</option>
              <option value="free">Free</option>
              {[300, 500, 700].map((v) => (
                <option key={v} value={v}>
                  Up to ${v}/week
                </option>
              ))}
            </select>
          </label>
          <label className="camps-field">
            <span>Sort by</span>
            <select
              value={filters.sort}
              onChange={(e) => change({ sort: e.target.value as Filters["sort"] })}
            >
              {Object.entries(SORTS)
                .filter(([k]) => k !== "opening" || stats.upcoming || filters.sort === k)
                .map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="camps-toggles" role="group" aria-label="Only show">
          {(
            [
              ["aid", "Financial aid"],
              ["posted", filters.breaks ? "Upcoming dates" : index.latestSeason + " dates"],
              ["overnight", "Overnight"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              className="camps-toggle"
              aria-pressed={filters[k]}
              onClick={() => change({ [k]: !filters[k] })}
            >
              {l}
            </button>
          ))}
          <button
            className="camps-toggle"
            aria-pressed={filters.budget === "free"}
            onClick={() => change({ budget: filters.budget === "free" ? "" : "free" })}
          >
            Free
          </button>
          {(stats.upcoming || filters.opening) && (
            <button
              className="camps-toggle"
              aria-pressed={filters.opening}
              onClick={() => change({ opening: !filters.opening })}
            >
              Sign-up opens soon
            </button>
          )}
        </div>
        {!filters.breaks && (
          <div>
            <div className="camps-week-head">
              <strong>Weeks of summer</strong>
              {filters.week.length > 0 && (
                <label className="camps-week-match">
                  <input
                    type="checkbox"
                    checked={filters.allWeeks}
                    onChange={(e) => change({ allWeeks: e.target.checked })}
                  />{" "}
                  Must run every selected week
                </label>
              )}
            </div>
            <div className="camps-weeks" role="group" aria-label="Choose summer weeks">
              {index.weeks.map((w, i) => (
                <button
                  className="camps-week"
                  key={w.start}
                  aria-pressed={filters.week.includes(w.start)}
                  disabled={!weekCounts[i] && !filters.week.includes(w.start)}
                  aria-label={`${w.label}: ${weekCounts[i]} ${weekCounts[i] === 1 ? "program" : "programs"}`}
                  onClick={() => change({ week: toggleItem(filters.week, w.start) })}
                >
                  <span className="camps-week-bar" aria-hidden="true">
                    <span
                      style={{
                        blockSize: `${weekCounts[i] ? Math.max(6, Math.round((weekCounts[i] / max) * 100)) : 0}%`,
                      }}
                    />
                  </span>
                  <span className="camps-week-count">{weekCounts[i]}</span>
                  <span className="camps-week-label">{w.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {active.length > 0 && (
          <div className="camps-chips" aria-label="Active filters">
            {active.map(([label, update], i) => (
              <button key={i} aria-label={`Remove ${label} filter`} onClick={() => change(update)}>
                {label} ×
              </button>
            ))}
          </div>
        )}
        {filters.age && filters.age !== "unknown" && (
          <p className="camps-filter-note">
            Camps that list grades instead of ages match the usual ages for those grades. To see camps
            that don’t list ages, choose “Ages not stated.”
          </p>
        )}
        {((filters.budget && filters.budget !== "free") || filters.sort === "price") && (
          <p className="camps-filter-note">
            Weekly prices use each camp’s lowest posted tuition. For a longer session, the card shows one
            week’s share (≈). Camps priced only by the day have no weekly price.
          </p>
        )}
        <div className="camps-view-switch">
          {filters.topic && !filters.breaks && stats.topics[filters.topic] >= TOPIC_PAGE_MIN && (
            <a className="camps-clear" href={`/camps/topic/${filters.topic}`}>
              Browse {TOPIC_LABELS[filters.topic]} by city
            </a>
          )}
          <button
            className="camps-toggle"
            aria-pressed={mapOpen}
            onClick={() => {
              load();
              setMapOpen(!mapOpen);
            }}
          >
            {mapOpen ? "Show cards" : "Map view"}
          </button>
          <button className="camps-clear" onClick={openPlan}>
            My Summer ({model.plan.saved.length})
          </button>
          <a className="camps-clear" href="#camps-search">
            Change search, age or cities
          </a>
        </div>
        {loadError && error}
        {waiting ? (
          <p role="status">Loading filtered camps…</p>
        ) : !count ? (
          <div className="camps-empty">
            <h3>No camps match all of those</h3>
            <p>Remove a filter or choose another week.</p>
            {leads.length > 0 && (
              <div className="camps-search-leads">
                <p>
                  These camps match your search but aren’t in the directory yet. Check their own pages
                  for details.
                </p>
                {leads.map((lead) => (
                  <a
                    key={lead.url + lead.name}
                    href={lead.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      logDemand("Camp coverage lead", { provider: lead.name, city: lead.city })
                    }
                  >
                    {lead.name} ↗
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : mapOpen ? (
          full && <CampMap rows={results} />
        ) : (
          <div className="camps-grid">
            {results.slice(0, shown).map((row) => (
              <CampCard
                key={row.id}
                row={row}
                index={index}
                todayIso={today}
                weekly={filters.sort === "price" || !!filters.budget}
                saved={model.plan.saved.includes(row.id)}
                onSave={() => model.ready && model.toggle(row.id)}
              />
            ))}
          </div>
        )}
        {!mapOpen && !waiting && shown < count && (
          <button
            className="camps-more"
            onClick={() => {
              load();
              setShown((n) => n + PAGE);
            }}
          >
            Show {Math.min(PAGE, count - shown)} more <span>of {fmt(count - shown)}</span>
          </button>
        )}
      </section>
      {!filters.breaks && <Breaks pages={breakPages} breaks={false} />}
      <Cities index={index} counts={stats.cities} breaks={filters.breaks} />
      <Organizations index={index} counts={stats.operators} breaks={filters.breaks} />
      <StillToCheck index={index} />
      <Method index={index} />
    </div>
  );
}
