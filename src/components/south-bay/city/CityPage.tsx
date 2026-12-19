// This island receives city slices from the static route. The shuffled open
// venues are fetched after mount from /city/<slug>/open-now.json.
import { Fragment, useState, useEffect, useMemo } from "react";
import type { City } from "../../../lib/south-bay/types";
import { CITY_MAP, SOUTH_BAY_CITIES, cityHasDayPlan } from "../../../lib/south-bay/cities";
import { isLibraryProgramming, isMarqueeEvent } from "../../../lib/south-bay/editorialQuality.mjs";
import {
  addDaysIso, formatIsoDay, formatTimeRange, hasNotStarted, parseMinutes, weekdayOfIso, weekendIsosFrom,
} from "../../../lib/south-bay/timeHelpers";
import { calendarDaysAgo, todayPT } from "../../../lib/south-bay/useTodayPT";
import { councilCalendarNotice, nextCouncilMeeting } from "../../../lib/south-bay/nextCouncilMeeting.mjs";
import { COUNCIL_AGENDA_URLS } from "../../../lib/south-bay/councilData";
import { readPlanClock, useDayPlan, useDayPlanClock, type PlanClock, type ViewPlan } from "../../../lib/south-bay/dayPlanView";
import type {
  AgendaItem, CityDigest, CityEvent, CityMeeting, CityPageData, OpenNowCandidate,
} from "../../../lib/south-bay/cityPageData";

import Masthead from "../Masthead";
import ForecastCard from "../cards/ForecastCard";
import DayPlanCards from "../day-plan/DayPlanCards";
import DayPlanControls from "../day-plan/DayPlanControls";
import PhotoStrip from "../homepage/PhotoStrip";

// ── Category emoji ──

const CAT_EMOJI: Record<string, string> = {
  music: "🎵", arts: "🎨", family: "👨‍👩‍👦", education: "📚", community: "🤝",
  market: "🌽", food: "🍜", outdoor: "🌿", sports: "🏟️",
};

// ── Agenda items helpers ──
//
// upcoming-meetings.json already runs SKIP_PREFIXES/SKIP_STARTS_WITH/SKIP_REGEX
// at scrape time, but we run a second pass on the client so the panel never
// shows obvious closed-session boilerplate even if a city's filter coverage
// drifts. Be conservative — only drop items we're certain are non-substantive.
const CLIENT_AGENDA_DROP_RE = [
  /^conference with (?:legal counsel|real property|labor)/i,
  /^closed session/i,
  /^public hearing\b/i,
  /^approval of (?:the )?(?:[a-z\d ,]+ )?(?:meeting )?minutes\b/i,
];

function trimAgendaTitle(t: string): string {
  // Strip "Subject:" wrapper that some cities prepend
  let s = t.replace(/^subject:\s*/i, "").trim();
  // Drop trailing California Government Code references
  s = s.replace(/\s*\((?:california\s+)?government\s+code\s*[^)]*\)\s*$/i, "").trim();
  // Cap length so the panel doesn't blow up on a paragraph-length item
  if (s.length > 140) s = s.slice(0, 137) + "…";
  return s;
}

function filterAgendaItems(items: AgendaItem[] | undefined): AgendaItem[] {
  if (!items) return [];
  return items.filter((it) => {
    const t = (it.title || "").trim();
    if (t.length < 12) return false;
    return !CLIENT_AGENDA_DROP_RE.some((re) => re.test(t));
  });
}

// ── Images ──
//
// <img> that fades in once decoded. The ref check covers images that finish
// loading before React attaches onLoad (cached files), so nothing can get
// stuck invisible. Callers pass key={src} so state resets per source.
function FadeImg({ src, onError }: { src: string; onError: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={loaded ? "is-loaded" : undefined}
      ref={(el) => {
        if (el && !loaded && el.complete && el.naturalWidth > 0) setLoaded(true);
      }}
      onLoad={() => setLoaded(true)}
      onError={onError}
    />
  );
}

// ── Props ──

type Props = {
  cityId: City;
  cityName: string;
  data: CityPageData;
  events: CityEvent[];
  eventsGeneratedAt?: string;
  defaults: Record<string, ViewPlan>;
  buildDayPt: string;
};

export default function CityPage({ cityId, cityName, data, events, eventsGeneratedAt, defaults, buildDayPt }: Props) {
  const clock = useDayPlanClock(buildDayPt);
  const { todayIso } = clock;
  const { digest } = data;
  // The stored meeting, or the one after it once that has passed.
  const nextMeeting = nextCouncilMeeting(data.nextMeeting, todayIso);
  const meetingIsToday = nextMeeting?.date === todayIso;
  const digestAge = digest?.meetingDateIso ? calendarDaysAgo(digest.meetingDateIso, todayIso) : Infinity;
  const city = CITY_MAP[cityId];

  return (
    <>
      {/* Site-wide masthead + tab nav — same chrome as the main homepage so
          city pages feel like a scoped variant rather than a one-off
          sub-page. Activetab is null because city pages aren't a tab. */}
      <Masthead activeTab={null} />

      {/* City content — mirrors the homepage container width (800px) so the
          bucket grid + forecast strip land at homepage proportions. */}
      <main id="main-content" className="city-main">
        {/* City name. The old "☀️ Tomorrow: sunny, high 88°" line under it was
            weatherProvider's summaryLine — built from forecast[0], the exact
            day the forecast strip below opens with — so it was dropped. The
            events freshness stamp it carried now sits with the events. */}
        <header className="city-hero">
          <p className="sb-eyebrow city-hero-kicker">Your city</p>
          <h1 className="city-hero-title">{cityName}</h1>
          <span className="city-hero-rule" aria-hidden="true" />
        </header>

        {/* Link to the city's camp list, only
            when the camp directory has programs here. */}
        <CityCampsPointer camps={data.camps} cityName={cityName} />

        {/* 5-day forecast strip — same component the homepage uses. */}
        <div className="city-forecast">
          <ForecastCard homeCity={cityId} buildDayPt={buildDayPt} />
        </div>

        {cityHasDayPlan(cityId) && (
          <CityDayPlan cityId={cityId} cityName={cityName} clock={clock} defaults={defaults} />
        )}

        <div className="city-photos">
          <PhotoStrip cityFilter={cityId} />
        </div>

        {/* ═══ EVENTS (Today / Tomorrow / This Weekend) ═══ */}
        <CityEventsBlock
          events={events}
          generatedAt={eventsGeneratedAt}
          cityId={cityId}
          cityName={cityName}
          todayIso={todayIso}
        />

        {/* ═══ OPEN RIGHT NOW — randomized "oh yeah, THAT place" panel ═══ */}
        <CityOpenNow cityId={cityId} cityName={cityName} todayIso={todayIso} />

        {/* ═══ AT CITY HALL — pinned to the bottom; next meeting + last digest
            side-by-side. */}
        <CityHallPanel
          cityId={cityId}
          nextMeeting={nextMeeting}
          calendarNotice={councilCalendarNotice(data.councilHealth, nextMeeting)}
          meetingIsToday={meetingIsToday}
          digest={digest}
          digestAge={digestAge}
        />

        <nav className="city-switch" aria-labelledby="city-switch-heading">
          <h2 id="city-switch-heading" className="sb-section-title">Explore nearby cities</h2>
          <div className="sbt-city-pills">
            {SOUTH_BAY_CITIES.filter((nearby) => nearby.id !== cityId).map((nearby) => (
              <a key={nearby.id} href={`/city/${nearby.id}`} className="sbt-city-pill">{nearby.name}</a>
            ))}
          </div>
        </nav>

        <nav className="city-backrow" aria-label="Leave this city page">
          <a href="/" className="sb-btn sb-btn--quiet">
            ← South Bay Today
          </a>
          {city?.website && (
            <a href={city.website} target="_blank" rel="noopener noreferrer" className="sb-btn sb-btn--quiet">
              {cityName} official site ↗
            </a>
          )}
        </nav>
      </main>

    </>
  );
}


// ---------------------------------------------------------------------------
// City Camps Pointer — the city's camp list and the freshest interests.
// ---------------------------------------------------------------------------

function CityCampsPointer({ camps, cityName }: {
  camps: CityPageData["camps"];
  cityName: string;
}) {
  if (!camps) return null;
  return (
    <a href={camps.href} className="city-camps">
      <span aria-hidden="true">🏕️</span>
      <span className="city-camps-copy">
        <strong>{camps.count} {camps.summer ? "summer" : "school-break"} camp program{camps.count === 1 ? "" : "s"} in {cityName}</strong>
        <span>
          {camps.posted > 0 ? `${camps.posted} with ${camps.season} dates` : `No ${camps.season} dates posted yet`}
          {camps.topics.length > 0 ? ` · ${camps.topics.join(", ")}` : ""}
        </span>
      </span>
      <span aria-hidden="true" className="city-camps-arrow">→</span>
    </a>
  );
}

// ── Event Row ──

function EventRow({ event }: { event: CityEvent }) {
  const time = event.timeNotice || (event.timedEntry ? "Timed entry" : formatTimeRange(event.time, event.endTime));
  const emoji = CAT_EMOJI[event.category] ?? "📅";
  // A bare venue on a city page reads as "here, in this city" — say Online
  // first when the event has no physical location.
  const online = event.virtual;
  const href = event.eventPageUrl ?? event.url;

  const inner = (
    <>
      <span className="city-event-icon" aria-hidden="true">{emoji}</span>
      <span className="city-event-body">
        <span className="city-event-title">{event.title}</span>
        {/* Plain text flow, not flex: a long venue wraps inside itself and
            the no-break space keeps each "·" glued to what precedes it. */}
        <span className="city-event-meta">
          {time && <span className="city-event-time">{time}</span>}
          {online && (
            <>
              {time && <span className="city-event-dot" aria-hidden="true">{"\u00a0· "}</span>}
              <span className="city-event-online">Online</span>
            </>
          )}
          {event.venue && (
            <>
              {(time || online) && <span className="city-event-dot" aria-hidden="true">{"\u00a0· "}</span>}
              {event.venue}
            </>
          )}
        </span>
      </span>
      {event.cost === "free" && <span className="city-event-tag city-event-tag--free">Free</span>}
    </>
  );

  return (
    <li className="city-event">
      {href ? (
        <a
          href={href}
          target={event.eventPageUrl ? undefined : "_blank"}
          rel={event.eventPageUrl ? undefined : "noopener noreferrer"}
          className="city-event-link"
        >{inner}</a>
      ) : (
        <div className="city-event-link">{inner}</div>
      )}
    </li>
  );
}

function CityDayPlan({ cityId, cityName, clock, defaults }: {
  cityId: City;
  cityName: string;
  clock: PlanClock;
  defaults: Record<string, ViewPlan>;
}) {
  const { isTomorrow, cards, plan, error, ...controls } = useDayPlan({ city: cityId, scope: "city", defaults, clock });

  return (
    <section className="city-plan" aria-labelledby="city-plan-heading">
      <div className="sbt-hero city-plan-hero">
        <h2 id="city-plan-heading" className="sbt-hero-title">
          What should we do in {cityName} {isTomorrow ? "tomorrow" : "today"}?
        </h2>
        <DayPlanControls {...controls} cards={cards} city={cityId} weather={plan?.weather ?? null} />
      </div>

      {error && <p className="sbt-plan-empty-note" role="alert">The plan didn’t load. {error}</p>}
      {!controls.loading && !cards.length && (
        <div className="sbt-plan-empty">
          <p className="sbt-plan-empty-title">
            {plan?.cards.length ? "That’s a wrap on today’s plan." : "There’s no day plan ready."}
          </p>
          <a className="sb-btn city-action" href={`/events?city=${cityId}&date=${controls.planDate}`}>Browse {cityName} events →</a>
        </div>
      )}
      <DayPlanCards cards={cards} loading={controls.loading} isTomorrow={isTomorrow} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// City Open Now — randomized "oh yeah, THAT place" panel.
// open-now-candidates.json holds ~30 top-rated places per city (rating ≥4.5,
// ratingCount ≥100). This city's, minus any place flagged temporarily
// unavailable, load after mount from /city/<slug>/open-now.json. We filter
// to "open right now" per the user's PT clock, then shuffle the open set and
// pick 6. Each page mount yields a new random pick — purpose is variety, not
// consistency.
// ---------------------------------------------------------------------------

const OPEN_DAY_KEYS = ["sun","mon","tue","wed","thu","fri","sat"] as const;

const OPEN_CATEGORY_EMOJI: Record<string, string> = {
  food: "🍴",
  entertainment: "🎭",
  outdoor: "🌿",
  shopping: "🛍️",
  museum: "🏛️",
  wellness: "💆",
  arts: "🎨",
};

function parseClock(s: string): number | null {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function hoursForDay(hours: Record<string, string | undefined>, dayIndex: number) {
  return (hours[OPEN_DAY_KEYS[dayIndex]] ?? "").split(",").flatMap((range) => {
    const [open, close] = range.trim().split("-").map(parseClock);
    return open == null || close == null ? [] : [{ open, close }];
  });
}

function isOpenAt(hours: Record<string, string | undefined>, dayIndex: number, minutes: number): boolean {
  const today = hoursForDay(hours, dayIndex);
  const yesterday = hoursForDay(hours, (dayIndex + 6) % 7);
  return today.some(({ open, close }) => minutes >= open && (close <= open || minutes < close)) ||
    yesterday.some(({ open, close }) => close < open && minutes < close);
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function CityOpenNow({ cityId, cityName, todayIso }: { cityId: string; cityName: string; todayIso: string }) {
  // "Open right now" is inherently clock-and-random, so the server render
  // (and the matching first client render) shows nothing; the panel pops in
  // post-mount, once the city's candidates load. It lives near the bottom of
  // the page, so no visible jank.
  const [candidates, setCandidates] = useState<OpenNowCandidate[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/city/${encodeURIComponent(cityId)}/open-now.json`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (!cancelled && Array.isArray(d)) setCandidates(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [cityId]);

  const [picks, setPicks] = useState<OpenNowCandidate[]>([]);
  function shuffleOpenPlaces(places: OpenNowCandidate[]) {
    const now = readPlanClock();
    const dayIndex = weekdayOfIso(now.todayIso);
    setPicks(shuffleInPlace(places.filter((place) => isOpenAt(place.hours, dayIndex, now.minutes))).slice(0, 6));
  }
  useEffect(() => { shuffleOpenPlaces(candidates); }, [candidates, todayIso]);

  // Venue photo per pick: real Places photo when the candidate carries a
  // photoRef, Unsplash category lookup only for the refless minority. A lone
  // pick renders as a wide spotlight card, so it asks for a larger photo.
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<Record<string, true>>({});
  useEffect(() => {
    let cancelled = false;
    const size = picks.length === 1 ? "w=640&h=400" : "w=320&h=200";
    const base: Record<string, string> = {};
    const needsLookup = picks.filter((p) => {
      if (p.photoRef) {
        base[p.id] = `/api/place-photo?ref=${encodeURIComponent(p.photoRef)}&${size}`;
        return false;
      }
      return true;
    });
    setThumbs(base);
    setFailed({});
    Promise.all(needsLookup.map((p) => {
      const q = p.displayType || p.category || p.name;
      return fetch(`/api/unsplash-photo?query=${encodeURIComponent(q)}`)
        .then((r) => r.ok ? r.json() : null)
        .then((d) => d?.url ? { id: p.id, url: d.url as string } : null)
        .catch(() => null);
    })).then((results) => {
      if (cancelled) return;
      const map: Record<string, string> = { ...base };
      for (const r of results) if (r) map[r.id] = r.url;
      setThumbs(map);
    });
    return () => { cancelled = true; };
  }, [picks]);

  if (picks.length === 0) return null;

  return (
    <section className="city-section" aria-labelledby="city-open-heading">
      <div className="sb-section-header city-section-head">
        <h2 id="city-open-heading" className="sb-section-title">Open Right Now</h2>
        <button
          type="button"
          onClick={() => shuffleOpenPlaces(candidates)}
          aria-label="Shuffle the open spots"
          className="sb-btn sb-btn--quiet city-action"
        >
          Shuffle ↻
        </button>
      </div>

      <div className="city-open-grid" data-count={picks.length}>
        {picks.map((p) => {
          const emoji = (p.category && OPEN_CATEGORY_EMOJI[p.category]) || "📍";
          const thumb = failed[p.id] ? undefined : thumbs[p.id];
          const ratingCount = p.ratingCount >= 1000 ? `${Math.round(p.ratingCount / 100) / 10}k` : `${p.ratingCount}`;
          return (
            <a
              key={p.id}
              href={p.mapsUrl || p.url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="city-open-card"
            >
              <span className="city-open-media" aria-hidden="true">
                {!thumb && emoji}
                {thumb && (
                  <FadeImg
                    key={thumb}
                    src={thumb}
                    onError={() => setFailed((f) => ({ ...f, [p.id]: true }))}
                  />
                )}
              </span>
              <div className="city-open-body">
                {p.displayType && <span className="city-open-kicker">{p.displayType}</span>}
                <h3 className="city-open-name">{p.name}</h3>
                <span className="city-open-rating">
                  <span className="city-open-stars">★ {p.rating.toFixed(1)}</span>
                  <span>({ratingCount} reviews)</span>
                </span>
                {(p.mapsUrl || p.url) && (
                  <span className="city-open-cta">{p.mapsUrl ? "Open in Maps ↗" : "Visit website ↗"}</span>
                )}
              </div>
            </a>
          );
        })}
      </div>

      <p className="city-note">
        Top-rated spots open right now in {cityName}, shuffled for variety.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// City Hall Panel — civic card pinned at the bottom of the page.
// Two side-by-side cards on desktop (stacked on mobile): next meeting (with
// agenda preview) and last meeting (summary excerpt + link to full digest).
// A lone card spans the full width instead of leaving half the row empty.
// ---------------------------------------------------------------------------

function CityHallPanel({
  cityId,
  nextMeeting,
  calendarNotice,
  meetingIsToday,
  digest,
  digestAge,
}: {
  cityId: City;
  nextMeeting: CityMeeting | null;
  calendarNotice: string | null;
  meetingIsToday: boolean;
  digest: CityDigest | null;
  digestAge: number;
}) {
  const meetingItems = nextMeeting ? filterAgendaItems(nextMeeting.agendaItems) : [];
  const showDigest = digest && digestAge < 30;

  const meetingUrl = nextMeeting?.url ?? (calendarNotice ? COUNCIL_AGENDA_URLS[cityId] : null);
  const showMeeting = Boolean(nextMeeting || meetingUrl);
  if (!showMeeting && !showDigest) return null;

  const highlightMeeting = meetingIsToday && nextMeeting;
  const cardCount = (showMeeting ? 1 : 0) + (showDigest ? 1 : 0);

  return (
    <section className="city-section" aria-labelledby="city-hall-heading">
      <div className="sb-section-header city-section-head">
        <h2 id="city-hall-heading" className="sb-section-title">At City Hall</h2>
      </div>

      <div className="city-hall-grid" data-count={cardCount}>
        {/* Next meeting card */}
        {showMeeting && (
          <div className={highlightMeeting ? "city-hall-card city-hall-card--today" : "city-hall-card"}>
            <p className="city-hall-kicker">
              {highlightMeeting ? "Today" : nextMeeting && calendarNotice ? "Scheduled meeting" : "Next meeting"}
              {nextMeeting?.displayDate ? ` · ${nextMeeting.displayDate}` : ""}
              {nextMeeting?.displayTime && <> · <span className="whitespace-nowrap">{nextMeeting.displayTime}</span></>}
            </p>
            <h3 className="city-hall-title">{nextMeeting?.bodyName ?? (cityId === "los-gatos" ? "Town Council" : "City Council")}</h3>
            {calendarNotice && <p className="city-hall-notice">{calendarNotice}</p>}
            {meetingItems.length > 0 && (
              <ul className="city-hall-agenda">
                {meetingItems.slice(0, 3).map((it, i) => (
                  <li key={i}>{trimAgendaTitle(it.title)}</li>
                ))}
                {meetingItems.length > 3 && (
                  <li className="city-hall-more">
                    +{meetingItems.length - 3} more on the agenda
                  </li>
                )}
              </ul>
            )}
            {meetingUrl && (
              <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="city-hall-link">
                {!nextMeeting ? "Check the official calendar ↗" : calendarNotice || !meetingItems.length ? "Check meeting details ↗" : "View agenda ↗"}
              </a>
            )}
          </div>
        )}

        {/* Last meeting summary card */}
        {showDigest && digest && (
          <div className="city-hall-card">
            <p className="city-hall-kicker">Last meeting · {digest.meetingDate}</p>
            {digest.keyTopics.length > 0 && (
              <ul className="city-hall-agenda">
                {digest.keyTopics.map((topic) => <li key={topic}>{topic}</li>)}
              </ul>
            )}
            <a href={`/gov/${cityId}`} className="city-hall-link">
              Full summary →
            </a>
          </div>
        )}
      </div>
    </section>
  );
}


// ---------------------------------------------------------------------------
// City Events Block — Today / Tomorrow / This Weekend pill block.
// Three buckets, not seven days. "This Weekend" = the next upcoming Sat+Sun
// combined into one view (or "today/tomorrow" if those happen to be Sat or
// Sun — we still show the dedicated weekend bucket so you can see both days
// side by side). On a Sunday it's just the rest of today.
// ---------------------------------------------------------------------------

type EventsBucket = "today" | "tomorrow" | "weekend";

function eventPreview(events: CityEvent[]): CityEvent[] {
  const counts = new Map<string, number>();
  const selected = new Set<CityEvent>();
  const select = (event: CityEvent) => {
    const library = isLibraryProgramming(event);
    const key = library ? "library" : event.source || event.id;
    const count = counts.get(key) ?? 0;
    if (count >= (library ? 3 : 4) || selected.has(event)) return;
    counts.set(key, count + 1);
    selected.add(event);
  };

  // Reserve a few spots for major local shows so a busy afternoon doesn't
  // push every evening headliner into the full calendar.
  for (const event of events.filter(isMarqueeEvent).slice(0, 4)) select(event);
  for (const event of events) {
    select(event);
    if (selected.size === 12) break;
  }
  return events.filter((event) => selected.has(event));
}

function CityEventsBlock({
  events,
  generatedAt,
  cityId,
  cityName,
  todayIso,
}: {
  events: CityEvent[];
  generatedAt?: string;
  cityId: string;
  cityName: string;
  todayIso: string;
}) {
  const tomorrowIso = addDaysIso(todayIso, 1);
  const weekendIsos = useMemo(() => weekendIsosFrom(todayIso), [todayIso]);

  const [startedNow, setStartedNow] = useState<PlanClock | null>(null);
  useEffect(() => { setStartedNow(readPlanClock()); }, [todayIso]);
  const nowMins = startedNow?.todayIso === todayIso ? startedNow.minutes : 0;
  const [bucket, setBucket] = useState<EventsBucket>("today");
  const [freeOnly, setFreeOnly] = useState(false);
  const [kidsOnly, setKidsOnly] = useState(false);
  const cityEvents = events;

  // Count helpers — let the pills display tonnage so an empty bucket reads
  // as "—" rather than user clicking through to nothing.
  const counts = useMemo(() => {
    const passesFilters = (e: CityEvent) => {
      if (freeOnly && e.cost !== "free") return false;
      if (kidsOnly && !e.kidFriendly) return false;
      return true;
    };
    let today = 0, tomorrow = 0, weekend = 0;
    for (const e of cityEvents) {
      if (!passesFilters(e)) continue;
      if (e.date === todayIso && hasNotStarted(e.time, nowMins)) today++;
      if (e.date === tomorrowIso) tomorrow++;
      if (weekendIsos.includes(e.date)) {
        // Don't double-count: if today/tomorrow IS the weekend, the user
        // selects the weekend bucket explicitly to see both days together.
        if (e.date === todayIso && !hasNotStarted(e.time, nowMins)) continue;
        weekend++;
      }
    }
    return { today, tomorrow, weekend };
  }, [cityEvents, freeOnly, kidsOnly, todayIso, tomorrowIso, weekendIsos, nowMins]);

  const bucketEvents = useMemo(() => {
    const passesFilters = (e: CityEvent) => {
      if (freeOnly && e.cost !== "free") return false;
      if (kidsOnly && !e.kidFriendly) return false;
      return true;
    };
    let list: CityEvent[] = [];
    if (bucket === "today") {
      list = cityEvents.filter((e) => e.date === todayIso && hasNotStarted(e.time, nowMins) && passesFilters(e));
    } else if (bucket === "tomorrow") {
      list = cityEvents.filter((e) => e.date === tomorrowIso && passesFilters(e));
    } else {
      list = cityEvents.filter((e) => {
        if (!weekendIsos.includes(e.date)) return false;
        if (e.date === todayIso && !hasNotStarted(e.time, nowMins)) return false;
        return passesFilters(e);
      });
    }
    // Sort weekend by date THEN time so Saturday events list before Sunday.
    return list.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (parseMinutes(a.time ?? "") ?? 1440) - (parseMinutes(b.time ?? "") ?? 1440);
    });
  }, [cityEvents, bucket, todayIso, tomorrowIso, weekendIsos, nowMins, freeOnly, kidsOnly]);

  const allEventsHref = `/events?city=${encodeURIComponent(cityId)}`;
  const query = new URLSearchParams({ city: cityId });
  if (bucket === "weekend") query.set("weekend", "1");
  else query.set("date", bucket === "today" ? todayIso : tomorrowIso);
  if (freeOnly) query.set("free", "1");
  if (kidsOnly) query.set("kids", "1");

  const preview = eventPreview(bucketEvents);
  const hiddenCount = bucketEvents.length - preview.length;
  const updatedDate = generatedAt
    ? formatIsoDay(todayPT(new Date(generatedAt)), { month: "short", day: "numeric" }) : null;

  const emptyLabel = bucket === "today" ? "today"
    : bucket === "tomorrow" ? "tomorrow"
    : "this weekend";
  const filtersOn = freeOnly || kidsOnly;

  const pillSpec: Array<{ key: EventsBucket; label: string; count: number }> = [
    { key: "today",    label: "Today",         count: counts.today },
    { key: "tomorrow", label: "Tomorrow",      count: counts.tomorrow },
    { key: "weekend",  label: "This Weekend",  count: counts.weekend },
  ];

  return (
    <section className="city-section" aria-labelledby="city-events-heading">
      <div className="sb-section-header city-section-head">
        <h2 id="city-events-heading" className="sb-section-title">Events in {cityName}</h2>
        <a href={allEventsHref} className="sb-btn sb-btn--quiet city-action">
          All events →
        </a>
      </div>

      <div className="city-seg" role="group" aria-label="When">
        {pillSpec.map(({ key, label, count }) => {
          const countText = count > 0 ? `${count} event${count === 1 ? "" : "s"}` : "—";
          return (
            <button
              key={key}
              type="button"
              onClick={() => setBucket(key)}
              aria-pressed={bucket === key}
              aria-label={`${label}, ${count > 0 ? countText : "no events"}`}
              className="city-seg-btn"
            >
              <span className="city-seg-label">{label}</span>
              <span className="city-seg-count" aria-hidden="true">
                {countText}
              </span>
            </button>
          );
        })}
      </div>

      <div className="city-events-tools">
        <button
          type="button"
          onClick={() => setFreeOnly((v) => !v)}
          aria-pressed={freeOnly}
          className="city-chip city-chip--free"
        >
          {freeOnly && <span aria-hidden="true">✓</span>}
          Free only
        </button>
        <button
          type="button"
          onClick={() => setKidsOnly((v) => !v)}
          aria-pressed={kidsOnly}
          className="city-chip city-chip--kids"
        >
          {kidsOnly && <span aria-hidden="true">✓</span>}
          Kid-friendly
        </button>
        {updatedDate && (
          <time className="city-events-updated" dateTime={generatedAt}>Updated {updatedDate}</time>
        )}
      </div>

      <div className="city-events-card">
        {bucketEvents.length === 0 ? (
          <div className="city-events-empty">
            <p className="city-events-empty-title">
              Nothing on the calendar {emptyLabel}{filtersOn ? " with those filters" : ""}.
            </p>
            <p className="city-events-empty-sub">
              {filtersOn
                ? "Try clearing a filter."
                : bucket === "today"
                  ? "Tomorrow and this weekend are a tap away."
                  : <a href={allEventsHref}>See everything coming up in {cityName} →</a>}
            </p>
          </div>
        ) : (
          <>
            <ul className="city-events-list">
              {preview.map((e, i) => {
                // In the weekend bucket, a day label marks where Saturday
                // ends and Sunday begins.
                const prev = i > 0 ? preview[i - 1] : null;
                const showDayHeader = bucket === "weekend" && (!prev || prev.date !== e.date);
                return (
                  <Fragment key={e.id}>
                    {showDayHeader && (
                      <li className="city-events-day">
                        {formatIsoDay(e.date, { weekday: "long", month: "short", day: "numeric" })}
                      </li>
                    )}
                    <EventRow event={e} />
                  </Fragment>
                );
              })}
            </ul>
            {hiddenCount > 0 && (
              <a href={`/events?${query}`} className="city-events-more">
                +{hiddenCount} more event{hiddenCount === 1 ? "" : "s"} →
              </a>
            )}
          </>
        )}
      </div>
    </section>
  );
}
