import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import type { City } from "../../../lib/south-bay/types";
import {
  EVENT_CATEGORIES,
  type EventCategory,
} from "../../../data/south-bay/events-data";
import {
  holidayOn,
  matchesHolidayTheme,
  NAMED_HOLIDAYS,
} from "../../../lib/south-bay/holidays";
import { buildGoogleCalendarUrl, parseClockTime } from "../../../lib/south-bay/calendarLink";
import { useTodayPT } from "../../../lib/south-bay/useTodayPT";
import { addDaysIso as addDays, ptMinutesNow, weekendIsosFrom } from "../../../lib/south-bay/timeHelpers";
import { DEFAULT_EVENT_FILTERS, readEventFilters, writeEventFilters, type EventFilters } from "../../../lib/south-bay/eventSearchParams";
import { readDayPlanKidsPreference } from "../../../lib/south-bay/dayPlanView";
import {
  ARCHAEOLOGY_STUDENT_SHOWCASE,
  isLibraryPoetryReading,
  isVirtualEvent,
  registrationLabel,
  requiresAttendanceConfirmation,
} from "../../../lib/south-bay/eventFilters.mjs";
import { cleanDisplayCopy, cleanDisplayName } from "../../../lib/south-bay/displayText.mjs";
import { eventPhotoSources, stockPhotoByUrl } from "../../../lib/south-bay/eventStockPhotos.mjs";
import PageHero from "../PageHero";

const CITIES: { id: City; name: string }[] = [
  { id: "san-jose", name: "San José" },
  { id: "santa-clara", name: "Santa Clara" },
  { id: "sunnyvale", name: "Sunnyvale" },
  { id: "mountain-view", name: "Mountain View" },
  { id: "palo-alto", name: "Palo Alto" },
  { id: "los-altos", name: "Los Altos" },
  { id: "cupertino", name: "Cupertino" },
  { id: "saratoga", name: "Saratoga" },
  { id: "los-gatos", name: "Los Gatos" },
  { id: "campbell", name: "Campbell" },
  { id: "milpitas", name: "Milpitas" },
  { id: "santa-cruz", name: "Santa Cruz" },
];

const CITY_LABELS: Record<string, string> = {
  "san-jose": "San José", "campbell": "Campbell", "los-gatos": "Los Gatos",
  "saratoga": "Saratoga", "cupertino": "Cupertino", "santa-clara": "Santa Clara",
  "sunnyvale": "Sunnyvale", "mountain-view": "Mountain View", "palo-alto": "Palo Alto",
  "milpitas": "Milpitas", "los-altos": "Los Altos", "santa-cruz": "Santa Cruz",
};

/** Prepend city name to government meeting titles that don't already include it */
function meetingDisplayTitle(title: string, city: string): string {
  const MEETING_PATTERNS = [
    /planning commission/i, /city council/i, /town council/i,
    /board of supervisors/i, /design review/i, /parks commission/i,
    /transportation commission/i, /zoning/i, /committee meeting/i,
    /study session/i, /special meeting/i, /commission meeting/i,
    /board meeting/i, /public hearing/i,
  ];
  const cityName = city.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
  const isMeeting = MEETING_PATTERNS.some(p => p.test(title));
  if (!isMeeting) return title;
  if (title.toLowerCase().includes(cityName.toLowerCase())) return title;
  return `${cityName}: ${title}`;
}

interface Props {
  /** Pacific date /events was built on. The first render uses it so hydration
   *  matches the static HTML. See useTodayPT. */
  buildDayPt?: string;
  initialEvents?: UpcomingEvent[];
  initialEventCount?: number;
}

export interface UpcomingEvent {
  id: string;
  title: string;
  date: string;
  displayDate: string;
  time: string | null;
  endTime: string | null;
  venue: string;
  address: string;
  city: string;
  /** Actual municipality; city remains the coverage/filter bucket. */
  locality?: string | null;
  category: string;
  cost: string;
  description: string;
  url: string;
  eventPageUrl?: string | null;
  dayPlanModes?: { adults: boolean; kids: boolean };
  source: string;
  kidFriendly: boolean;
  ongoing?: boolean;
  timedEntry?: boolean;
  timeNotice?: string;
  virtual?: boolean;
  registration?: "none" | "required" | "appointment-only" | "full" | "closed" | null;
  registrationClosesBy?: string | null;
  sourceAudiences?: string[];
  attendanceNote?: string;
  attendanceStatus?: string;
  blurb?: string;
  image?: string | null;
  photoRef?: string | null;
  firstSeenAt?: string;
}

interface FeedState {
  events: UpcomingEvent[];
  /** The baked preview, the 14-day slice, or the full feed. */
  stage: "initial" | "near" | "full";
  /** Last date the slice covers; null for the full feed. */
  through: string | null;
}

// ── Time helpers ───────────────────────────────────────────────────────────

// Normalize varied scraper outputs to canonical "8:00 PM" form. Inputs we see
// in the data: "8PM" → "8:00 PM", "10:30AM" → "10:30 AM", "9:30 AM" → unchanged.
function normalizeClockTime(t: string | null | undefined): string | null {
  if (!t) return null;
  const m = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]m)$/i);
  if (!m) return t;
  const hour = parseInt(m[1], 10);
  const min = m[2] ?? "00";
  const period = m[3].toUpperCase();
  return `${hour}:${min} ${period}`;
}

function formatTimeRange(timeIn: string | null, endTimeIn: string | null, isSports = false): string | null {
  const time = normalizeClockTime(timeIn);
  const endTime = normalizeClockTime(endTimeIn);
  if (!time) return null;
  if (!endTime || isSports) return time;
  const startPeriod = time.match(/(am|pm)$/i)?.[1]?.toUpperCase();
  const endPeriod = endTime.match(/(am|pm)$/i)?.[1]?.toUpperCase();
  if (startPeriod && endPeriod && startPeriod === endPeriod) {
    return `${time.replace(/\s*(am|pm)$/i, "")}–${endTime}`;
  }
  return `${time}–${endTime}`;
}

function hasNotStarted(time: string | null, nowMins: number | null): boolean {
  if (nowMins === null) return true;
  if (!time) return true;
  const mins = parseTimeToMinutes(time);
  if (mins === null) return true;
  return mins > nowMins;
}

// Newly-scraped events get a "JUST ADDED" badge for this many hours after
// their first sighting (tracked in event-first-seen-cache.json at ingest).
// Long enough that someone checking once a day will still catch it; short
// enough that it doesn't become wallpaper.
const JUST_ADDED_WINDOW_HOURS = 72;
function isJustAdded(firstSeenAt: string | null | undefined, nowMs: number | null): boolean {
  if (!firstSeenAt || nowMs === null) return false;
  const ts = new Date(firstSeenAt).getTime();
  if (!Number.isFinite(ts)) return false;
  return (nowMs - ts) <= JUST_ADDED_WINDOW_HOURS * 3600_000;
}

// "Happening now": started, not yet ended. For events with no endTime, fall
// back to a 2-hour fuzzy window (a typical performance/talk window).
const FUZZY_DURATION_MIN = 120;
function isInProgressNow(time: string | null, endTime: string | null, nowMins: number | null): boolean {
  if (!time || nowMins === null) return false;
  const start = parseTimeToMinutes(time);
  if (start === null) return false;
  if (start > nowMins) return false;
  const end = endTime ? parseTimeToMinutes(endTime) : null;
  if (end !== null) return nowMins < end;
  return nowMins - start <= FUZZY_DURATION_MIN;
}

const TONIGHT_FROM_MIN = 17 * 60; // 5 PM

// Live PT minutes — re-renders the page each minute so "starts in N min"
// pills stay accurate when a tab is left open.
function useEventClock(): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNowMs(Date.now());
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);
  return nowMs;
}

// Kicker badge tones — colors live in events.css (.sb-event-badge--<tone>).
type BadgeTone = "free" | "low" | "paid" | "kids" | "virtual" | "reg" | "live" | "soon" | "later" | "new";

// Urgency pill — only fires for events on today's date.
// • In progress → "HAPPENING NOW" (coral, pulsing)
// • Starts in 0–15 min → "STARTS IN N MIN" (rust, urgent)
// • Starts in 16–60 min → "STARTS IN N MIN" (amber, soon)
type UrgencyTag = { label: string; tone: BadgeTone; pulse: boolean };
function urgencyPill(
  date: string,
  time: string | null,
  endTime: string | null,
  todayIso: string,
  nowMins: number | null,
): UrgencyTag | null {
  if (date !== todayIso) return null;
  if (!time || nowMins === null) return null;
  const start = parseTimeToMinutes(time);
  if (start === null) return null;
  const end = endTime ? parseTimeToMinutes(endTime) : null;
  // In-progress?
  if (start <= nowMins) {
    const stillRunning = end !== null ? nowMins < end : (nowMins - start) <= FUZZY_DURATION_MIN;
    if (!stillRunning) return null;
    return { label: "HAPPENING NOW", tone: "live", pulse: true };
  }
  const delta = start - nowMins;
  if (delta > 60) return null;
  const label = delta <= 1 ? "STARTING NOW" : `STARTS IN ${delta} MIN`;
  if (delta <= 15) {
    return { label, tone: "soon", pulse: false };
  }
  return { label, tone: "later", pulse: false };
}

function parseTimeToMinutes(t: string): number | null {
  const clock = parseClockTime(t);
  return clock ? clock.h * 60 + clock.m : null;
}

// Sort: pure start time ascending; events with no time come last
function byStartTimeWithinDate(a: UpcomingEvent, b: UpcomingEvent): number {
  const aHasTime = a.time !== null && a.time !== undefined && a.time !== "";
  const bHasTime = b.time !== null && b.time !== undefined && b.time !== "";
  if (aHasTime !== bHasTime) return aHasTime ? -1 : 1;
  if (aHasTime && bHasTime) {
    const aMin = parseTimeToMinutes(a.time!) ?? 9999;
    const bMin = parseTimeToMinutes(b.time!) ?? 9999;
    if (aMin !== bMin) return aMin - bMin;
  }
  return a.title.localeCompare(b.title);
}

// ── Cost badge ─────────────────────────────────────────────────────────────

// Returns null when the source never told us the price. This used to fall
// through to "$$" for anything that wasn't "free" or "low", which meant ~300
// events — volunteer workdays, city-newsletter listings, most Meetup rows —
// wore a paid badge built out of a null. An unknown price is not a price;
// show nothing and let the reader open the listing.
function costBadge(
  cost: string | null | undefined,
): { label: string; tone: BadgeTone } | null {
  if (cost === "free") return { label: "FREE", tone: "free" };
  if (cost === "low") return { label: "$", tone: "low" };
  if (cost === "paid") return { label: "$$", tone: "paid" };
  return null;
}

function cityLabel(city: string) {
  return CITY_LABELS[city] ?? city.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

// ── Category accent colors ─────────────────────────────────────────────────

const CATEGORY_ACCENT: Record<string, { color: string; bg: string; label: string; emoji: string }> = {
  music:     { color: "#7C3AED", bg: "#F5F3FF", label: "Music",     emoji: "🎵" },
  arts:      { color: "#0E7490", bg: "#ECFEFF", label: "Arts",      emoji: "🎨" },
  family:    { color: "#C2410C", bg: "#FFF7ED", label: "Family",    emoji: "👨‍👩‍👦" },
  education: { color: "#1D4ED8", bg: "#EFF6FF", label: "Education", emoji: "📚" },
  community: { color: "#475569", bg: "#F8FAFC", label: "Community", emoji: "🤝" },
  market:    { color: "#15803D", bg: "#F0FDF4", label: "Market",    emoji: "🌽" },
  food:      { color: "#B45309", bg: "#FFFBEB", label: "Food",      emoji: "🍜" },
  outdoor:   { color: "#166534", bg: "#F0FDF4", label: "Outdoor",   emoji: "🌿" },
  sports:    { color: "#1E3A8A", bg: "#EFF6FF", label: "Sports",    emoji: "🏟️" },
};

function eventTextBlob(event: UpcomingEvent): string {
  return `${event.title || ""} ${event.blurb || ""} ${event.description || ""} ${event.venue || ""}`.toLowerCase();
}

function isOngoingExhibitEvent(event: UpcomingEvent): boolean {
  if (ARCHAEOLOGY_STUDENT_SHOWCASE.test(event.title)) return false;
  const text = eventTextBlob(event);
  if (/\b(yoga|pilates|meditation|mindfulness|workshop|training|class|course|rounds?|speaker series|guest speaker|worship|service|volunteer|volunteering|al-anon|qualtrics|upstander|storytime)\b/.test(text)) {
    return false;
  }
  return /\b(exhibit|exhibition|showcase|installation|on view|gallery|art\s+show|book display|interactive display|map exhibit|sculpture walk|works by|mfa thesis|archive room|collection|artist|artwork|sculpture|painting|photography|printmaker|contemporary art|art and architecture)\b/.test(text);
}

function normalizedEventCategory(event: UpcomingEvent): string {
  if (ARCHAEOLOGY_STUDENT_SHOWCASE.test(event.title)) return "education";
  if (isLibraryPoetryReading(event.title, event.venue)) return "arts";
  // The feed uses the organizer's program details. A volunteer tutor or
  // several rounds of bingo shouldn't change a listing's filter.
  if (Object.hasOwn(CATEGORY_ACCENT, event.category)) return event.category;
  const text = eventTextBlob(event);
  if (isOngoingExhibitEvent(event)) return "arts";
  if (/\b(yoga|pilates|meditation|mindfulness|wellness|al-anon|worship|volunteer|volunteering)\b/.test(text)) return "community";
  if (/\b(guest speaker|speaker series|lecture|symposium|workshop|training|class|course|rounds?|seminar|qualtrics|research|science|reading)\b/.test(text)) return "education";
  if (/\b(concert|carillon|recital|choir|orchestra|jazz|music)\b/.test(String(event.title || "").toLowerCase())) return "music";
  return event.category || "community";
}

function normalizeEventForDisplay(event: UpcomingEvent): UpcomingEvent {
  const category = normalizedEventCategory(event);
  return category === event.category ? event : { ...event, category };
}

// ── Date helpers ───────────────────────────────────────────────────────────

function dayLabel(iso: string, todayIso: string, tomorrowIso: string): { primary: string; secondary: string } {
  const d = new Date(`${iso}T12:00:00Z`);
  const dateStr = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" });
  if (iso === todayIso) return { primary: "TODAY", secondary: dateStr };
  if (iso === tomorrowIso) return { primary: "TOMORROW", secondary: dateStr };
  const weekday = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" }).toUpperCase();
  const monthDay = d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  return { primary: weekday, secondary: monthDay };
}

function shortDateLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
}

// ── Recurring detection ────────────────────────────────────────────────────
// "Live Music @ San Pedro Square" appears 48× across the dataset; "LEGO
// Tuesdays! @ Downtown Library" appears 25×, all on Tuesdays. Knowing an
// event is a weekly fixture changes the decision: "I missed it Saturday"
// becomes "I'll catch it next week." We detect this purely from the data
// (no scraper change required) and surface a small "Every Tue" / "Recurring"
// badge in the meta row.

interface RecurringInfo {
  /** Display label: "Every Tue", "Mon & Wed", "Most days", or "Recurring". */
  label: string;
  /** Distinct upcoming dates in this series. */
  count: number;
}

const DOW_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dowFromIso(iso: string): number | null {
  const d = new Date(`${iso}T12:00:00Z`);
  const n = d.getUTCDay();
  return Number.isFinite(n) ? n : null;
}

function recurringKey(title: string, venue: string | null | undefined): string {
  return `${(title || "").trim().toLowerCase()}|${(venue || "").trim().toLowerCase()}`;
}

function computeRecurringMap(events: UpcomingEvent[]): Map<string, RecurringInfo> {
  const dateSets = new Map<string, Set<string>>();
  for (const e of events) {
    if (!e.title || !e.date) continue;
    if (e.ongoing && !e.time) continue; // exhibits aren't recurring weeklies
    const key = recurringKey(e.title, e.venue);
    if (!dateSets.has(key)) dateSets.set(key, new Set());
    dateSets.get(key)!.add(e.date);
  }
  const out = new Map<string, RecurringInfo>();
  for (const [key, dates] of dateSets) {
    if (dates.size < 3) continue;
    const dows = [0, 0, 0, 0, 0, 0, 0];
    for (const iso of dates) {
      const d = dowFromIso(iso);
      if (d !== null) dows[d]++;
    }
    const total = dows.reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    const ranked = dows
      .map((c, i) => ({ c, i }))
      .filter((x) => x.c > 0)
      .sort((a, b) => b.c - a.c);
    const top = ranked[0];
    let label: string;
    if (top.c / total >= 0.7) {
      label = `Every ${DOW_SHORT[top.i]}`;
    } else if (ranked.length >= 2 && (ranked[0].c + ranked[1].c) / total >= 0.85) {
      label = `${DOW_SHORT[ranked[0].i]} & ${DOW_SHORT[ranked[1].i]}`;
    } else if (ranked.length >= 4) {
      label = "Most days";
    } else {
      label = "Recurring";
    }
    out.set(key, { label, count: dates.size });
  }
  return out;
}

// ── Event Card ─────────────────────────────────────────────────────────────

function UpcomingEventCard({
  event,
  showDate,
  recurring,
  todayIso,
  nowMins,
  nowMs,
  kids,
}: {
  event: UpcomingEvent;
  showDate?: boolean;
  recurring?: RecurringInfo | null;
  todayIso: string;
  nowMins: number | null;
  nowMs: number | null;
  kids: boolean;
}) {
  const badge = costBadge(event.cost);
  // Community/government events are always free, so the FREE badge adds nothing.
  const showBadge = badge !== null && !(event.cost === "free" && event.category === "community");
  const accent = CATEGORY_ACCENT[event.category] ?? CATEGORY_ACCENT.community;
  const body = cleanDisplayCopy((event.blurb && event.blurb.trim()) ? event.blurb : event.description);
  const urgency = urgencyPill(event.date, event.time, event.endTime, todayIso, nowMins);
  const title = cleanDisplayName(meetingDisplayTitle(event.title, event.city));
  const venue = cleanDisplayName(event.venue);
  const virtual = isVirtualEvent(event);
  const venuePhoto = event.photoRef && !virtual
    ? `/api/place-photo?ref=${encodeURIComponent(event.photoRef)}&w=240&h=240` : null;
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photo = eventPhotoSources(event, venuePhoto, { thumbnail: true }).find(url => !failedPhotos.includes(url));
  const stockCredit = stockPhotoByUrl(photo);
  const regLabel = registrationLabel(event);
  const timeLabel = event.timeNotice || formatTimeRange(event.time, event.endTime, event.category === "sports");
  const dateChip = showDate && event.displayDate ? event.displayDate : null;
  const hasWhen = Boolean(dateChip || timeLabel || recurring);

  return (
    <article
      className="sb-event-card"
      style={{
        "--event-accent": accent.color,
        "--event-accent-bg": accent.bg,
      } as React.CSSProperties}
    >
      <div className="sb-event-card-media">
        {photo ? (
          <img
            key={photo}
            className="sb-event-card-photo"
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedPhotos(failed => [...failed, photo])}
          />
        ) : (
          <span className="sb-event-card-fallback" aria-hidden="true">
            {accent.emoji}
          </span>
        )}
        {stockCredit && (
          <a className="sb-event-photo-credit" href={stockCredit.unsplashUrl}
            aria-label={`Stock photo by ${stockCredit.photographer} on Unsplash`}>
            {stockCredit.photographer} · Unsplash
          </a>
        )}
      </div>

      <div className="sb-event-card-body">
        <div className="sb-event-card-head">
          <div className="sb-event-card-kicker">
            <span className="sb-event-card-category">{accent.label}</span>
            {showBadge && (
              <span className={`sb-event-badge sb-event-badge--${badge.tone}`}>{badge.label}</span>
            )}
            {event.kidFriendly && (
              <span className="sb-event-badge sb-event-badge--kids">Kids</span>
            )}
            {virtual && (
              <span
                className="sb-event-badge sb-event-badge--virtual"
                title="Online only — there is no in-person location"
              >
                Virtual
              </span>
            )}
            {regLabel && (
              <span
                className="sb-event-badge sb-event-badge--reg"
                title={
                  event.registration === "closed"
                    ? "Registration has ended — sign-ups are no longer possible for this event"
                    : event.registration === "full"
                      ? (requiresAttendanceConfirmation(event) ? undefined : "All seats are taken — check the event page for a waitlist")
                      : "You cannot just turn up — this event needs a booking or registration in advance"
                }
              >
                {regLabel}
              </span>
            )}
            {urgency && (
              <span className={`sb-event-badge sb-event-badge--${urgency.tone}${urgency.pulse ? " is-pulsing" : ""}`}>
                {urgency.label}
              </span>
            )}
            {!urgency && isJustAdded(event.firstSeenAt, nowMs) && (
              <span
                className="sb-event-badge sb-event-badge--new"
                title="Added to South Bay Today in the last 72 hours"
              >
                New
              </span>
            )}
          </div>

          <h3 className="sb-event-card-title">
            {event.eventPageUrl ? (
              <a href={event.eventPageUrl}>{title}</a>
            ) : event.url ? (
              <a
                href={event.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {title}
              </a>
            ) : title}
          </h3>

          <div className="sb-event-card-meta">
            {hasWhen && (
              <span className="sb-event-card-when">
                {dateChip && <span className="sb-event-date-chip">{dateChip}</span>}
                {timeLabel && <span className="sb-event-card-time">{timeLabel}</span>}
                {recurring && (
                  <span
                    className="sb-event-recurring"
                    title={`${recurring.count} upcoming dates in this series`}
                  >
                    {recurring.label}
                  </span>
                )}
              </span>
            )}
            {/* An online-only event has no city to go to — printing one next to a
                campus venue is what made the 2026-08-05 CRC meeting read as a
                place. Show "Online" and the host instead. */}
            <span className="sb-event-card-where">
              {virtual ? (
                <>
                  Online
                  {venue && <><span className="sb-event-sep" aria-hidden="true">·</span>{venue}</>}
                </>
              ) : venue ? (
                <>
                  {venue}
                  <span className="sb-event-sep" aria-hidden="true">·</span>
                  {event.locality || cityLabel(event.city)}
                </>
              ) : (
                event.locality || cityLabel(event.city)
              )}
            </span>
          </div>
        </div>

        {body && (
          <p className="sb-event-card-copy">
            {body}
          </p>
        )}
        {event.attendanceNote && (
          <p className="sb-event-card-note">{event.attendanceNote}</p>
        )}

        <div className="sb-event-card-actions">
          {event.dayPlanModes?.[kids ? "kids" : "adults"] && event.date >= todayIso
            && (event.date !== todayIso || hasNotStarted(event.time, nowMins)) && (
            <MakeItADayButton key={String(kids)} eventId={event.id} city={event.city} date={event.date} kids={kids} />
          )}
          <DirectionsButton event={event} />
          {event.timeNotice && event.url ? (
            <a className="sb-btn sb-btn--quiet sb-event-action" href={event.url} target="_blank" rel="noopener noreferrer">
              Official listing <span aria-hidden="true">↗</span>
            </a>
          ) : <AddToCalendarButton event={event} />}
        </div>
      </div>
    </article>
  );
}

// ── Loading skeletons ──────────────────────────────────────────────────────
// Shaped like the real card (thumb, kicker, title, meta, copy, actions) so the
// list doesn't jump when the feed lands. Server-rendered: the build-time HTML
// ships these instead of a spinner.

function EventCardSkeleton() {
  return (
    <div className="sb-event-card sb-event-card--skeleton" aria-hidden="true">
      <div className="sb-event-card-media">
        <span className="sb-skeleton sb-event-skel-thumb" />
      </div>
      <div className="sb-event-card-body">
        <span className="sb-skeleton sb-event-skel-line sb-event-skel-line--kicker" />
        <span className="sb-skeleton sb-event-skel-line sb-event-skel-line--title" />
        <span className="sb-skeleton sb-event-skel-line sb-event-skel-line--meta" />
        <span className="sb-skeleton sb-event-skel-line sb-event-skel-line--copy" />
        <span className="sb-event-skel-actions">
          <span className="sb-skeleton" />
          <span className="sb-skeleton" />
          <span className="sb-skeleton" />
        </span>
      </div>
    </div>
  );
}

function EventListSkeleton({ count = 4, label = "Loading events" }: { count?: number; label?: string }) {
  return (
    <div className="sb-events-list sb-events-list--loading" role="status">
      <span className="sb-events-visually-hidden">{label}…</span>
      {Array.from({ length: count }, (_, i) => <EventCardSkeleton key={i} />)}
    </div>
  );
}

/** Inline shimmer that stands in for a number that hasn't loaded yet. */
function CountSkeleton({ className = "" }: { className?: string }) {
  return <span className={`sb-skeleton sb-events-count-skel ${className}`.trim()} aria-hidden="true" />;
}

// ── "Add to calendar" button ───────────────────────────────────────────────

function AddToCalendarButton({ event }: { event: UpcomingEvent }) {
  const url = buildGoogleCalendarUrl({
    title: event.title,
    date: event.date,
    time: event.time,
    endTime: event.endTime,
    ongoing: event.ongoing,
    timedEntry: event.timedEntry,
    timeNotice: event.timeNotice,
    venue: event.venue,
    address: event.address,
    city: event.city,
    description: event.description,
    blurb: event.blurb,
    url: event.url,
  });
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="sb-btn sb-btn--quiet sb-event-action"
      title="Add to Google Calendar"
    >
      Calendar
    </a>
  );
}

// ── "Directions" button ────────────────────────────────────────────────────
// Most events have venue + city (1286/1304 as of cycle 120). Build a Google
// Maps search URL from whatever location bits we have. Skipping virtual events
// and the rare event with no venue/address keeps map results from landing on
// nonsense. Same compact pill style as Add to calendar so the actions read
// as a related set.

function buildEventMapsUrl(event: UpcomingEvent): string | null {
  // Flag first, text second — the flag catches source-declared virtual events
  // whose title and blurb never say so.
  if (isVirtualEvent(event)) return null;
  const cityName = event.locality || (event.city ? cityLabel(event.city) : "");
  // Prefer venue + address + city when available — most specific.
  // Some scrapers stuff the address into the venue field; if address starts
  // with venue (or vice versa) drop the venue to avoid "1234 Main St 1234
  // Main St" duplicates that confuse Maps' search ranking.
  let parts: string[];
  if (event.venue && event.address) {
    const v = event.venue.toLowerCase().trim();
    const a = event.address.toLowerCase().trim();
    if (a.startsWith(v) || v.startsWith(a)) {
      parts = [event.address, cityName, "CA"];
    } else {
      parts = [event.venue, event.address, cityName, "CA"];
    }
  } else {
    parts = [event.venue || "", event.address || "", cityName, "CA"];
  }
  const filtered = parts.filter((s) => s && s.trim().length > 0);
  if (filtered.length === 0) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(filtered.join(", "))}`;
}

function DirectionsButton({ event }: { event: UpcomingEvent }) {
  const url = buildEventMapsUrl(event);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="sb-btn sb-btn--quiet sb-event-action"
      title="Open in Google Maps"
    >
      Directions
    </a>
  );
}

// ── "Make it a day" button ─────────────────────────────────────────────────

type EventPlanState =
  | { status: "idle" | "loading" | "retry" }
  | { status: "ready"; path: string }
  | { status: "unavailable"; message: string };

function isPermanentPlanError(response: Response): boolean {
  return response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
}

function MakeItADayButton({ eventId, city, date, kids }: { eventId: string; city: string; date: string; kids: boolean }) {
  const [state, setState] = useState<EventPlanState>({ status: "idle" });

  const handleClick = async () => {
    if (state.status !== "idle" && state.status !== "retry") return;
    setState({ status: "loading" });

    try {
      const lockedId = `event:${eventId}`;
      const planRes = await fetch("/api/plan-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          scope: "regional",
          kids,
          lockedIds: [lockedId],
          requiredEventId: eventId,
          planDate: date,
        }),
      });
      if (isPermanentPlanError(planRes)) {
        const problem = planRes.status === 422 ? await planRes.json().catch(() => null) : null;
        setState({
          status: "unavailable",
          message: typeof problem?.error === "string" ? problem.error : "This event is unavailable for a day plan.",
        });
        return;
      }
      if (!planRes.ok) throw new Error("plan failed");
      const planData = await planRes.json();
      if (!Array.isArray(planData.cards) || !planData.cards.some((card: { id?: string }) => card.id === lockedId)) {
        setState({ status: "unavailable", message: "This event is unavailable for a day plan." });
        return;
      }

      const shareRes = await fetch("/api/share-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cards: planData.cards,
          city: planData.city || city,
          kids,
          weather: planData.weather,
          planDate: date,
        }),
      });
      if (isPermanentPlanError(shareRes)) {
        setState({ status: "unavailable", message: "This day plan could not be saved." });
        return;
      }
      if (!shareRes.ok) throw new Error("share failed");
      const { url } = await shareRes.json();
      if (typeof url !== "string") throw new Error("plan URL missing");
      const path = new URL(url, window.location.origin).pathname;
      if (!/^\/plan\/[a-f0-9]{16}\/?$/.test(path)) throw new Error("invalid plan URL");
      setState({ status: "ready", path });
    } catch {
      setState({ status: "retry" });
    }
  };

  const message = state.status === "ready" ? "Day plan ready."
    : state.status === "retry" ? "Couldn’t build a plan for this event."
    : state.status === "unavailable" ? state.message : "";

  return (
    <>
      {state.status === "ready" ? (
        <a className="sb-btn sb-btn--quiet sb-event-action sb-event-action--done" href={state.path} target="_blank" rel="noopener">
          Open day plan
        </a>
      ) : state.status !== "unavailable" && (
        <button
          type="button"
          onClick={handleClick}
          disabled={state.status === "loading"}
          aria-busy={state.status === "loading" || undefined}
          className="sb-btn sb-btn--quiet sb-event-action"
        >
          {state.status === "loading" ? "Building…" : state.status === "retry" ? "Retry plan" : "Plan day"}
        </button>
      )}
      <span className={state.status === "retry" || state.status === "unavailable" ? "sb-event-plan-error" : "sb-events-visually-hidden"} role="status">
        {message}
      </span>
    </>
  );
}

// ── Main view ──────────────────────────────────────────────────────────────

export default function EventsView({ buildDayPt, initialEvents, initialEventCount }: Props) {
  const [filters, setFilters] = useState<EventFilters>(DEFAULT_EVENT_FILTERS);
  const [search, setSearch] = useState("");
  const searchEntry = useRef(false);
  const [savedPlanKids, setSavedPlanKids] = useState(false);
  const [feed, setFeed] = useState<FeedState | null>(() => initialEvents
    ? { events: initialEvents, stage: "initial", through: buildDayPt ?? null }
    : null);
  const [nearSettled, setNearSettled] = useState(false);
  const [fullFailed, setFullFailed] = useState(false);
  const [wantFullFeed, setWantFullFeed] = useState(false);

  const {
    category, cities, query, kids, free: showFreeOnly, recent: showJustAddedOnly,
    mode, holiday: activeThemedHolidayId,
  } = filters;
  const showKidsOnly = kids === true;
  const showTonightOnly = mode === "tonight";
  const showWeekendOnly = mode === "weekend";
  const showLiveNowOnly = mode === "live";
  const isSearching = query.length > 0;
  const searchQ = query.toLowerCase();
  const todayIso = useTodayPT(buildDayPt);
  const yesterdayIso = addDays(todayIso, -1);
  const tomorrowIso = addDays(todayIso, 1);
  const selectedDate = showTonightOnly || showLiveNowOnly ? todayIso : filters.date ?? todayIso;
  const weekendIsos = useMemo(() => weekendIsosFrom(todayIso), [todayIso]);

  const selectedCities = useMemo(() => new Set(cities ?? CITIES.map(({ id }) => id)), [cities]);
  const allCities = cities === null;

  useEffect(() => setSavedPlanKids(readDayPlanKidsPreference()), []);

  useEffect(() => {
    const restore = () => {
      searchEntry.current = false;
      const next = readEventFilters(new URLSearchParams(window.location.search));
      setFilters(next);
      setSearch(next.query);
      if (next.query || next.date) setWantFullFeed(true);
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const updateFilters = useCallback((patch: Partial<EventFilters>, history: "pushState" | "replaceState" = "pushState") => {
    if (!("query" in patch)) searchEntry.current = false;
    const next = { ...filters, ...patch };
    setFilters(next);
    const url = new URL(window.location.href);
    writeEventFilters(url.searchParams, next);
    if (url.search !== window.location.search) window.history[history](window.history.state, "", url);
  }, [filters]);

  useEffect(() => {
    const nextQuery = search.trim();
    if (nextQuery === query) return;
    const timeout = window.setTimeout(() => {
      // A burst of typing has one history entry. Back restores the filters
      // from before the search, without walking every partial word.
      updateFilters({ query: nextQuery, holiday: null }, searchEntry.current ? "replaceState" : "pushState");
      searchEntry.current = true;
      if (nextQuery) setWantFullFeed(true);
    }, 150);
    return () => window.clearTimeout(timeout);
  }, [search, query, updateFilters]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/south-bay/upcoming-events-near", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (controller.signal.aborted || !d) return;
        setFeed((prev) => prev?.stage === "full" ? prev : {
          events: Array.isArray(d.events) ? d.events : [],
          stage: "near",
          through: typeof d.window?.through === "string" ? d.window.through : null,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setNearSettled(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!wantFullFeed) return;
    const controller = new AbortController();
    fetch("/api/south-bay/upcoming-events", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        if (!controller.signal.aborted) {
          setFeed({ events: Array.isArray(d?.events) ? d.events : [], stage: "full", through: null });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFullFailed(true);
      });
    return () => controller.abort();
  }, [wantFullFeed]);

  useEffect(() => {
    // Fetch the larger feed on idle (or while the near response is stalled).
    if (wantFullFeed) return;
    if (nearSettled && window.requestIdleCallback) {
      const id = window.requestIdleCallback(() => setWantFullFeed(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setWantFullFeed(true), nearSettled ? 250 : 3000);
    return () => window.clearTimeout(id);
  }, [wantFullFeed, nearSettled]);

  const initialOnly = feed?.stage === "initial";
  const feedComplete = feed?.stage === "full" || (feed?.stage === "near" && fullFailed);
  const feedExhausted = nearSettled && fullFailed;
  const nearThrough = feed?.stage === "near" ? feed.through ?? addDays(todayIso, 14) : null;

  const allEvents = useMemo(
    () => (feed?.events ?? []).map(normalizeEventForDisplay),
    [feed],
  );
  const upcomingEvents = useMemo(() => allEvents.filter((e) => Boolean(e.time || e.timedEntry || e.timeNotice)), [allEvents]);
  const ongoingEvents = useMemo(
    () => allEvents.filter((e) => e.ongoing && !e.time && !e.timedEntry && isOngoingExhibitEvent(e)),
    [allEvents],
  );

  // Series badges need the full feed to distinguish weeklies from short runs.
  const recurringMap = useMemo(
    () => (feedComplete ? computeRecurringMap(upcomingEvents) : null),
    [feedComplete, upcomingEvents],
  );
  const recurringFor = (e: UpcomingEvent): RecurringInfo | null =>
    recurringMap?.get(recurringKey(e.title, e.venue)) ?? null;

  const nowMs = useEventClock();
  const nowMins = nowMs === null ? null : ptMinutesNow(new Date(nowMs));
  // Keep a list's clock fixed for the day so cards do not disappear while
  // someone reads. The small urgency labels keep ticking independently.
  const [filterClock, setFilterClock] = useState<{ day: string; mins: number; ms: number } | null>(null);
  useEffect(() => {
    const now = new Date();
    setFilterClock({ day: todayIso, mins: ptMinutesNow(now), ms: now.getTime() });
  }, [todayIso]);
  const filterNowMins = !initialOnly && filterClock?.day === todayIso ? filterClock.mins : null;
  const filterNowMs = filterClock?.ms ?? null;

  const themedHoliday = useMemo(() => {
    const holiday = NAMED_HOLIDAYS.find((item) => item.id === activeThemedHolidayId);
    if (!holiday) return null;
    const iso = holiday.computeIso(Number(selectedDate.slice(0, 4)));
    return iso === selectedDate ? { holiday, iso } : null;
  }, [activeThemedHolidayId, selectedDate]);

  const matchesCity = useCallback((event: UpcomingEvent) =>
    allCities || selectedCities.has(event.city as City), [allCities, selectedCities]);
  const matchesCategory = useCallback((event: UpcomingEvent) =>
    category === "all" || event.category === category, [category]);
  const matchesQuery = useCallback((event: UpcomingEvent) => !isSearching ||
    [event.title, event.blurb, event.description, event.city, event.locality, event.venue]
      .some((field) => field?.toLowerCase().includes(searchQ)), [isSearching, searchQ]);
  const matchesBasics = useCallback((event: UpcomingEvent) => {
    if (!matchesQuery(event)) return false;
    if (showKidsOnly && !event.kidFriendly) return false;
    if (showFreeOnly && event.cost !== "free") return false;
    if (showJustAddedOnly && !isJustAdded(event.firstSeenAt, filterNowMs)) return false;
    return !themedHoliday || event.date !== themedHoliday.iso ||
      matchesHolidayTheme(themedHoliday.holiday, eventTextBlob(event));
  }, [matchesQuery, showKidsOnly, showFreeOnly, showJustAddedOnly, filterNowMs, themedHoliday]);

  const startsTonight = useCallback((event: UpcomingEvent) =>
    event.date === todayIso && !!event.time &&
    (parseTimeToMinutes(event.time) ?? -1) >= TONIGHT_FROM_MIN, [todayIso]);
  const isLive = useCallback((event: UpcomingEvent) =>
    event.date === todayIso && isInProgressNow(event.time, event.endTime, filterNowMins), [todayIso, filterNowMins]);
  const notStartedToday = useCallback((event: UpcomingEvent) =>
    event.date !== todayIso || hasNotStarted(event.time, filterNowMins), [todayIso, filterNowMins]);
  const matchesMode = useCallback((event: UpcomingEvent) => {
    if (showLiveNowOnly) return isLive(event);
    if (!isSearching && !notStartedToday(event)) return false;
    if (showTonightOnly) return startsTonight(event);
    if (showWeekendOnly) return weekendIsos.includes(event.date);
    return true;
  }, [showLiveNowOnly, showTonightOnly, showWeekendOnly, isSearching, isLive, notStartedToday, startsTonight, weekendIsos]);
  const matchesFilters = useCallback((event: UpcomingEvent) =>
    matchesBasics(event) && matchesCity(event) && matchesCategory(event) && matchesMode(event),
  [matchesBasics, matchesCity, matchesCategory, matchesMode]);

  const matchingEvents = useMemo(
    () => upcomingEvents.filter(matchesFilters),
    [upcomingEvents, matchesFilters],
  );

  const dayEvents = useMemo(
    () => isSearching ? [] : matchingEvents.filter((e) => e.date === selectedDate).sort(byStartTimeWithinDate),
    [isSearching, matchingEvents, selectedDate],
  );

  const groupedEvents = useMemo(() => {
    if (!isSearching && !showWeekendOnly) return [];
    const groups: Record<string, UpcomingEvent[]> = {};
    for (const event of matchingEvents) {
      if (event.date >= todayIso) (groups[event.date] ||= []).push(event);
    }
    return Object.entries(groups)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([date, events]): [string, UpcomingEvent[]] => [date, events.sort(byStartTimeWithinDate)]);
  }, [isSearching, showWeekendOnly, matchingEvents, todayIso]);

  const datesWithEvents = useMemo(() => {
    const dates = new Set(matchingEvents.filter((e) => e.date >= yesterdayIso).map((e) => e.date));
    return [...dates].sort();
  }, [matchingEvents, yesterdayIso]);

  // Each facet counts the matches a reader could reach by changing that
  // facet, given the other active filters.
  const { categoryCounts, cityCounts } = useMemo(() => {
    const byCategory: Record<string, number> = {};
    const byCity: Record<string, number> = {};
    let cityTotal = 0;
    for (const event of upcomingEvents) {
      if (event.date < todayIso || !matchesBasics(event) || !matchesMode(event)) continue;
      if (matchesCity(event)) {
        byCategory[event.category] = (byCategory[event.category] ?? 0) + 1;
        byCategory.all = (byCategory.all ?? 0) + 1;
      }
      if (matchesCategory(event)) {
        byCity[event.city] = (byCity[event.city] ?? 0) + 1;
        cityTotal++;
      }
    }
    return { categoryCounts: byCategory, cityCounts: { perCity: byCity, total: cityTotal } };
  }, [upcomingEvents, todayIso, matchesBasics, matchesMode, matchesCity, matchesCategory]);

  const filteredOngoing = useMemo(() => ongoingEvents.filter(matchesFilters), [ongoingEvents, matchesFilters]);

  // Quick filters show their independent counts under the current query,
  // category, and area. The Live count includes started events.
  const pillCounts = useMemo(() => {
    let kids = 0, free = 0, tonight = 0, weekend = 0, live = 0, justAdded = 0;
    for (const event of upcomingEvents) {
      if (event.date < todayIso || !matchesCity(event) || !matchesCategory(event) || !matchesQuery(event)) continue;
      if (isLive(event)) live++;
      if (!isSearching && !notStartedToday(event)) continue;
      if (event.kidFriendly) kids++;
      if (event.cost === "free") free++;
      if (startsTonight(event)) tonight++;
      if (weekendIsos.includes(event.date)) weekend++;
      if (isJustAdded(event.firstSeenAt, filterNowMs)) justAdded++;
    }
    return { kids, free, tonight, weekend, live, justAdded };
  }, [upcomingEvents, todayIso, matchesCity, matchesCategory, matchesQuery, isLive, isSearching,
    notStartedToday, startsTonight, weekendIsos, filterNowMs]);

  // The rail counts the whole calendar day, including started events.
  const eventCountByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const event of upcomingEvents) {
      if (!matchesBasics(event) || !matchesCity(event) || !matchesCategory(event)) continue;
      counts[event.date] = (counts[event.date] ?? 0) + 1;
    }
    return counts;
  }, [upcomingEvents, matchesBasics, matchesCity, matchesCategory]);

  // Prev/next date buttons
  const prevDate = !isSearching && datesWithEvents.length > 0
    ? [...datesWithEvents].reverse().find((d) => d < selectedDate) ?? null
    : null;
  const nextDate = !isSearching && datesWithEvents.length > 0
    ? datesWithEvents.find((d) => d > selectedDate) ?? null
    : null;

  const dayLbl = dayLabel(selectedDate, todayIso, tomorrowIso);
  const selectedCityNames = Array.from(selectedCities).map(cityLabel).sort();
  const citySummary = allCities
    ? "All cities"
    : selectedCities.size === 0
      ? "No cities"
      : selectedCities.size === 1
        ? selectedCityNames[0]
        : `${selectedCities.size} cities`;
  const activeFilterCount = [
    category !== "all",
    showKidsOnly,
    showFreeOnly,
    showTonightOnly,
    showWeekendOnly,
    showLiveNowOnly,
    showJustAddedOnly,
    !!activeThemedHolidayId,
    !allCities,
  ].filter(Boolean).length;
  const groupCount = groupedEvents.reduce((sum, [, events]) => sum + events.length, 0);

  // The preview is a sample of the unfiltered build day. A deep link or
  // changed filter needs the actual feed before it can show a result count.
  const usePreview = initialOnly && selectedDate === buildDayPt && activeFilterCount === 0 && !isSearching;
  const waitingForNear = feed === null || (initialOnly && !usePreview);
  const loadFailed = feedExhausted && waitingForNear;
  const searchPending = isSearching && !feedComplete && !loadFailed;
  const dayPending = !loadFailed && (waitingForNear || (!fullFailed && nearThrough !== null && selectedDate > nearThrough));
  const listPending = isSearching ? searchPending : showWeekendOnly ? waitingForNear : dayPending;
  const totalToday = usePreview ? initialEventCount ?? dayEvents.length : eventCountByDate[todayIso] ?? 0;

  const modeTitle = isSearching
    ? "Search results"
    : showWeekendOnly
      ? "This weekend"
      : showTonightOnly
        ? "Tonight"
        : showLiveNowOnly
          ? "Live now"
          : titleCaseWord(dayLbl.primary);
  const eventsLabel = (n: number) => `${n.toLocaleString("en-US")} event${n === 1 ? "" : "s"}`;
  const modeSubtitle: React.ReactNode = isSearching
    ? searchPending
      ? "Searching the full calendar…"
      : (
        <>
          <strong>{groupCount.toLocaleString("en-US")} result{groupCount === 1 ? "" : "s"}</strong>
          {" for "}&ldquo;{query}&rdquo;
        </>
      )
    : showWeekendOnly
      ? weekendIsos.map((d) => shortDateLabel(d)).join(" to ")
      : (
        <>
          {dayLbl.secondary}
          <span className="sb-events-mode-sep" aria-hidden="true">·</span>
          {listPending
            ? <><CountSkeleton className="sb-events-inline-skel" /><span className="sb-events-visually-hidden">Loading</span></>
            : <strong>{usePreview
              ? `${eventsLabel(totalToday)} today`
              : `${eventsLabel(dayEvents.length)}${selectedDate === todayIso && mode === "day" ? " left today" : ""}`}</strong>}
        </>
      );

  // Keep the selected day in view when the rail scrolls sideways (phones).
  const railRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismissOutside = (event: PointerEvent) => {
      const area = areaRef.current;
      if (area?.open && event.target instanceof Node && !area.contains(event.target)) area.open = false;
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      const area = areaRef.current;
      if (!area?.open || event.key !== "Escape") return;
      const focusInside = area.contains(document.activeElement);
      area.open = false;
      if (focusInside) {
        area.querySelector("summary")?.focus();
        event.preventDefault();
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth + 1) return;
    const pill = rail.querySelector<HTMLElement>(".sb-events-date-pill.is-active");
    if (!pill) return;
    const left = Math.max(0, pill.offsetLeft - (rail.clientWidth - pill.offsetWidth) / 2);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [selectedDate, isSearching, showWeekendOnly, showTonightOnly]);

  const railDefaultEnd = addDays(todayIso, 6);
  const railStart = selectedDate < todayIso ? selectedDate
    : selectedDate > railDefaultEnd ? addDays(selectedDate, -6)
      : todayIso;

  const chooseDate = (iso: string) => {
    searchEntry.current = false;
    updateFilters({ date: iso === todayIso ? null : iso, holiday: null, mode: "day" });
  };

  const clearFilters = () => {
    searchEntry.current = false;
    setSearch("");
    updateFilters({ ...DEFAULT_EVENT_FILTERS, date: filters.date });
  };

  const toggleCity = (city: City) => {
    const nextCities = new Set(selectedCities);
    if (nextCities.has(city)) nextCities.delete(city);
    else nextCities.add(city);
    updateFilters({ cities: nextCities.size === CITIES.length ? null : [...nextCities] });
  };

  const clearAction = activeFilterCount > 0 || isSearching ? (
    <button type="button" className="sb-btn sb-btn--quiet sb-events-empty-action" onClick={clearFilters}>
      Clear filters
    </button>
  ) : null;

  const renderCards = (events: UpcomingEvent[]) => (
    <div className="sb-events-list">
      {events.map((event) => (
        <UpcomingEventCard
          key={event.eventPageUrl ?? `${event.date}:${event.id}`}
          event={event}
          recurring={recurringFor(event)}
          todayIso={todayIso}
          nowMins={nowMins}
          nowMs={nowMs}
          kids={kids ?? savedPlanKids}
        />
      ))}
    </div>
  );

  const renderGroups = (groups: [string, UpcomingEvent[]][]) => groups.map(([date, events]) => (
    <div key={date} className="sb-events-group">
      <div className="sb-events-group-header">
        <h2 className="sb-events-group-title">{shortDateLabel(date)}</h2>
        <span className="sb-events-group-count">{eventsLabel(events.length)}</span>
      </div>
      {renderCards(events)}
    </div>
  ));

  return (
    <div className="sb-events-page">
      <PageHero
        headingId="events-heading"
        eyebrow="South Bay / Calendar"
        title="Events"
        description="Concerts, library programs, markets, games, talks, festivals, and neighborhood things worth putting on the calendar."
      />

      <section className="sb-events-controls" aria-label="Find events">
        <div className="sb-events-nowline">
          <button
            type="button"
            onClick={() => prevDate && chooseDate(prevDate)}
            disabled={!prevDate || isSearching || showWeekendOnly}
            aria-label="Previous day"
            className="sb-events-day-arrow"
          >
            <span aria-hidden="true">&larr;</span>
          </button>
          <div className="sb-events-nowline-text" aria-live="polite">
            <h2 className="sb-events-mode-title">{modeTitle}</h2>
            <p className="sb-events-mode-subtitle">{modeSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => nextDate && chooseDate(nextDate)}
            disabled={!nextDate || isSearching || showWeekendOnly}
            aria-label="Next day"
            className="sb-events-day-arrow"
          >
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>

        {!isSearching && !showWeekendOnly && !showTonightOnly && (
          <div className="sb-events-date-rail" role="group" aria-label="Pick a day" ref={railRef}>
            {Array.from({ length: 7 }, (_, i) => addDays(railStart, i)).map((iso) => {
              const active = iso === selectedDate;
              const count = initialOnly && usePreview && iso === todayIso ? totalToday : eventCountByDate[iso] ?? 0;
              const countReady = feed?.stage === "full" || (nearThrough !== null && iso <= nearThrough)
                || (usePreview && iso === todayIso);
              const empty = countReady && count === 0;
              const d = new Date(`${iso}T12:00:00Z`);
              const wkd = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" }).toUpperCase();
              const dayNum = d.getUTCDate();
              const isToday = iso === todayIso;
              const holiday = holidayOn(iso);
              const ariaLabel = [
                isToday ? "Today" : null, shortDateLabel(iso),
                countReady ? eventsLabel(count) : null, holiday?.label,
              ].filter(Boolean).join(", ");
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={active}
                  aria-label={ariaLabel}
                  title={holiday ? holiday.label : undefined}
                  onClick={() => chooseDate(iso)}
                  className={`sb-events-date-pill${active ? " is-active" : ""}${empty ? " is-empty" : ""}${isToday ? " is-today" : ""}`}
                >
                  {holiday && <span className="sb-events-date-holiday" aria-hidden="true">{holiday.emoji}</span>}
                  <span className="sb-events-date-weekday">{isToday ? "TODAY" : wkd}</span>
                  <span className="sb-events-date-number">{dayNum}</span>
                  {countReady
                    ? <span className="sb-events-date-count">{count}</span>
                    : <CountSkeleton className="sb-events-date-count sb-events-date-count--skel" />}
                </button>
              );
            })}
          </div>
        )}

        <div className="sb-events-toolrow">
          <label className="sb-events-field sb-events-search">
            <span className="sb-events-field-label">Search</span>
            <input
              type="search"
              placeholder="Event, venue, or city"
              aria-label="Search events by name, venue, or city"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => {
                searchEntry.current = false;
                setWantFullFeed(true);
              }}
            />
          </label>

          <label className="sb-events-field sb-events-select-wrap">
            <span className="sb-events-field-label">Category</span>
            <select
              value={category}
              onChange={(e) => updateFilters({ category: e.target.value as EventCategory | "all" })}
              className="sb-events-select"
            >
              {EVENT_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.id] ?? 0;
                const label = cat.id === "all" ? "All" : cat.label;
                return (
                  <option key={cat.id} value={cat.id}>
                    {label}{feedComplete && count > 0 ? ` (${count.toLocaleString("en-US")})` : ""}
                  </option>
                );
              })}
            </select>
          </label>

          <details className="sb-events-refine" ref={areaRef}>
            <summary className="sb-events-field">
              <span className="sb-events-field-label">Area</span>
              <span className="sb-events-refine-value">{citySummary}</span>
            </summary>
            <div className="sb-events-city-panel">
              <button
                type="button"
                onClick={() => updateFilters({ cities: allCities ? [] : null })}
                aria-pressed={allCities}
                className={`sb-events-city-chip${allCities ? " is-active" : ""}`}
              >
                All cities
                {feedComplete && cityCounts.total > 0 && (
                  <span className="sb-events-chip-count">{cityCounts.total.toLocaleString("en-US")}</span>
                )}
              </button>
              {CITIES.map((c) => {
                const inSelection = selectedCities.has(c.id);
                const count = cityCounts.perCity[c.id] ?? 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCity(c.id)}
                    aria-pressed={inSelection}
                    className={`sb-events-city-chip${inSelection ? " is-active" : ""}`}
                  >
                    {c.name}
                    {feedComplete && count > 0 && (
                      <span className="sb-events-chip-count">{count.toLocaleString("en-US")}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </details>
        </div>

        <div className="sb-events-toggle-row" role="group" aria-label="Quick filters">
          <button
            type="button"
            aria-pressed={showKidsOnly}
            onClick={() => updateFilters({ kids: !showKidsOnly })}
            className={`sb-events-toggle${showKidsOnly ? " is-active" : ""}`}
          >
            Kids <ToggleCount value={pillCounts.kids} ready={feedComplete} />
          </button>
          <button
            type="button"
            aria-pressed={showFreeOnly}
            onClick={() => updateFilters({ free: !showFreeOnly })}
            className={`sb-events-toggle${showFreeOnly ? " is-active" : ""}`}
            style={{ "--toggle-accent": "#15803D" } as React.CSSProperties}
          >
            Free <ToggleCount value={pillCounts.free} ready={feedComplete} />
          </button>
          {(pillCounts.live > 0 || showLiveNowOnly) && (
            <button
              type="button"
              aria-pressed={showLiveNowOnly}
              onClick={() => updateFilters({ mode: showLiveNowOnly ? "day" : "live", date: null, holiday: null })}
              className={`sb-events-toggle sb-events-toggle--live${showLiveNowOnly ? " is-active" : ""}`}
              style={{ "--toggle-accent": "#BE185D" } as React.CSSProperties}
            >
              Live now <ToggleCount value={pillCounts.live} ready />
            </button>
          )}
          <button
            type="button"
            aria-pressed={showTonightOnly}
            onClick={() => updateFilters({ mode: showTonightOnly ? "day" : "tonight", date: null, holiday: null })}
            className={`sb-events-toggle${showTonightOnly ? " is-active" : ""}`}
            style={{ "--toggle-accent": "#6D28D9" } as React.CSSProperties}
          >
            Tonight <ToggleCount value={pillCounts.tonight} ready={!waitingForNear && !initialOnly} />
          </button>
          <button
            type="button"
            aria-pressed={showWeekendOnly}
            onClick={() => updateFilters({ mode: showWeekendOnly ? "day" : "weekend", holiday: null })}
            className={`sb-events-toggle${showWeekendOnly ? " is-active" : ""}`}
            style={{ "--toggle-accent": "#C2410C" } as React.CSSProperties}
          >
            Weekend <ToggleCount value={pillCounts.weekend} ready={!waitingForNear && !initialOnly} />
          </button>
          {(pillCounts.justAdded > 0 || showJustAddedOnly) && (
            <button
              type="button"
              aria-pressed={showJustAddedOnly}
              onClick={() => updateFilters({ recent: !showJustAddedOnly })}
              className={`sb-events-toggle${showJustAddedOnly ? " is-active" : ""}`}
              style={{ "--toggle-accent": "#0E7490" } as React.CSSProperties}
            >
              New <ToggleCount value={pillCounts.justAdded} ready={feedComplete} />
            </button>
          )}
          {activeFilterCount > 0 && (
            <button type="button" onClick={clearFilters} className="sb-events-clear">
              Clear all <span className="sb-events-toggle-count">{activeFilterCount}</span>
            </button>
          )}
        </div>
      </section>

      {loadFailed ? (
        <section className="sb-events-results">
          <div className="sb-empty sb-events-empty" role="status">
            <div className="sb-empty-title">Events didn&rsquo;t load</div>
            <div className="sb-empty-sub">Check your connection, then refresh the page to try again.</div>
          </div>
        </section>
      ) : isSearching ? (
        <section className="sb-events-results" aria-label="Search results">
          {searchPending ? (
            <EventListSkeleton label="Searching events" />
          ) : groupCount === 0 ? (
            <div className="sb-empty sb-events-empty">
              <div className="sb-empty-title">No matches for &ldquo;{query}&rdquo;</div>
              <div className="sb-empty-sub">Try a broader search or clear a filter.</div>
              {clearAction}
            </div>
          ) : renderGroups(groupedEvents)}
        </section>
      ) : showWeekendOnly ? (
        <section className="sb-events-results" aria-label="This weekend">
          {waitingForNear ? (
            <EventListSkeleton />
          ) : groupCount === 0 ? (
            <div className="sb-empty sb-events-empty">
              <div className="sb-empty-title">Nothing matches</div>
              <div className="sb-empty-sub">Try clearing a filter or searching the full calendar.</div>
              {clearAction}
            </div>
          ) : renderGroups(groupedEvents)}
        </section>
      ) : (
        <section className="sb-events-results" aria-label={`${modeTitle} events`}>
          {themedHoliday && selectedDate === themedHoliday.iso && (
            <div
              className="sb-events-active-note"
              style={{
                "--note-bg": themedHoliday.holiday.bg,
                "--note-color": themedHoliday.holiday.color,
              } as React.CSSProperties}
            >
              <span aria-hidden="true">{themedHoliday.holiday.emoji}</span>
              <span className="sb-events-active-note-text">
                Showing {themedHoliday.holiday.label} picks only
              </span>
              <button type="button" onClick={() => updateFilters({ holiday: null })}>Show all</button>
            </div>
          )}

          {dayPending ? (
            <EventListSkeleton />
          ) : dayEvents.length === 0 ? (
            <div className="sb-empty sb-events-empty">
              <div className="sb-empty-title">{selectedDate === todayIso && totalToday > 0 && mode === "day"
                ? "Nothing left today"
                : "Nothing on the calendar"}</div>
              <div className="sb-empty-sub">
                Try a different day, fewer filters, or search for something specific.
              </div>
              {clearAction}
            </div>
          ) : renderCards(dayEvents)}
        </section>
      )}

      {/* Exhibits are dated by their first showing, which can sit past the
          near window — list them once the full feed has landed. */}
      {feedComplete && filteredOngoing.length > 0 && (
        <section className="sb-events-exhibits" aria-labelledby="events-exhibits-heading">
          <div className="sb-events-group-header sb-events-group-header--section">
            <h2 id="events-exhibits-heading" className="sb-events-group-title">Exhibits</h2>
            <span className="sb-events-group-count">{filteredOngoing.length.toLocaleString("en-US")} on view</span>
          </div>
          {renderCards(filteredOngoing)}
        </section>
      )}
    </div>
  );
}

/** Count badge on a quick-filter pill: shimmer until the number is final. */
function ToggleCount({ value, ready }: { value: number; ready: boolean }) {
  if (!ready) return <CountSkeleton className="sb-events-toggle-count sb-events-toggle-count--skel" />;
  if (value <= 0) return null;
  return <span className="sb-events-toggle-count">{value.toLocaleString("en-US")}</span>;
}

/** "TOMORROW" → "Tomorrow" for the serif day title. */
function titleCaseWord(word: string): string {
  return word ? word[0] + word.slice(1).toLowerCase() : word;
}
