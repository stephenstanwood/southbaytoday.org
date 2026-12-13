import { agendaBodyLines, looksLikeReadableAgenda, parseAgendaOutline } from "./agenda-outline.mjs";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export function ptDateISO(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}

/**
 * Normalize a provider's meeting start into 24-hour "HH:MM" local wall clock.
 *
 * Each portal states it differently, and one of them lies about the zone:
 *   Legistar    EventTime  "5:00 PM"
 *   PrimeGov    dateTime   "2026-08-17T17:30:00"     (naive local)
 *   eScribe     StartDate  "2026/08/11 19:00:00"     (naive local)
 *   CivicClerk  eventDate  "2026-08-11T16:00:00Z"    (local, mislabeled Z)
 *
 * CivicClerk's trailing Z is not UTC. Its own publishedAgendaTimeStamp
 * ("Agenda Posted on August 7, 2026 1:21 PM") matches the publishOn stamp
 * "2026-08-07T13:21:26.623Z" hour for hour, so the wall clock is already the
 * city's. Reading it as UTC would move Milpitas's 4:00 PM sitting to 9:00 AM.
 * Every branch here takes the wall clock as written and discards the offset.
 */
export function normalizeMeetingTime(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;

  const meridiem = raw.match(/^(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s*m\.?$/i);
  if (meridiem) {
    let hour = Number(meridiem[1]);
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
    if (meridiem[3].toLowerCase() === "p") hour += 12;
    return clockString(hour, Number(meridiem[2] ?? 0));
  }

  const wall = raw.match(/(?:^|[T\s])(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})?$/i);
  if (!wall) return null;
  const hour = Number(wall[1]);
  if (hour > 23) return null;
  return clockString(hour, Number(wall[2]));
}

function clockString(hour, minute) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Minutes past local midnight for a normalized "HH:MM", or null if unknown. */
export function meetingClockMinutes(startTime) {
  const value = String(startTime ?? "");
  if (!CLOCK.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

/** Reader-facing label for a normalized "HH:MM" ("17:30" → "5:30 PM"). */
export function formatMeetingTime(startTime) {
  const minutes = meetingClockMinutes(startTime);
  if (minutes === null) return null;
  const hour24 = Math.floor(minutes / 60);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minutes % 60).padStart(2, "0")} ${hour24 < 12 ? "AM" : "PM"}`;
}

// A meeting whose posted description IS a closed-session designation. Anchored
// on purpose: San José publishes a public 1:30 PM council meeting whose comment
// reads "https://sanjoseca.zoom.us/j/… Closed Session at 9:30 a.m.", which is a
// note about a *separate* earlier session, not a label for this meeting. Only a
// description that says nothing but "closed session" (with the usual meeting-
// type qualifiers around it) closes the whole sitting.
const CLOSED_SESSION_DESIGNATION =
  /^(?:non-?televised\s+|special\s+|regular\s+|adjourned\s+|joint\s+|city\s+council\s+|council\s+|meeting\s+)*(?:closed|executive)\s+session(?:\s+meeting)?$/i;

/**
 * True when readers can neither attend nor watch — a closed session posted as a
 * meeting in its own right. Cupertino's 2026-08-11 sitting is the case this
 * exists for: EventComment "Non-Televised Special Meeting Closed Session",
 * which the 2026-08-11 issue listed as a plain council meeting in a conference
 * room. EventVideoStatus is no help; Cupertino reported "Public" for it.
 */
export function isClosedSessionMeeting({ bodyName, comment, description } = {}) {
  const fields = [bodyName, comment, description].map((value) => String(value ?? "").trim());
  if (fields.some((field) => /\bnon-?televised\b/i.test(field))) return true;
  return fields.some((field) => CLOSED_SESSION_DESIGNATION.test(stripUrls(field)));
}

function stripUrls(value) {
  return value.replace(/https?:\/\/\S+/gi, " ").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Posted start times that belong to a closed session
//
// isClosedSessionMeeting above answers "is this whole sitting closed?". A
// second, narrower failure has its own shape: a public meeting whose *first
// block* is closed, posted as one calendar entry under a plain name.
//
// Sunnyvale is the standing case. Legistar carries one row named "City
// Council" whose EventTime is 4:30 PM and whose EventComment holds the real
// running order:
//
//   "Special Meeting: Closed Session - 4:30 PM |
//    Special Meeting: Presentation - 6 PM | Regular Meeting - 7 PM"
//
// So 4:30 PM is the hour the doors are shut. The 2026-08-25 issue printed
// "Sunnyvale at 4:30" and called it the afternoon to scratch a civic itch —
// sending readers to a locked room. Nine 2026 entries carry this shape, so the
// closed-session vocabulary in generate-upcoming-meetings.mjs can never catch
// it: that vocabulary is keyed on the meeting *name*, and the name here says
// nothing.
// ---------------------------------------------------------------------------

// One "Label - 7 PM" block. The separator must be preceded by a non-digit so a
// bare clock can never be read as one: San José posts "Closed Session at 9:30
// a.m." as a note about a *separate* earlier meeting, and splitting it at the
// colon inside "9:30" would invent a block that isn't there.
const SESSION_BLOCK = /^(.*?)(?<=\D)\s*[-–—:]\s*(\d{1,2}(?::[0-5]\d)?\s*[ap]\.?\s*m\.?)\b/i;

/**
 * Read a posted running order out of a provider's free-text comment.
 *
 * @param {string} text EventComment / eventDescription / Description
 * @returns {{label: string, startTime: string, closed: boolean}[]} in posted order
 */
export function parseSessionSchedule(text) {
  return stripUrls(String(text ?? "").replace(/\r?\n/g, " | "))
    .split("|")
    .map((chunk) => {
      const match = chunk.trim().match(SESSION_BLOCK);
      if (!match) return null;
      const label = match[1].trim();
      const startTime = normalizeMeetingTime(match[2]);
      if (!label || !startTime) return null;
      // Reuse the one closed-session vocabulary. Providers punctuate these
      // labels with a colon ("Special Meeting: Closed Session"); the
      // designation pattern reads them as ordinary meeting-type qualifiers.
      return { label, startTime, closed: isClosedSessionMeeting({ bodyName: label.replace(/:/g, " ") }) };
    })
    .filter(Boolean);
}

/**
 * Move a posted start off a closed session and onto the first block a reader
 * can actually attend.
 *
 * Returns the posted start untouched unless the schedule says, in the city's
 * own words, that (a) every block convening at the posted hour is closed and
 * (b) a public block follows. Anything less certain — no schedule, one lone
 * block, a closed session noted at some other hour — is left alone, because
 * quietly restating a start time we can't source is the worse error.
 *
 * @returns {{startTime: string|null, closedSessionStart: string|null}}
 */
export function resolvePublicStart({ startTime = null, comment, description } = {}) {
  const posted = CLOCK.test(String(startTime ?? "")) ? String(startTime) : null;
  const unchanged = { startTime: startTime ?? null, closedSessionStart: null };
  if (!posted) return unchanged;
  const postedMinutes = meetingClockMinutes(posted);

  for (const text of [comment, description]) {
    const blocks = parseSessionSchedule(text);
    // A single block is just a restatement of the posted time; it says nothing
    // about a public alternative.
    if (blocks.length < 2) continue;

    const atPosted = blocks.filter((block) => block.startTime === posted);
    if (atPosted.length === 0 || !atPosted.every((block) => block.closed)) continue;

    const [open] = blocks
      .filter((block) => !block.closed && meetingClockMinutes(block.startTime) > postedMinutes)
      .sort((a, b) => meetingClockMinutes(a.startTime) - meetingClockMinutes(b.startTime));
    if (!open) continue;

    return { startTime: open.startTime, closedSessionStart: posted };
  }
  return unchanged;
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/**
 * Use the meeting URL supplied by Legistar itself. EventId/EventGuid belong to
 * the Web API and cannot be rebuilt as public-site ID/GUID parameters. If the
 * provider URL is missing or crosses hosts, fall back to the official calendar
 * filtered to the exact meeting date.
 */
export function legistarMeetingUrl(site, date, eventInSiteUrl = null) {
  if (!/^[a-z0-9-]+$/i.test(String(site || ""))) throw new Error("invalid Legistar site");
  if (!ISO_DATE.test(String(date || ""))) throw new Error("invalid meeting date");
  // The old Sunnyvale hostname returns "Invalid parameters" even with HTTP 200.
  // Keep legacy callers on the city's current public site and API client name.
  const canonicalSite = site.toLowerCase() === "sunnyvale" ? "sunnyvaleca" : site.toLowerCase();
  const expectedHost = `${canonicalSite}.legistar.com`;
  const providerUrl = safeHttpUrl(eventInSiteUrl);
  if (
    providerUrl?.protocol === "https:"
    && providerUrl.hostname.toLowerCase() === expectedHost
    && /\/MeetingDetail\.aspx$/i.test(providerUrl.pathname)
    && (providerUrl.searchParams.has("LEGID") || providerUrl.searchParams.has("ID"))
  ) {
    return providerUrl.href;
  }

  const [year, month, day] = date.split("-").map(Number);
  const displayDate = `${month}/${day}/${year}`;
  const calendar = new URL(`https://${expectedHost}/Calendar.aspx`);
  calendar.searchParams.set("From", displayDate);
  calendar.searchParams.set("To", displayDate);
  return calendar.href;
}

/**
 * Per-meeting agenda link for a PrimeGov-hosted body.
 *
 * A digest's sourceUrl otherwise falls back to the city's configured
 * agendaUrl, which points at the *City Council* agenda page. When the digest
 * is relabeled to another body — Palo Alto's Architectural Review Board, say —
 * that link attributes the item to a body that never heard it. PrimeGov
 * publishes one HTML agenda per meeting (compileOutputType 3); link to that
 * instead so the cited source is the agenda actually summarized.
 *
 * @param {string} domain PrimeGov host, e.g. "cityofpaloalto.primegov.com"
 * @param {object} meeting a ListArchivedMeetings record
 * @returns {string|null} the agenda URL, or null when no HTML agenda is published
 */
export function primeGovAgendaUrl(domain, meeting) {
  const host = String(domain || "").toLowerCase();
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.primegov\.com$/.test(host)) return null;
  const docs = Array.isArray(meeting?.documentList) ? meeting.documentList : [];
  const agenda = docs.find(
    (d) => d?.compileOutputType === 3 && d?.publishStatus === 1 && Number.isInteger(d?.id),
  );
  if (!agenda) return null;
  return `https://${host}/Portal/Meeting?compiledMeetingDocumentFileId=${agenda.id}`;
}

/** Attach the exact first-party observation that makes a meeting publishable. */
export function confirmMeeting(meeting, { provider, sourceUrl, observedDate = meeting?.date } = {}) {
  if (!meeting || !ISO_DATE.test(String(meeting.date || ""))) return null;
  if (observedDate !== meeting.date || !String(provider || "").trim()) return null;
  const source = safeHttpUrl(sourceUrl);
  if (!source) return null;
  return {
    ...meeting,
    confirmation: {
      status: "confirmed",
      provider: String(provider),
      observedDate,
      sourceUrl: source.href,
    },
  };
}

export function isConfirmedMeeting(meeting) {
  const confirmation = meeting?.confirmation;
  if (!meeting || !ISO_DATE.test(String(meeting.date || ""))) return false;
  if (confirmation?.status !== "confirmed" || confirmation.observedDate !== meeting.date) return false;
  return Boolean(String(confirmation.provider || "").trim() && safeHttpUrl(confirmation.sourceUrl));
}

// upcoming-meetings.json is refreshed once each evening. Each city's row is its
// next meeting, carrying the meeting after it under `following`, so readers can
// roll forward the morning after a meeting instead of showing a blank city until
// the evening refresh (src/lib/south-bay/nextCouncilMeeting.mjs picks the row).

/** The meeting without its nested `following` row; the same object when it has none. */
export function withoutFollowingMeeting(meeting) {
  if (!meeting || typeof meeting !== "object" || !Object.hasOwn(meeting, "following")) return meeting;
  const { following: _following, ...rest } = meeting;
  return rest;
}

/** The stored row: `meeting`, with `following` attached only when it is on a later date. */
export function withFollowingMeeting(meeting, following) {
  if (!meeting) return null;
  const next = withoutFollowingMeeting(meeting);
  const after = withoutFollowingMeeting(following);
  return after?.date && after.date > next.date ? { ...next, following: after } : next;
}

/** A stored row's meetings in date order: the next one, then the following one. */
export function storedMeetings(meeting) {
  if (!meeting) return [];
  return [withoutFollowingMeeting(meeting), withoutFollowingMeeting(meeting.following)].filter(Boolean);
}

/** Final fail-closed publication gate. Recurrence projections have no exact
 * first-party observation and therefore cannot enter the committed artifact.
 * A following meeting needs its own confirmation to stay on the row. */
export function onlyConfirmedMeetings(meetings) {
  return Object.fromEntries(
    Object.entries(meetings || {})
      .filter(([, meeting]) => isConfirmedMeeting(meeting))
      .map(([city, meeting]) => [city, withFollowingMeeting(
        meeting, isConfirmedMeeting(meeting.following) ? meeting.following : null,
      )]),
  );
}

export function isCancelledCivicClerkEvent(event) {
  // Los Altos kept the regular title for its November 10, 2026 meeting and
  // published a cancellation notice as the only agenda (event 2111).
  const files = Array.isArray(event.publishedFiles) ? event.publishedFiles : [];
  return /\b(?:cancel(?:led|ed)|postponed)\b/i.test(event.eventName || "")
    || files.some((file) => file?.type === "Agenda"
      && /\b(?:(?:cancell?ation|postponement) notice|notice of (?:cancell?ation|postponement))\b/i.test(file.name || ""));
}

/** Concrete CivicClerk events in a bounded window, soonest first. */
export function pickCivicClerkMeetings(events, today, { maxDays = 60 } = {}) {
  if (!ISO_DATE.test(String(today || ""))) return [];
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + maxDays);
  const endDate = end.toISOString().slice(0, 10);

  return (Array.isArray(events) ? events : [])
    .filter((event) => event?.categoryName === "City Council" && !event.isDeleted)
    .filter((event) => !isCancelledCivicClerkEvent(event))
    .filter((event) => !isClosedSessionMeeting({ bodyName: event.eventName, description: event.eventDescription }))
    .filter((event) => {
      const date = String(event?.eventDate || "").slice(0, 10);
      return ISO_DATE.test(date) && date >= today && date <= endDate;
    })
    .sort((a, b) => String(a.eventDate).localeCompare(String(b.eventDate)));
}

/** Select the next concrete CivicClerk event in a bounded window. */
export function pickCivicClerkMeeting(events, today, options) {
  return pickCivicClerkMeetings(events, today, options)[0] || null;
}

// ---------------------------------------------------------------------------
// Body verification — shared by generate-digests and generate-around-town.
//
// Stoa's ingest labels every record `meetingType: "City Council"`, including
// meetings that were nothing of the sort. That mislabel has now shipped twice:
// once as a digest (San Jose 2026-08-05, Palo Alto 2026-08-06) and once as an
// around-town item (Palo Alto 2026-08-06, published as "Council to weigh rules
// for cell equipment" when the Architectural Review Board heard it). Both
// generators must ask the city's own portal what actually convened.
// ---------------------------------------------------------------------------
const LEGISTAR_UA = "SouthBaySignal/1.0 (stanwood.dev; civic data aggregator)";

// Mountain View event 3672 had a "Final" agenda and a dozen numbered
// items. Exclude the explicit designation, not agenda text about a test.
export function isTestMeetingLabel(value) {
  return /^(?:City Council on \d{4}-\d{2}-\d{2} .*? - )?TEST MEETING\.?$/i.test(String(value ?? "").trim());
}

// A scoped repair and the digest pass can follow the evening fetch within
// hours. Reuse that city's paired denial without extending its lifetime.
export function recentLegistarDenial(health, generatedAt, now) {
  const observedAt = health?.legistarDeniedAt ?? generatedAt;
  const age = now - Date.parse(observedAt);
  if (!(age >= 0 && age < 12 * 3600_000) || typeof health?.detail !== "string") return null;
  const [api, calendar] = health.detail.split(" | ", 2);
  if (api !== "Legistar Web API: HTTP 403" || !calendar?.startsWith("Legistar calendar: HTTP 403: https://")) return null;
  return { observedAt, detail: [api, calendar].join(" | ") };
}

/** EventBodyName can be a filing category; an explicitly named Corporation meeting is a separate body. */
export function legistarEventBodyName(event) {
  if ([event?.EventComment, event?.EventDescription, event?.EventBodyName].some(isTestMeetingLabel)) return "";
  const body = String(event?.EventBodyName || "").trim();
  // Cupertino files its Public Facilities Corporation under "City Council".
  // Read only the explicit meeting designation, not incidental agenda prose
  // or ordinary special/closed-session comments. Source: meeting 5376.
  const corporation = String(event?.EventComment || "").trim()
    .match(/^([a-z][a-z .'-]*\bPublic Facilities Corporation)\s+(?:(?:regular|special|annual)\s+)?Meeting\s*\.?$/i);
  return /^city council$/i.test(body) && corporation ? corporation[1].trim() : body;
}
// Words that appear in nearly every body name and so carry no signal for
// telling two same-day bodies apart.
const BODY_NAME_STOPWORDS = new Set([
  "board", "committee", "commission", "council", "city", "town", "the", "of",
  "and", "for", "regular", "special", "joint", "meeting", "session", "adjourned",
  "study", "closed", "annual",
]);

function distinctiveTokens(bodyName) {
  return [...new Set(
    String(bodyName).toLowerCase().match(/[a-z]{3,}/g) ?? [],
  )].filter((w) => !BODY_NAME_STOPWORDS.has(w));
}

// A council sitting on the date does NOT prove the record came from it. On
// 2026-09-09 Palo Alto held a City Council special meeting at 5pm and the
// Planning & Transportation Commission at 6pm; the record was the PTC agenda
// (ADU separate-sale ordinance, PTC draft minutes) but shipped as "Palo Alto
// City Council" with the Council's cadence and agenda link, because both
// verifiers returned councilMet:true the moment a council event existed. When
// other bodies also convened, score the record against THEM: a clear
// non-council winner relabels; anything else keeps the council label, which
// the calendar does at least support.
export function relabelIfOtherBodyMatches(others, recordText) {
  // Not pickBodyForRecord: that returns a lone candidate unscored, and here a
  // lone other body must still earn the relabel with a hit in the record.
  const haystack = String(recordText).toLowerCase();
  const scored = others
    .map((c) => {
      const tokens = distinctiveTokens(c.body);
      // "Planning" is also a verb in Sunnyvale's Council participation
      // notices ("Planning a presentation…"). A one-word signal must name
      // the complete body before it can relabel a same-day Council agenda.
      // Keep its score for tie detection; an ineligible rival still cannot
      // turn an ambiguous match into evidence for another body.
      const namesBody = tokens.length !== 1
        || ` ${normalizeAgendaText(recordText)} `.includes(` ${normalizeAgendaText(c.body)} `);
      return {
        ...c,
        score: tokens.filter((t) => new RegExp(`\\b${t}\\b`).test(haystack)).length,
        namesBody,
      };
    })
    .sort((a, b) => b.score - a.score);
  const top = scored[0];
  if (top && top.namesBody && top.score > 0 && (scored.length === 1 || top.score > scored[1].score)) {
    const { score, namesBody, ...winner } = top;
    return winner;
  }
  // An advisory record asking for a recommendation TO council cannot inherit
  // the council label just because a council meeting shares its date. Without
  // a matching body or that body's own agenda items, leave it unpublished.
  // Source review: docs/qa/2026-10-24-0507-fact-check.md.
  const advisory = /\bpossible\s+recommendation\s+to\s+the\s+(?:city|town)\s+council\b/i.test(recordText);
  return { body: null, sourceUrl: null, councilMet: !advisory };
}

// Choose which same-day body actually produced the record we summarized.
//
// Both verifiers used to take the first plausible board/committee/commission on
// the date. That is only safe when exactly one convened. On 2026-08-20 Palo Alto
// held the Architectural Review Board at 8:30am and the Public Art Commission at
// 7pm; the digest summarized the Public Art Commission agenda (3150 El Camino
// Real public art, Code:ART 2027 funding) but shipped it under the ARB's name
// and the ARB's agenda link — an agenda that contains none of it.
//
// So when more than one candidate exists, score each body's distinctive words
// against the record's own text and require a single clear winner. If nothing
// matches, or two bodies tie, return null: leaving the label unresolved is a
// smaller error than attributing an item to a body that never heard it.
//
// `candidates` is [{ body, sourceUrl }]; recordText is the record's title +
// agenda text. requireTextMatch disables the single-candidate shortcut when
// the calendar date alone cannot establish that the record belongs to it.
export function pickBodyForRecord(candidates, recordText = "", { requireTextMatch = false } = {}) {
  if (candidates.length === 0) return null;
  if (candidates.length === 1 && !requireTextMatch) return candidates[0];

  const haystack = String(recordText).toLowerCase();
  const scored = candidates.map((c) => {
    const tokens = distinctiveTokens(c.body);
    const hits = tokens.filter((t) => new RegExp(`\\b${t}\\b`).test(haystack)).length;
    return { ...c, score: hits };
  });
  scored.sort((a, b) => b.score - a.score);
  if (scored[0].score === 0) return null;
  if (scored.length > 1 && scored[0].score === scored[1].score) return null;
  return scored[0];
}

// Body names tell you nothing when the agenda never says them. San José's
// Rules and Open Government Committee agendas read "Review September 1, 2026
// Final Agenda… The Public Record… VEBA Advisory Committee Appointment" — not
// one of the words in the committee's own name — so pickBodyForRecord scored
// every candidate 0 and the digest carried forward three nights running
// (2026-08-29 → 08-31) even though the record demonstrably WAS one of the
// day's agendas. The decisive signal is content-to-content: the record's text
// is a concatenation of one event's agenda item titles, so match each
// candidate event's own EventItems against the record instead.
//
// Only *numbered* agenda items count as evidence. Every San José agenda opens
// with the same unnumbered how-to-participate boilerplate (Zoom, cable
// channel, speaker cards); numbered items are the meeting's actual business
// and are unique to it. Requiring two distinct numbered-title hits — and a
// strict win over every rival — keeps this on the hold-don't-guess side: a
// record that matches nothing (or two bodies equally) stays unresolved.
const MIN_ITEM_NEEDLE_CHARS = 25;
const MIN_ITEM_NEEDLE_TOKENS = 4;
const MIN_ITEM_MATCHES = 2;

// Collapse case, punctuation, dashes, and \r\n line breaks so a Stoa excerpt
// and a Legistar EventItemTitle compare equal when they differ only in
// rendering ("August 13, 2026 - August 20" vs "August 13, 2026 – August 20").
function normalizeAgendaText(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Choose the candidate whose own agenda items appear in the record's text.
 *
 * @param {Array} candidates [{ body, sourceUrl, items: [{ agendaNumber, title }] }]
 * @param {string} recordText the record's title + excerpt
 * @returns the winning candidate, or null when the evidence is thin or tied
 */
export function pickBodyByItemTitles(candidates, recordText = "") {
  const hay = ` ${normalizeAgendaText(recordText)} `;
  if (hay.trim().length === 0) return null;

  const needleSets = candidates.map((c) => {
    const needles = new Set();
    for (const item of c.items ?? []) {
      if (!String(item?.agendaNumber ?? "").trim()) continue;
      const needle = normalizeAgendaText(item?.title);
      if (needle.length < MIN_ITEM_NEEDLE_CHARS) continue;
      if (needle.split(" ").length < MIN_ITEM_NEEDLE_TOKENS) continue;
      needles.add(needle);
    }
    return needles;
  });

  // An item cross-listed on two of the day's agendas identifies neither.
  const seenBy = new Map();
  for (const set of needleSets) {
    for (const needle of set) seenBy.set(needle, (seenBy.get(needle) ?? 0) + 1);
  }

  const scored = candidates
    .map((c, i) => ({
      candidate: c,
      score: [...needleSets[i]]
        .filter((n) => seenBy.get(n) === 1 && hay.includes(` ${n} `))
        .length,
    }))
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0 || scored[0].score < MIN_ITEM_MATCHES) return null;
  if (scored.length > 1 && scored[0].score === scored[1].score) return null;
  const { items, ...winner } = scored[0].candidate;
  return { ...winner, score: scored[0].score };
}

// Fetch each ambiguous candidate's agenda items and let pickBodyByItemTitles
// decide. A candidate whose items can't be fetched (or that has none — San
// José's Planning Commission events publish zero EventItems) simply can't win;
// it never blocks a rival with real matches.
const MAX_LEGISTAR_AGENDAS = 4;

async function pickBodyByLegistarItems(client, candidates, recordText) {
  const withItems = [];
  for (const c of candidates.slice(0, MAX_LEGISTAR_AGENDAS)) {
    let items = [];
    if (Number.isInteger(c.eventId)) {
      try {
        const res = await fetch(
          `https://webapi.legistar.com/v1/${client}/Events/${c.eventId}/EventItems`,
          { headers: { "User-Agent": LEGISTAR_UA, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) },
        );
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw)) {
            items = raw.map((i) => ({ agendaNumber: i.EventItemAgendaNumber, title: i.EventItemTitle }));
          }
        }
      } catch {}
    }
    withItems.push({ ...c, items });
  }
  return pickBodyByItemTitles(withItems, recordText);
}

// Upstream records carry a `meetingType` we display verbatim, and it defaults to
// "City Council" when absent. On 2026-08-05 San José's record was labeled City
// Council but the only meeting that day was the Joint Rules and Open Government
// Committee / Committee of the Whole — so the digest told residents the Council
// met when it had not. Ask Legistar what actually convened on that date: if no
// City Council event exists, return the real body name so the digest is honest.
// Returns null on any error or when the label already checks out, leaving the
// existing behavior untouched.
// Return contract, shared with verifyPrimeGovBodyOnDate below:
//
//   { body, sourceUrl }              the council did not sit; this body did
//   { body: null, councilMet: false} the council did not sit and we can't say who did
//   { body: null, councilMet: true } the calendar lists a council sitting — label OK
//   null                             the check could not run (fetch failed, client
//                                    unprovisioned, date absent from the calendar)
//
// Null used to double as "label is correct", so any transient failure published
// an unverified "City Council" heading. That is how Palo Alto's 2026-08-26
// Economic Development Committee meeting shipped as a City Council meeting on
// 2026-09-01 — the same PrimeGov call resolved the committee correctly minutes
// later. A verifier that cannot answer must not be read as agreement.
// Legistar has no dedicated cancelled flag; the status name, time, location,
// and comment fields each carry the word in different instances.
export function isCancelledLegistarEvent(event) {
  const fields = [
    event?.EventAgendaStatusName, event?.EventTime, event?.EventLocation, event?.EventComment,
  ];
  return fields.some((f) => /cancel(?:led|ed)|postponed/i.test(String(f ?? "")));
}

export async function verifyLegistarBodyOnDate(client, dateIso, recordText = "", { eventId, onUnavailable } = {}) {
  try {
    const url =
      `https://webapi.legistar.com/v1/${client}/Events` +
      `?$filter=EventDate ge datetime'${dateIso}T00:00:00'` +
      ` and EventDate lt datetime'${dateIso}T23:59:59'`;
    const res = await fetch(url, {
      headers: { "User-Agent": LEGISTAR_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      onUnavailable?.(`HTTP ${res.status}`);
      return null;
    }
    const events = await res.json();
    if (!Array.isArray(events) || events.length === 0) return null;

    // Legistar keeps cancelled sittings on the calendar with the agenda status
    // (and often the time/location) set to CANCELLED. A cancelled body never
    // heard anything, so it can neither confirm a council label nor win a
    // relabel. Santa Clara's 2026-09-17 digest shipped as "Civil Service
    // Commission" (cancelled) while the summary described the Station Area
    // Task Force, the only body that actually convened that evening.
    const named = events
      .filter((e) => !isCancelledLegistarEvent(e))
      .map((e) => ({
        body: legistarEventBodyName(e), eventId: e.EventId,
        sourceUrl: legistarMeetingUrl(client, dateIso, e.EventInSiteURL),
      }))
      .filter((e) => e.body);
    // councilMet:true is NOT the same as a bare null. Null now means "the check
    // could not run" (see the contract note above verifyLegistarBodyOnDate), and
    // the caller holds the previous digest for that. Only this branch — the
    // calendar actually listing a council sitting — licenses publishing the
    // "City Council" label.
    const council = named.filter((e) => /^city council\b/i.test(e.body));
    if (Number.isInteger(eventId)) {
      // An agenda fetched directly under a provider event ID already has a
      // known body. A joint-session heading can name a same-day commission
      // without changing which body published that agenda.
      const exact = council.find((entry) => entry.eventId === eventId);
      if (!exact) return null;
      const sourceUrl = exact.sourceUrl === legistarMeetingUrl(client, dateIso) ? null : exact.sourceUrl;
      return { body: null, councilMet: true, sourceUrl };
    }
    if (council.length > 0) {
      const others = named
        .filter((e) => !/^city council\b/i.test(e.body))
        .map(({ body, eventId, sourceUrl }) => ({
          body: body.replace(/^(?:joint|special|regular)\s+meeting\s+(?:for|of)\s+the\s+/i, "").trim(),
          sourceUrl,
          eventId,
        }))
        .filter((c) => c.body);
      if (named.length === 1) {
        const verified = relabelIfOtherBodyMatches([], recordText);
        // Keep a direct citation for a single verified council sitting. A
        // calendar fallback must not replace a source URL the caller has.
        if (verified.councilMet && named[0].sourceUrl !== legistarMeetingUrl(client, dateIso)) {
          return { ...verified, sourceUrl: named[0].sourceUrl };
        }
        return verified;
      }
      // Name tokens first, then the agenda-item match for records that never
      // name their body; both must beat every rival outright or the council
      // label stands.
      const byName = relabelIfOtherBodyMatches(others, recordText);
      if (byName.body) return byName;
      // A public Council meeting can share its date with a separate closed
      // session. Require an agenda-item match across that day's candidates
      // before linking to one of several Council sittings.
      const compareCouncilAgendas = council.length > 1 && named.length <= MAX_LEGISTAR_AGENDAS;
      const candidates = compareCouncilAgendas ? [...others, ...council] : others;
      const byItems = await pickBodyByLegistarItems(client, candidates, recordText);
      if (!byItems) return byName;
      if (!council.some((event) => event.eventId === byItems.eventId)) return byItems;
      if (byName.councilMet && byItems.sourceUrl !== legistarMeetingUrl(client, dateIso)) {
        return { ...byName, sourceUrl: byItems.sourceUrl };
      }
      return byName;
    }

    // Prefer bodies whose names read like deliberative ones (committee /
    // commission / council-of-the-whole) over incidental same-day staff hearings.
    const deliberative = named.filter((e) => /\b(committee|commission|task force)\b/i.test(e.body));
    const candidates = (deliberative.length > 0 ? deliberative : named)
      .map(({ body, eventId, sourceUrl }) => ({
        // Strip meeting-type boilerplate Legistar prepends to some body names
        // ("Joint Meeting for the Rules and Open Government Committee…"). It's not
        // part of the body's name and it makes the card heading unreadable.
        body: body.replace(/^(?:joint|special|regular)\s+meeting\s+(?:for|of)\s+the\s+/i, "").trim(),
        // Cite the matched event itself, including when other bodies met that
        // day. The provider-owned URL is validated by legistarMeetingUrl above.
        sourceUrl,
        eventId,
      }))
      .filter((c) => c.body);

    // One sitting on the date does not prove this record belongs to it.
    // Cupertino's Oct 1 cybersecurity record was attributed to Parks and
    // Recreation solely because it was the only calendar entry, even though
    // its agenda contained no cybersecurity item. Require a name or item match.
    const resolved = pickBodyForRecord(candidates, recordText, { requireTextMatch: true })
      ?? await pickBodyByLegistarItems(client, candidates, recordText);
    // No council meeting exists on this date, so the "City Council" label is
    // disproven even when neither matcher can say which body it was. A bare
    // null can't express that — the caller reads it as "nothing to change" and
    // publishes the label anyway. San José's 2026-08-26 digest shipped as a
    // City Council meeting when Legistar shows only the Joint Rules and Open
    // Government Committee / Committee of the Whole and the Planning
    // Commission sat that day. Hand back councilMet:false so the caller can
    // tell "the label checks out" from "the label is wrong and I can't fix it".
    return resolved ?? { body: null, sourceUrl: null, councilMet: false };
  } catch (error) {
    onUnavailable?.(error.message);
    return null;
  }
}

// Numbered agenda items from a rendered PrimeGov HTML agenda. Each item is a
// `number-cell` ("6.") followed by an `agenda-item` div holding its title.
export function extractPrimeGovAgendaItems(html) {
  const items = [];
  const re = /<td class='number-cell'>([\s\S]*?)<\/td>\s*<td class='item-cell'>\s*<div class='agenda-item'[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g;
  for (const m of String(html ?? "").matchAll(re)) {
    const agendaNumber = decodeAgendaText(m[1]).replace(/\.$/, "");
    const title = decodeAgendaText(m[2]);
    if (title) items.push({ agendaNumber, title });
  }
  return items;
}

async function pickBodyByPrimeGovItems(domain, meetings, recordText, toCandidate) {
  const withItems = [];
  for (const m of meetings.slice(0, 4)) {
    const candidate = toCandidate(m);
    if (!candidate.body) continue;
    let items = [];
    if (candidate.sourceUrl) {
      try {
        const res = await fetch(candidate.sourceUrl, {
          headers: { "User-Agent": LEGISTAR_UA, Accept: "text/html" },
          signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) items = extractPrimeGovAgendaItems(await res.text());
      } catch {}
    }
    withItems.push({ ...candidate, items });
  }
  return pickBodyByItemTitles(withItems, recordText);
}

// Same honesty check as above, for cities on PrimeGov instead of Legistar.
// Palo Alto's Legistar instance is decommissioned (paloalto.legistar.com answers
// every request with "Invalid parameters!"), so the Legistar verifier could
// never run for it and upstream mislabels sailed through. On 2026-08-17 the
// Aug 6 digest was published as "Palo Alto City Council" when PrimeGov shows
// the only Aug 6 meeting was the Architectural Review Board — the Council's
// Aug 3 sitting was canceled and its next one was Aug 10.
export async function verifyPrimeGovBodyOnDate(domain, dateIso, recordText = "") {
  try {
    const year = dateIso.slice(0, 4);
    const url = `https://${domain}/api/v2/PublicPortal/ListArchivedMeetings?year=${year}`;
    const res = await fetch(url, {
      headers: { "User-Agent": LEGISTAR_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const meetings = await res.json();
    if (!Array.isArray(meetings)) return null;

    // PrimeGov dateTime is a naive local wall clock, so the Pacific calendar
    // date is the literal prefix — never re-read it as UTC.
    const sameDay = meetings.filter((m) => String(m.dateTime || "").slice(0, 10) === dateIso);
    if (sameDay.length === 0) return null;

    // PrimeGov marks cancellations in the title. A canceled council sitting must
    // not count as confirmation that the council met.
    const live = sameDay.filter((m) => !/cancel(?:led|ed)|postponed/i.test(m.title || ""));
    if (live.length === 0) return null;

    // Keep the meeting record, not just its title — the agenda link we cite as
    // the digest's source hangs off the same record.
    const named = live.filter((m) => String(m.title || "").trim());
    const toCandidate = (m) => ({
      // Drop the "Regular Meeting" / "Special Meeting" suffix PrimeGov appends —
      // it is meeting type, not the body's name. Titles arrive HTML-escaped
      // ("Planning &amp; Transportation Commission"), so decode before display.
      body: decodeAgendaText(m.title).replace(/\s+(?:regular|special|joint)\s+meeting\b.*$/i, "").trim(),
      sourceUrl: primeGovAgendaUrl(domain, m),
    });
    const isCouncil = (m) => /^city council\b/i.test(String(m.title).trim());
    if (named.some(isCouncil)) {
      const others = named.filter((m) => !isCouncil(m)).map(toCandidate).filter((c) => c.body);
      if (others.length === 0) {
        const actual = relabelIfOtherBodyMatches([], recordText);
        if (actual.councilMet && named.length === 1) {
          actual.sourceUrl = primeGovAgendaUrl(domain, named[0]);
        }
        return actual;
      }
      // Content first: match the record against each same-day agenda's own
      // numbered items, the council's included. Name tokens alone fail both
      // ways. On 2026-09-22 Palo Alto's Council held a 5:45pm special meeting
      // and the Parks and Recreation Commission met at 7pm; Stoa tagged the PRC
      // agenda (playground synthetic turf, Foothills Nature Preserve ordinance)
      // as "City Council" and it shipped under the Council's name because
      // nothing in it reads "Parks" or "Recreation" — while the Council's own
      // record ("Interview Candidates for Vacancies on the Parks Recreation
      // Commission") scored as the PRC on names alone.
      const byItems = await pickBodyByPrimeGovItems(domain, named, recordText, toCandidate);
      if (byItems) {
        if (/^city council\b/i.test(byItems.body)) return { body: null, sourceUrl: byItems.sourceUrl, councilMet: true };
        const { score, ...winner } = byItems;
        return winner;
      }
      return relabelIfOtherBodyMatches(others, recordText);
    }

    const deliberative = named.filter((m) => /\b(board|committee|commission)\b/i.test(String(m.title)));
    const candidates = (deliberative.length > 0 ? deliberative : named)
      .map(toCandidate)
      .filter((c) => c.body);
    // Same contract as the Legistar verifier above: an ambiguous body still
    // disproves the "City Council" label, and the caller has to be able to see
    // that rather than reading a bare null as "nothing to change".
    return pickBodyForRecord(candidates, recordText)
      ?? await pickBodyByPrimeGovItems(domain, named, recordText, toCandidate)
      ?? { body: null, sourceUrl: null, councilMet: false };
  } catch {
    return null;
  }
}

/** Latest usable Council agenda, selected from PrimeGov's own committee records. */
export async function fetchPrimeGovPastMeeting({
  domain,
  committeeId,
  today = ptDateISO(),
  maxCandidates = 3,
} = {}) {
  domain = String(domain || "").toLowerCase();
  if (!Number.isInteger(committeeId) || !ISO_DATE.test(today)
      || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.primegov\.com$/.test(domain)) return null;
  const options = (accept) => ({
    headers: { "User-Agent": LEGISTAR_UA, Accept: accept },
    signal: AbortSignal.timeout(15_000),
  });
  const year = Number(today.slice(0, 4));
  for (const archiveYear of [year, year - 1]) {
    const response = await fetch(
      `https://${domain}/api/v2/PublicPortal/ListArchivedMeetings?year=${archiveYear}`,
      options("application/json"),
    );
    if (!response.ok) return null;
    const meetings = await response.json();
    if (!Array.isArray(meetings)) return null;
    // The archive ignores a committeeId query parameter. Filter the returned
    // records ourselves, before limiting candidates or reading any documents.
    const candidates = meetings
      .filter((m) => m.committeeId === committeeId && /^city council\b/i.test(String(m.title || "").trim()))
      .filter((m) => !/cancel(?:led|ed)|postponed/i.test(m.title || ""))
      .filter((m) => !isClosedSessionMeeting({ bodyName: m.title }))
      .map((meeting) => ({ meeting, date: String(meeting.dateTime || "").slice(0, 10) }))
      .filter(({ date }) => ISO_DATE.test(date) && date <= today)
      .sort((a, b) => b.date.localeCompare(a.date));
    for (const { meeting, date } of candidates.slice(0, maxCandidates)) {
      // A template can be reused across meetings; only the compiled document
      // id addresses the exact published agenda attached to this record.
      const sourceUrl = primeGovAgendaUrl(domain, meeting);
      if (!sourceUrl) continue;
      const agenda = await fetch(sourceUrl, options("text/html"));
      if (!agenda.ok) continue;
      const html = await agenda.text();
      const content = html.match(/<div\b[^>]*\bid=["']MeetingContents["'][^>]*>([\s\S]*)/i)?.[1];
      if (!content) continue;
      const header = content.split(/<td\b[^>]*class=["']number-cell["']/i)[0];
      const title = decodeAgendaText(header.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1])
        .replace(/\s+-\s+\d{1,2}\/\d{1,2}\/\d{4}\b.*$/, "").trim();
      const printedDate = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
        timeZone: "UTC", month: "long", day: "numeric", year: "numeric",
      });
      // PrimeGov's HTML <title> timestamp is UTC; the printed agenda date and
      // the archive's naive Pacific date must agree. The PDF/HTML template can
      // print a leading zero on the day (e.g. "November 09, 2026").
      const headerText = decodeAgendaText(header.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ""))
        .replace(/\b([A-Z][a-z]+) 0([1-9]), (\d{4})\b/g, "$1 $2, $3");
      if (normalizeAgendaText(title) !== normalizeAgendaText(meeting.title)
          || !headerText.includes(printedDate)) continue;
      const items = extractPrimeGovAgendaItems(content);
      const substantive = substantiveAgendaTitles(items.map((item) => item.title));
      if (substantive.length < 2) continue;
      return {
        id: `primegov-${meeting.id}`,
        city: null,
        date,
        meetingType: "City Council",
        title: `${decodeAgendaText(meeting.title)} — ${date}`,
        excerpt: substantive.slice(0, 12).join(". "),
        // Keep long business items that the preview's length quota excludes;
        // participation notices cannot establish discussion or public comment.
        fullAgendaText: items.filter((item) => !/^public comments?\b/i.test(item.title))
          .map((item) => `${item.agendaNumber}. ${item.title}`).join("\n\n"),
        keywords: substantive.slice(0, 5),
        source: "primegov-direct",
        sourceUrl,
      };
    }
  }
  return null;
}

// ── eScribe archive (Campbell) ──────────────────────────────────────────────
//
// eScribe exposes two calendar endpoints and they are NOT interchangeable:
//
//   MeetingsCalendarView.aspx/GetCalendarMeetings
//     Forward-looking, one *rendered month* per call. Asking it for a month
//     that has already passed returns [] — which reads exactly like "the
//     council did not meet". generate-upcoming-meetings uses this one, and
//     correctly, because it only ever wants the next sitting.
//
//   MeetingsCalendarView.aspx/PastMeetings?Year=YYYY
//     The archive, paged per meeting type. This is the only endpoint that can
//     answer "what did the council last take up", so it is the one a digest
//     fallback needs.
//
// Confusing the two is how Campbell looked dormant while it was meeting: on
// 2026-08-27 GetCalendarMeetings returned nothing for July through December
// while PastMeetings listed regular sessions on August 3 and August 18.

// How many agenda items reach the summarizer.
//
// Consent-calendar items come first and there can be fifteen of them, so a low
// cap spends the whole excerpt on check registers and final map approvals and
// truncates away the item a resident actually needs — Saratoga's Aug 19 agenda
// lost a 25-lot subdivision appeal and a five-year Sheriff's contract at 12.
// Every South Bay council agenda seen so far fits inside 20.
const MAX_AGENDA_ITEMS = 20;

const ESCRIBE_UA = "SouthBaySignal/1.0 (stanwood.dev; civic data aggregator)";

/**
 * One eScribe request, returned as text.
 *
 * Some Node builds reject escribemeetings.com's chain with
 * UNABLE_TO_GET_ISSUER_CERT_LOCALLY (the root resolves from Node's bundled CA
 * store, not the OS keychain). System curl trusts it, so fall back to curl on a
 * TLS failure instead of dropping the city. Don't collapse this to a plain
 * fetch without testing on the Mini.
 */
async function escribeRequest(url, { body = null, ua = ESCRIBE_UA, timeout = 20_000 } = {}) {
  const isPost = body !== null;
  try {
    const res = await fetch(url, {
      method: isPost ? "POST" : "GET",
      headers: {
        "User-Agent": ua,
        ...(isPost ? { "Content-Type": "application/json", Accept: "application/json" } : {}),
      },
      ...(isPost ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (err) {
    const cause = err?.cause?.code || "";
    if (!/CERT|TLS|SSL/i.test(`${cause} ${err.message}`)) throw err;
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const args = ["-sL", "--max-time", String(Math.ceil(timeout / 1000) + 5), "-A", ua];
    if (isPost) args.push("-X", "POST", "-H", "Content-Type: application/json", "-d", JSON.stringify(body));
    args.push(url);
    const { stdout } = await promisify(execFile)("curl", args, { maxBuffer: 20 * 1024 * 1024 });
    return stdout;
  }
}

/** POST an eScribe ASP.NET AJAX endpoint and parse its JSON envelope. */
export async function escribePost(url, body, opts = {}) {
  return JSON.parse(await escribeRequest(url, { ...opts, body: body ?? {} }));
}

/** Reader-facing agenda page for one eScribe meeting id. */
export function escribeAgendaUrl(host, meetingId) {
  return `https://${host}/Meeting.aspx?Id=${encodeURIComponent(meetingId)}&Agenda=Agenda&lang=English`;
}

// eScribe meeting ids are GUIDs; anything else is not a meeting we can address.
const ESCRIBE_MEETING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reader-facing link for a row from `MeetingsCalendarView.aspx/GetCalendarMeetings`.
 *
 * The row's own `Url` is the calendar SPA's route,
 * `MeetingsCalendarView.aspx/Meeting?Id=<guid>`, which eScribe resolves only
 * inside the calendar page: fetched directly it is an ASP.NET "404 - File or
 * directory not found", which is where the 2026-09-15 issue's Campbell
 * "Civic meetings today" link sent readers. The server-rendered meeting page
 * is `Meeting.aspx?Id=<guid>` — the same form the digests already use — so
 * address the meeting by its `ID` and only fall back to the portal home when
 * the row carries no usable id.
 */
export function escribeMeetingUrl(host, row) {
  const id = String(row?.ID || "").trim();
  if (ESCRIBE_MEETING_ID.test(id)) return escribeAgendaUrl(host, id);
  return `https://${host}/`;
}

/**
 * eScribe serializes archive rows' `Start` as ASP.NET `/Date(<epoch ms>)/`.
 * The epoch is real UTC (unlike the naive local `StartDate` on calendar rows),
 * so the city's calendar date is the Pacific rendering of it.
 */
export function escribeRowDateISO(row) {
  const match = String(row?.Start ?? "").match(/\/Date\((-?\d+)/);
  if (!match) return null;
  const ms = Number(match[1]);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}

const ESCRIBE_AGENDA_TITLE = /<div class="AgendaItemTitle"[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/g;
const ESCRIBE_AGENDA_MOTION = /<div class="MotionText[\s\S]*?<\/li>/;

/** Maximum recommended-action length in a short eScribe agenda preview. */
const MOTION_PREVIEW_CHARS = 240;

function decodeAgendaText(fragment) {
  return String(fragment ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:nbsp|#160|#xa0);/gi, " ")
    .replace(/&(?:rsquo|lsquo|#8216|#8217|#39|#x27);/gi, "'")
    .replace(/&(?:ldquo|rdquo|quot|#34);/gi, '"')
    .replace(/&(?:ndash|#8211);/gi, "–")
    .replace(/&(?:mdash|#8212);/gi, "—")
    .replace(/&amp;/gi, "&")
    // eScribe titles carry stray zero-width characters from staff paste-ins
    // (Campbell's "Measure O" item ends in U+200B), which otherwise survive
    // into headings and key topics.
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Agenda items, in order, from a rendered eScribe agenda page — each title
 * paired with its "Recommended Action" where the page publishes one.
 *
 * The action is what disambiguates the title. Campbell's August 18 2026 item
 * reads "Acceptance of Campbell Police Foundation Donations", which a summarizer
 * given titles alone rendered as donations *to* the foundation; the recommended
 * action says the city is accepting $41,911.62 *from* it. Same words, opposite
 * direction of money.
 */
export function extractEscribeAgendaItems(html) {
  const source = String(html ?? "");
  const titles = [...source.matchAll(ESCRIBE_AGENDA_TITLE)];
  return titles.map((match, i) => {
    // An item's motion sits between its own title and the next one.
    const from = match.index + match[0].length;
    const to = titles[i + 1]?.index ?? source.length;
    const motion = source.slice(from, to).match(ESCRIBE_AGENDA_MOTION);
    const action = motion
      ? decodeAgendaText(motion[0]).replace(/^Recommended Action\s*/i, "")
      : "";
    return { title: decodeAgendaText(match[1]), action };
  });
}

function truncateAtWord(text, limit) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
}

/** Agenda item titles alone, in order. */
export function extractEscribeAgendaTitles(html) {
  return extractEscribeAgendaItems(html).map((item) => item.title);
}

export async function fetchEscribeAgendaTitles(url) {
  return extractEscribeAgendaTitles(await escribeRequest(url));
}

/**
 * Keep only the agenda lines a resident would recognize as city business.
 *
 * Drops procedural scaffolding (all-caps section banners, roll call, recess),
 * lines too short to carry a topic, and anything long enough to be a legal
 * notice rather than an item. Shared by the Legistar and eScribe past-meeting
 * fallbacks so the two can't drift into summarizing different things.
 */
export function isSubstantiveAgendaTitle(value) {
  const title = String(value ?? "").split(/\r?\n/)[0].trim();
  if (title.length <= 25 || title.length >= 300) return false;
  if (/^(roll call|call to order|pledge of allegiance|adjournment|closed session|public comment|consent calendar|recess)/i.test(title)) return false;
  return title !== title.toUpperCase();
}

export function substantiveAgendaTitles(titles) {
  return (titles ?? [])
    .map((t) => String(t ?? "").split(/\r?\n/)[0].trim())
    .filter(isSubstantiveAgendaTitle);
}

/** Read a past council agenda from the provider's explicitly configured bodies. */
export async function fetchLegistarPastMeeting({
  client,
  bodyNames = ["City Council"],
  today = ptDateISO(),
  maxCandidates = 3,
  onUnavailable,
} = {}) {
  const url = new URL(`https://webapi.legistar.com/v1/${client}/Events`);
  const bodyFilter = bodyNames.map((name) => `EventBodyName eq '${name.replace(/'/g, "''")}'`).join(" or ");
  url.searchParams.set("$filter", `(${bodyFilter}) and EventDate lt datetime'${today}T23:59:59'`);
  url.searchParams.set("$orderby", "EventDate desc");
  url.searchParams.set("$top", String(maxCandidates));
  const options = () => ({
    headers: { "User-Agent": LEGISTAR_UA, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const response = await fetch(url, options());
  if (!response.ok) {
    onUnavailable?.(`HTTP ${response.status}`);
    return null;
  }
  const events = await response.json();
  if (!Array.isArray(events)) return null;

  const candidates = events
    .filter((event) => bodyNames.includes(legistarEventBodyName(event)) && !isCancelledLegistarEvent(event))
    .map((event) => ({ event, date: String(event.EventDate ?? "").slice(0, 10) }))
    .filter(({ date }) => ISO_DATE.test(date) && date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const { event, date } of candidates.slice(0, maxCandidates)) {
    const itemsResponse = await fetch(
      `https://webapi.legistar.com/v1/${client}/Events/${event.EventId}/EventItems`, options(),
    );
    if (!itemsResponse.ok) {
      if ([401, 403, 429].includes(itemsResponse.status)) {
        onUnavailable?.(`agenda items HTTP ${itemsResponse.status}`);
        return null;
      }
      continue;
    }
    const items = await itemsResponse.json();
    if (!Array.isArray(items)) continue;
    const substantive = substantiveAgendaTitles(items.map((item) => item.EventItemTitle));
    if (substantive.length < 2) continue;

    return {
      id: `legistar-${client}-${event.EventId}`,
      legistarEventId: event.EventId,
      city: null,
      date,
      meetingType: event.EventBodyName,
      title: `${event.EventBodyName} — ${date}`,
      excerpt: substantive.slice(0, 12).join(". "),
      // The preview's length limit must not discard long, numbered business
      // items from the source used for attribution and summarization.
      fullAgendaText: items.map((item) =>
        `${item.EventItemAgendaNumber ?? ""} ${item.EventItemTitle ?? ""}`.trim(),
      ).filter(Boolean).join("\n\n"),
      keywords: substantive.slice(0, 5),
      source: "legistar-direct",
      sourceUrl: legistarMeetingUrl(client, date, event.EventInSiteURL),
    };
  }
  return null;
}

/**
 * Most recent *past* council meeting published on a city's eScribe portal,
 * shaped like the upstream records the digest pipeline already handles.
 *
 * Returns null when the portal has no past meeting with a usable agenda, so a
 * caller can fall through to whatever it was going to do anyway.
 */
export async function fetchEscribePastMeeting({
  host,
  meetingTypes = [],
  today = ptDateISO(),
  maxCandidates = 3,
  ua = ESCRIBE_UA,
} = {}) {
  const year = Number(today.slice(0, 4));
  // Current year first, then the one before — a January run has no past meeting
  // in the new year yet.
  for (const archiveYear of [year, year - 1]) {
    const rows = [];
    for (const type of meetingTypes) {
      let payload;
      try {
        payload = await escribePost(
          `https://${host}/MeetingsCalendarView.aspx/PastMeetings?Year=${archiveYear}`,
          { type, pageNumber: 1 },
          { ua },
        );
      } catch {
        continue; // one dead meeting type must not sink the others
      }
      const meetings = payload?.d?.Meetings;
      if (Array.isArray(meetings)) rows.push(...meetings);
    }

    const candidates = rows
      .filter((row) => row?.Id && row?.HasAgenda && !row?.Cancelled)
      .map((row) => ({ row, date: escribeRowDateISO(row) }))
      .filter(({ date }) => date && date <= today)
      .sort((a, b) => b.date.localeCompare(a.date));

    for (const { row, date } of candidates.slice(0, maxCandidates)) {
      const agendaUrl = escribeAgendaUrl(host, row.Id);
      let html;
      try {
        html = await escribeRequest(agendaUrl, { ua, timeout: 30_000 });
      } catch {
        continue;
      }
      const agendaItems = extractEscribeAgendaItems(html);
      const items = agendaItems.filter((item) => isSubstantiveAgendaTitle(item.title));
      // One line is a procedural stub, not an agenda worth summarizing — same
      // floor the Legistar past-meeting fallback uses.
      if (items.length < 2) continue;

      return {
        id: `escribe-${host}-${row.Id}`,
        city: null,
        date,
        meetingType: "City Council",
        title: `City Council — ${date}`,
        excerpt: items
          .slice(0, MAX_AGENDA_ITEMS)
          .map(({ title, action }) => action ? `${title} — ${truncateAtWord(action, MOTION_PREVIEW_CHARS)}` : title)
          .join("\n"),
        // Summarize the complete posted outline. The compact preview can
        // cut long titles or omit facilities named at the end of a motion.
        fullAgendaText: agendaItems
          .map((item) => (item.action ? `${item.title} — ${item.action}` : item.title))
          .join("\n"),
        keywords: items.slice(0, 5).map((item) => item.title),
        source: "escribe-direct",
        sourceUrl: agendaUrl,
      };
    }
  }
  return null;
}

// ── Plain-text agenda portals (Los Altos, Saratoga) ─────────────────────────
//
// Neither city exposes agenda items as records. Los Altos (CivicClerk) will
// hand back the agenda PDF already converted to text; Saratoga (CivicEngage)
// serves a PDF and nothing else. Both come out the far side as a numbered
// outline, which lib/agenda-outline.mjs knows how to read.

const AGENDA_UA = "SouthBaySignal/1.0 (stanwood.dev; civic data aggregator)";
// CivicEngage answers a bare bot UA with an interstitial rather than the file.
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/**
 * Rebuild a PDF's visual lines from glyph positions.
 *
 * pdf.js emits positioned runs, not lines, so `extractText` loses the outline
 * structure the parser keys on. Group runs by baseline, order by x, and insert
 * a space wherever the horizontal gap says the city's typesetting had one —
 * concatenating blind produced Saratoga's
 * "ApproveacontractwithSpecifiedPlayEquipmentCo.".
 */
export async function pdfTextLines(buffer, { joinWrappedHeadings = false } = {}) {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const lines = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const content = await (await pdf.getPage(n)).getTextContent();
    const rows = new Map();
    for (const item of content.items) {
      if (typeof item.str !== "string" || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push({ x: item.transform[4], width: item.width ?? 0, str: item.str, font: item.fontName });
    }
    let heading = null;
    for (const y of [...rows.keys()].sort((a, b) => b - a)) {
      const runs = rows.get(y).sort((a, b) => a.x - b.x);
      let line = "";
      let cursor = null;
      for (const run of runs) {
        const gap = cursor === null ? 0 : run.x - cursor;
        if (line && gap > 1 && !/\s$/.test(line) && !/^\s/.test(run.str)) line += " ";
        line += run.str;
        cursor = run.x + run.width;
      }
      // CivicClerk can leave its plaintext conversion empty. Los Altos's
      // PDF distinguishes a wrapped title from its recommendation by the
      // title font and the indent beneath the separately typeset number.
      const [first, second] = runs;
      const numbered = /^[C]?\d{1,2}\.$/i.test(first.str.trim());
      if (joinWrappedHeadings && !numbered && heading && heading.y - y < 20
          && Math.abs(first.x - heading.x) < 2 && first.font === heading.font) {
        lines[lines.length - 1] += ` ${line.trim()}`;
        heading.y = y;
      } else {
        lines.push(line);
        heading = joinWrappedHeadings && numbered && second && first.font !== second.font
          ? { x: second.x, font: second.font, y } : null;
      }
    }
  }
  return lines.join("\n");
}

/** Shape an agenda outline into the upstream record the digest pipeline reads. */
function agendaRecord({ id, date, items, sourceUrl, source }) {
  const usable = items.filter((item) => isSubstantiveAgendaTitle(item.title));
  // One line is a procedural stub, not an agenda worth summarizing — the same
  // floor every other past-meeting fallback uses.
  if (usable.length < 2) return null;
  return {
    id,
    city: null,
    date,
    meetingType: "City Council",
    title: `City Council — ${date}`,
    excerpt: usable
      .slice(0, MAX_AGENDA_ITEMS)
      .map((item) => (item.detail ? `${item.title} — ${item.detail}` : item.title))
      .join("\n"),
    keywords: usable.slice(0, 5).map((item) => item.title),
    source,
    sourceUrl,
  };
}

/** Read only a public agenda file attached to this exact CivicClerk event. */
export async function fetchCivicClerkAgenda(apiHost, event, { pdfToText = pdfTextLines } = {}) {
  if (!event.hasAgenda || isCancelledCivicClerkEvent(event)) return [];
  const agenda = (event.publishedFiles ?? []).find((file) => file?.type === "Agenda" && /^[1-9]\d*$/.test(file.fileId));
  if (!agenda) return [];

  const fileUrl = `https://${apiHost}/v1/Meetings/GetMeetingFileStream(fileId=${agenda.fileId}`;
  const fetchAgenda = (plainText) => fetch(`${fileUrl},plainText=${plainText})`, {
    headers: { "User-Agent": AGENDA_UA },
    signal: AbortSignal.timeout(30_000),
  });
  const plaintext = await fetchAgenda(true);
  if (!plaintext.ok) throw Error(`CivicClerk agenda HTTP ${plaintext.status}`);
  const text = await plaintext.text();
  const parsed = looksLikeReadableAgenda(text) ? parseAgendaOutline(text) : [];
  if (parsed.length) return parsed;

  const pdf = await fetchAgenda(false);
  if (!pdf.ok) throw Error(`CivicClerk agenda PDF HTTP ${pdf.status}`);
  const bytes = new Uint8Array(await pdf.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return [];
  const pdfText = await pdfToText(bytes, { joinWrappedHeadings: true });
  return looksLikeReadableAgenda(pdfText) ? parseAgendaOutline(pdfText) : [];
}

/**
 * Most recent past council meeting published on a CivicClerk portal.
 *
 * Share the agenda reader with the upcoming-meeting refresh so either path
 * can recover a PDF when the provider has no plaintext conversion yet.
 */
export async function fetchCivicClerkPastMeeting({
  apiHost,
  category = "City Council",
  today = ptDateISO(),
  maxCandidates = 3,
} = {}) {
  const url = new URL(`https://${apiHost}/v1/Events`);
  url.searchParams.set("$filter", `categoryName eq '${category}' and eventDate lt ${today}T23:59:59Z`);
  url.searchParams.set("$orderby", "eventDate desc");
  url.searchParams.set("$top", "20");

  const res = await fetch(url, {
    headers: { "User-Agent": AGENDA_UA, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`CivicClerk HTTP ${res.status}`);
  const events = (await res.json())?.value ?? [];

  const meetings = events
    .filter((event) => event && !event.isDeleted && !isCancelledCivicClerkEvent(event))
    // A closed session is not public business a resident can read about.
    .filter((event) => !isClosedSessionMeeting({ bodyName: event.eventName, description: event.eventDescription }))
    .map((event) => ({ event, date: String(event.eventDate ?? "").slice(0, 10) }))
    .filter(({ date }) => ISO_DATE.test(date) && date <= today);
  // An event without an agenda still counts. An older readable agenda cannot
  // justify suppressing an alert about a later meeting with missing records.
  const latestCouncilDate = meetings.reduce((latest, { date }) => date > latest ? date : latest, "");
  const candidates = meetings.filter(({ event }) => event.hasAgenda);

  for (const { event, date } of candidates.slice(0, maxCandidates)) {
    let items;
    try {
      items = await fetchCivicClerkAgenda(apiHost, event);
    } catch {
      continue;
    }

    const record = agendaRecord({
      id: `civicclerk-${apiHost}-${event.id}`,
      date,
      items,
      source: "civicclerk-direct",
      sourceUrl: `https://${apiHost.replace(/\.api\./, ".portal.")}/event/${event.id}/files`,
    });
    if (record) return { ...record, latestCouncilDate };
  }
  return null;
}

// A CivicEngage agenda link: /AgendaCenter/ViewFile/Agenda/_MMDDYYYY-1465
const CIVICENGAGE_AGENDA_LINK =
  /<a[^>]+href="([^"]*\/AgendaCenter\/ViewFile\/Agenda\/_(\d{2})(\d{2})(\d{4})-\d+)"[^>]*>([\s\S]*?)<\/a>/gi;

// Cities post machine-translated agendas beside the English one. Their text
// layer is a font subset that decodes to mojibake, so they are unreadable to a
// summarizer even when they parse — Saratoga's Chinese agenda comes out as
// `!"#$%&%'(')*+,-./`. looksLikeReadableAgenda is the backstop; this is the
// cheaper first pass, since it avoids downloading them at all.
const TRANSLATED_AGENDA =
  /\b(chinese|spanish|vietnamese|korean|tagalog|japanese|russian|arabic|farsi|hindi|punjabi|espa[nñ]ol)\b/i;

/**
 * Agenda documents linked from a CivicEngage agenda center, newest first.
 *
 * Exported for its own sake: the translation filter is the only thing standing
 * between the digest and an unreadable PDF, and it is worth testing without a
 * network round trip.
 */
export function parseCivicEngageAgendaLinks(html, {
  baseUrl, today = ptDateISO(), includeUpcoming = false, cancelledDates,
} = {}) {
  const seen = new Set();
  const excludedUrls = new Set();
  const candidates = [];
  for (const match of String(html ?? "").matchAll(CIVICENGAGE_AGENDA_LINK)) {
    const [, href, month, day, year, rawLabel] = match;
    const date = `${year}-${month}-${day}`;
    if (!includeUpcoming && date > today) continue;
    const label = rawLabel.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const url = href.startsWith("http") ? href : `${baseUrl}${href}`;
    const accessibleLabel = match[0].match(/\baria-label="([^"]*)"/i)?.[1] ?? "";
    // The same PDF has both a descriptive title and a generic "Agenda"
    // download link. Check all its labels before accepting the document.
    const labels = `${label} ${accessibleLabel}`;
    if (TRANSLATED_AGENDA.test(labels)) excludedUrls.add(url);
    if (/\b(?:cancel(?:led|ed|lation)|postponed)\b/i.test(labels)) {
      excludedUrls.add(url);
      cancelledDates?.add(date);
    }
    if (seen.has(url)) continue;
    seen.add(url);
    candidates.push({ url, date, label });
  }
  return candidates
    .filter(({ url }) => !excludedUrls.has(url))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Most recent past council meeting published on a CivicEngage agenda center. */
export async function fetchCivicEngagePastMeeting({
  baseUrl,
  calendarId,
  today = ptDateISO(),
  maxCandidates = 3,
} = {}) {
  const indexUrl = `${baseUrl}/AgendaCenter/${calendarId}`;
  const res = await fetch(indexUrl, {
    headers: { "User-Agent": BROWSER_UA },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`CivicEngage HTTP ${res.status}`);
  const candidates = parseCivicEngageAgendaLinks(await res.text(), { baseUrl, today });

  for (const { url, date } of candidates.slice(0, maxCandidates)) {
    let text;
    try {
      const fileRes = await fetch(url, {
        headers: { "User-Agent": BROWSER_UA },
        signal: AbortSignal.timeout(45_000),
      });
      if (!fileRes.ok) continue;
      text = await pdfTextLines(await fileRes.arrayBuffer());
    } catch {
      continue;
    }
    if (!looksLikeReadableAgenda(text)) continue;

    const record = agendaRecord({
      id: `civicengage-${calendarId}-${date}`,
      date,
      items: parseAgendaOutline(text),
      source: "civicengage-direct",
      sourceUrl: url,
    });
    // The search preview truncates item details. Preserve the actual agenda
    // body for source recovery and summarization, stopping at adjournment so
    // an attached packet's older meetings cannot become this meeting's news.
    if (record) return { ...record, fullAgendaText: agendaBodyLines(text).join("\n") };
  }
  return null;
}
