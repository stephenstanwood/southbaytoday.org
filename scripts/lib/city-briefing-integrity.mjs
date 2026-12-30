import { readFileSync } from "node:fs";
import { writeFileAtomic } from "./io.mjs";
import { polishCivicModifiers } from "./civic-copy.mjs";
import {
  REGISTRATION_APPOINTMENT,
  REGISTRATION_CLOSED,
  REGISTRATION_FULL,
  REGISTRATION_REQUIRED,
  declaredRegistrationAvailability,
  registrationLabel,
  requiresAdvanceRegistration,
  requiresAttendanceConfirmation,
} from "../../src/lib/south-bay/eventFilters.mjs";
import { applyVerifiedEventFacts } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { normalizeClockTime } from "./clock-time.mjs";
import { ptClockString, ptDateString } from "../social/lib/pt-clock.mjs";

function clockMinutes(time) {
  const match = /^([1-9]|1[0-2]):([0-5]\d) (AM|PM)$/.exec(normalizeClockTime(time));
  return match ? (Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0)) * 60 + Number(match[2]) : null;
}

/** A rolling briefing must omit occurrences that already started when it ran. */
export function isBriefingEventUpcoming(event, now) {
  const today = ptDateString(now);
  if (event.date !== today) return event.date > today;
  const start = clockMinutes(event.time);
  return start === null || start >= clockMinutes(ptClockString(now));
}

/** Highlights have no attendance badge; require confirmed, available events. */
export function isBriefingEventAvailable(event, now = Date.now()) {
  // Older snapshots may predate a verified closure; apply the same dated facts
  // used by event publication before treating missing signup state as available.
  const verified = applyVerifiedEventFacts(event);
  const statedAvailability = verified?.source === "Gamble Garden"
    ? declaredRegistrationAvailability(verified.description) : null;
  const deadlinePassed = requiresAdvanceRegistration(verified)
    && Date.parse(verified.registrationClosesBy ?? "") <= now;
  // A briefing row shows a date and clock without booking instructions.
  // Appointment calendars and date-only timed entry do not establish a slot.
  return verified?.registration !== REGISTRATION_FULL
    && verified?.registration !== REGISTRATION_CLOSED
    && verified?.registration !== REGISTRATION_APPOINTMENT
    && !(verified?.timedEntry && !verified.time)
    && statedAvailability !== REGISTRATION_FULL
    && statedAvailability !== REGISTRATION_CLOSED
    && !deadlinePassed
    && !requiresAttendanceConfirmation(verified);
}

export function briefingEventWhen(event) {
  return event.displayDate
    ? `${event.displayDate}${event.time ? ` · ${event.time}` : ""}`
    : event.date;
}

/** A listing's clock can describe an event window rather than its main activity. */
export function briefingEventContext(event, dateLabel = event.displayDate || event.date) {
  const e = applyVerifiedEventFacts(event);
  const registration = registrationLabel(e);
  // Some library feeds repeat the title before giving the actual format.
  // A music category alone cannot tell a rehearsal from a concert.
  const description = e.description || "";
  const intro = description.startsWith(e.title + " ") ? description.slice(e.title.length + 1) : description;
  // The reviewed Calabazas copy moves the invitation to the preview. Match
  // both halves so a cached preview cannot override a new concert description.
  const rehearsalPreview = e.source === "San Jose Public Library" && e.venue === "Calabazas Library"
    && e.title === "Chinese Orchestra" && intro.startsWith("The erhu is a traditional Chinese bowed instrument")
    && /^(?:Hear the erhu at|Sit in on) an open rehearsal\b/i.test(e.blurb || "");
  const openRehearsal = rehearsalPreview || /^(?:this is an open rehearsal|the open rehearsal features)\b/i.test(intro);
  const format = openRehearsal ? "; format: open rehearsal" : "";
  // Library descriptions sometimes put eligibility outside the signup note.
  const eligibility = e.source === "Santa Clara County Library"
    ? description.match(/\b(?:Attendees are expected to know the rules of chess and must be able to play independently|Space is limited to \d+ children ages \d+[-–]\d+|The storytime is for babies ages \d+[-–]\d+ who aren't walking yet and their caregivers|The games are for ages \d+ and up)\./)?.[0]
    : null;
  const attendance = eligibility && !e.attendanceNote?.includes(eligibility)
    ? [e.attendanceNote, eligibility].filter(Boolean).join(" ")
    : e.attendanceNote;
  // Library audience labels sometimes carry information the signup note omits.
  const audience = e.audienceAge === "adult" && e.sourceAudiences?.length
    ? `; listed audience: ${e.sourceAudiences.join(", ")}`
    : "";
  return `- ${e.title}${e.venue ? ` at ${e.venue}` : ""}${dateLabel ? ` (${dateLabel})` : ""}${e.time ? ` @ ${e.time}` : ""} — ${e.category}${format}${e.source ? `; source: ${e.source}` : ""}${audience}${e.source === "Meetup" && e.blurb ? `; outing details: ${e.blurb.slice(0, 180)}` : ""}${registration ? `; ${registration}` : ""}${attendance ? `; attendance details: ${attendance}` : ""}`;
}

export function formatEventDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? "";
  // Parse as local date (avoid UTC shift) and emit "Mon, May 4"
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function briefingAroundTownDate(item) {
  // San José’s permit map lists 2026-150989-RS on Dec. 15 and
  // 2026-146875-RS, 2026-146972-RS, and 2026-146993-RS on Dec. 16.
  // https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_PermitsAndComplaints/MapServer/7
  if (item.source === "permit" && item.cityId === "san-jose" && item.date === "2026-12-16"
      && /\bFrancisco Palou Court\b/.test(item.headline)
      && /\b2227, 2231, 2235,? and 2239 Francisco Palou Court\b/.test(item.summary)) {
    return "Dec 15–16";
  }
  return formatEventDate(item.date);
}

export function briefingCalendarSummary(cityName, event, label = registrationLabel(event)) {
  const qualifier = label ? ` (${label.toLowerCase()})` : "";
  return `The ${cityName} calendar lists “${event.title}” on ${formatEventDate(event.date)}${qualifier}.`;
}

// A multi-event lead can keep recommending a closed signup even after its
// highlight disappears. Trim only a trailing, fully timed signup after another
// timed listing. Never infer a closure from a missing or ambiguous occurrence.
function trimClosedSignup(city, summary, weeklyEvents, now) {
  const tail = /(?<=\b[AP]M),? and (?:an? )?registration-required (.+) (\w+day) at (\d{1,2}:\d{2} [AP]M)\.$/.exec(summary);
  if (!tail) return summary;
  const [, title, weekday, time] = tail;
  const matches = weeklyEvents.filter(event => event.city === city && event.title === title && event.time === time
    && new Date(event.date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) === weekday);
  if (matches.length !== 1) return summary;
  const event = applyVerifiedEventFacts(matches[0]);
  if (requiresAttendanceConfirmation(event)) return summary;
  const closed = event.registration === REGISTRATION_CLOSED
    || (event.registration === REGISTRATION_REQUIRED && Date.parse(event.registrationClosesBy) <= now);
  return closed ? summary.slice(0, tail.index) + "." : summary;
}

// The generated one-event sentence has no time or link, so two listings
// with the same title on the same day are ambiguous.
function refreshCalendarSummary(city, briefing, weeklyEvents, now, previousEvents, confirmedCancellations) {
  const label = briefing.summary?.match(/ \((reserve ahead|registration full|registration closed)\)\.$/)?.[1];
  if (!label) return trimClosedSignup(city, briefing.summary, weeklyEvents, now);
  const matchesSummary = (event) => event.city === city && briefing.summary.includes(event.title)
    && briefingCalendarSummary(briefing.cityName, event, label) === briefing.summary;
  const matches = weeklyEvents.filter(matchesSummary);
  if (!matches.length && confirmedCancellations.size) {
    const previous = previousEvents.filter(matchesSummary);
    if (previous.length === 1 && confirmedCancellations.has(previous[0].id)) {
      const event = previous[0];
      return `The ${formatEventDate(event.date)} session of “${event.title}” was canceled.`;
    }
  }
  if (matches.length !== 1) return briefing.summary;
  const listing = applyVerifiedEventFacts(matches[0]);
  if (![REGISTRATION_REQUIRED, REGISTRATION_FULL, REGISTRATION_CLOSED].includes(listing.registration)
      || requiresAttendanceConfirmation(listing)) return briefing.summary;
  const state = Date.parse(listing.registrationClosesBy) <= now ? REGISTRATION_CLOSED : listing.registration;
  return briefingCalendarSummary(briefing.cityName, listing, registrationLabel(state));
}

/** Reflect confirmed cancellations and signup changes in the cached weekly briefing. */
export function refreshBriefingAvailability(path, events, now = Date.now(), {
  previousEvents = [], cancelledIds = new Set(),
} = {}) {
  let briefings;
  try {
    briefings = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }

  const key = (city, item, when) => JSON.stringify([city, item.title, item.url || null, when]);
  const inWeek = (event) => event.date >= briefings.weekStart && event.date <= briefings.weekEnd;
  const weeklyEvents = events.filter(inWeek);
  const previousWeek = previousEvents.filter(inWeek);
  const liveIds = new Set(weeklyEvents.map((event) => event.id));
  const liveKeys = new Set(weeklyEvents.map((event) => key(event.city, event, briefingEventWhen(event))));
  // The feed drops canceled rows before publication. Use only the organizer's
  // explicit flag and the matching prior occurrence as cancellation evidence.
  const unavailable = new Set(weeklyEvents
    .filter(event => !isBriefingEventAvailable(event, now))
    .map((event) => key(event.city, event, briefingEventWhen(event))));
  const confirmedCancellations = new Set();
  for (const event of previousWeek) {
    if (!cancelledIds.has(event.id) || liveIds.has(event.id)) continue;
    const eventKey = key(event.city, event, briefingEventWhen(event));
    if (liveKeys.has(eventKey)) continue;
    confirmedCancellations.add(event.id);
    unavailable.add(eventKey);
  }

  let removed = 0;
  let updated = false;
  for (const [city, briefing] of Object.entries(briefings.cities || {})) {
    const summary = refreshCalendarSummary(city, briefing, weeklyEvents, now, previousWeek, confirmedCancellations);
    if (summary !== briefing.summary) {
      briefing.summary = summary;
      updated = true;
    }
    briefing.highlights = (briefing.highlights || []).filter((highlight) => {
      // Preserve other occurrences and historical highlights absent from the
      // current feed. A missing row does not establish a cancellation.
      if (highlight.type !== "event" || !unavailable.has(key(city, highlight, highlight.when))) return true;
      removed += 1;
      return false;
    });
  }
  // Do not imply that the lead was regenerated or replace an unverified slot.
  if (removed || updated) writeFileAtomic(path, JSON.stringify(briefings, null, 2) + "\n");
  return removed;
}

// A date between "scheduled" and "to review" still describes an announcement.
// Keep that optional clause within one sentence so later outcomes stay distinct.
const PROSPECTIVE_SOURCE =
  /\b(?:scheduled|set|expected|slated)\s+(?:for\s+[^.!?;\n]{1,60}?\s+)?to\s+(?:hear|consider|review|weigh|vote|decide|approve|adopt|reject|deny)\b|\b(?:council|commission|committee|board|panel)\s+to\s+(?:hear|consider|review|weigh|vote|decide|approve|adopt|reject|deny)\b|\bagenda\s+(?:listed|lists|included|includes)\b|\bseeks?\s+(?:an?\s+)?(?:use\s+)?permit\b/i;
const CONFIRMED_ACTION =
  /\b(?:heard|considered|reviewed|weighed|eyed|voted|decided|approved|adopted|rejected|denied)\b/i;
const COMPLETED_MEETING =
  /\b(?:council|city|commission|committee|board|panel|hearing)\b[^.!?]{0,50}\b(?:held|met|discussed)\b/i;

export function meetingWithinBriefingWindow(meeting, start, end) {
  return Boolean(meeting?.date && meeting.date >= start && meeting.date <= end);
}

/** Preserve the published body name without implying every item shares a session. */
export function briefingMeetingContext(meeting, agendaLines) {
  if (!agendaLines || !meeting?.displayDate) return "";
  return `${meeting.bodyName || "Civic"} agenda (${meeting.displayDate}):\n${agendaLines}`;
}

export function briefingAgendaTitle(meeting, item) {
  if (meeting?.date === "2026-12-08" && meeting.url?.startsWith("https://mountainview.legistar.com/")
      && item.title === "County Presentation on 2025-2030 Community Plan to End Homelessness") {
    return polishCivicModifiers(item.title, { cityId: "mountain-view" });
  }
  // Los Altos's text feed drops the second line of this agenda heading.
  // https://losaltosca.portal.civicclerk.com/event/3219/files, item 2.
  if (meeting?.date === "2026-12-08"
      && meeting.url === "https://losaltosca.portal.civicclerk.com/event/3219/files"
      && item.title === "Award Design Contract to Freyer & Laureta, Inc. for the FY2026/27 Structural Reach") {
    return item.title + " Replacement, Project WW01002";
  }
  return item.title;
}

export function briefingMeetingHighlight(meeting, item) {
  const council = /^(?:city|town) council\b/i.test(meeting.bodyName || "");
  return {
    type: council ? "council" : "cityhall",
    title: briefingAgendaTitle(meeting, item).replace(/\.$/, ""),
    when: meeting.displayDate,
    venue: council ? null : meeting.bodyName || null,
    category: "government",
    url: meeting.url || null,
  };
}

export function hasProspectiveCityHallUpgrade(text, aroundItems = []) {
  if (!CONFIRMED_ACTION.test(String(text || "")) && !COMPLETED_MEETING.test(String(text || ""))) return false;

  const sourcedItems = aroundItems
    .map((item) => `${item?.headline || ""} ${item?.summary || ""}`.trim())
    .filter(Boolean);
  if (!sourcedItems.length || sourcedItems.some((item) => !PROSPECTIVE_SOURCE.test(item))) {
    return false;
  }

  return true;
}

const MILESTONE_VERB = /^\s+(?:(?:officially|finally)\s+)?(?:opens?|opening|closes?|closing|ends?|ending|debuts?|premieres?|wraps?\s+up)\b/i;
const NAMED_MILESTONE = /\b(?:opening|closing|final|premiere|debut)\b/i;

function normalizeEventWords(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const MONTH_AND_DAY = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b/;

/** The inclusive rolling window contains its opening weekday twice. */
export function hasAmbiguousBriefingWeekday(text, start, end, events = []) {
  const startDate = new Date(`${start}T12:00:00Z`);
  const endDate = new Date(`${end}T12:00:00Z`);
  if (endDate - startDate !== 7 * 86_400_000) return false;

  const weekday = startDate.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toLowerCase();
  const reference = new RegExp(`\\b(?:${weekday}|${weekday.slice(0, 3)})\\b`, "g");
  let copy = ` ${normalizeEventWords(text)} `;
  for (const event of events) {
    const title = normalizeEventWords(event.title);
    if (title) copy = copy.replaceAll(` ${title} `, " ");
  }
  return [...copy.matchAll(reference)].some((match) =>
    !MONTH_AND_DAY.test(copy.slice(match.index + match[0].length).trimStart()));
}

/** The five selected event rows cannot establish a city's or venue's total. */
export function hasEventSelectionCount(text, events = []) {
  let copy = normalizeEventWords(text);
  // A number in an organizer's actual title is a name, not an inferred total.
  for (const event of events) {
    const title = normalizeEventWords(event?.title);
    if (title) copy = copy.replaceAll(title, "");
  }
  // Dates and start times describe an occurrence; they are not event totals.
  copy = copy
    .replace(/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:\s+\d{4})?\b/g, "")
    .replace(/\b\d{1,2}(?:\s+\d{2})?\s+(?:am|pm)\b/g, "");
  return /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:[a-z0-9]+\s+){0,5}(?:events?|programs?|performances?|concerts?|shows?|workshops?)\b/i.test(copy)
    || /\b(?:twice|(?:two|three|four|five|six|seven|eight|nine|ten|\d+)\s+times)\b/i.test(copy);
}

/** An occurrence date is not evidence of a production's opening or closing. */
export function hasUnsupportedEventMilestone(text, events = []) {
  const words = normalizeEventWords(text);
  return events.some((event) => {
    const title = normalizeEventWords(event?.title);
    if (!title || NAMED_MILESTONE.test(event.title)) return false;
    const index = words.indexOf(title);
    return index >= 0 && MILESTONE_VERB.test(words.slice(index + title.length));
  });
}

const TITLE_CONNECTORS = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "the", "to", "with"]);

function mentionsEventTitle(copy, title) {
  const words = normalizeEventWords(title).split(" ").filter(Boolean);
  const width = Math.min(4, words.length);
  if (!width) return false;
  // Briefings often shorten a long title. Require a contiguous title phrase,
  // not a bag of common words that could match an unrelated program.
  for (let i = 0; i <= words.length - width; i += 1) {
    const phrase = words.slice(i, i + width);
    if (phrase.filter((word) => !TITLE_CONNECTORS.has(word)).length < Math.min(2, width)) continue;
    if (` ${copy} `.includes(` ${phrase.join(" ")} `)) return true;
  }
  return false;
}

/** A city newsletter can list a neighboring government's event by venue city. */
export function hasUnsupportedNewsletterHost(text, cityName, events = []) {
  const words = value => normalizeEventWords(String(value || "").normalize("NFD").replace(/\p{M}/gu, ""));
  const city = words(cityName);
  const copy = words(text);
  if (!city || !copy.includes(city)) return false;
  return events.some(event => {
    if (event.source !== "City Newsletter") return false;
    const title = words(event.title);
    if (!title) return false;
    // Both interpolated values contain only normalized words and spaces.
    const claim = new RegExp(`\\b${city} (?:holds|hosts|organizes|presents) (?:an? |the )?${title}\\b`);
    return claim.test(copy) && !claim.test(words(event.description)) && !claim.test(words(event.attendanceNote));
  });
}

/** Catch explicit "A and B both at X" claims; an unknown venue is not evidence. */
export function hasUnsupportedSharedEventVenue(text, events = []) {
  const venues = [...new Set(events.map((event) => normalizeEventWords(event?.venue)).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  for (const sentence of String(text || "").split(/[.!?;]+/)) {
    const copy = normalizeEventWords(sentence);
    for (const claim of copy.matchAll(/\b(?:both|all)\s+(?:\w+\s+){0,4}(?:at|in)\s+/g)) {
      const after = copy.slice(claim.index + claim[0].length);
      const venue = venues.find((value) => after === value || after.startsWith(`${value} `));
      if (!venue) continue;
      const named = new Map();
      for (const event of events) {
        if (!mentionsEventTitle(copy.slice(0, claim.index), event?.title)) continue;
        const title = normalizeEventWords(event.title);
        if (!named.has(title)) named.set(title, []);
        named.get(title).push(event);
      }
      if (named.size < 2) continue;
      if ([...named.values()].some((occurrences) =>
        !occurrences.some((event) => normalizeEventWords(event.venue) === venue)
      )) return true;
    }
  }
  return false;
}

function eventTitleSpan(copy, title) {
  const words = normalizeEventWords(title).split(" ").filter(Boolean);
  // Leads shorten titles: "Baby Bouncers Lapsit for Prewalkers" becomes
  // "Baby Bouncers Lapsit". Still require a contiguous, distinctive phrase.
  for (let width = words.length; width >= Math.min(3, words.length) && width > 0; width -= 1) {
    for (let i = 0; i <= words.length - width; i += 1) {
      const phrase = words.slice(i, i + width);
      if (phrase.filter((word) => !TITLE_CONNECTORS.has(word)).length < Math.min(2, width)) continue;
      const index = ` ${copy} `.indexOf(` ${phrase.join(" ")} `);
      if (index >= 0) return { start: index, end: index + phrase.join(" ").length };
    }
  }
  return null;
}

/** A shared trailing start clock must be supported for each coordinated event. */
export function hasUnsupportedSharedEventTime(text, events = []) {
  const clockKey = (value) => normalizeClockTime(String(value || "").replace(/\./g, "").replace(/\s+/g, ""));
  const copy = String(text || "").replace(/\b([ap])\.\s*m\./gi, "$1m");
  for (const sentence of copy.split(/[.!?;\n]+/)) {
    let previousClockEnd = 0;
    for (const clock of sentence.matchAll(/\b(?:1[0-2]|[1-9])(?::[0-5]\d)?\s*[ap]m\b/gi)) {
      const before = normalizeEventWords(sentence.slice(previousClockEnd, clock.index));
      previousClockEnd = clock.index + clock[0].length;
      const named = new Map();
      for (const event of events) {
        const span = eventTitleSpan(before, event?.title);
        if (!span) continue;
        const title = normalizeEventWords(event.title);
        if (!named.has(title)) named.set(title, { ...span, occurrences: [] });
        named.get(title).occurrences.push(event);
      }
      const mentions = [...named.values()].sort((a, b) => a.start - b.start);
      for (let i = 1; i < mentions.length; i += 1) {
        const left = mentions[i - 1], right = mentions[i];
        // Check clear "A and B at 6:30 PM" coordination only. Separate
        // clocks, dates, clauses and explicitly stated finishes stay distinct.
        if (!/^\s*and(?:\s+(?:a|an|the))?\s*$/.test(before.slice(left.end, right.start))) continue;
        if (!/^\s*(?:(?:both|all)\s+)?(?:(?:start|starts|begin|begins)\s+)?at\s*$/.test(before.slice(right.end))) continue;
        if ([left, right].some(({ occurrences }) =>
          !occurrences.some((event) => clockKey(event.time) === clockKey(clock[0]))
        )) return true;
      }
    }
  }
  return false;
}

/** Explicit forward sequences must not put every sourced occurrence backward. */
export function hasReversedEventSequence(text, events = []) {
  const startKey = (event) => {
    const minutes = clockMinutes(event?.time);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event?.date || "") || minutes === null) return null;
    return `${event.date}T${String(minutes).padStart(4, "0")}`;
  };
  const copy = String(text || "").replace(/\b([ap])\.\s*m\./gi, "$1m");
  for (const sentence of copy.split(/[.!?;\n]+/)) {
    const words = normalizeEventWords(sentence);
    const named = new Map();
    for (const event of events) {
      const span = eventTitleSpan(words, event?.title);
      if (!span) continue;
      const title = normalizeEventWords(event.title);
      if (!named.has(title)) named.set(title, { ...span, occurrences: [] });
      named.get(title).occurrences.push(event);
    }
    const mentions = [...named.values()].sort((a, b) => a.start - b.start);
    for (let i = 1; i < mentions.length; i += 1) {
      const left = mentions[i - 1], right = mentions[i];
      if (right.start < left.end) continue;
      const between = words.slice(left.end, right.start);
      const followsEarlierMention = /\band(?:\s+(?:a|an|the))?\s*$/.test(between)
        && /^\s+follows(?:\s+(?:on|at|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b|\s*$)/.test(words.slice(right.end));
      const forward = followsEarlierMention
        || /\b(?:followed by|then)(?:\s+(?:a|an|the))?\s*$/.test(between)
        || (/\b(?:runs?|running|starts?|starting|begins?|beginning) from(?:\s+(?:a|an|the))?\s*$/.test(words.slice(0, left.start))
          && /\bto(?:\s+(?:a|an|the))?\s*$/.test(between));
      if (!forward) continue;
      const starts = left.occurrences.map(startKey), nextStarts = right.occurrences.map(startKey);
      // Unknown clocks and ambiguous recurring dates cannot prove a reversal.
      if (starts.includes(null) || nextStarts.includes(null)) continue;
      if (!starts.some((a) => nextStarts.some((b) => a <= b))) return true;
    }
  }
  return false;
}
