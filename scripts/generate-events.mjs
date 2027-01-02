#!/usr/bin/env node
/**
 * generate-events.mjs
 *
 * Scrapes upcoming events from all available South Bay feeds and writes
 * them to src/data/south-bay/upcoming-events.json.
 *
 * Sources include:
 *   - Stanford Events (Localist JSON API) — 60-day window
 *   - SJSU Events (RSS)
 *   - Santa Clara University Events (RSS)
 *   - Campbell Community Calendar (CivicPlus RSS)
 *   - Los Gatos Town Calendar (CivicPlus iCal) — retired 2026-12-01 after a
 *     robots review; the Town excludes its iCalendar and calendar paths.
 *   - Los Altos Village Association (public event feed)
 *   - City of Mountain View (CivicPlus iCal) — 403 blocked as of 2026-03
 *   - City of Sunnyvale (CivicPlus iCal) — 403 blocked as of 2026-03
 *   - City of Cupertino (CivicPlus iCal) — 404 as of 2026-03
 *   - City of San Jose (CivicPlus iCal) — 403 blocked as of 2026-03
 *   - The Tech Interactive (RSS) — 404 as of 2026-03 (no /feed/ endpoint)
 *   - San Jose Public Library (BiblioCommons API)
 *   - Santa Clara County Library (BiblioCommons API)
 *   - Mountain View Public Library — LibCal collection retired after robots
 *     review on 2026-10-24; "librarypoint" is a Virginia library, not a fallback.
 *   - Sunnyvale Public Library (BiblioCommons API) — Events feature disabled (403)
 *   - Palo Alto City Library (BiblioCommons API)
 *   - Computer History Museum Events (RSS + title-based date extraction)
 *   - Montalvo Arts Center (RSS)
 *   - San Jose Jazz (RSS)
 *   - The Pear Theatre (VBO Tickets HTML)
 *   - Sunnyvale Community Players (VBO Tickets HTML)
 *   - San Jose Theaters (sanjose.org event listing + detail pages; see
 *     scripts/lib/san-jose-theaters-events.mjs)
 *   - South Bay Musical Theatre (show pages)
 *   - Los Altos Stage Company (WordPress events)
 *   - Palo Alto Players (production pages + their linked Spektrix occurrences)
 *   - Hammer Theatre (VBO Tickets HTML)
 *   - Gamble Garden (The Events Calendar API)
 *   - Midpeninsula Regional Open Space District (Drupal Views table) —
 *     docent-led hikes and volunteer projects; Santa Clara County
 *     preserves only, see scripts/lib/midpen-events.mjs
 *   - Mexican Heritage Plaza (Squarespace events)
 *   - Museum of American Heritage (Squarespace events)
 *   - Silicon Valley Leadership Group (RSS)
 *   - Happy Hollow Park & Zoo (RSS)
 *   - LibCal (Mountain View, Los Gatos) — collection retired after robots
 *     review on 2026-10-24. Milpitas is covered by SCCL BiblioCommons.
 *   - Santa Clara County Fire Department (Eventbrite — hardcoded; /v3/events/search/ removed)
 *
 * NOTE: Mountain View/Sunnyvale/SJ city/Cupertino CivicPlus iCal feeds return 403/404.
 * Those cities' library systems are covered via BiblioCommons instead.
 * The Tech Interactive has no standard RSS feed — needs Eventbrite or direct calendar.
 *
 * Usage:
 *   node scripts/generate-events.mjs
 */

import { readFileSync, existsSync } from "fs";
import { writeFileAtomic, writeJsonAtomic } from "./lib/io.mjs";
import { ARTIFACTS } from "./lib/paths.mjs";
import { refreshBriefingAvailability } from "./lib/city-briefing-integrity.mjs";
import { advanceLedger } from "./lib/event-slug-ledger-io.mjs";
import { maintainEventArchive } from "./lib/event-archive.mjs";
import { catSignal } from "./lib/notify.mjs";
import { extractVenueFromTitle, stripRedundantVenueSuffix } from "./lib/venue-suffix.mjs";
import { dropUnmatchedClosers } from "./lib/bracket-balance.mjs";
import { isClockTime, normalizeClockTime } from "./lib/clock-time.mjs";
import { resolveBiblioLocation, formatBiblioAddress } from "./lib/biblio-location.mjs";
import {
  biblioEventOccurrence,
  correctSccLibraryAccessibilityContact,
  fetchRegistrationWindow,
  libraryDetailsAtPublication,
  libraryEventCategory,
  libraryEventDetails,
  reviewedSjplWaitlist,
  SJPL_WAITLIST_WARNING,
} from "./lib/library-event-details.mjs";
import { stripHtml } from "./lib/event-html.mjs";
import { paloAltoPlayersTicketSource, paloAltoPlayersOccurrence } from "./lib/palo-alto-players-events.mjs";
import { fetchMhpItems, MHP_CALENDAR_URL } from "./lib/mexican-heritage-plaza-events.mjs";
import { audienceLabelsInviteKids, classifyAudienceAge, titleHasAdultMinimum } from "../src/lib/south-bay/audienceAge.mjs";
import { applyVerifiedEventFacts, calabazasMandarinArtCopy, isKingLibraryExhibitDay, isUnverifiedOrigamiCutoff, isVerifiedExhibitReopening } from "../src/lib/south-bay/eventSourceFacts.mjs";
import { normalizeAbsoluteHttpUrl } from "../src/lib/south-bay/httpUrl.mjs";
import { isTitleOnlyDescription, polishReviewedEventCopy } from "../src/lib/south-bay/eventCopyEdits.mjs";
import { canonicalHistorySjUrl, historySjEndTime, historySjVisitDates, inferHistorySjCost, parseHistorySjDateRange, parseHistorySjLocation } from "./lib/history-sj.mjs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { createHash, createSign } from "crypto";
import {
  ARCHAEOLOGY_STUDENT_SHOWCASE,
  isLibraryPoetryReading,
  COVERED_LOCATION,
  LOCAL_DEPARTURE_TRIP,
  OUT_OF_AREA_LOCATION,
  namesUncoveredCaPostalCity,
  REGISTRATION_CLOSED,
  REGISTRATION_FULL,
  REGISTRATION_NONE,
  REGISTRATION_REQUIRED,
  VIRTUAL_EVENT_PATTERNS,
  VIRTUAL_WORD,
  declaredRegistrationAvailability,
  hasOutOfAreaDestination,
  needsBiblioWaitlistCheck,
  registrationFromBiblioCommons,
  registrationFromMeetup,
  requiresAdvanceRegistration,
  resolveRegistrationClosesBy,
  virtualFromSourceSignal,
} from "../src/lib/south-bay/eventFilters.mjs";
import { fuzzyDedupEvents } from "../src/lib/south-bay/eventFuzzyDedup.mjs";
import { SLUG_TO_CITY_TOKENS } from "./social/lib/content-rules.mjs";
import { loadEnvLocal } from "./lib/env.mjs";
import { fetchJson, fetchText, fetchWithRetry, UA } from "./lib/http.mjs";
import { readOfficialEventSnapshot, settleEventSource } from "./lib/official-event-snapshot.mjs";
import {
  closeExpiredMidpenRegistration,
  midpenPreserveCity,
  midpenTrailhead,
  recheckMidpenEvent,
  parseMidpenDetail,
  midpenVolunteerRegistration,
  parseMidpenListPage,
} from "./lib/midpen-events.mjs";
import { normalizeMidpenOccurrenceUrl } from "./lib/official-event-sources.mjs";
import { inboundPublisherCity } from "./lib/inbound-publisher-city.mjs";
import {
  parseDate,
  parseDatePT,
  isoDate,
  isoDateParts,
  recurringWeekdayDates,
  todayPT,
  displayDate,
  displayTime,
  displayEndTime,
} from "./lib/dates.mjs";
import { cleanDisplayCopy, cleanDisplayName } from "../src/lib/south-bay/displayText.mjs";
import { deduplicateEventSlots, deduplicateEventTitles, deduplicateEventUrls, deduplicateSaratogaTravelFinale, eventClockKey } from "./lib/event-url-dedup.mjs";
import { hasUnconfirmedStartTime, isEventExplicitlyInactive, isEventPublishable, isLosAltosStageCalendarUrl, isNonEventOffer } from "../src/lib/south-bay/eventOccurrence.mjs";
import {
  LOS_GATOS_MARKET_EXCLUDED_DATES,
  marketOccurrenceEvidence,
  MOUNTAIN_VIEW_MARKET_RELOCATIONS,
  SARATOGA_MARKET_EXCLUDED_DATES,
  SUNNYVALE_FARMERS_MARKET_LOCATION,
  UVFM_EXCLUDED_DATES,
  verifyMarketScheduleSource,
} from "../src/lib/south-bay/marketOccurrence.mjs";
import { findMontalvoPerformanceUrl, parseMontalvoOccurrencePage } from "../src/lib/south-bay/montalvoOccurrence.mjs";
import { MOAH_CALENDAR_URL, PUBLIC_SQUARESPACE_CALENDARS, fetchSquarespacePublicItems, moahBayLugOccurrences } from "./lib/squarespace-public-events.mjs";
import { CHRISTMAS_CRECHE_VISIT_URL, parseChristmasCrecheVisit } from "./lib/christmas-creche-events.mjs";
import { mergeLosGatosSummerConcerts } from "./lib/los-gatos-summer-concerts-2026.mjs";
import { mergePaloAltoStateOfTheCity } from "./lib/palo-alto-state-of-the-city-2026.mjs";
import { mergeCampbellOktoberfest } from "./lib/campbell-oktoberfest-2026.mjs";
import { CAMPBELL_RECREATION_EVENTS } from "./lib/campbell-recreation-events.mjs";
import { isVerifiedDecemberOccurrence, missingVerifiedDecemberEvents } from "./lib/verified-december-events-2026.mjs";
import { normalizeInboundEventPresentation } from "./lib/inbound-event-normalize.mjs";
import { applyVerifiedMeetupEventOverride } from "./lib/meetup-event-overrides.mjs";
import { rehomeScrapedEvent, resolveEventCity } from "./lib/event-city.mjs";
import { applyVerifiedSjsuEventOverride } from "./lib/sjsu-event-overrides.mjs";
import { BOARDWALK_2026_EVENTS } from "./lib/santa-cruz-picks-2026.mjs";
import {
  assertOfficialSourceResponse,
  extractAddressLocality,
  extractVboSession,
  isMontalvoPrivacyNotice,
  parseCivicPlusEventDetail,
  parseCivicPlusEventTimes,
  parseHappyHollowSchedules,
  JAZZ_ON_THE_PLAZZ_HOME,
  parseJazzOnThePlazzSeasonLinks,
  parseJazzOnThePlazzSchedule,
  parseMusicInParkSchedule,
  parseSvlgCalendar,
} from "./lib/official-event-sources.mjs";
import {
  DEFAULT_SNAPSHOT_MAX_AGE_HOURS,
  buildSourceHealth,
  carryForwardTransientCriticalSources,
  retainFailedOptionalSources,
  eventsForSourceResult,
  isTransientSourceError,
  sourceProblems,
  eventRegressionProblem,
  sourceRegressionProblems,
  strictRefreshInputHealth,
} from "./lib/event-source-health.mjs";
import {
  SAN_JOSE_THEATERS_LISTINGS_URL,
  SAN_JOSE_THEATER_ADDRESSES,
  listingDateRange,
  listingOverlapsWindow,
  listingSkipReason,
  listingUrl,
  parseTheaterEventPage,
  parseTheaterListings,
  resolveTheaterVenue,
  restoreWayvConcert,
  theaterCategoryFromSource,
  theaterListingMatcher,
  theaterPerformances,
  verifiedNewHopePerformance,
  applyValleyChristianChristmasProgram,
} from "./lib/san-jose-theaters-events.mjs";

/** Ticketmaster Discovery is bursty; honor Retry-After longer than the default. */
const TICKETMASTER_FETCH = Object.freeze({
  attempts: 5,
  baseDelayMs: 1_000,
  maxRetryDelayMs: 60_000,
});

const __dirname = dirname(fileURLToPath(import.meta.url));

loadEnvLocal();
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "upcoming-events.json");
const BLACKLIST_PATH = join(__dirname, "..", "src", "data", "south-bay", "social-blacklist.json");
const PLAYWRIGHT_EVENTS_PATH = join(__dirname, "..", "src", "data", "south-bay", "playwright-events.json");
const INBOUND_EVENTS_PATH = join(__dirname, "..", "src", "data", "south-bay", "inbound-events.json");
const TIME_BACKFILL_CACHE_PATH = join(__dirname, "..", "src", "data", "south-bay", "event-time-backfill-cache.json");
const STRICT_EVENT_REFRESH = process.env.SBT_STRICT_EVENT_REFRESH === "1";

function strictSnapshotMaxAgeHours() {
  const raw = String(process.env.SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS || "").trim();
  if (!raw) return DEFAULT_SNAPSHOT_MAX_AGE_HOURS;
  const hours = Number(raw);
  if (!Number.isFinite(hours) || hours <= 0) {
    throw new Error(`invalid SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS: ${raw}`);
  }
  return hours;
}

function readJsonFile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

// The calendar can refresh between weekend-pick runs. Apply the library's
// explicit cancellation to the cached pick only after the occurrence has
// dropped out of the published feed.
export function removeCancelledWeekendPicks(path, events, cancelledIds) {
  if (!cancelledIds.size) return 0;
  const weekend = readJsonFile(path);
  if (!Array.isArray(weekend?.picks)) return 0;
  const liveIds = new Set(events.map(event => event.id));
  const picks = weekend.picks.filter(pick => !cancelledIds.has(pick.id) || liveIds.has(pick.id));
  const removed = weekend.picks.length - picks.length;
  if (removed) writeJsonAtomic(path, { ...weekend, picks });
  return removed;
}

// Load dynamic blacklist from social review pipeline (venues, sources, titles)
let _blacklist;
function loadBlacklist() {
  if (_blacklist) return _blacklist;
  try {
    _blacklist = JSON.parse(readFileSync(BLACKLIST_PATH, "utf8"));
  } catch {
    _blacklist = { venues: [], sources: [], titles: [] };
  }
  return _blacklist;
}

function h(prefix, ...parts) {
  return `${prefix}-${createHash("sha1").update(parts.join("|")).digest("hex").substring(0, 16)}`;
}

// ── Event title blocklist — skip private/internal/irrelevant events ──────────
const TITLE_BLOCKLIST = [
  // SJSU's October 2026 flyer names individual 3:30/5:30 PM sessions;
  // this omnibus listing instead repeats daily at 8 AM with no venue.
  /^Campus Reading Program\s+[A-Za-z]+\s+Events!?$/i,
  // SCU's invitation-only employer coffee chat is not a public event.
  /\b(?:invite|invitation)[-\s]+only\b/i,
  /\bpractice\b/i,        // team practices
  /\brehearsal\b/i,       // rehearsals
  /\bboard meeting\b/i,   // internal board meetings
  /\bstaff meeting\b/i,   // internal staff meetings
  /\bcommittee meeting\b/i, // internal committee meetings
  /\bcommission\b.*\bmeeting\b/i, // city commission meetings (Planning, Arts, Science/Tech, etc.)
  /\bregular meeting\b/i, // generic "Regular Meeting" (council/commission/board)
  /\bspecial meeting\b/i, // generic "Special Meeting"
  /\bsubcommittee\b/i,    // internal subcommittees
  /\bstudy session\b/i,   // council study sessions
  /\btask\s+force\s+(?:monthly\s+)?meeting\b/i, // member-only working sessions (SVLG tax/workforce task forces)
  /\b(town|city)\s+council\b/i, // "Town Council Meeting", "City Council Budget Hearing", etc. — gov tab content
  /\bzoning\s+administrator\b/i, // land-use hearing/agenda content belongs in Gov, not Events
  /\b(?:mayor|vice mayor|councilmember)\b.*\boffice hours\b/i,
  /\bcommittee\s*$/i,     // titles ending in "Committee" (Development Review Committee, Historic Preservation Committee)
  /\bcommission\s*$/i,    // titles ending in "Commission" (Parks and Sustainability Commission, Civic Improvement Commission)
  /\bclosed\s*(for|—|–|-|:)/i, // closure notices ("Closed for", "Closed: Independence Day", etc.)
  /^[\w\s]*\bclosed\s*$/i, // bare "<venue> Closed" closures w/ no time-of-day signal — "Museum Closed", "Library Closed" (annual-holiday iCal entries with no actionable info). Partial-day notices like "Library Closed from 2pm" survive because the time keeps them from ending in "closed".
  /\bcancelled?\b/i,      // cancelled events
  /\bIndustry Insights with Alumni\b/i, // Stanford affiliates only
  /\bnetworking mixer\b/i, // internal student/professional mixers
  /\bimpact of ICE\b/i,    // political
  /\bTerminalFour\b/i,     // internal CMS staff training
  /\bTree Trackers\b/i,    // on-campus student activity
  /\bFidelity One on One\b/i, // internal HR appointments
  /\bPay Day\b/i,          // internal HR payroll notices
  /\bResearch Week Braintrust\b/i, // internal student workshop
  /\bFlash Sale Fridays\b/i, // Stanford gear hub — requires SUID card
  /\bSierra Nevada Concert Experience\b/i, // Ticketmaster VIP lounge package, not the show itself
  /\bCrossFit Games Lounge Day\s+\d+\b/i, // Ticketmaster lounge add-on, not the event itself
  // Calls for participation are recruitment forms, not events a reader can attend.
  // (e.g. "…Family Literacy Festival author participation" linked only to a Google Form.)
  /\b(?:author|artist|vendor|exhibitor|sponsor|performer|speaker)\s+(?:participation|applications?|sign[-\s]?ups?)\b/i,
  /\bcall\s+for\s+(?:authors|artists|vendors|entries|submissions|proposals|speakers|performers)\b/i,
  // Calendar-admin placeholders. SCU's Localist shipped an event titled
  // "Test" (…/event/511657-test, no description) on 2026-09-16 and it reached
  // the Santa Clara list as "Attend the Test event at Santa Clara University."
  /^\s*(?:test|testing|test\s+event|sample\s+event|placeholder|tbd|tba)\s*\d*\s*$/i,
];

function isBlockedEvent(title) {
  if (TITLE_BLOCKLIST.some((re) => re.test(title))) return true;
  // Dynamic title blocks from social review feedback
  const bl = loadBlacklist();
  if (bl.titles?.length) {
    const tLower = title.toLowerCase();
    if (bl.titles.some((t) => tLower.includes(t.toLowerCase()))) return true;
  }
  return false;
}


// Skip internal university admin events that aren't open to the general public
const INTERNAL_EVENT_PATTERNS = [
  /\bregistration\b/i,
  /\badd\s*[&\/]\s*drop\b/i,
  /\blast\s+day\s+to\s+add\s+a\s+class\b/i,
  /\bopens?\s+for\s+\w+\s+enrollment\b/i,
  /\bcourse\s+enrollment\b/i,
  /\baxess\b/i,
  /\broom\s+closed\b/i,
  /\bclosed\b.*\b(day|holiday|weekend)\b/i,
  /^closed\s*[-–]/i, // campus closed announcements like "Closed - Good Friday"
  /\bdeadline\b/i,
  /\bno\s+class(es)?\b/i,
  /\bfinals?\s+(week|exam)\b/i,
  /\bspring\s+break\b/i,
  /\bwinter\s+break\b/i,
  /\bfall\s+break\b/i,
  /\borientation\b/i,
  /\bcommencement\b/i,
  /\bconvocation\b/i,
  /\b(faculty|fac)\s+(meeting|senate|assembly)\b/i,
  /\bstaff\s+(meeting|development|recognition|affairs|senate)\b/i,
  // Faculty review / personnel admin software training (SCU Provost)
  /\bfac(?:ulty)?\s*180\b/i,
  /\binterfolio\b/i,
  // Graduate Business Career Services (SCU LSB) — career events for enrolled MBAs
  /\bgbcs\b/i,
  // Internal department scholarship/awards banquets — scholarship recipients only
  /\b(accounting|finance|marketing|management)\s+awards?\s+banquet\b/i,
  // Events explicitly limited to a university's staff / faculty / employees
  /\bfor\s+(scu|sjsu|stanford)\s+(staff|faculty|employees)\b/i,
  // HR open-enrollment events ("2026 Employee Benefits and Services Fair",
  // SJSU, 2026-09-17) — for the university's own employees, not the public.
  /\bemployee\s+benefits?\b/i,
  // Registrar calendar entries ("Open Enrollment Add Period"), which the
  // SCU feed files under /office-of-the-registrar/ rather than /registrar/.
  /\bopen\s+enrollment\b/i,
  /\badd\s+period\b/i,
  // Instructor-facing course-design training ("...home pages for your online
  // courses", "...easy for your students to navigate") — SJSU Localist keeps
  // re-emitting a 2021 "Creative Canvas Home Pages" workshop with current dates
  /\byour\s+(online\s+)?courses?\b/i,
  /\byour\s+students\b/i,
  /\bacademic\s+calendar\b/i,
  /\bconferral\s+of\s+degrees?\b/i,
  /\binstruction\s+begins?\b/i,
  /\binstruction\s+ends?\b/i,
  /\blast\s+day\s+of\s+instruction\b/i,
  /\breading\s+period\b/i,
  /\bgrades?\s+due\b/i,
  /\bquarter\s*:\s*(gsb|instruction|exams?|begins?|ends?)\b/i,
  /\b(spring|fall|winter|summer)\s+quarter\s*:/i,
  /\bquarter\s+planning\b/i,
  /\bopens?\s+for\s+enrollment\b/i,
  /\bgsb\s+instruction\b/i,
  /\bholiday\s+observance\b/i,
  /\buniversity\s+holiday\b/i,
  /\badministrative\s+and\s+academic\s+holiday\b/i,
  /\bacademic\s+and\s+administrative\s+holiday\b/i,
  /\badmin(istrative)?\s+holiday\b/i,
  /\bhousing\s+move[\s-]?in\b/i,
  /\bhousing\s+move[\s-]?out\b/i,
  /\bhousing\s+opens?\b/i,
  /\bresidential?\s+(check[\s-]?in|check[\s-]?out)\b/i,
  /\bdorm(itory)?\s+(open|close|move)\b/i,
  /\btuition\s+(due|payment|deadline)\b/i,
  // Medical research recruitment (not community events)
  /\bclinical\s+(research|study|trial)\b/i,
  /\bresearch\s+study\s+program\b/i,
  /\bparticipants?\s+needed\b/i,
  /\beligibility\s+criteria\b/i,
  /\b(MDD|ADHD|PTSD)\s+study\b/i,
  // HR / payroll / admin (internal university operations)
  /\bfinancial\s+counseling\b/i,
  /\bby\s+appointment\s+only\b/i,
  /\btimesheets?\b/i,
  /\bapprove\s+timesheets?\b/i,
  /\bpay\s+period\b/i,
  /\bpayroll\b/i,
  /\bpay\s+date\b/i,
  /\bw[\-\s]?2\b/i,
  /\bofficer\s+application\b/i,
  /\bapply\s+to\s+be\s+(an?\s+)?officer\b/i,
  /\bclub\s+(officer|exec|election)\b/i,
  /\bapplication\s+(closes?|deadline|due)\b/i,
  /\bvolunteer\s+(sign[\s-]?up|application)\b/i,
  /\bposition\s+(open|available|posting)\b/i,
  /\bjob\s+(fair|posting|application)\b/i,
  /\brecruiting\b/i,
  /\bopen\s+position\b/i,
  /\binternship\s+application\b/i,
  /\bscholarship\s+(application|nomination)\b/i,
  /\bnomination\s+application\b/i,
  /\bgrant\s+application\b/i,
  /\bfundraiser\b/i,
  /\bdonation\s+(drive|deadline)\b/i,
  /\bsurvey\b/i,
  /\bfeedback\s+(form|survey)\b/i,
  /\bcommencement\s+rehearsal\b/i,
  /\bpresidential\s+reception\b/i,
  /\balumni\s+reception\b/i,
  /\balumni\s+for\s+others\b/i,
  /\badmitted\s+students?\s+(day|reception|event)\b/i,
  /\bprocessing\s+deadline\b/i,
  /\badmission\s+(deadline|decision)\b/i,
  // Graduate program info sessions / recruitment webinars (not open public events)
  /\binfo(rmation)?\s+sessions?\b/i,
  /\binfo\s+sessions?\b/i,
  /\boffice\s+hours?\b/i,
  /\bwebinar\s+series\b/i,
  /\bprogram\s+webinar\b/i,
  /\badmissions?\s+webinar\b/i,
  /\bvirtual\s+information\b/i,
  /\bms\s+in\s+(is|cs|business|data|finance)\b/i,
  /\b(ms|mba|phd|master'?s?)\s+.{0,40}\s+(information\s+sessions?|info\s+sessions?|open\s+house)\b/i,
  /\bmba\s+(webinar|info|information)\b/i,
  /\blearn\s+more\s+about\s+the\s+(ms|mba|phd|master)\b/i,
  /\bgraduate\s+program\s+(info|webinar|session)\b/i,
  /\bspring\s+webinar\s+series\b/i,
  /\bfall\s+webinar\s+series\b/i,
  /\bsupport\s+office\s+hour\b/i,
  /\btech\s+support\s+hour\b/i,
  // Degree program advertising / school recruitment
  /\b(degree|program)\s+(open\s+house|info\s+night|interest\s+session)\b/i,
  /\bprospective\s+(student|applicant)\b/i,
  // Internal university committee / admin meetings (acronym + "Meeting")
  /^[A-Z]{2,5}\s+Meeting$/,
  /\b(faculty|staff|senate|curriculum|advisory|steering|executive)\s+(committee|council|board)\s+meeting\b/i,
  /\bcommittee\s+meeting\b/i,
  /\btown\s+hall\s+meeting\b/i,
  /\bboard\s+of\s+trustees\b/i,
  /\bdepartment\s+meeting\b/i,
  /\bfaculty\s+meeting\b/i,
  /\bstaff\s+meeting\b/i,
  // Ticketmaster resale / secondary market listings
  /^BuyBack:/i,
  /^Resale:/i,
  /\bVIP\s+Package\b/i,
  /\bMeet\s*[&+]\s*Greet\b/i,
  /\bFloor\s+Package\b/i,
  // SCU course-based / enrolled-student-only events
  /^IN-PERSON ONLY:/i,
  /^ONLINE ONLY:/i,
  /^HYBRID:/i,
  /^OSHER\s+ONLINE/i,
  // Virtual / online / livestream / webinar patterns are sourced from the
  // SHARED filter module (src/lib/south-bay/eventFilters.mjs) so plan-day.ts
  // uses the exact same patterns at runtime.
  ...VIRTUAL_EVENT_PATTERNS,
  /\bcourse\s+lecture\b/i,
  /\bclass\s+session\b/i,
  /\bclasses\s+begin\b/i,
  /\bclasses\s+end\b/i,
  /\breading\s+room\s+open\b/i,
  /\bstudy\s+abroad\s+advising\b/i,
  /\badvising\s+hours?\b/i,
  /\bnoon\s+mass\b/i,
  /\bsacrament\s+of\b/i,
  /\bpalm\s+sunday\b/i,
  /\bresume\s+(refresh|workshop|review)\b/i,
  /\bcoffee\s+chat\s+with\b/i,
  /\bvirtual\s+coffee\s+chat\b/i,
  /\btenure\s*[&+]\s*promotion\b/i,
  /\bsearch\s+training\b/i,
  /\brecruitment\s+training\b/i,
  /\b(plan\s+your\s+(2l|3l|1l))\b/i,
  /^Week\s+\d+$/i,
  /^Program\s+Start$/i,
  /^(Classes?|Quarter|Semester)\s+(Begin|Start|End)\b/i,
  /\bfarm\s+stand\b/i,
  /\btabling\b/i,
  /\bintro\s+to\s+(wave|hpc|canvas|banner)\b/i,
  /\bgetting\s+started\s+with\b/i,
  /\blabor\s+(management|relations)\s+meeting\b/i,
  /\bcareer\s+fair\s+ready\b/i,
  /\bget\s+career\s+fair\b/i,
  /\bwcag\b/i,
  /\baccessibility\s+compliance\b/i,
  /\bcreating\s+accessible\b/i,
  /\bworkday\s+(financials?|training|procurement|hr)\b/i,
  /\bpeer\s+advisor\s+hours?\b/i,
  /\bcoffee\s+and\s+donuts?\b/i,
  /\bdonuts?\s+and\s+coffee\b/i,
  /\bcommunity\s+liturgy\b/i,
  /\bnoon\s+day\s+zen\b/i,
  /\bcareer\s+advice\s+support\b/i,
  /\b(drop[\s-]?in\s+)?lsb\s+career\b/i,
  /\bglean\s+team\b/i,
  /\bmaking\s+meaning\s+with\s+scu\b/i,
  /\bweekday\s+liturgy\b/i,
  /\bevening\s+zen\b/i,
  /\bexamen\b/i,
  // Campus religious services (SCU-specific, not public community events)
  /^\d+(am|pm)\s+mass$/i,
  /\bstudent\s+mass\b/i,
  /\bprayer\s+service\b/i,
  /\b11th\s+hour\s+(prayer|calling)\b/i,
  // Collaboration/classroom tool training (not public events)
  /\bgrackle\b/i,
  /\blucidspark\b/i,
  /\blucidchart\b/i,
  /\biclicker\b/i,
  /\bpoll\s+everywhere\b/i,
  // SCU's LiveWhale calendar CMS — internal staff training for posting events
  // to the University Calendar, not a public event itself
  /\blivewhale\b/i,
  // SCU Wave HPC cluster training — research-computing workshops gated to
  // enrolled students/faculty with cluster access
  /\bwave\s+hpc\b/i,
  /\bpodcasting\s+with\s+ai\b/i,
  /\bpopular\s+tips\s+and\s+tricks\b/i,
  /\bget\s+your\s+students\s+to\b/i,
  /\bhybrid\s+meetings\s+and\s+classes\b/i,
  /\bpolling\s+for\s+student\s+engagement\b/i,
  /\bcanvas\s+(overview|training|session|workshop)\b/i,
  /\bdigital\s+whiteboards?\b/i,
  /\badobe\s+acrobat\b.*\btips?\b/i,
  // Career services workshops (enrolled students / internal)
  /\b(negotiat\w+)\s+(workshop|confidence|salary)\b/i,
  /\bnetworking\s+(workshop|success|power)\b/i,
  /\binterview\s+workshop\b/i,
  /\bmaster\s+(your\s+)?(job|internship|connection)\b/i,
  /\bunlock\s+the\s+power\s+of\s+connections\b/i,
  /\bfrom\s+awkward\s+to\s+awesome\b/i,
  /\bcraft(ing)?\s+cover\s+letters?\b/i,
  /\bcover\s+letter\s+workshop\b/i,
  /\bjob\s+(search|fair|internship)\s+workshop\b/i,
  /\binternship\s+search\s+workshop\b/i,
  /\bace\s+your\s+(next\s+)?interview\b/i,
  /\bnetworking\s+success\b/i,
  // Academic writing / research workshops (internal university)
  // SCU's organizer record explicitly lists Faculty as this workshop's audience.
  /\bnew\s+faculty\s+research\s+lifecycle\s+workshop\b/i,
  /\brevising\s+for\s+clarity\b/i,
  /\bscientific\s+abstracts?\b/i,
  /\bnavigating\s+literature\s+reviews?\b/i,
  /\bgraduate\s+writer\b/i,
  /\bcommon\s+grammar\s+and\s+punctuation\b/i,
  /\btransitions\s+for\s+coherence\b/i,
  /\bsearching\s+for\s+research\s+articles?\b/i,
  /\bnavigating\s+(literature|ai\s+resources)\b/i,
  // Student wellness / counseling workshops (internal)
  /\btest\s+anxiety\b/i,
  /\bglobal\s+connections:/i,
  /\bacademic\s+stress\b/i,
  /\bhealthy\s+boundaries\b/i,
  /\bovercoming\s+the\s+fear\s+of\b/i,
  /\btime\s+management\b.*\bworkshop\b/i,
  // Immigration / visa services (enrolled students only)
  /\bpost[\s-]?(completion\s+)?opt\b/i,
  /\bopt\s+(workshop|application|packet|prep)\b/i,
  /\bI-765\b/i,
  // Internal admin / recognition events
  /\bbudget\s+town\s+hall\b/i,
  /\bofficial\s+syllabus\s+workshop\b/i,
  /\bchat\s+with\s+the\s+(chair|dean|provost|president)\b/i,
  /\bdonuts?\s+with\s+the\s+(dean|chair|provost)\b/i,
  /\bhonoring\s+faculty\s+and\s+staff\b/i,
  /\badmitted\s+(spartans?|students?)\s+day\b/i,
  /\bfinance\s+what'?s?\s+up\b/i,
  /\bspring\s+budget\b/i,
  /\bchhs\b.*\bjournal\s+club\b/i,
  // Academic administrative deadlines (not resident-facing)
  /^last\s+day\s+to\s+(petition|submit|remove|add|drop|withdraw|file|declare|change|elect)\b/i,
  /\bpetition\s+for\s+degrees?\s+to\s+be\s+conferred\b/i,
  /\bremove\s+(winter|spring|summer|fall)\s+\d{4}\s+incompletes?\b/i,
  /\bp\/np\s+grading\b/i,
  /\bgrading\s+option\b/i,
  /\bpeer\s+advising\s+session\b/i,
  /\bapplication\s+workshop\b/i,
  // Catch "Mandatory Peer Advising", "Mandatory Group Advising",
  // "Mandatory Academic Advising", etc. — internal academic admin
  /\bmandatory\s+(\w+\s+){0,2}advising\b/i,
  // Catch "Annual mandatory academic advising period" and similar
  // multi-week registration windows that aren't single events
  /\bacademic\s+advising\s+period\b/i,
  /\b(annual\s+)?(mandatory\s+)?advising\s+period\b/i,
  // Stanford listing of department drop-in advising hours — same admin
  // category as SJSU/SCU's STUDENT_ONLY_TITLE filter, but Stanford intake
  // doesn't run that gate, so we add it here too
  /\bdrop[-\s]?in\s+advising\b/i,
  /\bstudent\s+recognition\s+program\b/i,
  /\brecognition\s+(ceremony|reception|program)\b/i,
  // Internal volunteer appreciation events (e.g. SCU Osher "Volunteer
  // Luncheon Reception", SJSU "Annual Volunteer Luncheon"). Public-facing
  // volunteer events use different framing — "Volunteer Day", "Cleanup",
  // "Orientation". A "Volunteer Luncheon" is almost always an internal
  // appreciation event for existing volunteers.
  /\bvolunteer\s+luncheon\b/i,
  /\bdean'?s\s+(reception|address|brunch)\b/i,
  /\bclub\s+sport\s+practice\b/i,
  /\bclass\s+meeting\s+for\s+/i,
  // Private class visits (faculty-arranged, not public)
  /\bclass\s+visit\b/i,
  /^Visit:\s+.*\bHigh School\b/i,
  // Internal seminar series / recurring workshop codes (not public events)
  /\bBRICS\s+Session\b/i,
  /^[A-Z]{3,5}\s+Session$/,
  // Ticketmaster merchandise / add-ons (not events)
  /\bsouvenir\s+ticket\b/i,
  /\bcommemorative\s+(magnet|pin|coin|lanyard)\b/i,
  // Cancelled events (anywhere in title, not just start)
  /\bcancell?ed\b/i,
  // Web page navigation elements accidentally scraped (not events)
  /^skip\s+to\s+(main\s+)?content$/i,
  /^back\s+to\s+top$/i,
  /^(main\s+)?navigation$/i,
  /^breadcrumb/i,
  /^close\s+(menu|modal|dialog)$/i,
  /^(view|see)\s+all\s+events?$/i,
  /^load\s+more$/i,
  /^show\s+more$/i,
  /^read\s+more$/i,
  /^(next|previous)\s+page$/i,
];

// Detect away games: "[School] at [Away Opponent/Location]"
// Home game format: "[Opponent] at [School]" — school name is LAST
// Away game format: "[School] at [Opponent]" — school name is FIRST
const UNI_HOME_NAMES = [
  "san jose state", "sjsu",
  "santa clara", "santa clara university", "scu",
  "stanford",
];
function isAwayGame(title) {
  const t = title.toLowerCase();
  // If any of our school names appear before " at " → away game
  for (const name of UNI_HOME_NAMES) {
    const idx = t.indexOf(name);
    if (idx === -1) continue;
    const afterSchool = t.slice(idx + name.length).trimStart();
    if (afterSchool.startsWith("at ")) return true;
  }
  return false;
}

const CANCELLED_PATTERN = /\bcancell?ed\b/i;
// Cancellation phrases that appear in description/blurb but not the title.
// Examples seen: Ticketmaster shoves "Unfortunately, the Event Organizer has
// had to cancel your event…" into `info`/`pleaseNote`; library scrapers
// sometimes write "this event has been cancelled" in the body. Keep this
// list tight — we're matching language, not the bare word "cancel" (a
// "Cancel Culture Book Club" should stay).
const CANCELLED_BODY_PATTERNS = [
  // CHM publishes this notice ahead of an otherwise unchanged date and title.
  /^\s*postponed\s+due\s+to\s+illness\b/i,
  /\bevent (?:has been|is|was) cancell?ed\b/i,
  /\bhas had to cancel (?:your |the |this )?event\b/i,
  /\bthis (?:show|performance) (?:has been|is) cancell?ed\b/i,
  /\bcancell?ed[;.]\s+refunds? (?:will be|are being)\s+issued\b/i,
  // Library notice-style cancellations (SCCL Knit Alongs, 2026-08-07):
  // "Cupertino Knit Alongs Cancelled August 7…" / "There will be no Knit Alongs On Friday…"
  /\bcancell?ed\s+(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d)/i,
  /\bthere will be no\b.{0,80}\b(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d)/i,
];

function looksCancelled(description, blurb) {
  if (isEventExplicitlyInactive({ description, blurb })) return true;
  const text = [description, blurb].filter(Boolean).join(" ");
  if (!text) return false;
  return CANCELLED_BODY_PATTERNS.some((p) => p.test(text));
}

// Ticketmaster's `pleaseNote` field is venue policy boilerplate (bag rules,
// prohibited items, clear-bag requirements), not event-specific info. When
// `info` is empty the mapper falls through to `pleaseNote` and the resulting
// "description" is a security blurb like "Attention! - SAP Center enforces a
// restricted bag policy for all events…", which then poisons the Sonnet blurb
// resolver's input and surfaces in search hits. Detect and drop.
const VENUE_POLICY_PATTERNS = [
  /\b(?:restricted |clear[- ])?bag\s+(?:policy|rule|check|size|requirement)/i,
  /\bbags?\s+(?:larger than|must be|are\s+(?:not\s+)?(?:permitted|allowed))/i,
  /\b(?:prohibited|allowed)\s+items?\b/i,
  /\b(?:weapons?|firearms?|outside\s+food|coolers?)\s+(?:are\s+)?(?:strictly\s+)?prohibit/i,
  /\benforces?\s+a\s+(?:restricted|strict)/i,
  /\bmetal\s+detect/i,
  // SJ Improv-style "DO NOT POST PHOTOS / DO NOT USE PHONES / DO NOT PURCHASE
  // TICKETS FROM..." comedy-venue rule text gets shoved into Ticketmaster's
  // `info` field. Truncate cuts at the first newline and produces a useless
  // "DO NOT…" description. The opening "DO NOT" is itself a reliable signal —
  // a real event blurb wouldn't lead with it.
  /^\s*(?:please\s+)?do\s+not\b/i,
  /\byondr\s+pouch/i,
];

function looksLikeVenuePolicy(text) {
  if (!text) return false;
  // Strip leading "Please Note:" / "Attention!" markers before scoring — they
  // wrap the actual policy text but don't carry signal themselves.
  const stripped = text.replace(/^\s*(?:please note[:\-]?\s*|attention[!:\-]?\s*)+/gi, "").trim();
  if (!stripped) return true;
  return VENUE_POLICY_PATTERNS.some((p) => p.test(stripped));
}

// Some venue pages inline the ticketing vendor's JavaScript snippet inside the
// same block the scraper reads as the description. Mexican Heritage Plaza's
// "Chile, Mole, Pozole" listing shipped with Eventbrite's checkout-widget code
// as its entire description — and because an earlier camel-split pass spaces
// out the identifiers ("window. EB Widgets. Create Widget({"), none of the
// prose-oriented filters above see anything wrong with it. Code is never
// partially useful as event copy, so any hit clears the whole field and the
// ingest-time blurb takes over on the card.
const EMBED_CODE_PATTERNS = [
  // Identifiers survive camel-splitting as "window. EB Widgets", "console. Log",
  // "document. Get Element By Id" — allow an optional space after each dot.
  /\b(?:window|document|console)\.\s*[A-Za-z]/,
  /\bfunction\s*(?:\([^)]*\))?\s*\{/i,
  /\b(?:var|let|const)\s+[A-Za-z_$][\w$]*\s*=/,
  /\bEB\s?Widgets\b/i,
  /\b(?:widget|iframe\s?Container|event)\s?Id\s*:\s*['"]/i,
  /<\/?(?:script|iframe|div|span|style)\b/i,
  /\bhttps?:\/\/\S+\.js\b/i,
];

function looksLikeEmbedCode(text) {
  if (!text) return false;
  return EMBED_CODE_PATTERNS.some((p) => p.test(text));
}

const VIRTUAL_PATTERNS = [
  VIRTUAL_WORD,
  /\bvia zoom\b/i,
  /\bon zoom\b/i,
  /\bzoom link\b/i,
  /\bonline only\b/i,
  /\bwebinar\b/i,
  /\blive[-\s]?stream\b/i,
];

function isVirtualEvent(title, description, venue) {
  const fields = [title, description, venue].filter(Boolean).join(' ');
  return VIRTUAL_PATTERNS.some(p => p.test(fields));
}

// Events that aren't a good fit regardless of source
const GLOBAL_EXCLUSIONS = [
  /\balcoholics\s+anonymous\b/i,
  /\b(?:AA|NA|Al-Anon)\s+meeting\b/i,
];

// SJSU / SCU / Stanford sometimes co-sponsor events held in another country
// (e.g. an AI symposium at Eötvös Loránd University in Budapest). The local
// university's events feed surfaces them, but they're not attendable from the
// South Bay. Drop when title/venue/description name a clearly foreign host.
const OFF_REGION_PATTERNS = [
  /\b(eötvös|loránd)\b/i,
  /\b(tsinghua|peking)\s+university\b/i,
  // Use full university names so "Cambridge Avenue" / "Oxford Street" don't
  // false-positive against actual local addresses
  /\b(oxford|cambridge|sorbonne)\s+university\b/i,
  /\buniversity\s+of\s+(oxford|cambridge|tokyo|kyoto|hong\s+kong|melbourne|sydney|toronto|british\s+columbia)\b/i,
  /\bin\s+(budapest|hungary|tokyo|kyoto|paris|france|berlin|germany|london|england|madrid|spain|rome|italy|singapore|seoul|beijing|shanghai|mumbai|delhi)\b/i,
  // SCU regional alumni chapters host travel-day events at home stadiums in
  // their own city (e.g. Chicagoland Broncos → Wrigley Field). The SCU events
  // feed surfaces them with venue="Santa Clara University" — drop by chapter.
  /\b(chicagoland|nyc|d\.?c\.?|seattle|portland|denver|boston|austin|dallas|houston|phoenix|atlanta|miami)\s+broncos\b/i,
  // Iconic out-of-region venues — safe to drop on any university feed since
  // there's no local namesake (Wrigley Field is uniquely Chicago, Chase Center
  // is uniquely SF — SJSU's "Night at the Valkyries" event showed up here even
  // though the game is at Chase Center with a Spark Social SF pre-event).
  /\bwrigley\s+field\b/i,
  /\bchase\s+center\b/i,
  /\bspark\s+social\s+sf\b/i,
];

function isOffRegionUniversityEvent(title, description, venue) {
  const fields = [title, description, venue].filter(Boolean).join(' ');
  return OFF_REGION_PATTERNS.some(p => p.test(fields));
}

function isPublicEvent(title, source, description, venue) {
  // Title blocklist — applies to ALL sources (not just university feeds)
  if (isBlockedEvent(title)) return false;
  // The copy-edit policy excludes dissertation defenses unless advertised as
  // public lectures. Public audience tags alone do not establish editorial fit.
  if (/\bdissertation defense\b/i.test(title || "")
    && !/\bpublic lecture\b/i.test([title, description].filter(Boolean).join(" "))) return false;
  // Always filter cancelled events regardless of source
  if (CANCELLED_PATTERN.test(title)) return false;
  // Cancellations announced in the body — the title still says "Zakir Khan
  // Live" but the description says "Unfortunately, the Event Organizer has
  // had to cancel your event…". Catch those before they reach a reader.
  if (looksCancelled(description, null)) return false;
  // Filter virtual/online-only events
  if (isVirtualEvent(title, description, venue)) return false;
  // Global exclusions — not a fit for a local news site
  if (GLOBAL_EXCLUSIONS.some(p => p.test(title))) return false;
  // Dynamic blacklist from social review feedback
  const bl = loadBlacklist();
  if (venue && bl.venues?.length) {
    const vLower = venue.toLowerCase();
    if (bl.venues.some((v) => vLower.includes(v.toLowerCase()))) return false;
  }
  if (source && bl.sources?.length) {
    const sLower = source.toLowerCase();
    if (bl.sources.some((s) => sLower.includes(s.toLowerCase()))) return false;
  }
  const uniSources = ["Santa Clara University", "SJSU Events", "Stanford Events"];
  if (uniSources.includes(source)) {
    for (const pat of INTERNAL_EVENT_PATTERNS) {
      if (pat.test(title)) return false;
    }
    // Stanford-internal access requirements (SUID card / SUNet ID) — Stanford-only
    if (source === "Stanford Events") {
      // Stanford CME identifies Surgery M&M as a HIPAA-restricted,
      // Department of Surgery-only activity. Its sparse Localist row omits
      // that boundary. Keep public medical lectures eligible.
      // https://stanford.cloud-cme.com/course/courseoverview?EID=57525&P=0
      // Evidence: docs/qa/2026-11-08-0207z-fact-check.md.
      if (/^Surgery M&M$/i.test(title || "")) return false;
      // Transportation's registration form accepts only Stanford faculty,
      // students and university staff. The calendar excerpt omits that gate.
      // https://events.stanford.edu/event/how-to-bike-in-winter
      // https://cvent.me/0vwY2e
      if (title === "How to Bike in Winter" && /\bLane History Corner\b/i.test(venue || "")) return false;
      if (description && (/\bSUID\b/i.test(description) || /\bSUNet\s*ID\b/i.test(description))) return false;
      // Vaden Student Health Center is Stanford CAPS / student health — every
      // event there is enrolled-student-only by design (counseling drop-ins,
      // mental health support groups, etc). Catches "Anxiety Toolbox", "Living
      // with OCD", "Rooted! Black Graduate Student Support Group" and similar.
      if (venue && /\bvaden\b/i.test(venue)) return false;
      // Stanford CAPS-style support groups frequently route through other
      // venues but are explicit in description: "for [demographic] students",
      // "MHT clinicians" (Mental Health & Treatment), "Counseling and
      // Psychological Services". These are Stanford-only by program design.
      if (description) {
        if (/\bMHT\s+clinicians?\b/i.test(description)) return false;
        if (/\bcounseling\s+(?:and|&)\s+psychological\s+services\b/i.test(description)) return false;
        if (/\bsupport\s+group\s+for\s+(?:black|asian|latin[oax]+|hispanic|queer|lgbtq\+?|trans|first[\s-]?gen(?:eration)?|undocumented|graduate|undergraduate|medical|stanford|international)[\s-]?(?:identified\s+)?(?:stanford\s+)?(?:graduate\s+|undergraduate\s+|medical\s+)?students?\b/i.test(description)) return false;
        if (/\bgroup\s+for\s+(?:stanford\s+)?(?:graduate\s+|undergraduate\s+|medical\s+)?students?\s+who\s+(?:live|are|identify|experience|have)\b/i.test(description)) return false;
      }
    }
    // SCU internal-staff addresses — "Colleagues, join us …" / "Dear colleagues,
    // please …" open the description when the event is a staff/faculty briefing
    // (e.g. HSI Advisory group strategic-recommendations meetings on the SCU
    // calendar). Public events don't address readers as "colleagues" in their
    // opening line. Title alone doesn't carry the signal — the existing SCU
    // patterns above only test against title.
    if (source === "Santa Clara University") {
      if (/^\s*(?:dear\s+)?colleagues[,!]?\s+(?:join|please|kindly)\b/i.test(description || "")) return false;
      // The 9:30 PM study session requires campus access after the public library hours.
      // https://www.scu.edu/library/policies/use/
      if (/^Cocoa and Cram with ASG$/i.test(title) && /\bLearning Commons\b/i.test(venue || "")) return false;
      // The venue's own site locates Shadowbrook in Capitola.
      // https://shadowbrook-capitola.com/
      if (/^(?:The )?Shadowbrook(?: Restaurant)?$/i.test(venue || "")) return false;
    }
    // Filter away athletic events — games played outside the South Bay
    if (isAwayGame(title)) return false;
    // Filter co-sponsored international events (e.g. SJSU listing a symposium
    // in Budapest) — venue/description fields catch these even when the title
    // looks normal
    if (isOffRegionUniversityEvent(title, description, venue)) return false;
  }
  return true;
}

// Strip calendar-artifact date prefixes like "Apr 1, 2026: " or "March 28: "
// Also decodes HTML entities that may survive title extraction
// Known recurring scraper typos — keyed by the bad string, value is the fix.
// Add entries here when a source consistently sends bad data.
const TITLE_FIXES = {
  "Tnt Traysikel": "TNT Traysikel",
  // SJPL's recurring resume-review heading carries this spelling on refresh.
  "Interview Prepration": "Interview Preparation",
  "Hazlo tu mismo": "Hazlo tú mismo",
  "Asistencia Tecnología": "Asistencia tecnológica",
  "Tech Help-Trợ Giúp": "Tech Help - Trợ Giúp",
  "Drop in Tech Help": "Drop-in Tech Help",
  "Environmental Humanties Project": "Environmental Humanities Project",
  "Fun Runa": "Fun Run",
  // Source copy that otherwise regresses on each library/Meetup refresh.
  "Tech Help/ Asistencia": "Tech Help / Asistencia",
  "Asistencia tecnologica": "Asistencia tecnológica",
  "Dinner-Los Altos": "Dinner - Los Altos",
  '"Share a Meal With one in need "': '"Share a Meal With one in need"',
  "Fine Dining&Conversation": "Fine Dining & Conversation",
  "For New memebers Fine Dining": "For New Members: Fine Dining",
  "classes&social dancing": "classes & social dancing",
  "Party -San Jose- Free": "Party - San Jose - Free",
  "Agentic AI doesnt have an Intelligence problem, it has a Governance problem!":
    "Agentic AI doesn't have an intelligence problem; it has a governance problem!",
  "Almaden Quicksilver (Webb Canyon) with Country Inn.":
    "Almaden Quicksilver (Webb Canyon) with Country Inn",
  "RPG Meet UP": "RPG Meet Up",
  "ST. Ulphia's Dead": "St. Ulphia's Dead",
  "Green Exercise Walk/Hike": "Green Exercise Walk / Hike",
  "Korean Indigenous Futures: The Art of Kim Bong-Jun: - K":
    "Korean Indigenous Futures: The Art of Kim Bong-Jun",
  // These source-copy errors have reappeared after earlier manual corrections.
  "Victim to Common Scams": "Victim of Common Scams",
  "2000's Night": "2000s Night",
  // See PROPER_NOUN_FIXES below — misspellings that also appear in blurbs are
  // corrected in both places, so a card's title and its description agree.
  "Pop Up Art Event": "Pop Up Art Gallery",
  "San Benito Co. Line": "San Benito County Line",
  // These match AFTER the all-caps regex runs (NITE→Nite, JOSE→Jose via 4+ regex, but HIP/HOP/IN/SAN survive)
  "HIP HOP NITE": "Hip Hop Nite",   // pre-regex fallback
  "HIP HOP Nite": "Hip Hop Nite",   // post-regex: NITE→Nite but HIP/HOP (3-letter) survive
  " IN SAN JOSE": " in San Jose",   // pre-regex fallback
  " IN SAN Jose": " in San Jose",   // post-regex: JOSE→Jose but IN/SAN (2-3 letter) survive
  " IN SAN JOSE,": " in San Jose,",
  " IN SAN Jose,": " in San Jose,",
  // Local brand names with embedded Mixed Case
  "Sjmade": "SJMade",
  "Sjma ": "SJMA ",
  "Macla ": "MACLA ",
  "Sjda ": "SJDA ",
  "Svlg ": "SVLG ",
  // SVLG names its member working groups "CoE" (Center of Excellence); the RSS
  // feed title-cases it to "Coe". Keyed narrowly on the series wording — a bare
  // "Coe" must never be touched, or Henry W. Coe State Park events break.
  " Coe Q": " CoE Q",
  " Coe Meeting": " CoE Meeting",
  "Sjz ": "SJZ ",
  "Hsas Big Band": "HSAS Big Band", // San Jose Jazz High School All Stars
  "Bayfc": "Bay FC",
  "Crossfit": "CrossFit",  // Ticketmaster's CrossFit Games event titles arrive title-cased
  "Rock EN ": "Rock en ",
  "Latinaje EN ": "Latinaje en ",
  // Source-side title-cased acronyms (regex won't catch — input wasn't ALL-CAPS)
  "Mlis Open House": "MLIS Open House",
  "Msidt Open House": "MSIDT Open House",
  "Premier Emba Event": "Premier EMBA Event",
  " Pacl ": " PACL ",
  " Pacl,": " PACL,",
  "Pacl Book": "PACL Book",
  "Sjdt ": "SJDT ",
  "Srea Company Tour": "SREA Company Tour", // Spartan Real Estate Association
  "Lgpns ": "LGPNS ",
  "Fopal": "FOPAL",     // Friends of Palo Alto Library — biblio API title-cases it
  "Aanhpi": "AANHPI",   // Asian American/Native Hawaiian/Pacific Islander
  "Xfyd ": "XFYD ",     // XFYD chess club — all-caps brand name on flyers
  "Grpc's": "GRPC's",   // Guadalupe River Park Conservancy — Google Cal title-cases it
  " Uv ": " UV ",       // ultraviolet resin classes — library feeds/old data title-case the acronym
  "Ac/Dc": "AC/DC",     // City Newsletter sentence-cases the band name ("Ac/Dc concert")
  "Cert Academy": "CERT Academy",
  "Su Wellness Fair": "SU Wellness Fair", // Stanford Events title-cases its "SU" (Stanford University) prefix  // Community Emergency Response Team — city calendars title-case it
  // Source titles can arrive already title-cased; preserve the published
  // initials and repair these recurring spelling/flattening errors as well.
  "Bff Matchmaking": "BFF Matchmaking",
  "Cbpa Artist": "CBPA Artist",
  "Pclg Christmas Tea": "PCLG Christmas Tea",
  "Artist Cricle": "Artist Circle",
  "Archivos, Guerra Fria Y Revolucion": "Archivos, Guerra Fría y Revolución",
  "Apoyo para jovenes escritores": "Apoyo para jóvenes escritores",
  "ELL / ELL Conversation Club": "ELL Conversation Club",
  "Beginners/Inglés": "Beginners / Inglés",
  // UC campus names arrive title-cased from university athletics + UC Master
  // Gardener program listings ("Uc Davis", "Uc Master Gardeners").
  "Uc Master Gardener": "UC Master Gardener",
  "Uc Davis": "UC Davis",
  "Uc Berkeley": "UC Berkeley",
  "Uc Santa Cruz": "UC Santa Cruz",
  "Uc Santa Barbara": "UC Santa Barbara",
  "Uc Irvine": "UC Irvine",
  "Uc San Diego": "UC San Diego",
  "Uc Riverside": "UC Riverside",
  "Uc Merced": "UC Merced",
  // Performer/brand acronyms styled ALL-CAPS in the act's own marketing — the
  // 2+ regex downcases them once the rest of the title tips into mixed case,
  // and they're too generic (ONE, RJ, DSP, EXE) to safely add to KEEP_UPPER.
  // Targeting the specific brand string keeps the fix narrow.
  "Ampers&One": "Ampers&ONE",          // K-pop boy group Ampers&ONE
  "Rockstar Dsp": "Rockstar DSP",      // composer Devi Sri Prasad, billed as DSP
  "Densetsu.Exe": "Densetsu.EXE",      // anime idol group Densetsu.EXE
  "Lori & Rj": "Lori & RJ",            // Magical Bridge performers Lori & RJ
  // "US" the pronoun vs. "US" the country abbreviation: KEEP_UPPER preserves
  // "US" so country uses ("In US") stay capitalized, but a few source titles
  // capitalize the pronoun ("Makes US"). Override the specific pronoun cases.
  "Makes US": "Makes Us",
  // SJSU's SREA company-tour heading misspells the field; the same source's
  // description correctly identifies it as commercial appraisal.
  "Commerical Appraisal": "Commercial Appraisal",
  // Recurring library labels mix grade numbers with ordinal suffixes and
  // omit compound punctuation. Keep the supplied grades, ages, and wording.
  "Grades K-6th": "Grades K-6",
  "Grades K-5th": "Grades K-5",
  "Grades K-8th": "Grades K-8",
  "12-36 Month Olds": "12-36-Month-Olds",
  "Witches Cauldron Slime": "Witches' Cauldron Slime",
  "Curator Led Talk": "Curator-Led Talk",
  "Grade 4 - 8": "Grades 4-8",
  "Homework Help for K-6 Grade": "Homework Help for Grades K-6",
  "Self Portraits": "Self-Portraits",
  "Hands Only CPR": "Hands-Only CPR",
  // Space prose alternatives without rewriting acronym pairs (CPR/AED,
  // CI/CD), URLs, or an artwork's supplied Dark/Night title.
  "Mandarin/English": "Mandarin / English",
  "Craft/Múa": "Craft / Múa",
  "Baby/Toddler": "Baby / Toddler",
  "Beginners/Improvers": "Beginners / Improvers",
  "Knitting/Crocheting/Tatting/Bobbin Lace": "Knitting / Crocheting / Tatting / Bobbin Lace",
  "Halloween/Fall": "Halloween / Fall",
  "Global/Spiritual": "Global / Spiritual",
  "Human/Agent": "Human / Agent",
};

// Misspelled proper nouns that a source repeats in BOTH the title and the blurb.
// Correcting only the title leaves a card whose heading and description spell the
// same person's name differently, so these run over description text as well.
const PROPER_NOUN_FIXES = {
  // Kepler's opening sentence has a typo; its speaker biography names Tergar.
  "Tengar founder Yongey Mingyur Rinpoche": "Tergar founder Yongey Mingyur Rinpoche",
  // Keep already-cached spellings consistent with these first-party names.
  "Flascc": "FLASCC",
  "Px Floro": "PX Floro",
  Onewe: "ONEWE", // https://www.leopresents.com/tm-attraction/onewe/
  "Dlcl Department": "DLCL Department",
  // Stanford's CBPA event heading misplaces the accent; its own body and
  // IDA staff page agree on Sánchez. https://ida.stanford.edu/about-us/
  "Benjamin Lundberg Torres Sanchéz": "Benjamin Lundberg Torres Sánchez",
  // A library computer-basics description splits the city's own name.
  "S an José": "San José",
  // Books Inc's heading says IIZE; its guest bio and the translator's own
  // https://www.ilzeduarteliterarytranslator.com/blank-1 use Ilze Duarte.
  "Iize Duarte": "Ilze Duarte",
  // Meetup misspells the orchestra; its own paphil.org season page uses this name.
  "Palo Alto Philarmonic": "Palo Alto Philharmonic",
  // SCCL's Milpitas book-group listings spell the Newbery medalist's name two
  // different ways across the same book's two sessions; "Barba" is correct.
  "Donna Barbra Higuera": "Donna Barba Higuera",
  // SJSU's Localist listing misspells the scholarship in its event heading
  // (the body text of the same listing gets it right, and so does the program).
  // The typo is baked into the source record, so every refresh re-imports it —
  // four "Fullbright Program" dates shipped, one into the San Jose briefing,
  // on 2026-08-28.
  Fullbright: "Fulbright",
  // SJSU's Localist listing is literally "Rasberry Pi Setup workshop" (its own
  // body copy spells Raspberry correctly); shipped into the San José briefing
  // on 2026-09-17.
  "Rasberry Pi": "Raspberry Pi",
  // A Meetup plein-air group titles its Saratoga outing "Villa Montavlo"
  // (venue field on the same listing: Villa Montalvo). Same day.
  Montavlo: "Montalvo",
  // SJSU's Localist listing for the Chochenyo Ohlone talk misspells both its
  // heading ("Langauge") and the hosting program ("Native Ameican") — the URL
  // slug carries the same typo, so every refresh re-imports it (2026-09-21).
  "Ohlone Langauge": "Ohlone Language",
  "Native Ameican": "Native American",
  // SCCL's citizenship-prep listings title-case the agency acronym in both the
  // heading area and body ("128 Uscis civics questions") — 2026-10-05.
  Uscis: "USCIS",
  "Swana Heritage Month": "SWANA Heritage Month",
  // Cupertino Library names its open studio series "Create CU".
  // https://sccl.bibliocommons.com/events/6b00e89832ce6d08d54c761a
  "Create Cu:": "Create CU:",
  // The author's own cookbook page uses DeSpain and credits Gordon Ramsay.
  // LibCal title-cases her surname; prose polishing also splits DeSpain.
  // https://www.pyetsplate.com/cookbook
  "Pyet Despain": "Pyet DeSpain",
  "Pyet De Spain": "Pyet DeSpain",
  "Gordon Ramsey": "Gordon Ramsay",
  // MVCPA and the San Francisco Brass Band credit this composer's surname
  // without a space; the prose camel-case splitter otherwise breaks it.
  // https://tickets.mvcpa.com/eventperformances.asp?evt=797
  "Anthony Di Lorenzo": "Anthony DiLorenzo",
  // Palo Alto's Pageturners reading list drops the author's given-name hyphen.
  // https://us.macmillan.com/books/9781250897930/theworldsisee/
  "Fei Fei Li": "Fei-Fei Li",
  // Preserve the chapter acronym already supplied in the drawing meetup's venue.
  "Sketching Together Aia Silicon Valley Chapter": "Sketching Together AIA Silicon Valley Chapter",
};

// These source-published initials name organizations, programs, tools and performers;
// they are not shouted prose. Share them across all three casing passes so
// a refresh cannot undo verified title/body spellings. Preserve uppercase
// source tokens only: ordinary words and names such as "Ros" stay untouched.
// Evidence: docs/qa/2026-10-17-1407-fact-check.md.
const SOURCE_EVENT_ACRONYMS = [
  // Keep degree names through shared title/prose cleanup, which runs after
  // the SJSU adapter and before its dated finish/access facts are matched.
  "MLIS", "MSIDT", "EMBA",
  // Military Officers Association of America; county's Veterans Day notice.
  "MOAA",
  // Public broadcaster named in Palo Alto City Library's screening copy.
  "KQED",
  // Santa Clara County's disaster relief network. https://cadresv.org/about/
  "CADRE",
  // Palo Alto City Library's Southwest Asian and North African Heritage Month.
  // https://paloalto.bibliocommons.com/v2/events/6a3313053e640a440019dd8b
  "SWANA",
  // November 2026 first-party listings: SCU's language conference, Improv's
  // performer and Stanford's Division of Literatures, Cultures, and Languages.
  "FLASCC", "PX", "DLCL",
  // Campus Craze's performer, as named in Stanford's November 3 newsletter.
  "ADHDJ",
  // Stanford Human-Centered Artificial Intelligence's published seminar initials.
  // Preserve source casing without respelling mixed-case names such as "Hai".
  "HAI",
  // New Century Chamber Orchestra and Stanford's pediatric IBD center.
  // Preserve their published initials in titles and both prose casing passes.
  // Evidence: docs/qa/2026-11-01-2107z-fact-check.md.
  "NCCO", "IBD",
  // Mountain View Center for the Performing Arts.
  "MVCPA",
  // Initials in the published BFF Matchmaking, CBPA Artist Circle and
  // PCLG Christmas Tea titles. Shared guards keep body copy consistent.
  "BFF", "CBPA", "PCLG",
  // Los Gatos-Saratoga chapter, as published in SCCLD program credits.
  // https://sccl.bibliocommons.com/events/6a3d7eee0e851028002d3169
  "AAUW",
  // KCAT Public Media, the Los Gatos station that live-streams the Children's
  // Holiday Parade. https://lgsrecreation.org/holidayparade/
  "KCAT",
  // Stanford's Entrepreneurial Thought Leaders speaker series.
  "ETL",
  // Korean Peninsula Energy Development Organization, as published in
  // Stanford's Korea's Nuclear Odyssey title (October 29, 2026).
  "KEDO",
  // American Educational Research Association, as published in Stanford's
  // Maisha Winn article title. Preserve AERA without changing the Aera brand.
  "AERA",
  // Stanford's sleep/circadian community series publishes these initials.
  // https://events.stanford.edu/event/cscs-community-series-parsing-perplexion-studying-the-role-of-sleep-dysfunction-in-postoperative-delirium-with-miles-berger-md-phd
  "CSCS",
  // Stanford Graduate School of Business; preserve its source-published
  // initials in the October 28 public online panel and in body copy.
  // https://events.stanford.edu/event/GSB-Alumni-Innovating-for-American-Safety-Net
  "GSB",
  // Plant & Soul California's organizer record publishes PASCA, not Pasca.
  // https://www.meetup.com/pasca-volunteers/events/317111867/
  "PASCA",
  // Source-published names: STEM Madness at Saratoga High, its MSET robotics
  // hosts, and San Jose Youth Symphony. Preserve these in titles and prose.
  "SMASH", "MSET", "SJYS",
  "CERT", "CLA", "LWV", "ACM", "CI", "CD", "ROS", "WGSS", "JS", "TTRPG",
  // University source headings: Energy Science & Engineering, SCU's ISA
  // seminar, the ST Lee Lecture, and Long Island University's team initials.
  // Evidence: docs/qa/2026-10-17-2007-fact-check.md.
  "ESE", "ISA", "ST", "LIU",
  // SJSU's volleyball calendar supplies the University of Texas at El Paso's
  // opponent initials; preserve them in both titles and source prose.
  "UTEP",
  // SJSU's November 2 basketball page names its opponent UTSA. Preserve
  // those source initials in titles and prose rather than publishing Utsa.
  // https://events.sjsu.edu/event/mens-basketball-san-jose-state-vs-utsa
  "UTSA",
  // Stanford's Rethinking European Development and Security seminar series.
  // Preserve its published REDS initials in titles and descriptions.
  "REDS",
  // Stanford's Department of African and African American Studies, and
  // Caitlin Burke's published law degree. Preserve the source's initials.
  // Evidence: docs/qa/2026-10-18-0507-fact-check.md.
  "DAAAS", "JD",
  // Attendance copy and source-published museum/theatre/venue initials. Use
  // the same protection in titles and both description casing passes.
  "RSVP", "MOAH", "SBMT", "BJ",
  // Buddhist Community at Stanford, as styled on its own meditation listing:
  // https://events.stanford.edu/event/bcas-weekly-meditation
  "BCAS",
  // Foothills Amateur Radio Society and radio-frequency topics. Preserve
  // the organizer's source spelling (docs/qa/2026-10-19-0907-fact-check.md).
  "FARS", "RF",
  // Preserve initials already supplied by the OCD-awareness, Silicon Valley
  // and West Valley Community Services listings; do not upcase ordinary words.
  "OCD", "SV", "WVCS",
  // Ilia Delio's religious-order initials, as published by Stanford and
  // Villanova. Source-supplied uppercase only; do not capitalize ordinary words.
  "OSF",
  // Santa Clara City's newsletter names the county's Trusted Response Urgent
  // Support Team as TRUST. Keep its initials distinct from the ordinary word.
  "TRUST",
  "CNBC", "MSNBC", "AIA", "COVID",
  // Reviewed library/Stanford copy: interview framework, East San Jose,
  // social-work credential, and Center for Medieval and Early Modern Studies.
  // Preserve uppercase source forms across titles and both prose passes.
  "STAR", "SJ", "LCSW", "CMEMS",
  // Stanford's Mathematics Research Center and diabetes-education credential.
  // Preserve the source's uppercase spelling; do not upcase arbitrary names.
  "MRC", "CDCES",
  // Reviewed tech/library listings name AI, SWOT analysis and autonomous
  // vehicle types. Protect the same source tokens in titles and both prose
  // passes so a refresh cannot undo the reviewed uppercase spellings.
  "AI", "XR", "SWOT", "UAV", "USV", "UUV",
  // Stanford Medicine's published liver-disease initialism, in seminar titles
  // and descriptions. Preserve uppercase source tokens without guessing case.
  "MASLD",
  // Mountain View's Peter Fletcher biography names Atlanta's radio station.
  // Preserve the source's uppercase spelling: https://www.wabe.org/about/.
  "WABE",
  // Organizer-supplied AI Night titles name AWS alongside Anthropic and Temporal.
  "AWS",
  // Stanford's Structured Liberal Education program publishes "SLE Salon".
  "SLE",
  // The library uses these initials for the AMC 8 math test and JMM Dance Co.
  // https://sjpl.bibliocommons.com/v2/events/6b219c426c2ff6003a1544d8
  // https://sjpl.bibliocommons.com/v2/events/6b34124889c5d52f8363fd40
  "AMC", "JMM",
  // Role-playing game meetups supply these uppercase genre initials.
  "RPG",
];

// Roman numerals in wars, sequels and personal names are not shouted words.
// Require canonical numeral order rather than accepting any IVXLCDM run.
function isRomanEventNumeral(word) {
  return /^(?=[IVXLCDM]+$)M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/.test(word);
}

function fixProperNouns(text) {
  let t = String(text ?? "");
  for (const [bad, fix] of Object.entries(PROPER_NOUN_FIXES)) t = t.replaceAll(bad, fix);
  // Preserve verified names after the prose camel-case splitter and title's
  // acronym casing pass. Capitalized forms only; ordinary "one in math" and
  // "math works" prose must stay unchanged. BISH is scoped to its group name.
  // https://oneinmath.com/
  // https://www.sanjose.org/theaters/events/nier-orchestra-concert-12026-yorha
  // https://www.meetup.com/bishbash/events/316756941/
  // https://www.sjpl.org/blogs/post/celebrating-10-years-of-teenhq-where-it-all-began/
  t = t.replace(/\bOne ?[Ii]n ?Math\b/g, "OneInMath");
  // The math challenge names its organizer CuriousMindLab. https://curiousmindlab.org/
  t = t.replace(/\bCurious ?Mind ?Lab\b/g, "CuriousMindLab");
  t = t.replace(/\bNie ?R\b/g, "NieR");
  t = t.replace(/\bYo ?RHa\b/g, "YoRHa");
  t = t.replace(/\bMath(?: ?Works|works)\b/g, "MathWorks");
  t = t.replace(/\bTeen ?H[Qq]\b/g, "TeenHQ");
  t = t.replace(/\bBish(?= Bash\b)/g, "BISH");
  // Stanford's course schedule and speaker bio agree. The calendar heading
  // misspells Volokh, and acronym cleanup turns the STEER program into a verb.
  // https://humsci.stanford.edu/events/democracy-and-disagreement-overview
  // https://events.stanford.edu/event/stanford-energy-seminar-jan042027
  t = t.replace(/\bEugene Voloch\b/g, "Eugene Volokh");
  t = t.replace(/\b(Nicholas Siemons, |Stanford )Steer\b/g, "$1STEER");
  // Stanford's calendar names the CPMH seminar series and PROMPT BOLUS Trial.
  t = t.replace(/\bcpmh(?= seminar\b)/gi, "CPMH");
  t = t.replace(/\bprompt bolus(?= trial\b)/gi, "PROMPT BOLUS");
  // The prose splitter separates MacLean's surname; restore only this author.
  // https://www.penguinrandomhouse.com/books/768403/these-summer-storms-by-sarah-maclean/
  t = t.replace(/\bSarah Mac ?Lean\b/g, "Sarah MacLean");
  // Correct the library's character-name typo without changing other names.
  // https://www.wallaceandgromit.com/
  t = t.replace(/\bWallace (and|&) Gromet\b/g, "Wallace $1 Gromit");
  // SJPL's video-call app list pluralizes the product; keep ordinary verbs.
  // https://workspace.google.com/products/meet/
  t = t.replace(/\b(Zoom,\s*FaceTime,\s*)Google Meets\b/g, "$1Google Meet");
  // SJPL's AI-rulebooks event names OpenAI's Model Spec. The prose splitter
  // separates OpenAI at n/A; restore the source spelling after that pass.
  // https://sjpl.bibliocommons.com/events/6ab4117c101eb7003f3262d9
  t = t.replace(/\bOpen ?AI\b/g, "OpenAI");
  // The youth robotics program is a proper name; ordinary "first" prose
  // should still use the normal casing rules.
  t = t.replace(/\bFirst Robotics Competition\b/g, "FIRST Robotics Competition");
  // SJPL splits LEGO with inline <strong> markup; library HTML cleanup
  // preserves that boundary as a space. Palo Alto's robotics workshop names
  // the Scratch programming platform in its title but lowercases the body.
  // Keep these repairs narrow so ordinary leg/scratch prose stays intact.
  // https://sjpl.bibliocommons.com/events/6a8e20c04cb69d003e2363e5
  // https://paloalto.bibliocommons.com/events/6ad963ab96ec3a003adc21d9
  t = t.replace(/\bLEG O\b/g, "LEGO");
  t = t.replace(/\bscratch(?= coding\b)/g, "Scratch");
  // SCCL inserts empty inline markup inside Día; HTML cleanup adds a space.
  // Restore only the holiday name from this occurrence's source description.
  // https://sccl.bibliocommons.com/v2/events/6abf0b7a11bbf300684abd55
  t = t.replace(/\bDí a de los Muertos\b/g, "Día de los Muertos");
  return t;
}

function cleanTitle(title) {
  if (!title) return title;
  let t = title
    // Decode HTML entities
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&\w+;/g, "")
    // Strip trademark/copyright/service-mark symbols. They render as visual
    // noise on cards and badges; the underlying entities are still legally
    // recognizable without the glyph.
    .replace(/[®©™℠℗]/g, "")
    // Strip emoji and pictographic decoration. Meetup/community feeds wrap
    // titles in sparkles, hiking boots, wizards, etc. ("✨ TLAB Relaunch ✨",
    // "💚Easy Walk🥾Hike…") — same visual-noise rationale as the ®™ strip above.
    // Replace with a space (not "") so emoji used as word separators don't fuse
    // neighbors ("Walk🥾Hike" → "Walk Hike"); the \s{2,} collapse + trim below
    // tidy the result. Covers regional indicators, the main pictograph blocks,
    // misc symbols + dingbats (incl. ✨ U+2728), variation selectors, ZWJ, and
    // skin-tone modifiers.
    .replace(
      /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu,
      " ",
    )
    // Straighten curly quotes — match polishDescription so titles and bodies
    // share normalization. Smart-quote forms render fine in some fonts but
    // break copy-paste, search, and our typography defaults.
    .replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"')
    // Library feeds occasionally expose an internal ordinal prefix with an
    // underscore ("2nd_Mandarin Stories and Songs"). Underscores are never
    // intentional display punctuation in event titles; treat them as spaces.
    .replace(/_/g, " ")
    // Strip stray space before terminal punctuation ("Bookmarks ,", "Title !").
    // Includes colon ("Friday Fun : DIY" → "Friday Fun:") — appears in SJPL and
    // Palo Alto Library titles ("Online Author Talk : Nir Eyal").
    .replace(/\s+([,.;:!?])/g, "$1")
    // Insert a missing space AFTER a colon between two letters
    // ("Challenger:A True Story" → "Challenger: A True Story"). Library and
    // Ticketmaster titles occasionally drop the space in "Main Title:Subtitle".
    // Letter-only on both sides so clock times (1:00), ratios, and URLs (://)
    // stay untouched. Runs after the space-before-colon strip so a stray
    // " : " collapses cleanly to ": ".
    .replace(/([A-Za-z]):([A-Za-z])/g, "$1: $2")
    .replace(/\s{2,}/g, " ")
    // Expand concert-billing "w/" shorthand to "with". Ticketmaster lineup
    // titles like "Dana Carvey w/ David Spade" or "Kaleo w/ Dawes" arrive as
    // raw scraper output; requiring a trailing space means "w/o" (without)
    // and URL fragments stay untouched.
    .replace(/\bw\/\s+/gi, "with ")
    // Strip BiblioCommons "External Event:" prefix (Palo Alto Library tags
    // events organized by outside groups — venue + source already convey
    // that, the prefix is just visible noise in display titles).
    .replace(/^External Event:\s*/i, "")
    // Strip wrapping double-quotes when the entire title is quoted (Ticketmaster
    // sometimes emits show titles as `"The Hayley Williams Show"`). Only fires
    // when the quotes are paired with no internal quotes, so titles with an
    // internal quoted phrase like `Kiki Yeung "Sweet and Sour Chicks"` keep
    // their inner quotes.
    .replace(/^"([^"]+)"$/, "$1")
    // Strip BiblioCommons asterisk-wrapped format markers like "*In Person*",
    // "*Virtual*", "*Online*" (San Jose Public Library prefixes some titles
    // with these — format is shown elsewhere via venue/url).
    .replace(/^\*[^*]{1,20}\*\s*/, "")
    // Strip a lone leading asterisk left over from a source's own footnote or
    // highlight marker ("*KCAT's - Oktoberfest" on the Los Gatos civic
    // calendar). The paired-marker rule above needs a closing star, so a single
    // one survives it and renders as stray punctuation at the front of the card.
    .replace(/^\*+\s*(?=[A-Za-z0-9])/, "")
    // Strip a trailing "(Old)" / "(Copy)" / "(Duplicate)" record marker. These
    // are the source CMS's own bookkeeping on a superseded listing — Montalvo's
    // ticketing system shipped "Member Reception (Old)" — and never belong in a
    // public event name.
    .replace(/\s*\((?:old|copy|duplicate|do\s+not\s+use)\)\s*$/i, "")
    // Strip calendar-artifact date prefixes
    .replace(
      /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?\s*:\s*/i,
      "",
    )
    // Normalize possessive 'S → 's after a word. Sources that title-case
    // every word ("Vera Wong'S Unsolicited Advice") leave the possessive S
    // capitalized. Run before the case-balancing rules so they see the fixed
    // form ("Wong's" reads as mixed-case, not as a 1-letter all-caps run).
    .replace(/(\w)'S\b/g, "$1's")
    // Recover the "Let's" contraction when feeds drop the apostrophe. A
    // capitalized standalone "Lets" token in an event title is effectively
    // always the contraction ("Lets eat", "Lets Talk", "Lets Dance") — the
    // verb sense ("the pass lets you in") only appears lowercase mid-sentence,
    // which a Title-cased event name doesn't produce. Case-sensitive so all-caps
    // brand styling ("LETS") and substrings ("Outlets", "Tablets") stay intact.
    // Recurring manual copy-edit in the title data — handle it upstream.
    .replace(/\bLets\b/g, "Let's")
    .replace(/\bAlbertos Night Club\b/g, "Alberto's Night Club")
    .replace(/\bSing-a-long\b/g, "Sing-along")
    // Strip a bare trailing price. Meetup organizers append the ticket price to
    // the event name ("UX Wizards Talk: with Josh Gold, Staff Product Designer
    // @LinkedIn $12"), which reads as part of the title on a card. Price belongs
    // in `cost`. Anchored to the very end and to a bare amount, so titles where
    // the figure is the subject ("How to Save Your First $10,000", "The $5
    // Dinner Challenge") keep it.
    .replace(/\s+\$\d+(?:\.\d{2})?$/, "")
    // Repair a support-act connector that swallowed a billing line. Mountain
    // Winery's listing page joins the headliner to a second line with " with ",
    // which is right for an opener ("X with Y") and wrong when the second line
    // is the tour's own description — "Peter Hook & The Light with Performing
    // 'Get Ready' live and in full…". A gerund/participle after "with" is never
    // an act name, so promote it to a dash the way the venue's own billing
    // reads.
    .replace(/\s+with\s+(?=(?:Performing|Featuring|Presenting|Celebrating|Playing)\b)/gi, " — ")
    // Strip a dangling separator left where a scraper concatenated the title
    // with a field that turned out to be empty — Meetup ("Bolly EDM Dance
    // Night |") and East West Bookshop ("… Sound Experience |") both ship
    // these. Repeats collapse in one pass. Dashes need leading whitespace so
    // hyphenated words are untouched, and "+" is excluded outright because an
    // age or grade range legitimately ends on it ("… for Grades 6+", "21+").
    .replace(/(?:\s*[|\/&,;:]|\s+[-–—])+\s*$/, "")
    .trim();
  // Downcase ALL-CAPS words that aren't known acronyms. Titles that are
  // mostly mixed-case (lowerRatio ≥ 0.5) get the aggressive 2+ letter rule:
  // this catches stylized fillers ("KID Cudi" → "Kid Cudi", "ALL Things" →
  // "All Things", "THE Tainted CUP" → "The Tainted Cup", "IN Stanford" →
  // "In Stanford"). Titles that are mostly all-caps (BLACKPINK-style brand
  // marks) fall back to the 4+ rule so two-letter brand fragments stay intact.
  const KEEP_UPPER = new Set([
    ...SOURCE_EVENT_ACRONYMS,
    "ICYMI", "LGBTQ", "LGBTQIA", "BIPOC", "STEAM", "LEGO",
    // 4-letter acronyms to preserve
    "SJSU", "SJPL", "SJPD", "SJFD", "FIFA", "UEFA", "ESPN", "STEM", "AAPI", "ACLU",
    "NASA", "IEEE", "YMCA", "YWCA", "ROTC", "FEMA", "NOAA", "WWII", "UCLA",
    // SJSU's International Student & Scholar Services office — its Localist
    // feed titles ("ISSS Campus Tours") were rendering as "Isss".
    "ISSS",
    "SREA", // SJSU's Spartan Real Estate Association; restored earlier at ingest
    "FOPAL", "AANHPI", "PAUSD", "SJUSD", "FUHSD", "MVWSD", "CUSD", "BVAL", "SCVAL",
    // Japanese American Citizens League — appears as "SJ JACL" in JAMsj titles.
    // 4-letter so it survives the conservative pass, but the second 2+ pass
    // downcases it once the surrounding title tips into mixed case.
    "JACL",
    // Local youth-program brand names that arrive ALL-CAPS from BiblioCommons
    "XFYD",
    // SJPL publishes its Halloween crafts partner as AACI YTI; preserve the
    // organization's initials instead of turning them into apparent names.
    "AACI", "YTI",
    // Library/program acronyms that arrive ALL-CAPS in source titles but the
    // 2+ regex would downcase ("TLAB Relaunch" → "Tlab Relaunch", "(HICAP)"
    // → "(Hicap)"). TLAB = Teen Library Advisory Board (Palo Alto Library);
    // HICAP = Health Insurance Counseling & Advocacy Program (CA state).
    "TLAB", "HICAP",
    // South Bay venues / institutions. SVCF = Silicon Valley Community
    // Foundation — title-cased to "Svcf" by the 2+ pass without coverage.
    "SJMA", "MACLA", "SVLG", "SJDA", "SCCC", "MOFAD", "SVCF", "KCAT",
    // Local arts/civic organizations and league/artist initialisms currently
    // present in source titles.
    "BAGI", "CHCP", "PWHL", "ABBA",
    // Published school, nonprofit, sponsor, university, and artist initials.
    "SUSD", "CSA", "CEFCU", "USF", "JT",
    "USPS", "USPTO", "USDA", "UCSF", "UCSC", "UCSD", "UCSB",
    // South Bay org/agency acronyms
    "SJMADE", "SCCFD", "SCVMC", "PACL", "SJDT", "LGPNS",
    // Los Gatos-Monte Sereno Police Department. The Town of Los Gatos
    // newsletter titles its programs "LGMSPD Community Police Academy";
    // without coverage the 4+ pass rendered that as "Lgmspd" on the card.
    "LGMSPD",
    // South Bay venue/program/sponsor acronyms that arrive ALL-CAPS but get
    // downcased by the 2+ pass once the surrounding title tips mixed-case
    // ("ASML Next Gen Stage…" → "Asml", "TSRP: Henna Designs" → "Tsrp",
    // "RJJT Presents Moana Jr." → "Rjjt"). ASML = the lithography company
    // sponsoring SJMA's SJ Jazz stage; TSRP = Teen Summer Reading Program
    // (SCC Library); RJJT = Roberta Jones Junior Theatre (City of Santa Clara).
    // Recurring manual copy-edit in the title data — handled upstream here.
    "ASML", "TSRP", "RJJT",
    // More South Bay venue/org/program acronyms that arrive ALL-CAPS from
    // source feeds but the 2+/4+ pass downcases once the title tips mixed-case:
    //   NUMU = New Museum Los Gatos ("Still Life Drawing at NUMU")
    //   CMT  = Children's Musical Theater San Jose ("Legally Blonde – CMT Mainstage")
    //   ACGA = Assoc. of Clay & Glass Artists of CA ("ACGA Clay & Glass Festival")
    //   SBDC = Small Business Development Center ("Silicon Valley SBDC x Emumba")
    //   BMR  = Below Market Rate (spelled out in title: "Below Market Rate (BMR)…")
    //   CRC  = Collegiate Recovery Community (spelled out in title)
    //   ASL  = American Sign Language ("The Sound of Music - ASL Performance")
    //   UX / UXR = design/research terms ("UX Wizards UX, Product + UXR … Mixer")
    "NUMU", "CMT", "ACGA", "SBDC", "BMR", "CRC", "ASL", "UX", "UXR",
    // Stanford Localist initialisms that shipped title-cased on 2026-09-14:
    // NSO/NGSO = New (Graduate) Student Orientation ("Nso-Transfer Tour…",
    // "Ngso Green Library Tour…"), SSIR = Stanford Social Innovation Review
    // ("An Ssir Author Conversation"), CME = continuing medical education
    // ("Pediatric Grand Rounds (Cme)").
    "NSO", "NGSO", "SSIR", "CME",
    // Contemplation by Design — Stanford's summit titles use "CBD 2026".
    // Keep the source acronym so refreshes preserve the verified program name.
    "CBD",
    // 2–3 letter acronyms that legitimately appear in event titles. Anything
    // NOT in this list gets title-cased when the surrounding title is mostly
    // mixed-case (which is how we catch stylized fillers like THE/ALL/KID).
    "AI", "AR", "VR", "UV", "EV", "PM", "AM", "DJ", "TV", "PC", "IT", "HR", "PR", "ER",
    "SF", "SJ", "LA", "CA", "SC", "US", "UK", "FC", "RB",
    "ICA", "SCC", "ID", "ACL",
    "GK", "II", "TK", "JR", "SR", "VS",
    "BBQ", "BYOB", "CEO", "CFO", "CTO", "CPR", "AED", "API", "DIY", "ELL", "ESL", "EVC",
    "HPC",
    "FAR", "FBI", "GED", "ICU", "IRS", "LED", "MLB", "MLS", "NBA", "NFL", "NHL",
    "NCAA", "PAC", "POV", "PSA", "SAG", "SAT", "SAP", "SBN", "SCU", "SIG", "SJZ",
    "SMT", "SUV", "TBA", "TBD", "USA", "USB", "VPN", "VHS", "FAQ", "JFK", "MLK", "CCC",
    "FDA", "CDC", "ICE", "TSA", "EPA", "DOJ", "DUI", "PTA", "PTO", "HOA", "VFW",
    "BTS", "WWE", "AEW", "UFC", "MMA", "EDM", "RNB", "HIP", "HIF", "NPR", "PBS",
    "AARP", "NAACP", "NAMI", "SCORE",
    // Federally-recognized institutional designations + Jesuit institution
    // abbreviations that surface in SCU calendar titles. Without these the 2+
    // rule downcases "(HSI) Initiative" → "(Hsi)" and "JST-SCU Lay Sending"
    // → "Jst-SCU". HSI = Hispanic-Serving Institution (ED.gov designation);
    // JST = Jesuit School of Theology (the merged SCU theology program is
    // styled JST-SCU on SCU's calendar).
    "HSI", "JST",
    // Art on the Grounds — Montalvo Arts Center's outdoor-installation program.
    // Its JSON-LD titles arrive as "AOG Marcus Fest: …" and the 2+ rule downcased
    // the prefix to "Aog".
    "AOG",
    // All India Movement for Seva, the charity that presents an annual concert
    // at Campbell's Heritage Theatre. Its listing reads "AIM for Seva presents
    // Raman Bhaje…", and the mostly-mixed-case title tripped the 2+ rule into
    // "Aim for Seva". Preserving it never upcases anything: a title that says
    // "aim" or "Aim" is left alone, only a source shouting "AIM" is kept.
    "AIM",
    // Sports leagues / clubs the existing list missed. Sources name-drop these
    // in mixed-case titles where the 2+ rule downcases them — e.g. "San Jose
    // Earthquakes vs LAFC - Prime Time" from the City Newsletter became "vs
    // Lafc". CSU is 3-letter so only at risk under the 2+ rule, but the same
    // family of bug (Bay FC CSU Night vs. an alumni mailer with more body copy)
    // can flip it.
    "LAFC", "NWSL", "WNBA", "PGA", "LPGA", "CSU",
    // College-program abbreviations that appear as opponents in Stanford / SCU
    // schedule listings. The mostly-lowercase City Newsletter titles ("Stanford
    // football vs. NC State") trip the 2+ rule, and a downcased "Nc State"
    // reads as a misspelling of the school. SMU/TCU/BYU/LSU/UNC/UCF/VCU are the
    // same shape and travel with the same feeds.
    "NC", "UNC", "SMU", "TCU", "BYU", "LSU", "UCF", "VCU", "USC", "UCLA",
    // Loyola Marymount — SCU's WCC schedule feed bills them as "vs LMU" and the
    // 2+ rule shipped "vs Lmu" on 2026-09-15. WVC = West Valley College (its
    // Democracy Institute events arrive "WVC Democracy Institute: …" from the
    // City of Saratoga calendar and shipped as "Wvc"). SFMOMA is the museum's
    // own styling — the Sunnyvale senior-trip listing "Day Trip to SFMOMA"
    // shipped as "Sfmoma". ASME-SCVS = American Society of Mechanical
    // Engineers, Santa Clara Valley Section; its Meetup happy-hour titles
    // hyphenate the two runs so each needs its own entry.
    "LMU", "WVC", "SFMOMA", "ASME", "SCVS",
    // Medical / academic acronyms that legitimately appear in titles. Without
    // these the 2+ rule lowercases "AIDS" → "Aids" and "MFA" → "Mfa".
    "AIDS", "HIV", "PTSD", "ADHD", "MFA", "BFA", "MBA",
    // Medical credentials that show up after presenter names ("Sandra Karol,
    // MS, RDMS, RVT") in description copy — and would, if any title carried
    // them, get downcased the same way.
    "RDMS", "RVT", "CNM",
    // Society for Human Resource Management — SJSU's continuing-ed prep course
    // for the SHRM-CP and SHRM-SCP certifications arrives as "SHRM Test Prep
    // Course Informational Session" from Localist and gets downcased to "Shrm
    // Test Prep…" by the 4+ pass. SHRM is the standard sector-wide acronym for
    // the certification body; preserving it.
    "SHRM",
    // Web-tech acronyms that BiblioCommons computer-help listings and Stanford/
    // SJSU CS course descriptions name-drop in titles ("HTML Code Bootcamp",
    // "Intro to CSS / JSON / PDF Workflow"). 4 letters survives the 4+ pass
    // only with KEEP_UPPER coverage.
    "HTML", "JSON",
    // Deep Cuts Book Club — Kepler's brands its 2026 series "DCBC Comes of Age"
    // in the event title; the venue uses DCBC as its own program abbreviation
    // in the poster filename and elsewhere on keplers.org. 4 letters, downcased
    // by the 4+ pass without coverage.
    "DCBC",
    // Band name on the Mountain Winery bill ("UB40 with CRSB"). Support-act
    // acronyms have no distinguishing shape, so they need explicit coverage the
    // way the digit-glued guard below handles UB40 structurally.
    "CRSB",
    // Palo Alto's Junior Museum & Zoo brands itself JMZ, and the city library
    // uses that form in its own listings ("Meet a JMZ Animal Ambassador!").
    // United Nations Association Film Festival likewise runs as UNAFF on the
    // Rinconada Library screening titles it supplies. Both were shipping as
    // "Jmz" / "Unaff" — a downcased acronym reads as a misspelled proper noun.
    "JMZ", "UNAFF",
    // Stanford Medicine listings: "MRI: Clinical Updates and Practical
    // Physics" (a radiology CME course) and "PD Bootcamp" (professional
    // development), plus the post-nominal in "…Cangello, MD". Two-letter runs
    // only reach the 2+ pass on an already mixed-case title, which is exactly
    // the shape these arrive in.
    "MRI", "PD", "MD",
    // Shipped title-cased on 2026-09-16: SASCC = Saratoga Area Senior
    // Coordinating Council ("SASCC Senior Fraud Prevention Seminar", City of
    // Saratoga calendar); Stanford Localist units WCC = Women's Community
    // Center ("WCC x NSO Welcome and Open House"), OMAC = Office for Military-
    // Affiliated Communities ("OMAC Kickback Social"), SDRC ("SDRC Friday
    // Seminar").
    "SASCC", "WCC", "OMAC", "SDRC",
    "IDA", // Stanford's Institute for Diversity in the Arts, not a person's name
    "ECI", // SJSU's Early Childhood Institute speaker series
    "TNT", // TNT Traysikel, the artist collective named in Stanford's exhibition
  ]);
  {
    const letters = t.replace(/[^A-Za-z]/g, "");
    const lowerCount = letters ? letters.replace(/[^a-z]/g, "").length : 0;
    const lowerRatio = letters.length ? lowerCount / letters.length : 0;
    // Use Unicode-aware lookarounds so a run like "MAN" inside "MANÁ" doesn't
    // get partial-matched and rewritten — \b in JS regex without /u treats
    // Á as a non-word char, which would otherwise carve "MAN" out of "MANÁ".
    const re = lowerRatio >= 0.5
      ? /(?<!\p{Letter})[A-Z]{2,}(?!\p{Letter})/gu
      : /(?<!\p{Letter})[A-Z]{4,}(?!\p{Letter})/gu;
    // A short uppercase run glued directly to a following digit is a brand or
    // band name, not shouting — "UB40 with CRSB" was rendering as "Ub40".
    // Same shape covers B52s, MC5, SR71. Only guards a digit that FOLLOWS the
    // run: a run preceded by a digit ("49ERS") is an ordinary shouted word.
    const keepsCase = (w, offset, src) =>
      KEEP_UPPER.has(w) || isRomanEventNumeral(w) || (w.length <= 3 && /^\d/.test(src.slice(offset + w.length)));
    t = t.replace(re, (w, offset, src) =>
      keepsCase(w, offset, src) ? w : w[0] + w.slice(1).toLowerCase(),
    );
    // Second pass: when the first pass tipped a previously-all-caps title into
    // mixed-case, run the 2+ regex to catch stragglers the conservative 4+
    // rule left behind. Ticketmaster ships titles like "2026 AMPERS&ONE LIVE
    // TOUR 'BORN TO DEFINE' IN SAN JOSE" — the 4+ pass lowercases LIVE/TOUR/
    // BORN/DEFINE/JOSE but leaves ONE/SAN/TO/IN as caps; the resulting
    // mixed-case form is exactly the shape the 2+ rule is meant for.
    if (lowerRatio < 0.5) {
      const letters2 = t.replace(/[^A-Za-z]/g, "");
      const lowerRatio2 = letters2.length ? letters2.replace(/[^a-z]/g, "").length / letters2.length : 0;
      if (lowerRatio2 >= 0.5) {
        t = t.replace(
          /(?<!\p{Letter})[A-Z]{2,}(?!\p{Letter})/gu,
          (w, offset, src) => (keepsCase(w, offset, src) ? w : w[0] + w.slice(1).toLowerCase()),
        );
      }
    }
  }
  // Contraction recovery: when an ALL-CAPS run gets downcased to title case,
  // a trailing apostrophe-S (or 'D, 'LL, etc.) stays uppercase because the
  // {2,}/{4,} regex stops at the apostrophe (non-letter). "BERMAN'S" rolls
  // through as Berman + 'S → reads as a typo. Downcase the lone uppercase
  // letters when they sit after a Titlecased word + apostrophe and end at a
  // word boundary. Requires the leading run to have lowercase (so true
  // acronyms like "JFK'S" / "FBI'S" — which the upstream pass didn't touch
  // — stay intact).
  t = t.replace(/([A-Z][a-z]+)'([A-Z]+)\b/g, (_, w, suffix) => w + "'" + suffix.toLowerCase());
  // Downcase capitalized small words mid-title — Ticketmaster and Shoreline
  // feeds title-case every word ("Valley Of Heart's Delight", "Eleanor The
  // Great", "Born To Define"). Standard title-case style lowercases articles,
  // short prepositions, and conjunctions when they're not the first word of a
  // segment. The lookbehind requires a Latin letter immediately before the
  // whitespace, which keeps small words at the start of the title and right
  // after `:` / `&` / `-` / `–` untouched ("A New Hope", "Mike & The Mechanics",
  // "Stanford – And Beyond"). The lookahead requires the following word to be
  // capitalized too, so only the "every word is Title-Cased" antipattern fires.
  t = t.replace(
    /(?<=[A-Za-z])(\s+)(A|An|Of|The|And|To|By|In|On|For|Or|But|Nor|As|At|With|From)(?=\s+[A-Z])/g,
    (_, sp, w) => sp + w.toLowerCase(),
  );
  // Re-capitalize the article "The" when it directly follows a possessive and
  // leads into a capitalized word ("Disney's the Lion King Jr.", "Rodgers &
  // Hammerstein's the Sound of Music"): in `X's The …`, the article begins the
  // proper title of a work, so the downcase pass above shouldn't have touched
  // it. Scoped to "the" only — "a"/"an" after a possessive are usually
  // grammatical articles ("Everyone's a Star"), not title leads, so those stay
  // lowercased. The 4 Hammer Theatre Lion King date-variants kept reverting to
  // lowercase "the" because the live patch couldn't survive the nightly regen.
  t = t.replace(/(['’]s\s+)the(\s+[A-Z])/g, "$1The$2");
  // Companion pass: same downcase when the small word sits in front of a
  // lowercase determiner / possessive / demonstrative. Catches the History SJ
  // "Cars In the Park" pattern where the source already lowercased "the" but
  // left "In" capitalized — the strict-lookahead pass above skips it because
  // the following word isn't capital, even though every reader expects
  // standard title case to lowercase the preposition here.
  t = t.replace(
    /(?<=[A-Za-z])(\s+)(Of|To|By|In|On|For|At|With|From|And|Or|As)(?=\s+(?:the|a|an|our|my|your|his|her|their|its|this|that|these|those)\b)/g,
    (_, sp, w) => sp + w.toLowerCase(),
  );
  // Apostrophe-trailing pass: when a quoted subtitle ends with an apostrophe
  // immediately before the preposition's leading space, the [A-Za-z] lookbehind
  // above fails because the closing quote isn't a letter. Ticketmaster ships
  // tour titles like "...'Born to Define' In San Jose" / "...' Archive. 1 ' In
  // US" where the preposition deserves the same downcase. Require letter+quote
  // (not just bare quote) so we don't touch leading quoted phrases like
  // `"In the beginning..."`.
  t = t.replace(
    /(?<=[A-Za-z]['"])(\s+)(A|An|Of|The|And|To|By|In|On|For|Or|But|Nor|As|At|With|From)(?=\s+[A-Z])/g,
    (_, sp, w) => sp + w.toLowerCase(),
  );
  // Wider variant: when the close quote sits after a digit ("'Archive.1'") or
  // is whitespace-padded ("' Archive. 1 '"), the letter+quote lookbehind above
  // misses. Anchor on a balanced quote pair so we only fire after a real
  // closing quote (not a leading quoted phrase). Caught WOODZ' "...' Archive.
  // 1 ' In US" 2026-05-25.
  t = t.replace(
    /(['"][^'"]*['"])(\s+)(A|An|Of|The|And|To|By|In|On|For|Or|But|Nor|As|At|With|From)(?=\s+[A-Z])/g,
    (_, q, sp, w) => q + sp + w.toLowerCase(),
  );
  // Normalize "--" → en-dash. Stanford Localist feeds emit raw double-hyphens
  // as subtitle separators ("Literature of the Middle East--Book Display");
  // standard typography wants a single en-dash with spaces. Only fires when
  // surrounded by alphanumerics so URLs, ranges, and CLI fragments stay put.
  t = t.replace(/(\w)\s*--\s*(\w)/g, "$1 – $2");
  // Collapse repeated terminal punctuation. SJDA's WP feed leaks "!!"
  // ("Pete's Soundhouse is officially Live!!") and BiblioCommons feeds
  // occasionally splash "?!?!" style chains. Keep "!?" as a deliberate
  // interrobang; everything else flattens to a single mark.
  t = t.replace(/!{2,}/g, "!").replace(/\?{2,}/g, "?");
  // Title-case fully-lowercase titles. City Lights Theater (cltc.org) styles
  // play titles in their menu as lowercase ("anthropology"); the textContent
  // scrape inherits that styling. Don't touch titles with any uppercase letter,
  // so stylized brand names like "allcove x PACL Book Club" stay intact.
  if (/[a-z]/.test(t) && !/[A-Z]/.test(t)) {
    const SMALL_WORDS = new Set([
      "a","an","the","and","or","but","nor","for","of","in","on","at","to","by",
      "as","is","it","be","vs","via",
    ]);
    t = t.replace(/(\w[\w']*)/g, (word, _g, offset) => {
      const lower = word.toLowerCase();
      if (offset > 0 && SMALL_WORDS.has(lower)) return lower;
      return word[0].toUpperCase() + word.slice(1);
    });
  }
  // Fix pipes without surrounding spaces: "Foo |Bar" → "Foo | Bar"
  t = t.replace(/\s*\|\s*/g, " | ");
  // Strip non-Latin (CJK, etc.) prefix before English content:
  // "中/英文雙語說故事時間 Mandarin/English…" → "Mandarin/English…"
  if (/^[\u2E80-\u9FFF\uF900-\uFAFF]/.test(t)) {
    t = t.replace(/^.*?(?=[A-Za-z])/, "");
    // The cut lands on the first Latin letter, so when the English half sits
    // inside brackets it eats the opener and orphans the closer:
    // "大朋友(50+)社區团体活动 ( Chinese Orchestra)" → "Chinese Orchestra)".
    // Drop closers that lost their opener; balanced titles are untouched.
    t = dropUnmatchedClosers(t).replace(/\s{2,}/g, " ").trim();
  }
  // Strip non-Latin bilingual suffix after " / ":
  // "Bilingual Family Storytime / 中英雙語故事時間" → "Bilingual Family Storytime"
  t = t.replace(/\s*\/\s*[\s\S]*[\u2E80-\u9FFF\uF900-\uFAFF][\s\S]*$/, "");
  // Strip bilingual translation suffix joined by hyphen (often no spaces, SJPL
  // style): "Vietnamese Storytime & Craft-Kể chuyện và làm thủ công…". Triggers
  // on Latin Extended Additional (U+1E00-U+1EFF, Vietnamese-specific
  // diacritics) or CJK in the tail, and requires the tail to have noticeably
  // more non-ASCII than the head so titles where the diacritics live in the
  // head ("René Liu - Final Call 2026 Live Tour") stay untouched.
  {
    const dashMatch = t.match(/^(.+?)\s*[-–—]\s*(.+)$/);
    if (dashMatch) {
      const head = dashMatch[1];
      const tail = dashMatch[2];
      const nonAscii = /[\u1E00-\u1EFF\u2E80-\u9FFF\uF900-\uFAFF]/g;
      const tailHits = (tail.match(nonAscii) || []).length;
      const headHits = (head.match(nonAscii) || []).length;
      if (tailHits >= 2 && tailHits > headHits && head.trim().length >= 10) {
        t = head.trim();
      }
    }
  }
  // Strip a trailing mailing address. SJSU's Localist feed concatenates the
  // room and the building's full street address onto the event name — "Weeks
  // of Welcome! at Events Center Aerobics Room (First floor), 1 Washington
  // Square, Student Union, Suite 1400, San Jose, CA 95192, United States" —
  // which runs four times the length of any other title on the page and
  // repeats what `venue` and `city` already carry. Anchored to a real state +
  // ZIP so ordinary comma'd titles never match, and when an " at " introduced
  // the location the cut takes that too, so the title can't end on a dangling
  // preposition. Greedy up to the last such " at ", which keeps the most title
  // text when a name legitimately contains one ("Meet at Dawn at the Gardens,
  // 100 Main St, San Jose, CA 95112" → "Meet at Dawn").
  {
    const ADDRESS_TAIL =
      /,\s*[^,]{2,40},\s*(?:CA|California)\s+\d{5}(?:-\d{4})?\s*(?:,\s*(?:USA|U\.S\.A\.|United States))?\s*$/i;
    if (ADDRESS_TAIL.test(t)) {
      const withoutTail = t.replace(ADDRESS_TAIL, "");
      const atCut = withoutTail.match(/^(.*\S)\s+at\s+\S[^,]*,/i);
      t = (atCut ? atCut[1] : withoutTail.replace(/,\s*\d+\s+[^,]+$/, ""))
        .replace(/(?:\s*[|\/&,;:]|\s+[-–—])+\s*$/, "")
        .trim();
    }
  }
  // Strip trailing time annotations: "Good Friday Liturgy 3 PM" → "Good Friday
  // Liturgy". Skip when preceded by a preposition that makes the time
  // semantically load-bearing in the title — Los Gatos Library publishes
  // "Library Closed from 2pm" and stripping the "2pm" leaves the orphan tail
  // "Library Closed from". Same hazard for until/till/by/after/before/since/
  // past, plus "to"/"at" where stripping the time would orphan the preposition.
  t = t.replace(/(?<!\b(?:from|until|till|til|by|after|before|since|past|to|at)\b)\s+\d{1,2}(?::\d{2})?\s*(?:AM|PM)\s*$/i, "");
  // Strip trailing date/time annotations that East West Bookshop's Squarespace
  // export (and similar sources) appends to titles — examples:
  //   "Seated Sound Bath • Thurs. June 11th •"
  //   "Introduction To Crystal Singing Bowls - Friday - 5/29 •"
  //   "May Full Immersion Sound Bath Saturday, May 30th, | 6:30pm–8:00pm"
  // The trailing chunk can combine a bullet, dash, day-of-week, month+ordinal,
  // slash-date, or pipe+time-range. Iterate until no further pieces strip.
  {
    let prev;
    do {
      prev = t;
      t = t
        // "| 6:30pm–8:00pm"
        .replace(/\s*\|\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*[-–—]\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*$/i, "")
        // "- 5/29" (slash-date preceded by separator)
        .replace(/\s*[•\-–—]\s*\d{1,2}\/\d{1,2}\s*$/, "")
        // "June 11th" (month + day with optional ordinal/comma)
        .replace(/\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s*$/i, "")
        // "Saturday," (day-of-week with trailing comma — date-context marker)
        .replace(/\s+(?:Sun(?:day)?|Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?),\s*$/i, "")
        // "- Friday" or "• Thurs." (day-of-week preceded by separator)
        .replace(/\s+[•\-–—]\s+(?:Sun(?:day)?|Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:rs(?:day)?)?|Fri(?:day)?|Sat(?:urday)?)\.?,?\s*$/i, "")
        // Standalone trailing separator left after the above ("Foo •" → "Foo")
        .replace(/\s*[•\-–—]\s*$/, "")
        .trim();
    } while (t !== prev);
  }
  // Strip a trailing colon left by source subtitles. Stanford Localist
  // ("Public Tour | Cantor Highlights:") and Meetup ("Brunch Ethics at
  // Jack's:") emit titles whose trailing subtitle/label got truncated,
  // leaving a dangling colon — no event title legitimately ends in one.
  t = t.replace(/\s*:\s*$/, "");
  // Strip a trailing sentence period when the final token is a full word
  // (≥4 letters) and not a known abbreviation. Meetup hike titles arrive as
  // full sentences ("Friday Night Hike @ Rancho San Antonio in Cupertino.",
  // "Almaden Quicksilver Hike @ Mockingbird Hill Entrance."). The ≥4-letter
  // guard + abbreviation set keeps terminal-period abbreviations intact:
  // "Damon Wayans Jr." (Jr = 2 letters), "W.A.S.P." (final run is 1 letter),
  // "Disney's The Lion King Jr.", and "...Bros."
  {
    const TITLE_ABBR = new Set(["Blvd", "Corp", "Dept", "Univ", "Assn", "Bros", "Mtns"]);
    t = t.replace(/\b([A-Za-z]{4,})\.\s*$/, (m, word) => (TITLE_ABBR.has(word) ? m : word));
  }
  // Restore missing apostrophes in possessives. Ticketmaster ships college
  // sports titles as "Stanford Cardinal Womens Volleyball vs. Marquette Golden
  // Eagles Womens Volleyball"; DESC_TYPO_FIXES only runs on body copy, so the
  // shared list is applied here too. Case of the match's first letter is kept.
  for (const [pat, fix] of POSSESSIVE_FIXES) {
    t = t.replace(pat, (m) =>
      m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()
        ? fix.charAt(0).toUpperCase() + fix.slice(1)
        : fix,
    );
  }
  // Strip orphaned CJK/fullwidth punctuation. Some Meetup feeds (e.g. JTPA's
  // Japanese-language events) arrive with the Japanese title text lost upstream,
  // leaving only the structural punctuation behind — "JTPA ー 「 ー ： ー 」" —
  // which renders as meaningless glyph noise on cards. When a title carries CJK
  // brackets, the prolonged-sound mark (ー), or fullwidth punctuation but holds
  // ZERO CJK letters (kana/kanji/hangul) to anchor them, the punctuation is
  // orphaned junk; strip it. Titles with real CJK text are left untouched, so
  // legitimate Japanese/Chinese/Korean event names keep their punctuation. This
  // was a recurring manual copy-edit (the garble regenerated nightly) — handled
  // upstream now.
  {
    const hasCjkLetter = /[぀-ゟァ-ヺヿ㐀-䶿一-鿿豈-﫿가-힣ｦ-ﾝ]/.test(t);
    const CJK_PUNCT = /[　-〿・ー！-／：-＠［-｀｛-･]/;
    if (!hasCjkLetter && CJK_PUNCT.test(t)) {
      t = t.replace(/[　-〿・ー！-／：-＠［-｀｛-･]/g, " ").replace(/\s{2,}/g, " ").trim();
    }
  }
  // Apply known recurring fixes from source data
  for (const [bad, fix] of Object.entries(TITLE_FIXES)) {
    t = t.replaceAll(bad, fix);
  }
  t = fixProperNouns(t);
  const cleaned = cleanDisplayName(t);
  // Some library feeds publish titles entirely in CJK. The English-display
  // cleanup above intentionally removes the CJK prefix, but when no English
  // translation follows it can leave only structural punctuation (":" was
  // published as an event title on 2026-08-24). An event card needs at least
  // one displayable letter or number; the main validity filter drops "".
  return /[\p{Letter}\p{Number}]/u.test(cleaned) ? cleaned : "";
}

function truncate(text, len = 200) {
  if (!text || text.length <= len) return text || "";
  return text.substring(0, len).replace(/\s+\S*$/, "") + "…";
}

// CivicPlus RSS descriptions often pack structured metadata into the body, e.g.
// "Event date: May 3, 2026 Event Time: 12:30 PM - 11:59 PM Location: 1 W. Campbell Ave..."
// Pull out the actual description (anything after "Description:") and drop the rest.
function stripCivicPlusMetadata(text) {
  if (!text) return "";
  const descMatch = text.match(/\bDescription:\s*(.+)$/is);
  if (descMatch) return descMatch[1].trim();
  if (/^\s*Event date:/i.test(text)) return "";
  return text;
}

// Strip bare URLs and common scraper artifacts from description text.
// CivicPlus iCal and some RSS feeds append calendar URLs and UI text to descriptions.
function stripBareUrls(text) {
  return text
    .replace(/https?:\/\/\S+/g, "")
    // Protocol-relative or hostless URL fragments. The Los Altos History Museum
    // iCal feed embeds DonorPerfect donate links as `//interland3.donorperfect.net/…`
    // which survive the http(s) strip and leave a meaningless fragment in
    // description. Anchor on `//host/` shape to avoid touching `//` inside prose.
    .replace(/(?:^|\s)\/\/[a-z0-9.-]+\.[a-z]{2,}\/\S*/gi, "")
    .replace(/\bView on site\b\s*\|?\s*/gi, "")
    .replace(/\bEmail this event\b\s*/gi, "")
    .replace(/^\*This event \w+ (organized|hosted) by [^.]+\.?\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Sentences that are pure boilerplate/warnings/promo and should be dropped from
// description text. Each pattern matches a sentence (text ending in . ! or ?).
const BOILERPLATE_SENTENCE_PATTERNS = [
  /\bdo not (purchase|buy) tickets\b/i,
  /\bonly (purchase|buy) tickets\b/i,
  /\btickets? (are )?only available (online|from)\b/i,
  /\bticket delivery delay\b/i,
  /\btickets? will not be (emailed|delivered|sent)\b/i,
  /\bverify the (web)?site\b/i,
  /\bbeware of (scams?|counterfeit|third[\s-]?party)/i,
  /\b(scalpers?|counterfeit tickets?)\b/i,
  /\bno ticket purchase necessary\b/i,
  /\bno (purchase|registration|tickets?) necessary\b/i,
  // Some library signup sentences also tell readers where to collect the book.
  /\bregister (here|now|online|today|in advance)\b(?!\s+and pick up\b)/i,
  /\bclick (here|the link)\b/i,
  /\bvisit (our|the) website\b/i,
  /\bsee (our|the) website\b/i,
  /\bfor more (info|information|details)\b.*\bvisit\b/i,
  // Newsletter/notification call-to-action lines. Cupertino's "Monthly Chat
  // with Mayor Moore" scrape trails the real description with a mashed-up UI
  // block — "Sign up to receive notifications about upcoming meetings: e
  // Notification Sign-Up Dates and Locations [venue] [address] View Map" —
  // which arrives as the final no-terminator fragment and survives every other
  // filter. The CTA verb phrase is never substantive event prose, so dropping
  // any fragment that carries it strips the whole tail cleanly.
  /\bsign up to receive (notifications?|updates?|emails?|alerts?|reminders?)\b/i,
  // Truncation artifact: SJ Improv Ticketmaster `info` field opens with a
  // ticket-delivery-delay preamble that DOES NOT match `^do not`, so the raw
  // looksLikeVenuePolicy gate accepts it. truncate(text,200) then cuts inside
  // the next "DO NOT PURCHASE TICKETS..." sentence and leaves "DO NOT…" alone.
  // The earlier sentences in this list catch the delivery-delay prefix; this
  // catches the short trailing remnant so descriptions clear to "" and the
  // blurb (from event-blurb-cache) takes over on the card.
  /^\s*do\s+not\b.*…\s*$/i,
  // Dangling-reference sentences: on the source page each of these wrapped a
  // link or sat next to a form, and the scrape keeps the words while the thing
  // they point at stays behind. On an event card they read as instructions the
  // reader cannot follow ("sign up ... here", "read this document", "register
  // below"), so the whole sentence goes. All five are anchored at the sentence
  // start, which is the difference between dropping a CTA and dropping real
  // copy: SCCLD's Palo Alto book-club body mashes "Sign up for the library
  // newsletter and never miss another program!" onto the end of a twelve-title
  // reading list with no terminator between them, and an unanchored newsletter
  // pattern would take the reading list out with it. The pre-split normalizer
  // in polishDescription breaks that mash apart first so this still fires.
  /^(?:(?:and\s+)?don'?t forget to\s+|please\s+|you can(?:\s+also)?\s+|also,?\s+)?sign up for (?:our|the|any of our)\b[^.!?]*\bnewsletters?\b/i,
  /^(?:please\s+)?read (?:this|the) (?:document|flyer|form|attachment)\b/i,
  /^(?:please\s+)?(?:register|sign\s?up|rsvp|apply) below\b/i,
  /^(?:please\s+)?see below\b/i,
  /^(?:read|learn) more about\b[^.!?]*\bweb\s?site\b/i,
];

/**
 * Polish description text for display:
 * - downcase ALL-CAPS shouting (4+ word runs)
 * - drop promotional/boilerplate sentences
 * - capitalize sentence-start words ("free performance" → "Free performance")
 * - tidy whitespace
 */
// Missing-apostrophe possessives that appear in BOTH titles and body copy, so
// cleanTitle and polishDescription can share one list. Ticketmaster is the main
// offender ("Stanford Cardinal Womens Volleyball vs. Marquette ... Womens
// Volleyball"); titles never reach DESC_TYPO_FIXES, so cleanTitle applies these
// itself.
const POSSESSIVE_FIXES = [
  [/\bwomens\b/gi, "women's"],
  [/\bmens\b/gi, "men's"],
  [/\bchildrens\b/gi, "children's"],
  // NOTE: "Veterans Day" / "Veterans Memorial" take no apostrophe by convention —
  // deliberately not listed here.
];

// Keep these library copy repairs shared between descriptions and attendance
// notes, whose enrollment and capacity instructions must remain intact.
const LIBRARY_COPY_FIXES = [
  [/\bat the first floor program room\b/g, "in the first-floor program room"],
  [/\bfirst floor program room\b/g, "first-floor program room"],
  [/\bAdult Caregivers(?= will learn\b)/g, "Adult caregivers"],
  [/\bSchool age children\b/g, "School-age children"],
  [/\bschool age children\b/g, "school-age children"],
  [/\bage appropriate toys\b/g, "age-appropriate toys"],
  [/Winners get a prize and since it is Halloween we will also be holding a costume contest\./g, "Winners get a prize, and since it is Halloween, we will also be holding a costume contest."],
  [/\bRegistration opens September\b/g, "Registration opens in September"],
  [/\bAdvanced registration required, drop-ins not available\./g, "Advance registration required; drop-ins not available."],
];

// Apply these with standard String.replace semantics in both prose paths;
// the typo loop below reserves capture groups for plural spelling variants.
const PROSE_HYPHENATION_FIXES = [
  [/\b(\d+) person maximum\b/g, "$1-person maximum"],
  [/\b(meets?) in-person at\b/g, "$1 in person at"],
  [/\bregister for this program in-person at\b/g, "register for this program in person at"],
  [/\bpurchased with an event ticket, in-person at\b/g, "purchased with an event ticket, in person at"],
  [/\bfamily friendly Halloween story time\b/g, "family-friendly Halloween story time"],
  [/\bfrom one digit to four-digit numbers\b/g, "from one- to four-digit numbers"],
  [/\b([Mm]oderately|[Ll]eisurely)-paced\b/g, "$1 paced"],
];

// Common scraper-introduced typos. Replacement preserves the original case of
// the matched word (lowercase → lowercase, Capitalized → Capitalized).
const DESC_TYPO_FIXES = [
  ...LIBRARY_COPY_FIXES,
  // Los Gatos LibCal's Tuesday book-club copy has shipped this closed-up word
  // across multiple future occurrences. Fix it at ingest so nightly refreshes
  // do not restore the typo after a manual copy-edit.
  [/\bofanother\b/gi, "of another"],

  // Narrow repairs for source-copy grammar and flattened library/theatre
  // headings. Keep occurrence details and registration language intact.
  [/\binlcluding\b/gi, "including"],
  [/will be lead an interactive collage workshop/g, "will lead an interactive collage workshop"],
  [/Join Art\s*See Expression very own, Sharvi, in this teen-led where/gi, "Join Art See Expression's very own Sharvi in this teen-led program where"],
  [/^Fiddler on the Roof (?=Tradition meets revolution\b)/i, "Fiddler on the Roof: "],
  [/SJSU University Dance Theater Featuring choreography/g, "SJSU University Dance Theater, featuring choreography"],
  [/No appointment is needed, we help patrons/g, "No appointment is needed; we help patrons"],
  [/Bring your own guitar or ukulele, all other materials will be provided\./g, "Bring your own guitar or ukulele; all other materials will be provided."],
  [/\bsign ups\b/gi, "sign-ups"],
  [/\bfirst-come, first-served and every act will be limited to\b/g, "first-come, first-served; every act will be limited to"],
  [/\bsing-a-long\b/gi, "sing-along"],
  [/You'll learn how to: Start the game What the tiles mean The rules of the game and how to win How to create sets and play Playing Mahjong improves/g, "You'll learn how to start the game, what the tiles mean, the rules of the game and how to win, and how to create sets and play. Playing Mahjong improves"],
  [/making jokes, learn to play Dungeons & Dragons, and having fun with art/g, "making jokes, learning to play Dungeons & Dragons, and having fun with art"],
  [/Participants will learn the basics of playing piano, introduce to music notation, and staff lines\./g, "Participants will learn the basics of playing piano and be introduced to music notation and staff lines."],
  [/You're welcome to bring your keyboard if you have one but not required\./g, "You're welcome to bring your keyboard if you have one, but it is not required."],
  [/Sessions will include creating simple sentence structures, some basic grammar, and build up to writing a simple paragraph\./g, "Sessions will cover simple sentence structures and basic grammar, building up to writing a simple paragraph."],
  [/These workshops sessions are led/g, "These workshop sessions are led"],
  [/a series workshop on financial health/g, "a workshop series on financial health"],
  [/Multi-generational take of the Tran family/g, "Multi-generational tale of the Tran family"],
  [/Sound and music is used/g, "Sound and music are used"],
  [/Age Range: Adults and Seniors Note:/g, "Age Range: Adults and Seniors. Note:"],
  [/for 12-36 months olds/g, "for 12-36-month-olds"],
  [/15 - 20 minutes storytime/g, "15-20-minute storytime"],
  [/Nuestra voluntaria maravillosa, leerá cuentos en ingles y español/g, "Nuestra voluntaria maravillosa leerá cuentos en inglés y español"],
  [/for their babies to lay on/g, "for their babies to lie on"],
  [/Drop-in for an afternoon of coloring/g, "Drop in for an afternoon of coloring"],
  [/coloring and drawing improves fine motor skills, encourages focus, and nurtures creativity/g, "coloring and drawing improve fine motor skills, encourage focus, and nurture creativity"],
  [/This workshop is opened to Grades 5-8 only\./g, "This workshop is open to grades 5-8 only."],
  [/As founder of Clorofil, and animal advocacy nonprofit/g, "As founder of Clorofil, an animal advocacy nonprofit"],
  [/October 27, 2026 Santana Row/g, "October 27, 2026. Santana Row"],
  [/Join Rachel-Anne Palacios, a local artist and educator as she/g, "Join Rachel-Anne Palacios, a local artist and educator, as she"],
  [/A second event, Infant and Toddler Storytime B will start/g, "A second event, Infant and Toddler Storytime B, will start"],
  [/Another event, Music and Movement B will start/g, "Another event, Music and Movement B, will start"],
  [/Featured Dance: Bachata & Merengue Class will be led/g, "Featured Dance: Bachata & Merengue. Class will be led"],
  [/Todos los materiales serán proporcionados ¡Los cupos/g, "Todos los materiales serán proporcionados. ¡Los cupos"],
  [/There are hundreds of varieties of each, how do you choose\?/g, "There are hundreds of varieties of each. How do you choose?"],
  [/students \(must have basic conversational skills\.\)/g, "students (must have basic conversational skills)."],
  [/\bpreformance(s?)\b/gi, "performance"],
  [/\bpefromance(s?)\b/gi, "performance"],
  [/\battendence\b/gi, "attendance"],
  [/\boccured\b/gi, "occurred"],
  [/\brecieve\b/gi, "receive"],
  [/\bsepearate\b/gi, "separate"],
  [/\bacitivites\b/gi, "activities"],
  [/\bacitivity\b/gi, "activity"],
  [/\bBlueys\b/g, "Bluey's"],
  [/\bFace Time\b/g, "FaceTime"],
  [/\bVeune\b/g, "Venue"],
  [/\bCisa\b/g, "CISA"],
  [/\bTicc\b/g, "TICC"],
  [/\bIo T\b/g, "IoT"],
  [/\bbookclub\b/gi, "book club"],
  [/\bacapella\b/gi, "a cappella"],
  [/\bcoming of age story\b/gi, "coming-of-age story"],
  [/\bfairytale\b/gi, "fairy tale"],
  [/\bbe be\b/gi, "be"],
  [/\b(?:singing|signing)-up\b/gi, "signing up"],
  [/\bFree homework\b/g, "free homework"],
  [/\bSccld\b/g, "SCCLD"],
  [/\be Resources\b/g, "e-resources"],
  [/\be Books\b/g, "e-books"],
  [/\be Newsletter\b/g, "e-newsletter"],
  [/\bE Newsletter Signup\b/g, "E-newsletter signup"],
  [/\bSign-up today\b/g, "Sign up today"],
  [/\bvital tools to helping you stand out\b/gi, "vital tools for helping you stand out"],
  [/\bCome join a SJPL Works Business & Career Librarian\b/g, "Join an SJPL Works Business & Career Librarian"],
  [/\bPreschool age children\b/g, "Preschool-age children"],
  [/\bUnderstanding you e-reader\b/g, "Understanding your e-reader"],
  [/\bquestionsall\b/gi, "questions—all"],
  [/\bbabies \(02\)/gi, "babies (0–2)"],
  [/\byour babys\b/gi, "your baby's"],
  [/\bthe Erhu is traditional\b/gi, "the Erhu is a traditional"],
  [/\bJava Script\b/g, "JavaScript"],
  [/\bWhat will I Learn\?/g, "What will I learn?"],
  [/\bhigh school Clubs\b/g, "high school clubs"],
  [/\bWednesday Student Mass 8\s*PM Mass at Mission Santa Clara\b/g, "Wednesday Student Mass at 8 PM at Mission Santa Clara."],
  [/\bW\. A\. S\. P\. Is\b/g, "W.A.S.P. is"],
  // Montalvo's student matinee JSON-LD misspells the ensemble name even
  // though its title and official detail page use "Mariachi Viajero".
  [/(?<=\bMariachi\s)viejero\b/gi, "viajero"],
  // The Delphian speaker bio misspells Tokyo's Suntory Hall. The hall's
  // own site confirms the name: https://www.suntory.com/culture-sports/suntoryhall/
  [/\bSantori(?= Hall\b)/g, "Suntory"],
  // Shakespeare's play is "Antony and Cleopatra". The Cupertino Parks & Rec
  // listing for SF Shakes' Free Shakespeare in the Park spells it "Anthony",
  // which then propagated into the AI blurb and the weekend picks.
  [/\banthony(?= and cleopatra\b)/gi, "antony"],
  // Missing-apostrophe possessives. Source feeds (CHM, a few BiblioCommons
  // events) drop the apostrophe in body copy; the trailing 's' replacement
  // hook in polishDescription preserves it.
  [/\btodays\b/gi, "today's"],
  [/\btomorrows\b/gi, "tomorrow's"],
  [/\byesterdays\b/gi, "yesterday's"],
  // Ticketmaster sports titles/bodies ship "Womens Volleyball", "Mens Basketball".
  // Same list cleanTitle applies, so titles and bodies agree.
  ...POSSESSIVE_FIXES,
  // Missing-apostrophe contractions. Only forms with no valid apostrophe-less
  // English word are listed — "lets" (he lets us) and "wont" (wont to wander)
  // are deliberately excluded, as is "cant" (cant = jargon/slang noun).
  [/\bdont\b/gi, "don't"],
  [/\bdoesnt\b/gi, "doesn't"],
  [/\bdidnt\b/gi, "didn't"],
  [/\bisnt\b/gi, "isn't"],
  [/\barent\b/gi, "aren't"],
  [/\bwasnt\b/gi, "wasn't"],
  [/\bwerent\b/gi, "weren't"],
  [/\bhavent\b/gi, "haven't"],
  [/\bhasnt\b/gi, "hasn't"],
  [/\bcouldnt\b/gi, "couldn't"],
  [/\bwouldnt\b/gi, "wouldn't"],
  [/\bshouldnt\b/gi, "shouldn't"],
  [/\byoure\b/gi, "you're"],
  [/\btheyre\b/gi, "they're"],
  // Ticketmaster drag listings spell the show "Ru Pauls Drag Race". The
  // camel-case splitter downstream re-breaks the intercap, so it is closed back
  // up alongside the other single-word brand marks (see "Ru Paul" below).
  [/\bru\s?paul'?s\b/gi, "RuPaul's"],
];

// Common abbreviations whose internal periods would otherwise be mistaken
// for sentence boundaries by the [.!?] sentence splitter below — splitting
// "p.m." into ["p.", "m."] then joining with space + capitalizing yields
// the visible regression "p. M.". Replace with placeholders before splitting,
// restore after.
const ABBR_MASK_PAIRS = [
  [/\bp\.m\./gi, "PMABBR"],
  [/\ba\.m\./gi, "AMABBR"],
  [/\be\.g\./gi, "EGABBR"],
  [/\bi\.e\./gi, "IEABBR"],
  [/\betc\./gi, "ETCABBR"],
];
// Case-insensitive: the all-caps downcaser on line ~709 will rewrite
// "PMABBR" → "Pmabbr" before restore runs, so both forms must match.
const ABBR_RESTORE_PAIRS = [
  [/PMABBR/gi, "p.m."],
  [/AMABBR/gi, "a.m."],
  [/EGABBR/gi, "e.g."],
  [/IEABBR/gi, "i.e."],
  [/ETCABBR/gi, "etc."],
];

// Private-Use placeholder for periods that must survive the sentence splitter:
// decimal numbers ("1.5-hour"), URLs ("sccld.org/accessibility"), and email/
// website hostnames ("@svlg.org"). Without masking, the splitter chops these
// at the dot, the join+capitalize step then produces "1. 5-hour", "sccld. Org",
// "svlg. Org" — visible regressions in event descriptions.
const DOT_PLACEHOLDER = "";
const KNOWN_TLDS = "org|com|net|edu|gov|io|co|app|ai|info|biz|us|tv|aspx|html|htm|php|pdf";

function maskDomainAndDecimalDots(text) {
  let t = text;
  // Decimals: "1.5", "24.3", "$1.5M"
  t = t.replace(/(\d)\.(\d)/g, `$1${DOT_PLACEHOLDER}$2`);
  // Spanish ordinal abbreviations and personal titles have non-terminal dots.
  // Splitting these introduced "1. º" and "Mr. And Mrs." on repeated cleanup.
  t = t.replace(/(\d)\.(?=[ºª])/g, `$1${DOT_PLACEHOLDER}`);
  t = t.replace(/\b(Mr|Mrs|Ms|Dr|Prof)\./g, `$1${DOT_PLACEHOLDER}`);
  // Abbreviated months introduce dates or qualify a noun ("our Nov.
  // selection"); their dots do not end a sentence. Keep the source's case.
  t = t.replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\./g,
    `$1${DOT_PLACEHOLDER}`);
  // A name abbreviation or initial before a lowercase English/Spanish
  // conjunction continues a list ("Emily W. and Emily L."), rather than
  // starting a new sentence. Leave other following words for sentence casing.
  t = t.replace(/\b(Bros|Jr|Sr|[A-Z])\.(?=\s+(?:and|or|y|e|o|u)\b)/g,
    `$1${DOT_PLACEHOLDER}`);
  // Protect a name's possessive ending from the sentence splitter, and
  // repair any space inserted by a prior pass ("Jr.' s").
  t = t.replace(/\b(Jr|Sr|[A-Z])\.(['’])\s*(?=s\b)/g, `$1${DOT_PLACEHOLDER}$2`);
  // A company suffix followed by a continuing verb is part of the subject,
  // not a sentence boundary ("Puppet Art Theater Co. presents Super Tommy").
  t = t.replace(/\b(Co|Inc|Ltd|Corp)\.(?=\s+(?:presents|performs|hosts|offers|provides|invites|brings)\b)/g,
    `$1${DOT_PLACEHOLDER}`);
  // Hostnames ending in a known TLD ("sccld.org", "svlg.org", "TICKETWEB.COM").
  // Case-insensitive so SHOUTY-CASE source text ("TICKETWEB.COM Ticket Resale")
  // gets masked the same as the polite form. Without `i` the dot survives,
  // sentence-splitter chops at the period, and the leftover ".COM Ticket Resale"
  // fragment leaks through boilerplate filters into the visible description.
  // Multi-pass so multi-segment hosts ("interland3.donorperfect.net") get every dot.
  const tldRe = new RegExp(
    `\\b([A-Za-z][\\w-]*)\\.(${KNOWN_TLDS})\\b`,
    "gi",
  );
  let prev;
  do {
    prev = t;
    t = t.replace(tldRe, `$1${DOT_PLACEHOLDER}$2`);
    // Promote a preceding "<word>." into the placeholder run so the next pass
    // can see it as part of the same hostname.
    t = t.replace(
      new RegExp(`\\b([A-Za-z][\\w-]*)\\.([A-Za-z][\\w-]*${DOT_PLACEHOLDER})`, "g"),
      `$1${DOT_PLACEHOLDER}$2`,
    );
  } while (t !== prev);
  // Email local parts ("caitlin.bosworth@sjlibrary.org", "ab.sjpl@…"). The
  // hostname pass masks the domain, but the dot before "@" isn't adjacent to
  // that placeholder run, so the splitter still chopped "caitlin. Bosworth@"
  // and the capitalizer then upcased the surname — the recurring
  // "fix mangled emails" copy-edit. Also tolerates the "(@)" obfuscation
  // some SJPL listings use.
  t = t.replace(/([\w-]+)\.(?=[\w.-]*\(?@)/g, `$1${DOT_PLACEHOLDER}`);
  // Dotted initialisms ("U.S.", "D.C.", "B.F.A.", "M.C. Escher"). Unmasked, the
  // splitter treats each initial as a sentence and the capitalizer upcases the
  // next word: "U. S. And Canada Tour", "B. F. A. And M. A. In theater".
  t = t.replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, DOT_PLACEHOLDER));
  return t;
}

function restoreDomainAndDecimalDots(text) {
  return text.replace(new RegExp(DOT_PLACEHOLDER, "g"), ".");
}

function repairSpacedDomainDots(text) {
  let t = text;
  const spacedDomainRe = new RegExp(
    `\\b([A-Za-z0-9][\\w-]*)\\.\\s+((?:[A-Za-z0-9-]+\\.)*(?:${KNOWN_TLDS})\\b)`,
    "gi",
  );
  let previous;
  do {
    previous = t;
    t = t.replace(spacedDomainRe, "$1.$2");
  } while (t !== previous);
  return t;
}

// Attendance requirements must survive intact: description polishing removes
// promotional/registration sentences, so share only conservative copy repairs.
function polishAttendanceNote(text) {
  // Calabazas publishes these terms in Chinese. Use the source's pickup
  // interval before display cleanup drops the library's original text.
  const copy = String(text || "").replace(
    /座位数量有限[.。]\s*门票将在故事时间开始前\s*(\d+)\s*分钟在询问处领取[.。]/g,
    "Limited seating. Pick up tickets at the information desk $1 minutes before storytime.",
  );
  let t = cleanDisplayCopy(copy) || "";
  const identifiers = [];
  t = t.replace(/\b(?:https?:\/\/|www\.)[^\s<>]+|\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>]*)?/gi,
    (value) => `__SBT_ATTENDANCE_IDENTIFIER_${identifiers.push(value) - 1}__`);
  t = t.replace(/\bfirst[ -]come(?:,\s*|[ -]+)first[ -]served?\b/gi, (phrase) =>
    phrase[0] === "F" ? "First-come, first-served" : "first-come, first-served");
  t = t.replace(/(\d)([ap]m)\b/gi, (_, digit, meridiem) => `${digit} ${meridiem.toUpperCase()}`);
  const fixes = [
    ...LIBRARY_COPY_FIXES,
    ...PROSE_HYPHENATION_FIXES,
    [/\b([Bb])e be\b/gi, "$1e"],
    [/\b([Ss])(?:inging|igning)-up\b/gi, "$1igning up"],
    [/No appointment is needed, we help patrons/g, "No appointment is needed; we help patrons"],
    [/\b([Ss])ign ups\b/g, "$1ign-ups"],
    [/first-come, first-served and every act/g, "first-come, first-served; every act"],
    [/\b(\d+)-minutes before\b/g, "$1 minutes before"],
    [/\b(\d+(?:st|nd|rd|th)) floor (?=Tech Lab|reference desk)/g, "$1-floor "],
    [/A second event, Infant and Toddler Storytime B will start/g, "A second event, Infant and Toddler Storytime B, will start"],
    [/Another event, Music and Movement B will start/g, "Another event, Music and Movement B, will start"],
    [/\bNo Registration required\b/g, "No registration required"],
    [/\bREGISTRATION IS REQUIRED\b/g, "Registration is required"],
    [/\b15 Robots available\b/g, "15 robots available"],
    [/\bbefore program starts\b/g, "before the program starts"],
    [/\bo telefono,/g, "o teléfono,"],
  ];
  for (const [pattern, replacement] of fixes) t = t.replace(pattern, replacement);
  t = t.replace(/(^|\s)\*([^*]+)\*(?=\s|$)/g, "$1$2")
    .replace(/^\*(?=We will be\b)/, "");
  return t.replace(/__SBT_ATTENDANCE_IDENTIFIER_(\d+)__/g,
    (token, index) => identifiers[Number(index)] ?? token);
}

function polishDescription(text) {
  if (!text) return "";
  // SJPL uses 中文 as a language label inside an English attendance sentence.
  // Preserve it as "Chinese" before English-display cleanup removes CJK text;
  // a dangling "English or." alone cannot establish the missing language.
  text = text.replace(/\b(in English (?:or|and))\s+中文(?=[\s.,;:!?]|$)/g, "$1 Chinese");
  // Repair this known source-side contact typo before shielding email bytes.
  text = text.replace(/\bc aitlin(?=\.bosworth@)/gi, "caitlin");
  // URLs and email addresses are identifiers: prose casing, camel-case spacing,
  // and sentence splitting must preserve their bytes. Match complete emails
  // before bare hostnames, including the source's optional "(@)" spelling.
  // Linden Tree's ShuHsienHo@gmail.com otherwise became Shu Hsien Ho@gmail.com.
  const urls = [];
  const urlPattern = new RegExp(
    `\\b(?:https?:\\/\\/|www\\.)[^\\s<>"')\\]}]+|\\b[a-z0-9._%+-]+(?:@|\\(@\\))[a-z0-9.-]+\\.[a-z]{2,}\\b|\\b(?:[a-z0-9-]+\\.)+(?:${KNOWN_TLDS})\\b(?:\\/[^\\s<>"')\\]}]*)?`,
    "gi",
  );
  let t = text.replace(urlPattern, (match) => {
    // Leave prose terminators visible to the sentence/boilerplate filters.
    const url = match.replace(/[.,;!?]+$/, "");
    const token = `\uE001${urls.push(url) - 1}\uE002`;
    return token + match.slice(url.length);
  });
  // Keep source-supplied brand/artwork spelling intact through camel-case
  // splitting and sentence capitalization, including sentence-initial iPad.
  const sourceNames = [];
  t = t.replace(/\b(?:OpenAI|ChatGPT|SketchUp|LinkedIn|OverDrive|LibKey|iPads?|iMovie|FlipaClip|DreamWorks|MacArthur|BayPiggies|WayV|eBay|patty chang: surfacing|JJJJ ?Jerome Ellis)\b/g,
    (name) => `\uE003${sourceNames.push(name) - 1}\uE004`);
  // Rich-text editors leak zero-width spacing into otherwise plain prose.
  // Keep word breaks, remove word-joiner/BOM noise, and leave ZWJ emoji and
  // the identifiers already masked above intact.
  t = t.replace(/\u200B/g, " ").replace(/[\u2060\uFEFF]/g, "");

  // Drop boilerplate "About this Event:" / "Text from presenter:" prefixes that
  // BiblioCommons feeds emit at the head of some descriptions. The content
  // immediately following is the real description; the label adds no info.
  t = t.replace(
    /^(?:About this Event|Text from presenter|Event Description|Event Details?|Description)\s*:\s*/i,
    "",
  );

  // Localist appends this empty section label directly to otherwise usable
  // prose. Strip it and restore terminal punctuation when the source supplied
  // none before the label.
  const hadTrailingEventDetails = /\s+Event Details:\s*$/i.test(t);
  t = t.replace(/\s+Event Details:\s*$/i, "").trim();
  if (hadTrailingEventDetails && t && !/[.!?]$/.test(t)) t += ".";

  // Cupertino Parks detail pages flatten a standalone registration button
  // into a final Register token after the substantive price/copy.
  t = t.replace(/\s+Register(?: Now)?\.?\s*$/, "").trim();

  // Bookshop and museum excerpts flatten signup buttons into body copy.
  // Remove only arrow-marked labels or a standalone trailing RSVP prompt;
  // keep purchase requirements, deadlines, contacts, and surrounding prose.
  t = t.replace(/\b(?:RSVP Now|Buy tickets now)\s*»\s*/g, "")
    .replace(/(^|[.!?])\s*Click to RSVP\s*$/, "$1").trim();

  // Straighten curly quotes. Source HTML and BiblioCommons feeds serve smart
  // quotes (U+2018/19/1A/1B for singles, U+201C/1D/1E/1F for doubles); the
  // recurring copy-edit commits straightening these are the visible symptom.
  t = t.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"');
  // Small grammar repairs in recurring library copy. URLs are masked above;
  // grades, durations, schedules, and participation requirements stay intact.
  t = t
    .replace(/\bgrades (K-[56])th\b/g, "grades $1")
    .replace(/\bAre you a student in (grades K-[56]) and need help with homework\?/g,
      "Are you a student in $1 who needs help with homework?")
    .replace(/\bWe have tutors for you to receive homework help, /g,
      "Tutors are available to help with homework on ")
    .replace(/\bWe have tutors for you to receive homework help on /g,
      "Tutors are available to help with homework on ")
    .replace(/(^|[.!?]\s+)Homework Coach can work\b/g,
      "$1The homework coach can work")
    .replace(/\bHigh and Middle Students welcome\./g,
      "High school and middle school students welcome.")
    .replace(/\bThis is a baby and caregivers program with\b/g,
      "This is a program for babies and caregivers with")
    .replace(/\b15 to 20 minute program\b/g, "15- to 20-minute program")
    .replace(/\btwenty to twenty-five minute storytime\b/g, "twenty- to twenty-five-minute storytime")
    .replace(/\bWitches Cauldron Slime\b/g, "Witches' Cauldron Slime")
    .replace(/\bSTEM related\b/g, "STEM-related")
    .replace(/\bflannel board story, fingerplay and a craft project with Children Librarian\b/g,
      "a flannel board story, fingerplay, and a craft project with a children's librarian")
    .replace(/\bhabrán juguetes\b/g, "habrá juguetes")
    .replace(/\bTime magazine, one of the Best (?:Ya|YA) Books of All Time\b/g,
      "Time magazine as one of the Best YA Books of All Time")
    .replace(/\bMonday Morning book club\b/g, "Monday Morning Book Club")
    .replace(/\bA perfect follow up to\b/g, "A perfect follow-up to")
    .replace(/\bcollection- (?=don't worry\b)/g, "collection — ")
    .replace(/\bhand- (?=it's up to you\b)/g, "hand — ")
    .replace(/\bMore details on your confirmed time-slot, and instruction to follow once registered\./g,
      "More details on your confirmed time slot and instructions will follow once you register.")
    .replace(/\bNo experience needed, we'll have all the supplies on hand, just bring\b/g,
      "No experience needed. We'll have all the supplies on hand; just bring")
    .replace(/\bClub meetings will convene weekly with an online meeting with\b/g,
      "Club meetings will convene online each week with")
    .replace(/\ban ELL facilitator, on Tuesdays,/g, "an ELL facilitator on Tuesdays,")
    .replace(/\bthe Zoom meeting, on the day\b/g, "the Zoom meeting on the day")
    .replace(/\bavaialble\b/g, "available")
    .replace(/\bDurateion\b/g, "Duration")
    .replace(/\bShowcasre\b/g, "Showcase")
    .replace(/\broll playing game\b/g, "role-playing game")
    .replace(/\bfolding and dying paper\b/g, "folding and dyeing paper")
    .replace(/\bThis event is program is\b/g, "This program is")
    .replace(/\bfor ages (18\+), it is an adult and senior only program\./g,
      "for ages $1; it is for adults and seniors only.")
    .replace(/\bThis workshop will include various prompts for participants to respond to, experiences fun drills, work in groups, & more!/g,
      "Participants will respond to various prompts, experience fun drills, work in groups, and more!")
    .replace(/\bOur Tech Mentor assistance can include,? but (?:is )?not limited to:/g,
      "Our Tech Mentor assistance includes, but is not limited to,")
    .replace(/\bTuesday afternoons in at\b/g, "Tuesday afternoons at")
    .replace(/\bThis series will run from Tuesday\. May\b/g,
      "This series will run from Tuesday, May")
    .replace(/\bas spaces allows\b/g, "as space allows")
    .replace(/\bputting it altogether\b/g, "putting it all together")
    .replace(/\bgrades K to3\b/g, "grades K to 3")
    .replace(/\bwill be able explore\b/g, "will be able to explore")
    .replace(/\bneedle works stitch-in\b/g, "needlework stitch-in")
    .replace(/\bparachutes of different shapes, sizes and material\b/g,
      "parachutes of different shapes, sizes and materials")
    .replace(/\bYou may take home or have fun making it in the library\./g,
      "You may take it home or have fun making it in the library.")
    .replace(/\bRed-Shoulder Hawk\b/g, "Red-Shouldered Hawk")
    .replace(/\bWe'll provide the supplies and brief slime making demo, you bring\b/g,
      "We'll provide the supplies and a brief slime-making demo; you bring")
    .replace(/\bwhile supplies and time lasts\b/g, "while supplies and time last")
    .replace(/\bstickers, stamps, and pens, you bring\b/g,
      "stickers, stamps, and pens; you bring")
    .replace(/\bThis is a drop in program\b/g, "This is a drop-in program")
    .replace(/\bThis class is for Beginners\./g, "This class is for beginners.")
    .replace(/\bweekly get together\b/g, "weekly get-together")
    .replace(/\bIt's evil lies\b/g, "Its evil lies")
    .replace(/\bRegistration Is Required\./g, "Registration is required.")
    .replace(/\bF ollow us\b/g, "Follow us")
    .replace(/\bThere will be snacks- feel free\b/g, "There will be snacks; feel free")
    .replace(/\bComo participar\?/g, "¿Cómo participar?")
    .replace(/\bcódigo QR de abajo\s*$/g, "código QR de abajo.")
    .replace(/\bA casual beginner friendly introduction to crocheting\./g,
      "A casual beginner-friendly introduction to crocheting.")
    .replace(/\bCrochet Club's current project: Scarfs\s*$/g,
      "Crochet Club's current project: scarves.")
    .replace(/\bSo you want to plant fruit trees, excellent!/g,
      "So you want to plant fruit trees? Excellent!")
    .replace(/\bare 'constructors', they travel\b/g,
      "are 'constructors'; they travel")
    .replace(/\bRead a book that has been adapted into a movie, pick an old favorite, or a book with a movie coming to theatres soon\./g,
      "Read a book that has been adapted into a movie. Pick an old favorite or a book with a movie coming to theatres soon.")
    .replace(/\bDream labs is an art integrated education program\b/g,
      "Dream Labs is an art-integrated education program")
    .replace(/\bCounty of Santa Clara- Office of the District Attorney\s*$/g,
      "County of Santa Clara — Office of the District Attorney.")
    .replace(/\btheir end of the year concert\b/g, "their end-of-the-year concert")
    .replace(/\bunder the direction of Dr\. Grant Knox\s*$/g,
      "under the direction of Dr. Grant Knox.")
    .replace(/\bhelp chose the route\b/g, "help choose the route")
    .replace(/\bto be present this year's Armanini Lecture\./g,
      "will present this year's Armanini Lecture.")
    .replace(/\bNorth America cities\b/g, "North American cities")
    .replace(/\bTrixie Mattel and Katya Zamo features\b/g,
      "Trixie Mattel and Katya Zamo feature")
    .replace(/\bAnd now, its back\b/g, "And now, it's back")
    .replace(/\bShen Yun 's\b/g, "Shen Yun's")
    .replace(/\bNutracker\b/g, "Nutcracker")
    .replace(/\bAny student looking to explore recovery, sobriety, or a life without substance use looks like\b/g,
      "Any student looking to explore what recovery, sobriety, or a life without substance use looks like");

  // This biography switches to first person inside otherwise third-person
  // prose. Require that context so a first-person author statement stays intact.
  if (t.includes("Dr. Peyser saw first-hand")) {
    t = t.replace(/(^|[.!?]\s+)(Interacting with people deciding what they wanted, or might not want, to know about their future seared these issues into) my heart\./g,
      "$1$2 her heart.");
  }

  // Short Story Social's flattened reading list loses the punctuation between
  // dated entries. Restore separators without changing dates or book titles.
  if (t.includes("Join our Short Story Social,") && /\b\d{4} Reading List\b/.test(t)) {
    const readingDate = "(?:January|February|March|April|May|June|July|August|September|October|November|December) \\d{1,2}(?:st|nd|rd|th)?";
    t = t
      .replace(new RegExp(`(\\b\\d{4} Reading List) (?=${readingDate})`, "g"), "$1: ")
      .replace(new RegExp(`([^\\s.;:!?])\\s+(${readingDate})\\s*-\\s*(?=")`, "g"), "$1; $2 - ")
      .replace(new RegExp(`\\b(${readingDate})-\\s*(?=")`, "g"), "$1 - ")
      .replace(/\bNo\. (\d+)-available\b/g, "No. $1 - available");
  }

  // Copy-desk repairs for recurring source prose. Keep these specific to the
  // supplied wording; URLs are masked, and no schedule or eligibility changes.
  t = t
    .replace(/\bpost doctoral researcher\b/g, "postdoctoral researcher")
    .replace(/\bspace and time in the Vintage Media Lab is limited\b/g,
      "space and time in the Vintage Media Lab are limited")
    .replace(/\bspace and seating is limited\b/g, "space and seating are limited")
    .replace(/\bFriends' of the Cambrian Library\b/g, "Friends of the Cambrian Library")
    .replace(/\bTopic list is subject to change, please\b/g, "Topic list is subject to change; please")
    .replace(/\bSuggested ages vary, please\b/g, "Suggested ages vary; please")
    .replace(/\bAdults and (?:seniors|Seniors) interested in learning the basics or need a refresher of how to play\b/g,
      "Adults and seniors who are interested in learning the basics or need a refresher on how to play")
    .replace(/\bdifferent ages and background\b/g, "different ages and backgrounds")
    .replace(/\bTheir Eyes were Watching God\b/g, "Their Eyes Were Watching God")
    .replace(/\bbetween (3 p\.m\.) to (4:30 p\.?m\.?)/g, "between $1 and $2")
    .replace(/\bbetween (\d{1,2}:\d{2} [APap][Mm]) - (\d{1,2}:\d{2} [APap][Mm])\b/g,
      "between $1 and $2")
    .replace(/\bParticipants will learn about propulsion and list then create their own rockets\./g,
      "Participants will learn about propulsion, then create their own rockets.")
    .replace(/\banyone interested in volunteering away their library fines, gaining service hours for school\/work or just wants to volunteer\./g,
      "anyone who is interested in volunteering away their library fines or gaining service hours for school/work, or who just wants to volunteer.")
    .replace(/\bto sign-in at the Information Desk\b/g, "to sign in at the Information Desk")
    .replace(/\ban in person adult English Language Learner\b/g,
      "an in-person adult English Language Learner")
    .replace(/\braffles prizes\b/g, "raffle prizes")
    .replace(/\bthree hour event\b/g, "three-hour event")
    .replace(/\( ages 11-18 \)/g, "(ages 11-18)")
    .replace(/Doors open at 5:30 p\.m\., program starts at 6 p\.m\./g,
      "Doors open at 5:30 p.m. The program starts at 6 p.m.")
    .replace(/\bRSVP is required, registration will open\b/g,
      "RSVP is required. Registration will open")
    .replace(/\bRegister Registration opens\b/g, "Registration opens")
    .replace(/\bThe Stanford Department of African and African American Studies in collaboration with the African Connections Research and Education Fund, Inc\. Present an Intimate Evening\b/g,
      "The Stanford Department of African and African American Studies, in collaboration with the African Connections Research and Education Fund, Inc., presents an Intimate Evening")
    .replace(/\bPlease join Italian Lecture Series\b/g, "Please join the Italian Lecture Series")
    .replace(/\bthe Future of Dante's Comedy a conversation\b/g,
      "the Future of Dante's Comedy, a conversation")
    .replace(/\blearn all about bike gears as well as the opportunity to ask\b/g,
      "learn all about bike gears and have the opportunity to ask")
    .replace(/\bMuch of the Santa Cruz Mountains are part\b/g,
      "Much of the Santa Cruz Mountains is part")
    .replace(/\b(The Department of Surgery invited Dr\. Herb Chen, Chair of the Department of Surgery at University of Alabama at Birmingham,) will present\b/g,
      "$1 to present");

  // Source-copy errors found by the October 28 copy pass. Match supplied
  // phrases rather than guessing at grammar in arbitrary names or quotes.
  // URLs are still masked, and all attendance details remain unchanged.
  t = t
    .replace(/\bnow there's new breakthroughs\b/g, "now there are new breakthroughs")
    .replace(/\bled by a talented, published illustrators\b/g,
      "led by talented, published illustrators")
    .replace(/\band True stories of the second World War\b/g,
      "and true stories of the Second World War")
    .replace(/\bbetween (\d{1,2}:\d{2})-(\d{1,2}:\d{2} [AP]M)\b/g,
      "between $1 and $2")
    .replace(/\blibrary staff who speaks Spanish and English\b/g,
      "library staff who speak Spanish and English")
    .replace(/\bThis event offered in Vietnamese\b/g, "This event is offered in Vietnamese")
    .replace(/, or receiving help submitting an online job application or other government document to learning a new online tool,/g,
      ", submitting an online job application or other government document, or learning a new online tool,")
    .replace(/\bPrograms is designed for adults and teens\b/g,
      "This program is designed for adults and teens")
    .replace(/\bdamage of loss of game pieces\b/g, "damage or loss of game pieces")
    .replace(/\bFor kids ages (\d+ and up) and their adult caregiver are welcome to attend\./g,
      "Kids ages $1 and their adult caregivers are welcome to attend.")
    .replace(/\ba LED candle\b/g, "an LED candle")
    .replace(/\bBillingual(?= ¡)/g, "Bilingual.")
    .replace(/\bUse this e Resource\b/g, "Use this e-resource")
    .replace(/\ball ages, Please wear your costumes\b/g,
      "all ages. Please wear your costumes")
    .replace(/\bPlease arrive early, registrants' spots\b/g,
      "Please arrive early; registrants' spots")
    .replace(/\bAcademy Award -winning\b/g, "Academy Award-winning")
    .replace(/\bDiwali, a festival of lights by making\b/g,
      "Diwali, a festival of lights, by making")
    .replace(/\bteen oriented book club\b/g, "teen-oriented book club")
    .replace(/\b(\d+) Registrants will receive\b/g, "$1 registrants will receive")
    .replace(/\b(\d+-\d+) year olds\b/g, "$1-year-olds")
    .replace(/\bvolunteer run organization\b/g, "volunteer-run organization")
    .replace(/\bHalloween themed\b/g, "Halloween-themed")
    .replace(/\bOpen to Teens and Pre-Teens\b/g, "Open to teens and pre-teens")
    .replace(/\bNo Registration Required\b/g, "No registration required")
    .replace(/\bwriting in real world applications\b/g, "writing in real-world applications")
    .replace(/\bhacerlo to mismo\b/g, "hacerlo tú mismo")
    .replace(/¡No es necesario que traiga nada excepto usted mismo y tal vez un amigo o dos\./g,
      "¡No es necesario que traiga nada excepto usted mismo y tal vez un amigo o dos!")
    .replace(/\bEsta serie será enseñado únicamente en Inglés\./g,
      "Esta serie será enseñada únicamente en inglés.")
    .replace(/\bhabla español y ingles\./g, "habla español e inglés.")
    .replace(/¡Inscríbete ahora, espacio es limitado!/g,
      "¡Inscríbete ahora! ¡El espacio es limitado!")
    .replace(/\bLeer textos sencillos y escribirás oraciones básicas\./g,
      "Leer textos sencillos y escribir oraciones básicas.")
    .replace(/(^|[.!?]\s+)Buscas apoyo para avanzar en tu carrera\?/g,
      "$1¿Buscas apoyo para avanzar en tu carrera?")
    .replace(/^（ELL） （ELL） \(ADA\) (?=Join us for an in-person adult English Language Learner)/,
      "");

  // Restore the boundaries of flattened library headings and item lists.
  // Every supplied item, clock, age restriction, and contact remains present.
  t = t
    .replace(/\bLEGOs will be supplied Join the building fun\b/g,
      "LEGOs will be supplied. Join the building fun")
    .replace(/\bCars 2nd Wednesday: Superhero Obstacle Course \(ages 3-8\) 3rd Wednesday: LEGO Duplo Blocks 4th Wednesday: Cars 5th Wednesday: LEGO Duplo Blocks Recommended/g,
      "Cars; 2nd Wednesday: Superhero Obstacle Course (ages 3-8); 3rd Wednesday: LEGO Duplo Blocks; 4th Wednesday: Cars; 5th Wednesday: LEGO Duplo Blocks. Recommended")
    .replace(/\bThursdays, (1:30 PM - 2:30 PM) September: (3, 10, 17, 24) October: (1, 8, 15, 22, 29) November: (5),12, 19 December: (3, 10, 17) More information/g,
      "Thursdays, $1. September: $2; October: $3; November: $4, 12, 19; December: $5. More information")
    .replace(/\b(The Basics|Grammar and Vocabulary Club|Conversation Club)- (?=An? (?:beginner|intermediate|advanced) program)/g,
      "$1 - ")
    .replace(/\*?Please note, This is mostly a social group\b/g,
      "Please note: This is mostly a social group")
    .replace(/\blearn basic Arithmetic\. Including addition\b/g,
      "learn basic arithmetic, including addition")
    .replace(/\bRegistration and Data Privacy Registration is required\./g,
      "Registration and data privacy: Registration is required.")
    .replace(/\bOctober 3rd October 10th\./g, "October 3rd and October 10th.")
    .replace(/\b(10:30-11:00 AM) Storytime: (11:00-12:00 PM) Stay & Play Thank you/g,
      "$1: Storytime; $2: Stay & Play. Thank you")
    .replace(/\b(MPA Rating: PG-13) (104 minutes\.)/g, "$1. $2")
    .replace(/\bconsumer rights and the latest frauds Materials and assistance\b/g,
      "consumer rights and the latest frauds. Materials and assistance")
    .replace(/\b(Runtime: 1 hour 15 minutes) Rating: PG This program/g,
      "$1. Rating: PG. This program")
    .replace(/\bWednesday, August 26 Wednesday, September 30 Wednesday, October 28 This event\b/g,
      "Wednesday, August 26; Wednesday, September 30; Wednesday, October 28. This event")
    .replace(/\bHow to Access Check\b/g, "How to access: Check")
    .replace(/\bWhat to Bring Laptop Sd Card, Memory Card USB Drive, Flash Drive or Memory Stick External Hard Drive Your Vintage Media!/g,
      "What to bring: laptop; SD card, memory card; USB drive, flash drive or memory stick; external hard drive; your vintage media!")
    .replace(/\bPrinting Using email Connecting to Wi-Fi Creating documents Accessing library resources Registering for an appointment/g,
      "printing; using email; connecting to Wi-Fi; creating documents; accessing library resources. Registering for an appointment")
    .replace(/\bTheir Eyes Were Watching God by Zora Neale Hurston The Teacher of Nomad Land by Daniel Nayeri What to Expect:/g,
      "Their Eyes Were Watching God by Zora Neale Hurston; The Teacher of Nomad Land by Daniel Nayeri. What to expect:")
    .replace(/\bAppointment Required Please call\b/g, "Appointment required. Please call")
    .replace(/\bSpace Available Medicare Without Stress — Free, Unbiased Help Confused about Medicare\?/g,
      "Space available. Medicare Without Stress — Free, Unbiased Help. Confused about Medicare?")
    .replace(/\bMedicare Enrollment Original Medicare \(Part A & B\) Medicare Advantage Plans \(Part C\) Prescription Drug Coverage \(Part D\) Supplemental Insurance \(Medigap\) Limited Income Programs for Medicare Medicare and Medi-Cal Options Tips for Avoiding Medicare Fraud Call/g,
      "Medicare enrollment; Original Medicare (Part A & B); Medicare Advantage plans (Part C); prescription drug coverage (Part D); supplemental insurance (Medigap); limited income programs for Medicare; Medicare and Medi-Cal options; tips for avoiding Medicare fraud. Call")
    .replace(/\bHow to set up the game tiles and understand them - The flow of the game - Make sets during the game - How to win it Learning/g,
      "How to set up the game tiles and understand them; the flow of the game; making sets during the game; how to win. Learning")
    .replace(/\bplaying the game: - How to\b/g, "playing the game: how to")
    .replace(/\bInformation Desk Must sign\b/g, "Information Desk; must sign")
    .replace(/\(parents must sign for those under the age of 18\) Must be able/g,
      "(parents must sign for those under the age of 18); must be able")
    .replace(/\b(full session(?: \([^)]*\))?) Anyone under\b/g, "$1; anyone under")
    .replace(/\bparent\/guardian No experience or special skills necessary Training and supplies will be provided\b/g,
      "parent/guardian. No experience or special skills necessary. Training and supplies will be provided.")
    .replace(/\bExplore watercolor through simple, approachable techniques Discover how repetition and color create movement and harmony Build confidence with the elements of art through playful composition Foster relaxation, mindfulness, and joyful creative expression Designed/g,
      "Explore watercolor through simple, approachable techniques; discover how repetition and color create movement and harmony; build confidence with the elements of art through playful composition; foster relaxation, mindfulness, and joyful creative expression. Designed")
    .replace(/\bHighlights include: -The little-known internment of Italian Americans alongside Japanese and German communities -The devastation of family-run industries like fishing in California -Stories of resilience, cultural erasure, and rediscovery -Legislation and resolutions acknowledging past injustices Lindsay/g,
      "Highlights include: the little-known internment of Italian Americans alongside Japanese and German communities; the devastation of family-run industries like fishing in California; stories of resilience, cultural erasure, and rediscovery; legislation and resolutions acknowledging past injustices. Lindsay")
    .replace(/\bwith Skate Open Spaces Free pizza\b/g, "with Skate Open Spaces; free pizza")
    .replace(/\bCrafts Raffle drawing at 4:30 PM A few things/g,
      "Crafts; raffle drawing at 4:30 PM. A few things")
    .replace(/\bthe attendee's name All attendees\b/g, "the attendee's name. All attendees")
    .replace(/\bCostumes are welcome and encouraged, however please\b/g,
      "Costumes are welcome and encouraged; however, please")
    .replace(/\bfor roller skating Many thanks\b/g, "for roller skating. Many thanks")
    .replace(/^(?:Summiting in Search of Manzanitas|Winter Ramble at Rancho) \| Midpeninsula Regional Open Space District Skip to main content Show Mobile Menu (Approximately \d+(?:\.\d+)? miles\.)$/,
      "$1");

  // Restore boundaries between flattened library sessions and activities,
  // retaining the supplied clocks, room names, and participation conditions.
  t = t.replace(/\b(AM|PM)\s+(?=Sesión\s+\d+\s*:)/g, "$1; ")
    .replace(/(\(Adobe Room; henna line closes at [^)]+\))\s+(?=Rangoli\b)/g, "$1; ")
    .replace(/You'll learn how to: Start the game; What the tiles mean; The rules of the game and how to win; How to create sets and play\./g,
      "You'll learn: how to start the game; what the tiles mean; the rules of the game and how to win; and how to create sets and play.");

  // STEAM and Science Sundays feeds flatten their dated lists into one line.
  // Limit separators to these series and retain every supplied date and topic.
  if (/\bSTEAM adventure\b/.test(t) && /\bOctober \d+ - Robot Trick-or-Treat\b/.test(t)) {
    t = t.replace(/([^\s.!?;]) (?=(?:October|November) \d{1,2} - )/g, "$1; ")
      .replace(/\bCanceled for Thanksgiving (?=(?:Appropriate|Recommended) for ages)/g,
        "Canceled for Thanksgiving. ");
  }
  if (t.includes("Conduct a new experiment each Sunday!") && t.includes("November 1st: The Lost Key")) {
    t = t.replace(/([^\s.!?;]) (?=November \d{1,2}(?:st|nd|rd|th):)/g, "$1; ")
      .replace(/\bVibrations and Sound Registration is required/g,
        "Vibrations and Sound. Registration is required");
  }

  // Scraped horizontal rules and translated link labels carry no event copy.
  t = t.replace(/_{5,}\.?/g, " ").replace(/\.;+[,.]?/g, ".");
  t = t.replace(/\s+bolg:,+\s*\(Overdrive\)\.\s*Overdirve:,+\s*Hoopla:\s*\(ADA\)\s*$/i, "");
  t = t.replace(/\b(Schedule|Agenda):(?=\d)/g, "$1: ");
  t = t.replace(/\b(\d{4}) (?=(?:Join us|Join the festivities|Beginning November|Get in the Spirit)\b)/g, "$1. ");
  t = t.replace(/\b(Recommended Ages?: \d+-\d+|Ages \d+-\d+) (?=This event)/g, "$1. ");
  t = t.replace(/\bGaby Castro-Moroder is Back\b/g, "Gaby Castro-Moroder is back");
  t = t.replace(/\ba Free hands-on Vermicomposting workshop\b/g, "a free hands-on vermicomposting workshop");
  t = t.replace(/\bDr\. Dr\./g, "Dr.");
  t = t.replace(/([!?])\.(?!\.)/g, "$1");
  t = t.replace(/\bfor short! — Free movie events/g, "for short! Free movie events");
  t = t.replace(/^YOU MAY BE Photographed, Videotaped AND\/OR Recorded Please be advised/g,
    "You may be photographed, videotaped and/or recorded. Please be advised");

  // Preserve the complete age/ID requirement before discarding a clipped
  // refund clause. Do not guess the missing refund policy.
  t = t.replace(/(Any ticket holder unable to present valid identification indicating that they are at least \d+ years of age will not be admitted to this event), and will not be eligible for(?:…|\.{3})\s*$/g, "$1.");
  t = t.replace(/^Flex Schedule: Please be aware that there are certain games that are subject to flexible scheduling and the date and time of those games may be changed from what is currently reflected on the(?:…|\.{3})\s*$/,
    "Flex Schedule: Some games are subject to flexible scheduling, so their dates and times may change.");
  t = t.replace(/\b(Run Time: \d+ minutes) with no(?:…|\.{3})\s*$/g, "$1.");
  t = t.replace(/\b(corner of Main and State Streets) in(?:…|\.{3})\s*$/g, "$1.");
  t = t.replace(/\b(\d{1,2}:\d{2} PM to \d{1,2}:\d{2} PM) with sign-ups starting(?:…|\.{3})\s*$/g, "$1.");
  t = t.replace(/^(Sparta Meet & Greet Package \(VIP1\))- One general admission ticket- Early entry into the venue- Exclusive meet and greet with Sparta- Personal photograph with Sparta- Intimate Q&A with Sparta- Solo Jim(?:…|\.{3})\s*$/,
    "$1: one general admission ticket; early entry into the venue; exclusive meet and greet with Sparta; personal photograph with Sparta; intimate Q&A with Sparta.");

  // Rich-text library lists also arrive as plain words with all item breaks
  // lost. Restore only these supplied item labels, preserving every service,
  // contact, and appointment condition in the surrounding copy.
  t = t.replace(
    /Basic smartphone, tablet, and computer help;? Setting up and using Email;? Downloading and using apps;? Making video calls \(Zoom, FaceTime, Google Meet, etc\.\);? Browsing the internet \(search engine basics, making simple searches, etc\.\);? Navigating the SJPL website and digital resources(?:;? How to use (?:the )?311 app)?\.?(?= \*?Please note:)/g,
    (list) => "basic smartphone, tablet, and computer help; setting up and using email; downloading and using apps; making video calls (Zoom, FaceTime, Google Meet, etc.); browsing the internet (search engine basics, making simple searches, etc.); navigating the SJPL website and digital resources"
      + (/How to use (?:the )?311 app\.?$/.test(list) ? "; how to use the 311 app." : "."),
  );
  t = t.replace(/\. \*Please note: Tech Mentor/g, ". Please note: Tech Mentor");
  t = t.replace(
    /Ayuda básica con teléfonos inteligentes, tabletas y computadoras;? Configurar y usar el correo electrónico;? Descargar y usar aplicaciones;? Hacer videollamadas \(Zoom, FaceTime, Google Meet, etc\.\);? Navegar por internet \(conceptos básicos de motores de búsqueda, hacer búsquedas simples, etc\.\);? Navegar el sitio web y los recursos digitales de SJPL;? Cómo usar la aplicación 311\.? \* Ten en cuenta:/g,
    "ayuda básica con teléfonos inteligentes, tabletas y computadoras; configurar y usar el correo electrónico; descargar y usar aplicaciones; hacer videollamadas (Zoom, FaceTime, Google Meet, etc.); navegar por internet (conceptos básicos de motores de búsqueda, hacer búsquedas simples, etc.); navegar el sitio web y los recursos digitales de SJPL; cómo usar la aplicación 311. Ten en cuenta:",
  );
  t = t.replace(
    /Submitting an online job application: Downloading an e-book/g,
    "Submitting an online job application; downloading an e-book",
  );
  t = t.replace(/\bOffered in English, or Tiếng Việt\./g, "Offered in English or Tiếng Việt.");
  t = t.replace(
    /Setting up an email account, composing & sending emails, using email attachments Web searches and basic data entry Learning the basics of Microsoft Word and Excel and web-based productivity software such as Google docs Using the library's pay-for-print and photocopy machines Downloading apps on your phone or tablet And much more!/g,
    "setting up an email account, composing & sending emails, using email attachments; web searches and basic data entry; learning the basics of Microsoft Word and Excel and web-based productivity software such as Google Docs; using the library's pay-for-print and photocopy machines; downloading apps on your phone or tablet; and much more!",
  );
  t = t.replace(/\bFree, No [Rr]egistration [Rr]equired\s*$/g, "Free. No registration required.");
  // Santana Row's schedule loses every list boundary in its HTML excerpt.
  // Restore separators without changing its supplied clocks or place names.
  if (/Entertainment Schedule: 10:30 AM – 10 PM: Brunch at Zazil\b/.test(t)) {
    t = t.replace(/(\(Altars\)|Cultural Pop-Up Market|\(by Blue Bottle Coffee\)|Santana Row Park|El Jardín Tequila Bar)(?=\d)/g, "$1; ");
    t = t.replace(/\bPark; 3– /g, "Park; 3 – ");
    t = t.replace(/\bMariachi at Zazil\s*$/g, "Mariachi at Zazil.");
  }
  t = t.replace(
    /^Modern Hel Tour Pre-Show VIP M&G Ticket Includes:- GA Ticket & Early Venue Entry \(1 hour prior to doors\)- Early Merch Access- Exclusive Poster- Photo \/ Signing Opportunity- Acoustic Set\s*$/,
    "Modern Hel Tour pre-show VIP M&G ticket includes: GA ticket & early venue entry (1 hour prior to doors); early merch access; exclusive poster; photo / signing opportunity; acoustic set.",
  );
  t = t.replace(
    /help with: Changing a tire Adjusting gears and brakes Identifying that mysterious noise, and more!/g,
    "help with changing a tire, adjusting gears and brakes, identifying that mysterious noise, and more!",
  );
  t = t.replace(
    /Prevención del cáncer Factores de riesgo Síntomas Detección, diagnóstico y tratamiento Dos participantes/g,
    "prevención del cáncer; factores de riesgo; síntomas; detección, diagnóstico y tratamiento. Dos participantes",
  );
  // Comma runs from flattened SCCLD/SJPL link lists ("Chinese.,,, For",
  // "Thursdays,, 1:30 PM"). Runs before sentence splitting, which otherwise
  // leaves a stray "Chinese., For".
  t = t.replace(/\.,{2,}/g, ".").replace(/,{2,}/g, ",");

  // Two SJPL/SCCLD failure modes leave reader-visible translation debris:
  // 1. a complete English description followed by orphaned full-width CJK
  //    punctuation and a flattened translated repeat; and
  // 2. a metadata-only remnant such as "30 。:,, (Overdrive) ... Hoopla".
  // Preserve a complete English lead, discard the translated tail, and blank
  // the metadata-only form so the event's clean one-sentence blurb can render.
  if (
    /[「」『』，。！？、]/u.test(t)
    && (t.match(/\b[A-Za-z]{2,}\b/g) || []).length <= 6
    && /\b(?:Overdrive|Overdirve|Hoopla|ADA)\b/i.test(t)
  ) {
    return "";
  }
  t = t.replace(/\s*Offered in-person, in English or\.\s*/gi, " ");
  t = t.replace(
    /\s+Các lớp thiền\b[\s\S]*?(?=For accessibility accommodations\b)/u,
    " ",
  );
  const orphanCjkPunctuation = t.search(/[「」『』，。！？、]/u);
  if (orphanCjkPunctuation >= 80) {
    const englishLead = t.slice(0, orphanCjkPunctuation).trim();
    if (/[.!?]["')\]]*$/.test(englishLead)) t = englishLead;
  }

  // SCCLD's recurring Falun Dafa listing flattens three benefit phrases and
  // the schedule into one run-on. Keep every supplied fact while restoring a
  // readable sentence boundary and parallel structure.
  t = t.replace(
    /Relieve Stress and anxiety;? Increase energy and vitality;? Improve physical health\.? Friday afternoons, 1-3 PM In the Auditorium\.?/gi,
    "Relieve stress and anxiety, increase energy and vitality, and improve physical health. Classes meet Friday afternoons from 1 to 3 PM in the auditorium.",
  );

  // BiblioCommons (SJPL) descriptions fuse the "ADA Accommodation Requests"
  // link label into body copy — mid-string before a translated repeat of the
  // listing, or as a dangling tail with no terminator on the sentence before
  // it. The trailing-fragment guard further down only fires when the label
  // stands alone after a terminated sentence, so nightly copy-edit passes kept
  // re-stripping the rest by hand. Drop the label (and its Spanish/Vietnamese
  // counterparts, plus the "-----" rule separating English from translation)
  // wherever it sits.
  t = t
    .replace(/\s*\b(?:ADA\s+)?Accommodations?\s+Requests?\b(?:\s*\(ADA\))?/gi, " ")
    .replace(/\s*\bSolicitud(?:es)?\s+de\s+(?:adaptaciones|acomodaci[oó]n|accesibilidad)\s+ADA\b/gi, " ")
    .replace(/\s*ADA\s+Yêu cầu Phương tiện để tham gia chương trình/g, " ")
    .replace(/\s-{3,}\s/g, " ");

  // Strip trademark/copyright/service-mark glyphs from body copy — parity with
  // cleanTitle (which strips them from titles) and the venue-name cleaner.
  // Feeds emit "LEGO® fans unite" and "Cake Picnic™phenomenon"; the glyph is
  // visual noise. When it sits wedged between two word characters with no
  // space (the Cake Picnic™phenomenon case) replace it with a space so the
  // words don't fuse — otherwise just drop it. A later \s{2,} collapse tidies
  // any double space left behind ("LEGO® " → "LEGO  " → "LEGO ").
  t = t.replace(/([A-Za-z0-9])[®©™℠℗](?=[A-Za-z0-9])/g, "$1 ").replace(/[®©™℠℗]/g, "");

  // LibCal can flatten a LibraryAware subscription URL into prose. The CTA
  // sentence itself is removed below, but its query string is split at `?`
  // first and survives as a reader-visible sentence: "Showonlynewsletterlists=true".
  // This token is form plumbing, never event copy, so remove it before the
  // sentence splitter gets a chance to detach it from the URL.
  t = t.replace(/\bshowonlynewsletterlists\s*=\s*(?:true|false)\b/gi, " ");

  // Ticketmaster `info` fields sometimes open with asterisk-wrapped show
  // annotations: `*21+..... Doors/show start time 8:00pm*`. The block contains
  // no `.!?` outside the dot-runs and is fused to the following real content
  // with no whitespace, so the sentence splitter pulls the whole annotation +
  // first real sentence into a single chunk that no BOILERPLATE_SENTENCE_PATTERN
  // matches — the preamble leaks into description search/city-page text.
  // Strip only blocks containing an age tag (`\d+\+`) or `Doors/show start`,
  // so substantive emphasized text is retained.
  t = t.replace(
    /\s*\*\s*[^*]*?(?:\d+\+|Doors\/show\s+start)[^*]*?\*\s*/gi,
    " ",
  );
  // Descriptions render as plain text. Drop balanced source emphasis marks,
  // retaining their contents; word boundaries keep Magik*Magik, multiplication
  // and unpaired footnote markers intact. URLs remain masked above.
  t = t.replace(/(^|[\s([{])(\*{1,3})(?=\S)([^*]*?\S)\s*\2(?=$|[\s,.;:!?)}\]])/g,
    "$1$3");

  // Strip stray space before terminal punctuation ("Birds !", "Social ,",
  // "Passage ;"). Source feeds wrap and re-flow text leaving these. Restricted
  // to , ; . ! ? — colons can be valid styled separators ("Topic : Talk").
  t = t.replace(/\s+([,.;!?])/g, "$1");

  // Insert a missing space AFTER a colon wedged between two letters
  // ("Cohousing:Intentional Neighborhoods" → "Cohousing: Intentional ...").
  // Mirror of cleanTitle's colon fix — Meetup group names and feed bodies drop
  // the space in "Title:Subtitle". Letter-only on both sides so clock times
  // (1:00), ratios (2:1), and URLs (https://) stay untouched. This was a
  // recurring manual copy-edit in the event JSON that got wiped on every
  // regen — handle it upstream so it sticks.
  t = t.replace(/([A-Za-z]):([A-Za-z])/g, "$1: $2");

  // Tighten the `. "` artifact at end-of-string — Kepler's and SCU description
  // bodies emit a stray space between a clause-terminating period and the
  // closing quote of a tail quoted phrase (`...as an "urgent manifesto. "`).
  // Run before sentence-splitting so the closing quote pairs with the period
  // and the trailing-fragment-drop step below doesn't strip it as a lone quote.
  t = t.replace(/\.\s+"\s*$/, '."');

  // Collapse repeated terminal punctuation in body copy ("Be a Mini Maker!!!!"
  // from a SJPL BiblioCommons description). Mirror of cleanTitle's collapse so
  // titles and bodies normalize the same way.
  t = t.replace(/!{2,}/g, "!").replace(/\?{2,}/g, "?");

  // Restore basic separators that source flatteners drop. The comma rule is
  // letter-only so numbers remain untouched; clock normalization only inserts
  // the missing space and does not alter the represented time.
  t = t.replace(/([A-Za-z\u00C0-\u024F]),(?=[A-Za-z\u00C0-\u024F])/g, "$1, ");
  t = t.replace(/(\d)([ap]m)\b/gi, (_, digit, meridiem) => `${digit} ${meridiem.toUpperCase()}`);
  t = t.replace(/\bfirst[ -]come(?:,\s*|[ -]+)first[ -]served?\b/gi, (phrase) =>
    phrase[0] === "F" ? "First-come, first-served" : "first-come, first-served",
  );
  t = t.replace(/\b([Ff])or Ages\b/g, (_, initial) => `${initial}or ages`);

  // San Jose Theaters occasionally flattens its page-navigation links into the
  // end of an otherwise complete description.
  t = t.replace(/\s+>\s+(?:San Jose Civic Events Calendar|Visitor FAQs|San Jose(?:\s+.*)?(?:…|\.\.\.)?)$/i, "").trim();

  // Fix common typos before sentence-level processing.
  for (const [pat, fix] of DESC_TYPO_FIXES) {
    t = t.replace(pat, (m, ...rest) => {
      // Preserve original case of the first letter; for "preformance(s)" pattern,
      // append the trailing 's' if present.
      const trailingS = typeof rest[0] === "string" ? rest[0] : "";
      const replacement = fix + trailingS;
      if (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()) {
        return replacement.charAt(0).toUpperCase() + replacement.slice(1);
      }
      return replacement;
    });
  }
  t = t.replace(/\bAn evening of Choral Music\b/g, "An evening of choral music");
  t = t.replace(
    /At the Almaden Branch you can make a 30-minute appointment to assist you with:/g,
    "At the Almaden Branch, you can make a 30-minute appointment for assistance with:",
  );
  t = t.replace(/\bBY Appointment Only One appointment\b/g, "By appointment only. One appointment");
  t = t.replace(
    /We have tutors for you to receive Free homework help with a trained tutor every/g,
    "Trained tutors offer free homework help every",
  );
  t = t.replace(
    /Presenter: Amy Yang Certified Qigong Instructor International Neijin Qigong Academy Instruction will be in English and Mandarin Thursdays, August 6 through October 8, 2026 11 AM--12:30 PM\./g,
    "Presenter: Amy Yang, certified Qigong instructor, International Neijin Qigong Academy. Instruction will be in English and Mandarin on Thursdays, August 6 through October 8, 2026, from 11 AM to 12:30 PM.",
  );
  t = t.replace(
    /Discover the restorative power of Qigong in this 90-minute group practice combines/g,
    "Discover the restorative power of Qigong in this 90-minute group practice, which combines",
  );

  // Restore separators lost when library/newsletter HTML lists flatten into
  // prose. Match explicit labels and sentence openings, leaving every supplied
  // date, clock, room, age, contact and attendance requirement in place.
  t = t.replace(/\bTech mentoring and Computer 1-on-1 assistance\b/g, "Tech mentoring and computer 1-on-1 assistance");
  t = t.replace(/\bA Volunteer Tech Mentor\/computer coach\b/g, "A volunteer tech mentor / computer coach");
  t = t.replace(/\bMaterials will be provided, recommended for ages (\d+(?:[-–]\d+|\+)) Free\./g,
    "Materials will be provided. Recommended for ages $1. Free.");
  t = t.replace(/\band movie begins at\b/g, "and the movie begins at");
  t = t.replace(/\b([APap][Mm]) (?=(?:Adults need|This program|Free|Please note|Wearing signature orange overalls)\b)/g, "$1. ");
  t = t.replace(/\b([APap][Mm]|noon) (?=Stay & Play(?::| \d))/g, "$1; ");
  t = t.replace(/\b(Storytime|Stay & Play) (?=\d{1,2}:\d{2})/g, "$1: ");
  t = t.replace(/\bcontinue the fun together (?=Storytime:)/g, "continue the fun together. ");
  t = t.replace(/\bSubmit the registration form (?=To schedule)/g, "Submit the registration form. ");
  t = t.replace(/([^.!?;:\s])\s+(?=ESL \d{3} Course Information:)/g, "$1. ");
  t = t.replace(/\b(ESL \d{3} Reading & Writing \d+) (?=What will you learn)/g, "$1. ");
  t = t.replace(/\bCourse Information (?=Starts:)/g, "Course Information: ");
  t = t.replace(/([^.!?;:\s])\s+(?=(?:Ends|Class Days|Meeting Days|Ending Time|Instructor|Where):)/g, "$1; ");
  t = t.replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (?=Time:)/g, "$1; ");
  t = t.replace(/\bInstructor: TBD (?=We will assist)/g, "Instructor: TBD. ");
  t = t.replace(/([^.!?;:\s]) (?=Before the classes start,|For accessibility accommodations\b)/g, "$1. ");
  t = t.replace(/\b(AM|PM) In Our Program Room (?=[A-Z][a-z]+ \d)/g, "$1 in our program room; ");
  t = t.replace(/\b(AM|PM) In Our Program Room (?=Classic Library copies)/g, "$1 in our program room. ");
  t = t.replace(/\bFor Adults, Ages (\d+\+) (?=We thank)/g, "For adults, ages $1. ");
  t = t.replace(/\b(an interactive \d+ minutes of): Catchy Songs & Silly Rhymes Gentle Movement & Baby Sign Language Short Books perfect for little eyes Stick around/g,
    "$1 catchy songs & silly rhymes; gentle movement & baby sign language; and short books perfect for little eyes. Stick around");
  t = t.replace(/\b(AM|PM) (?=(?:Children's Room|Main Room) \d)/g, "$1; ");
  t = t.replace(/\b(AM|PM) (?=Sunday Hours:)/g, "$1. ");
  t = t.replace(/\b(Bargain Room|Children's Room|Main Room|All Rooms) (?=\d)/g, "$1: ");
  if (/\b(?:Saturday|Sunday) Hours:/.test(t)) t = t.replace(/\b(AM|PM)$/, "$1.");
  t = t.replace(/\b(\d{4}) (?=Saturday, [A-Z][a-z]+ \d{1,2} \|)/g, "$1. ");
  t = t.replace(/\b(AM|PM) (?=(?:Saturday|Sunday), [A-Z][a-z]+ \d{1,2} \|)/g, "$1; ");
  t = t.replace(/\b(King Plaza|Downtown Library) (?=Saturday, [A-Z][a-z]+ \d{1,2},)/g, "$1; ");
  t = t.replace(/\bDowntown Library (?=Workshops supported by)/g, "Downtown Library. ");
  t = t.replace(/\b([APap][Mm]) (?=Community Room \d)/g, "$1; ");
  t = t.replace(/\b(Room \d+[A-Z]) (?=On |Cupertino Library)/g, "$1. ");
  if (/\bSpooky Movies Festival\b/.test(t)) {
    t = t.replace(/\ba Triple feature\b/g, "a triple feature");
    t = t.replace(/\bmovies (?=\d{1,2}:\d{2} [AP]M -)/g, "movies: ");
    t = t.replace(/([^.!?;:\s]) (?=\d{1,2}:\d{2} [AP]M -)/g, "$1; ");
    t = t.replace(/([^.!?;:\s]) (?=Sunday, [A-Z][a-z]+ \d)/g, "$1. ");
  }
  t = t.replace(/(following dates: )([^.!?]+?)(?= Are you interested in volunteering)/g, (_, label, dates) =>
    label + dates.replace(/(\b\d{1,2}) (?=(?:January|February|March|April|May|June|July|August|September|October|November|December) \d)/g, "$1; ") + ".");

  // Recover from prior-regen artifacts where p.m./a.m. was already split into
  // "p. M." (capital M, space after period). The mask below only matches the
  // intact "p.m." form, so without this step the broken text passes through
  // unchanged. Case-sensitive: only the uppercase-M regression is targeted.
  t = t.replace(/(\d)\s*([pa])\. M\./g, "$1 $2.m.");
  t = t.replace(/(\d)\s*([pa])\. M,/g, "$1 $2.m.,");
  t = t.replace(/(\s)([pa])\. M\./g, "$1$2.m.");
  t = t.replace(/(\s)([pa])\. M,/g, "$1$2.m.,");
  // Raw BiblioCommons clocks also omit the gap ("4:30p.m."). Without
  // inserting it first, the abbreviation mask's word boundary never matches
  // and this very pass creates a fresh "4:30p. M." regression.
  t = t.replace(/(\d)\s*([ap])\.\s*m\./gi,
    (_, digit, meridiem) => `${digit} ${meridiem.toLowerCase()}.m.`);

  // Repair domains/emails previously split by a source flattener before the
  // period-masking sentence splitter sees them (sccld. org -> sccld.org).
  t = repairSpacedDomainDots(t);

  // Source-side title-cased acronyms in body text (BiblioCommons title-cases
  // some acronyms in descriptions, not just titles).
  t = t.replace(/\bAanhpi\b/g, "AANHPI");
  t = t.replace(/\bFopal\b/g, "FOPAL");
  // Broadcaster initials in the library's author biography; URLs remain masked.
  t = t.replace(/\b(?:Cnbc|Msnbc)\b/g, (initials) => initials.toUpperCase());

  // Mask abbreviations so their internal periods don't trip the sentence splitter.
  for (const [pat, sub] of ABBR_MASK_PAIRS) t = t.replace(pat, sub);

  // Mask domain hostnames ("sccld.org", "interland3.donorperfect.net") and
  // decimals ("1.5-hour", "24.3%") so their dots survive sentence-splitting.
  t = maskDomainAndDecimalDots(t);

  // Downcase ALL-CAPS runs of 4+ uppercase letters (preserve common acronyms).
  // Same logic as cleanTitle but applied to body text.
  const KEEP_UPPER = new Set([
    ...SOURCE_EVENT_ACRONYMS,
    "ICYMI", "LGBTQ", "LGBTQIA", "BIPOC", "STEAM", "LEGO",
    "SJSU", "SJPL", "SJPD", "SJFD", "FIFA", "UEFA", "ESPN", "STEM", "AAPI", "ACLU",
    "NASA", "IEEE", "YMCA", "YWCA", "ROTC", "FEMA", "NOAA", "WWII", "UCLA",
    "AAVE", "ADHD", "PTSD", "ISSS",
    // SJPL partner; mirrored from cleanTitle. YTI uses KEEP_UPPER_SHORT below.
    "AACI",
    // South Bay / arts venues
    "SJMA", "MACLA", "SJZ", "SVLG", "SJDA", "SCCC", "MOFAD", "SVCF", "VTAA", "VTAS",
    "BAGI", "CHCP", "PWHL", "ABBA",
    "SUSD", "CSA", "CEFCU", "USF", "JT",
    "SJMADE", "SCCFD", "SCVMC", "PACL", "SJDT", "LGPNS",
    // Los Gatos-Monte Sereno Police Department. The Town of Los Gatos
    // newsletter titles its programs "LGMSPD Community Police Academy";
    // without coverage the 4+ pass rendered that as "Lgmspd" on the card.
    "LGMSPD",
    // School districts (mostly title-only, but BiblioCommons body copy
    // occasionally name-drops them — keep parity with cleanTitle's list).
    "PAUSD", "SJUSD", "FUHSD", "MVWSD",
    // Misc
    "USPS", "USPTO", "WIPO", "USDA", "FBI", "CIA", "NSA", "EPA", "FDA",
    "MIT", "UCSF", "UCSC", "UCLA", "UCSD", "UCSB", "UCD",
    "AAPI", "AAJA", "NAHJ", "NABJ", "GLAAD", "ACLU",
    "AARP", "NAACP", "NAMI", "SCORE",
    // Sports leagues / clubs that appear in body copy. 4-letter members of the
    // same set added to cleanTitle's KEEP_UPPER — body text only runs the 4+
    // rule so 3-letter PGA/CSU don't need entries here.
    "LAFC", "NWSL", "WNBA", "LPGA", "NCAA",
    // Medical / academic acronyms (4+ letters only at this body-level rule).
    "AIDS", "RDMS",
    // Heritage-month and library-system acronyms that appear in BiblioCommons
    // (SCCL) and Localist (SJSU) description copy. Without them the 4+ rule
    // downcases "AANHPI Heritage Month" → "Aanhpi" and the SJSU library's
    // "Africana, Asian American, Chicano, Native American (AAACNA) Studies
    // Center" → "(Aaacna)".
    "AANHPI", "AAACNA",
    // Library/program acronyms that may appear in body copy alongside their
    // title parentheticals. Mirrored from cleanTitle's KEEP_UPPER so body
    // text doesn't drift out of sync with the title.
    "TLAB", "HICAP",
    // Japanese American Citizens League — mirrored from cleanTitle's KEEP_UPPER.
    "JACL",
    // "Bring Your Own Book" book club acronym — SJPL ships it in titles like
    // "BYOB (Bring Your Own Book) Book Club". 4 letters, survives the 4+ pass,
    // but the 2+ second pass downcases it once the surrounding title (with the
    // long parenthetical) tips into mixed case.
    "BYOB",
    // Mirrored from cleanTitle's KEEP_UPPER — SHRM-CP / SHRM-SCP body copy in
    // SJSU's HR-prep listings, HTML/JSON in BiblioCommons computer-help
    // descriptions, DCBC in Kepler's Deep Cuts Book Club series text.
    "SHRM", "HTML", "JSON", "DCBC",
    // Mirrored from cleanTitle's KEEP_UPPER (4-letter only — the body rule below
    // runs the 4+ pass): NUMU = New Museum Los Gatos, SBDC = Small Business
    // Development Center, ACGA = Assoc. of Clay & Glass Artists of CA. The
    // shorter siblings (CMT/BMR/CRC/ASL/UX/UXR) are never matched by the 4+ rule.
    "NUMU", "SBDC", "ACGA",
    // United Nations Association Film Festival — mirrored from cleanTitle's
    // KEEP_UPPER. Palo Alto City Library screening copy repeats the acronym in
    // the body ("UNAFF presents…"), so the 4+ body rule mangled it there too.
    // The shorter siblings added alongside it (JMZ/MRI/PD/MD) are never
    // matched by this 4+ rule and need no entry.
    "UNAFF",
    // Greater Los Altos Chinese Association — the History Museum's Mid-Autumn
    // Festival copy spells it out then parenthesizes "(GLACA)", which the 4+
    // body rule shipped as "(Glaca)" on 2026-09-15. SFMOMA is mirrored from
    // cleanTitle's KEEP_UPPER for the Sunnyvale senior-trip body copy.
    "GLACA", "SFMOMA",
    // Mission Chamber Orchestra of San José — the Hammer Theatre copy uses the
    // bare initialism mid-sentence ("MCOSJ Season Opening Concert") as well as
    // in the parenthetical, so the shape guard below doesn't reach it.
    "MCOSJ",
    // Current civic/library copy: California's public-affairs committee and
    // the Bay Area Linux user group.
    "SPAC", "LISA", "ATER", "CISA", "TICC", "SCCLD",
  ]);
  // A parenthesized ALL-CAPS run is an acronym being introduced after its
  // spelled-out name — "Bay Area Quiz Club (BAQC)", "Mission Chamber Orchestra
  // of San José (MCOSJ)", "International Association of Privacy Professionals
  // (IAPP)" — never shouting. Six of those shipped as "(Baqc)"/"(Mcosj)"/
  // "(Iapp)" on 2026-09-15; the shape is the guard, so no list entry is needed.
  t = t.replace(/\b[A-Z]{4,}\b/g, (w, offset, src) => (
    KEEP_UPPER.has(w) || isRomanEventNumeral(w) || (src[offset - 1] === "(" && src[offset + w.length] === ")")
      ? w
      : w[0] + w.slice(1).toLowerCase()
  ));
  // Contraction recovery: mirror of the cleanTitle apostrophe-S fix. When the
  // 4+ rule downcases an ALL-CAPS run (PHOEBE BERMAN → Phoebe Berman) but the
  // trailing 'S sits past the apostrophe word boundary, it stays uppercase
  // ("Phoebe Berman'S Gonna Lose IT" from Kepler's Brooke Averick description).
  // Downcase any uppercase letters that sit after a Titlecased word + apostrophe
  // and end at a word boundary. Same conservative shape as cleanTitle —
  // requires the leading run to have lowercase so "JFK'S" / "FBI'S" stay intact.
  t = t.replace(/([A-Z][a-z]+)'([A-Z]+)\b/g, (_, w, suffix) => w + "'" + suffix.toLowerCase());

  // Mc-prefixed surnames are the one closed-up shape the lowercase+uppercase
  // splitter below hits every single time — the 2026-09-17 issue printed the
  // Third Thursdays host as "Mighty Mike Mc Gee", and the same day's events
  // file carried 22 more (Kelly Mc Gonigal, Ian Mc Ewan, Mc Clellan Ranch
  // Preserve, Mr. Mc Feely…). The McFly line further down was this defect
  // patched one name at a time. Mark the c→Cap boundary before the splitters
  // run and close it back up right after, so only a "Mc" the SOURCE already
  // wrote closed-up is protected — "MC Hammer" never reaches this branch.
  t = t.replace(/\bMc(?=[A-Z][a-z])/g, "Mc");
  // Insert space between concatenated words ("NIGHTSat" → "NIGHTS at", "USAMex" → "USA Mex")
  // — split all-caps run before a Cap+lowercase WORD prefix. Requires 2+
  // trailing lowercase letters so pluralized acronyms ("DVDs", "CDs", "URLs")
  // stay intact instead of becoming "DV Ds".
  t = t.replace(/([A-Z]{2,})([A-Z][a-z]{2,})/g, "$1 $2");
  // — split lowercase + uppercase boundary ("nightSat" → "night Sat").
  t = t.replace(/([a-z])([A-Z])/g, "$1 $2");
  t = t.replace(/Mc/g, "Mc");
  // Normalize 1-2 letter all-caps fragments left over from prior step ("EN" preserved if before all-caps)
  // Only rewrites words wedged between mixed-case neighbors — keeps "EN" in "Rock EN Espanol" lowercased.
  // KEEP_UPPER_SHORT protects 3-letter acronyms ("The ESL Conversation Club")
  // which the wedge rule would otherwise downcase to "The Esl Conversation Club".
  const KEEP_UPPER_SHORT = new Set([
    ...SOURCE_EVENT_ACRONYMS,
    "ESL", "ELL", "BBQ", "CEO", "CFO", "CTO", "CPR", "AED", "API", "DIY",
    "FBI", "GED", "ICU", "IRS", "LED", "MLB", "MLS", "NBA", "NFL", "NHL",
    "PAC", "POV", "PSA", "SAT", "SAP", "SCU", "SJZ", "SUV", "TBA", "TBD",
    "USA", "USB", "VPN", "VHS", "FAQ", "JFK", "MLK", "FDA", "CDC", "ICE",
    "TSA", "EPA", "DOJ", "DUI", "PTA", "PTO", "HOA", "VFW", "BTS", "EDM",
    "RNB", "NPR", "PBS", "PGA", "CSU", "HIV", "MFA", "BFA", "MBA", "RVT",
    "CNM", "UFC", "MMA", "WWE", "AEW",
    // Mirrored from cleanTitle KEEP_UPPER — 3-letter institutional designations
    // that can appear inside body copy and would be downcased by the wedge rule
    // if surrounded by mixed-case neighbors ("Catholic JST programs offer…").
    "HSI", "JST", "ICA", "SCC", "ID", "ACL", "CSA", "USF", "JT",
    "YTI",
    // Football-club designation: SJSU's CSU-alumni-night mailer for Bay FC
    // wrote "be a part of the Bay FC Legacy" in body copy. The wedge rule
    // matched "Bay " + FC + " Legacy" and downcased FC → "Fc" because the
    // 2-letter club designation wasn't mirrored from cleanTitle's KEEP_UPPER.
    // FC is unambiguously a football-club abbreviation in English body copy.
    "FC",
    // Book and equipment lists introduce these acronyms between title words.
    "YA", "SD",
  ]);
  t = t.replace(/(?<=[A-Z][a-z]+ )([A-Z]{2,3})(?= [A-Z][a-z])/g, (w) => (KEEP_UPPER_SHORT.has(w) || isRomanEventNumeral(w)) ? w : w[0] + w.slice(1).toLowerCase());
  // Reunite known compound brand names broken by the lowercase+uppercase splitter.
  // The split rule above turns "PayPal" → "Pay Pal"; restore them here so brand
  // copy ("Pay Pal Park") survives polishing intact.
  t = t.replace(/\bPay Pal\b/g, "PayPal");
  // Recover the exact previously split Model Spec credit as well as keeping
  // fresh OpenAI source spelling masked above. Ordinary "open AI" prose stays.
  t = t.replace(/\bOpen AI(?='s Model Spec\b)/g, "OpenAI");
  // Academic degree, split by the same lowercase-to-uppercase rule.
  t = t.replace(/\bPh D\b/g, "PhD");
  // Ticketmaster CrossFit Games + Sierra Nevada VIP lounge feeds leak the
  // sponsor "NetApp" and brand "CrossFit" as two-word splits ("Net App Celly
  // Lounge", "Cross Fit Games"). Both are single-word brand marks.
  t = t.replace(/\bNet App\b/g, "NetApp");
  t = t.replace(/\bCross Fit\b/g, "CrossFit");
  // These names also occur intact in the published event title or venue.
  // Restore them after the generic splitter, including previously split copy.
  t = t.replace(/\bSMa Rt Station\b/gi, "SMaRT Station");
  t = t.replace(/\bSTE Mtober\b/gi, "STEMtober");
  t = t.replace(/\be WEAR\b/g, "eWEAR");
  t = t.replace(/\bour Annual STEMtober science celebration\b/g, "our annual STEMtober science celebration");
  // Los Gatos Music in the Park performer The BentPeter Band uses a closed-up
  // stage name; the generic camel-case splitter must not rewrite that proper noun.
  t = t.replace(/\bBent Peter\b/g, "BentPeter");
  // Ticketmaster drag listings reference "Ru Pauls Drag Race"; DESC_TYPO_FIXES
  // restores the possessive as "RuPaul's", which the splitter above then breaks
  // into "Ru Paul's". Close it back up to the official one-word stage name.
  t = t.replace(/\bRu Paul(?='s\b)/g, "RuPaul");
  // CHM body copy name-drops Steve Jobs's post-Apple venture "NeXT" — the
  // lowercase+uppercase splitter turns it into "Ne XT". Single-word brand mark
  // (1985 founding through 1996 Apple acquisition).
  t = t.replace(/\bNe XT\b/g, "NeXT");
  // Japanese American Museum of San Jose styles itself "JAMsj" in its own
  // newsletters and on jamsj.org; the splitter rule above turns "JAMsj" into
  // "JA Msj" because the ([A-Z]{2,})([A-Z][a-z]{2,}) shape matches JA + Msj.
  // Same family of fix as PayPal/NetApp/CrossFit/NeXT — single-word brand mark
  // that the camel-splitter pulls apart.
  t = t.replace(/\bJA Msj\b/g, "JAMsj");
  // Consumer-tech brand marks the camel-splitter pulls apart: SJPL computer-help
  // listings write "PowerPoint", Palo Alto library uses "YouTube", inbound
  // ICS feeds drop "iPhone" — all become "Power Point" / "You Tube" / "i Phone"
  // after the [a-z][A-Z] splitter. Reunite them so brand copy reads correctly.
  t = t.replace(/\bPower Point\b/g, "PowerPoint");
  t = t.replace(/\bYou Tube\b/g, "YouTube");
  t = t.replace(/\bFace Time\b/g, "FaceTime");
  t = t.replace(/\bJava Script\b/g, "JavaScript");
  // iPhone is tricky — lowercase "i" is rare as a word, but "I Phone" at a
  // sentence start would be a real two-word phrase. Only reunite the lowercase
  // form ("i Phone") since that's the only camel-split shape that produces it.
  t = t.replace(/\bi Phones?\b/g, (m) => m.endsWith("s") ? "iPhones" : "iPhone");
  // SJPL library tech-help listings write "WiFi" (no hyphen) — the camel
  // splitter turns it into "Wi Fi". The brand is officially Wi-Fi (Wi-Fi
  // Alliance trademark), so reunite to the hyphenated canonical form rather
  // than the closed-up WiFi the source used.
  t = t.replace(/\bWi Fi\b/g, "Wi-Fi");
  // Back to the Future the Musical body copy ("When Marty McFly finds himself
  // transported back to 1955…") becomes "Marty Mc Fly" after the camel
  // splitter hits the c→F boundary. McFly is a single-word surname brand mark
  // (the character + the UK band of the same spelling).
  t = t.replace(/\bMc Fly\b/g, "McFly");
  // SJPL writes the Vietnamese American youth dance group "VietSteps" as one
  // word (Moon Festival at Cambrian, K-Pop class at Santa Teresa); the splitter
  // turned it into "Viet Steps" and the 2026-09-17 events file carried both
  // spellings. Same family as PayPal/NetApp/CrossFit/NorCal.
  t = t.replace(/\bViet Steps\b/g, "VietSteps");
  // Palo Alto library's youth group is NeuroSphere in its own event copy;
  // preserve that proper name after the generic camel-case splitter.
  t = t.replace(/\bNeuro Sphere\b/g, "NeuroSphere");
  // The name of the 3D printing software survives the camel-case split.
  // https://github.com/OrcaSlicer/OrcaSlicer
  t = t.replace(/\bOrca Slicer\b/g, "OrcaSlicer");
  // Preserve verified names from the community/library feeds after splitting.
  // Primary spellings: fabmo.org, defrankcenter.org, calmatters.org/about,
  // chompshop.com/collections/chompsaws/products/chompsaw, and Palo Alto's
  // ArtSEE listings (paloalto.bibliocommons.com/events/6ac8309f377296003a4ab25d).
  // Scope ArtSEE to its program name and DeFrank to Billy's full name.
  t = t.replace(/\bFab Mo\b/g, "FabMo");
  t = t.replace(/\bBilly De Frank\b/g, "Billy DeFrank");
  t = t.replace(/\bChomp Saw\b/g, "ChompSaw");
  t = t.replace(/\bArt See(?= Expression\b)/g, "ArtSEE");
  t = t.replace(/\bCal Matters\b/g, "CalMatters");
  // Publisher and studio spellings in library author/screening listings.
  // Preserve these names after camel-case splitting, including the source's
  // inconsistent casing, so a refresh cannot undo verified corrections.
  // https://www.penguinrandomhouse.ca/books/600424/venco-by-cherie-dimaline/9780735277236
  // https://sidexsidestudios.com/project/transmilitary/
  t = t.replace(/\bVen ?[Cc]o\b/g, "VenCo");
  t = t.replace(/\bTrans ?[Mm]ilitary\b/g, "TransMilitary");
  t = t.replace(/\bSide XSide\b/g, "SideXSide");
  // The studio credits SXSW; the all-caps pass above otherwise writes Sxsw.
  t = t.replace(/\bSxsw\b/g, "SXSW");
  // The author's library bio misspells Aurora as Aura. Correct only the
  // identified novel's copy; CSFFA and AILA confirm its respective honors.
  // https://www.csffa.ca/wp-content/uploads/2024/08/2024-Aurora-results-grids.pdf (page 1)
  // https://ailanet.org/literature_awards/2024-awards/
  if (/\bFuneral Songs for Dying Girls\b/.test(t)) {
    t = t.replace(/\bAura Award\b/g, "Aurora Award").replace(/\bAila Honor Book\b/g, "AILA Honor Book");
  }
  // "NorCal" (Northern California, as in NorCal Academy of Performing Arts) is a
  // closed-up single token; the lowercase+uppercase splitter pulls it into
  // "Nor Cal". Capital-N "Nor Cal" only ever comes from that split — a genuine
  // "neither … nor Cal" conjunction would be lowercase "nor" — so reuniting is
  // safe. Same family as PayPal/NetApp/CrossFit/NeXT/McFly.
  t = t.replace(/\bNor Cal\b/g, "NorCal");
  // The library styles its science/arts program STEaM; the camel-case rule
  // above must not leave its final letter detached in body copy.
  t = t.replace(/\bSTEa M\b/g, "STEaM");

  // BiblioCommons bodies concatenate a newsletter CTA onto the end of the
  // preceding sentence with no terminator between them ("...by Michael Chabon
  // - December Sign up for the library newsletter and never miss another
  // program!"). Insert the missing break so the anchored newsletter pattern in
  // BOILERPLATE_SENTENCE_PATTERNS drops the CTA and leaves the real copy — the
  // reading list, in that case — standing. Requires a capital "Sign": a
  // lowercase mid-sentence "sign up for our newsletter" is prose inside a
  // sentence the anchored pattern already handles from its own start.
  t = t.replace(
    /(\w)\s+(Sign up for (?:our|the|any of our)\b[^.!?]*\bnewsletters?\b)/g,
    "$1. $2",
  );

  // Keep the complete SJSU program heading when the preview clips the next
  // paragraph. The sentence splitter otherwise mistakes "op." for a stop.
  t = t.replace(
    /^Performers: The Takács Quartet Program: Beethoven: String Quartet in B-flat Major, op\. (\d+)(?=\s+The Ira F\. Brilliant Center\b|$)/i,
    "The Takács Quartet performs Beethoven's String Quartet in B-flat major, opus $1.",
  );

  // Split into sentences and drop boilerplate. Capture trailing closers
  // (`"`, `'`, `)`, `]`) as part of the terminator group so a quoted clause
  // ending the sentence (`...as an "urgent manifesto for our tumultuous time."`)
  // doesn't split into `...time.` + lone `"`, which the drop-trailing-noise
  // step below would then strip as an unclosed-quote artifact.
  // These feeds cap previews at about 200 characters, often midway through
  // a sentence. Keep complete supplied sentences; an empty description lets
  // the event's separately generated blurb render. Short rhetorical ellipses
  // remain intentional copy. Segmenter recognizes U.S./Dr./initials, unlike
  // splitting on every period (which can strand half an abbreviation).
  if ((text.length >= 140 && /(?:…|\.{3})["')\]]*\s*$/.test(t)) || /^\s*…\s*$/.test(t)) {
    // Intl can mistake the H. in "Cecil H. Green Library" for a terminator.
    // Protect a middle initial before a surname, including Lan A. Li. Let an
    // actual new sentence after an abbreviated name ("Mallik K. You'll…") split.
    const previewText = t.replace(/\b([A-Z][a-z]+ [A-Z])\.(?=\s+(?!(?:You|The|This|That|Join|Learn|Meet|Here|It|In|On|At|All|With|From|An|A|Please)\b)[A-Z][a-z]+\b)/g,
      `$1${DOT_PLACEHOLDER}`)
      // A preview can stop immediately after the initial ("John L.…").
      // Keep that period inside the clipped sentence so it is dropped whole.
      .replace(/\b([A-Z][a-z]+ [A-Z])\.(?=\s*(?:…|\.{3})["')\]]*\s*$)/g,
        `$1${DOT_PLACEHOLDER}`);
    const previewSentences = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(previewText)];
    while (previewSentences.length && /(?:…|\.{3})["')\]]*\s*$/.test(previewSentences.at(-1).segment)) {
      previewSentences.pop();
    }
    t = previewSentences.map((sentence) => sentence.segment).join("").trim();
  }
  const sentences = t.match(/[^.!?]+[.!?]+["'’”)\]]*|[^.!?]+$/g) || [t];
  const kept = sentences.filter((s) => {
    const trimmed = s.trim();
    if (!trimmed) return false;
    // A named branch and an offline signup method are actionable even after
    // links are stripped. Vineland's Cricut lab gives both in this sentence.
    // https://sjpl.bibliocommons.com/v2/events/6944505e8d33cc4900c6294b
    if (/^(?:please )?call or (?:stop by|visit) (?:the )?[\p{L} '’.-]+ Library to register in advance[.!]?$/iu.test(trimmed)) return true;
    return !BOILERPLATE_SENTENCE_PATTERNS.some((re) => re.test(trimmed));
  });

  // Drop a trailing no-terminator fragment when it follows a complete sentence
  // and signals truncation noise. Two recurring sources:
  // 1. CHM RSS teasers cut mid-sentence at a "[…] Read more" link; the boilerplate
  //    strip removes the link suffix but leaves the dangling pre-text behind
  //    (e.g. Steve Jobs in Exile: "...called NeXT. Though often described as his \"wilderness").
  // 2. BiblioCommons feeds concatenate accessibility-metadata section headers
  //    into description bodies without separators (e.g. SJPL Bingo:
  //    "...join us! ADA Accommodation Requests").
  // Conservative — only fires when there's a prior terminated sentence AND the
  // dangling fragment carries a clear noise signal (unclosed quote or known
  // metadata label). Short legit fragments ending mid-phrase are preserved.
  if (kept.length > 1) {
    const last = kept[kept.length - 1].trim();
    const prev = kept[kept.length - 2].trim();
    const endsSentence = (s) => /[.!?…]["'’”)\]]*$/.test(s);
    const isBracketTruncation = /\[(?:…|\.\.\.)\]\s*$/.test(last);
    if ((!endsSentence(last) || isBracketTruncation) && endsSentence(prev)) {
      const tailQuotes = (last.match(/"/g) || []).length;
      const totalQuotes = (kept.join(" ").match(/"/g) || []).length;
      // A closing quote after a question mark may belong to an opening quote
      // in an earlier fragment. Drop only a tail that introduces an unmatched
      // quote; a balanced question/subtitle must survive as complete copy.
      const hasUnclosedQuote = tailQuotes % 2 === 1 && totalQuotes % 2 === 1;
      const isMetadataLabel = /^(ADA Accommodation Requests|Wheelchair Accessible|Reading Levels|Hearing Loop|Audio Description|Closed Captioning|Sign Language Interpretation|Sensory[\s-]?Friendly|Accessibility Features?|Special Accommodations?)\b/i.test(last);
      // Bare call-to-action verb left dangling when the scraper truncated the
      // CTA sentence mid-phrase (e.g. "...accompanied by an adult. Register"
      // from a cut "Register at the door"). The complete CTA forms are dropped
      // upstream by BOILERPLATE_SENTENCE_PATTERNS, but a lone trailing verb with
      // no object slips through. It's never substantive prose — drop it.
      const isCtaFragment = /^(Register|RSVP|Sign\s?up|Tickets?|Buy\s+tickets?|Get\s+tickets?|Learn\s+more|More\s+info|Read\s+more|Details)(\s+(now|here|online|today))?[.!]?$/i.test(last);
      if (hasUnclosedQuote || isMetadataLabel || isCtaFragment || isBracketTruncation) kept.pop();
    }
  }

  t = kept.join(" ").replace(/\s+/g, " ").trim();

  // Ellipses continue the source sentence; their final dot is not a full
  // stop. Still capitalize after single/doubled stops (deduped below), ! or ?.
  t = t.replace(/(^|[!?]\s+|(?<!\.)\.{1,2}\s+)([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
  // Hammer supplies "IMAGES" and lowercase "and performance". Match after
  // ALL CAPS and sentence casing, so the existing repair works on the first
  // source pass as well as on already-rendered copy.
  t = t.replace(/\bSJSU Dance presents Images the annual Fall showcase of student choreography\. And performance\./g,
    "SJSU Dance presents Images, the annual fall showcase of student choreography and performance.");
  // The question mark belongs to the TV show's title, not a sentence break.
  t = t.replace(/\bWhose Line Is It Anyway\? Are proud\b/g, "Whose Line Is It Anyway? are proud");
  t = t.replace(/\bJane! Celebrates\b/g, "Jane! celebrates");

  // Restore masked abbreviations (must run after capitalization so an "a.m."
  // at the start of a sentence isn't accidentally re-cased to "A.m.")
  for (const [pat, sub] of ABBR_RESTORE_PAIRS) t = t.replace(pat, sub);

  // Restore domain/decimal placeholder dots.
  t = restoreDomainAndDecimalDots(t);

  // Sentence-initial capitalization above upcases a URL that follows a period
  // ("...deductible. Https://www.plus1.org/"); schemes are lowercase.
  t = t.replace(/\bHttps?:\/\//g, (m) => m.toLowerCase());
  // Doubled terminators left when an abbreviation's own period meets the
  // sentence period ("5:30 p.m.. Free", "just for adults.. Supplies"). Exactly
  // two dots — a three-dot ellipsis is left alone.
  t = t.replace(/([^.\s])\.\.(?!\.)/g, "$1.");
  // Fused age/lead-time tags from SCCLD and SJPL copy: "ages12+" → "ages 12+",
  // "7+days prior" → "7+ days prior".
  t = t.replace(/\b(ages?)(\d)/gi, "$1 $2").replace(/(\d\+)(?=[A-Za-z])/g, "$1 ");
  // Finish these complete source sentences without adding punctuation to bare
  // links, contact details, price labels, or potentially truncated fragments.
  t = t.replace(/\b(Please note that this is for ages \d+\+)$/, "$1.");
  t = t.replace(/^(SJSU Dance presents Emerging\b.+\band Chafin Seymour)$/, "$1.");
  t = t.replace(/;(?=["'][A-Za-z])/g, "; ");
  // Doubled function words from hand-edited listings ("vote on on them",
  // "located at at 50 N. Fourth St."). Limited to prepositions/articles that
  // are never legitimately repeated.
  t = t.replace(/\b(at|on|of|to|the|and|for|with|from|by)\s+\1\b/gi, "$1");
  // Quote padding from BiblioCommons markup: `" Mi nombre es Emilia "` →
  // `"Mi nombre es Emilia"`. Anchored so the opening quote must follow a space
  // (or start) and the closing one must precede space/punctuation — otherwise
  // the pattern would pair a closing quote with the next opening quote
  // (`"book club" for fans and "The Shroud"`) and eat the words between.
  t = t.replace(/(^|\s)"\s+([^"]+?)\s+"(?=[\s,.;:!?)]|$)/g, '$1"$2"');

  // Sentence splitting treats each dotted initial as its own sentence. Restore
  // this established band name after the split/rejoin pass.
  t = t.replace(/\bW\. A\. S\. P\. Is\b/g, "W.A.S.P. is");
  // Official jazz quartet styling. The generic camel-case/all-caps passes can
  // split PUBLIQuartet into "Publi Quartet" when re-polishing stored copy.
  t = t.replace(/\bPUBLI Quartet\b/gi, "PUBLIQuartet");

  // Run after prose casing/splitting as well as at ingest: DeSpain otherwise
  // becomes De Spain again. URLs are still masked so their bytes stay intact.
  t = fixProperNouns(t);

  // Casing, camel-case splitting and English-display cleanup can expose copy
  // errors only after the earlier repairs have run (eResources → e Resources,
  // REGISTRATION IS REQUIRED → Registration Is Required, CJK → stray commas).
  // Finish those repairs on the first source pass. Identifiers and protected
  // names are still masked; schedules and attendance terms remain intact.
  t = cleanDisplayCopy(t)
    .replace(/\be (Resources|Books)\b/g, (_, word) => `e-${word.toLowerCase()}`)
    .replace(/\bBY Appointment Only One appointment\b/g, "By appointment only. One appointment")
    .replace(/\bRegistration Is Required\./g, "Registration is required.")
    .replace(/\bFree, No Registration Required\b/g, "Free. No registration required.")
    .replace(/\bWe have tutors for you to receive Free homework help with a trained tutor every\b/g,
      "Trained tutors offer free homework help every")
    .replace(/\ba Free hands-on Vermicomposting workshop\b/g, "a free hands-on vermicomposting workshop")
    .replace(/\bCrochet Club's current project: Scarfs\s*$/g, "Crochet Club's current project: scarves.")
    .replace(/\b(\d{4}) (?=(?:Join us|Join the festivities|Santana Row|Beginning November|Get in the Spirit)\b)/g, "$1. ")
    .replace(/\.;+[,.]?/g, ".")
    .replace(/,{2,}/g, ",")
    .replace(/\s+bolg:,+\s*\(Overdrive\)\.\s*Overdirve:,+\s*Hoopla:\s*\(ADA\)\s*$/i, "")
    .replace(/^YOU MAY BE Photographed, Videotaped AND\/OR Recorded Please be advised/g,
      "You may be photographed, videotaped and/or recorded. Please be advised")
    .replace(/\bRock En Espanol NIGHT\b/g, "Rock En Espanol Night")
    // Some sources retain partial list punctuation or merge a heading into
    // its first sentence. Finish these repairs after casing, with source URLs
    // and names still protected; keep schedules and attendance terms intact.
    .replace(/\bGoogle docs\b/g, "Google Docs")
    .replace(/\bBrief Bio of Arlene Samsel Arlene Samsel\b/g, "Brief bio of Arlene Samsel: Arlene Samsel")
    .replace(/\bFall Fest at the Farmers' Market Extra special\b/g, "Fall Fest at the Farmers' Market. Extra special")
    .replace(/\bBooker Prize – shortlisted\b/g, "Booker Prize–shortlisted")
    .replace(/\band performance by 2025 International Klein Competition Winner\b/g,
      "and a performance by 2025 International Klein Competition Winner")
    .replace(/\bThis event is Free to attend\b/g, "This event is free to attend")
    .replace(/\ba Halloween fun filled day\b/g, "a fun-filled Halloween day")
    .replace(/\bfashion forward rapper\b/g, "fashion-forward rapper")
    .replace(/\bcoming of age novels\b/g, "coming-of-age novels")
    .replace(/\bin the conference room, there are always extra seats!/g,
      "in the conference room; there are always extra seats!")
    .replace(/\bWe supply you the character type and short script, you supply\b/g,
      "We supply you the character type and short script; you supply")
    .replace(/\bSeating is limited, registration required\./g, "Seating is limited; registration required.")
    .replace(/\bParticipants are encouraged to pre-register, however drop-ins are also considered\./g,
      "Participants are encouraged to pre-register; however, drop-ins are also considered.")
    .replace(/\bfor a poetry reading and in conversation\b/g, "for a poetry reading and conversation")
    .replace(/\banother heartwarming entertainment\b/g, "more heartwarming entertainment")
    .replace(/\bNo Registration Required, Materials Will Be Provided\b/g,
      "No registration required. Materials will be provided.")
    .replace(/\bfor IN Library Use Only\b/g, "for in-library use only")
    .replace(/\bthe fourth and Last Tuesdays\b/g, "the fourth and last Tuesdays")
    .replace(/^¨ /, "")
    .replace(/\bspeaking and listening skills ¨ No registration required\./g,
      "speaking and listening skills. No registration required.")
    .replace(/\bcorreo electronico\b/g, "correo electrónico")
    .replace(/\buna targeta de la biblioteca\b/g, "una tarjeta de la biblioteca")
    .replace(/\bSan Jose Open Mic -When\b/g, "San Jose Open Mic: When")
    .replace(/\s+What time is the Open Mic\?\s*$/g, "")
    .replace(/(\(|\[)\s+/g, "$1")
    .replace(/\s+(\)|\])/g, "$1")
    .replace(/…\./g, "…")
    // Narrow source-copy typos and fused headings, rather than guessing names
    // or completing a sentence whose missing words may carry factual details.
    .replace(/\bH ow\b/g, "How")
    .replace(/\bconcer t\b/g, "concert")
    .replace(/\bi n-person\b/g, "in-person")
    .replace(/\bIntrdouction\b/g, "Introduction")
    .replace(/\bwonderous\b/g, "wondrous")
    .replace(/\bshakey eggs\b/g, "shaky eggs")
    .replace(/\bto be by signed by\b/g, "to be signed by")
    .replace(/\bDr, Carol Peyser\b/g, "Dr. Carol Peyser")
    .replace(/\bJoin as at the Village Square Homework Club\./g, "Join us at the Village Square Homework Club.")
    .replace(/\bThis program supported by Friends of Village Square Branch Library\./g,
      "This program is supported by Friends of Village Square Branch Library.")
    .replace(/\bWe will be painting mini canvases, enjoy some snacks and watch\b/g,
      "We will paint mini canvases, enjoy some snacks and watch")
    .replace(/\bWe will countdown to noon\b/g, "We will count down to noon")
    .replace(/\bOutta Pocket tour Outta Pocket Tour\b/g, "Outta Pocket Tour")
    .replace(/\bnot having a computer, /g, "not having a computer; ")
    .replace(/\bPlease note, that\b/g, "Please note that")
    .replace(/\bon Monday and Wednesdays\b/g, "on Mondays and Wednesdays")
    .replace(/\btheir parent and caregivers\b/g, "their parents and caregivers")
    .replace(/\bRegistration is required a Talleres\b/g, "Registration is required. Talleres")
    .replace(/\bour volunteer, Kids\b/g, "our volunteer. Kids")
    .replace(/\bNo dance experience is needed just bring\b/g, "No dance experience is needed; just bring")
    .replace(/\bwe will be discussing, The Berry Pickers\b/g, "we will be discussing The Berry Pickers")
    .replace(/\bNo registration required, just drop in\./g, "No registration required; just drop in.")
    .replace(/\bMarch Free\. No registration required\./g, "March. Free. No registration required.")
    .replace(/\bcomedic relief May 20:/g, "comedic relief. May 20:")
    .replace(/\bFree This program is developed\b/g, "Free. This program is developed")
    .replace(/\b5:00 pm the Storytime librarian\b/g, "5:00 pm. The Storytime librarian")
    .replace(/\bhas given many meditation workshops and retreats which has enabled\b/g,
      "has given many meditation workshops and retreats which have enabled")
    .replace(/\bRecommended for ages 7 and up caregivers are welcomed to join;/g,
      "Recommended for ages 7 and up. Caregivers are welcome to join;")
    .replace(/\bSchool 's competitive robotics team\b/g, "School's competitive robotics team")
    .replace(/\bPhilosophy for Life A friendly reading and discussion group\b/g,
      "Philosophy for Life: A friendly reading and discussion group")
    .replace(/\bInstructor: Sang-ah Choi Materials:/g, "Instructor: Sang-ah Choi. Materials:")
    .replace(/\bShenshen Zhang, pipa Wildly\b/g, "Shenshen Zhang, pipa. Wildly")
    .replace(/^Abstract Understanding reservoir evolution\b/g, "Abstract: Understanding reservoir evolution")
    .replace(/\b(\d+:\d+ AM)\. -(\d+:\d+ PM)\b/g, "$1 - $2")
    .replace(/\bplaying with LEGO's supports\b/g, "playing with LEGOs supports")
    .replace(/\bMeetup event by BAy Pi Ggies\./g, "Meetup event by BayPiggies.")
    .replace(/\bResearch & Brew– a showcase\b/g, "Research & Brew – a showcase");

  // Follow-up copy-desk repairs: retain source facts and identifiers while
  // restoring missing words, date commas, and flattened schedule boundaries.
  t = t
    .replace(/\bHave fun and enjoy music performing\b/g,
      "Have fun and enjoy music while performing")
    .replace(/\b((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(?:st|nd|rd|th)?, \d{4}) from\b/g,
      "$1, from")
    .replace(/\blibrary opens to the public, participants will enter\b/g,
      "library opens to the public; participants will enter")
    .replace(/\bNo registration required, drop in\b/g,
      "No registration required; drop in")
    .replace(/\bbeautiful art work\b/g, "beautiful artwork")
    .replace(/\blos Jueves\b/g, "los jueves")
    .replace(/\bvocabulario en Inglés\b/g, "vocabulario en inglés")
    .replace(/\bclase de Inglés nivel cero\b/g, "clase de inglés nivel cero")
    .replace(/\bidioma es el Español\b/g, "idioma es el español")
    .replace(/Tư Vấn\/ Thông Tin\/ Giới Thiệu/g,
      "Tư Vấn / Thông Tin / Giới Thiệu");

  if (t.includes("The theme of all five classes in November is Thanksgiving/Fall")) {
    t = t
      .replace(/Thanksgiving\/Fall November 1 Introduction to Stop-Motion Animation Children/g,
        "Thanksgiving/Fall. November 1: Introduction to Stop-Motion Animation. Children")
      .replace(/November 8 Creating the Halloween Story Children/g,
        "November 8: Creating the Halloween Story. Children")
      .replace(/November 15 and 22 Filming the Movie Children/g,
        "November 15 and 22: Filming the Movie. Children")
      .replace(/November 29 Finishing the Movie Children/g,
        "November 29: Finishing the Movie. Children");
  }
  if (/^Saratoga Library presents [Cc]lassical dances from India\b/.test(t)) {
    t = t
      .replace("presents Classical dances from India by accomplished Bay area classical dancers.",
        "presents classical dances from India by accomplished Bay Area classical dancers.")
      .replace("by Nivedha Balan 1.00 PM", "by Nivedha Balan; 1.00 PM")
      .replace("Saraswathy Lakshmivaraham 2.00 PM", "Saraswathy Lakshmivaraham; 2.00 PM")
      .replace("Jaanya Annapureddy 3.00 PM", "Jaanya Annapureddy; 3.00 PM")
      .replace("Aishwarya Venkat 4.00 PM", "Aishwarya Venkat; 4.00 PM")
      .replace("by Vatsal Dave All are welcome.", "by Vatsal Dave. All are welcome.");
  }

  for (const [pattern, replacement] of PROSE_HYPHENATION_FIXES) {
    t = t.replace(pattern, replacement);
  }

  // Recurring source copy mixes verb/noun hyphenation and flattens sentence
  // boundaries. Keep these repairs narrow and preserve schedules and names.
  t = t
    .replace(/\bThis is a Free program\./g, "This is a free program.")
    .replace(/\bEnglish language Learners\b/g, "English language learners")
    .replace(/\bto sign-up(?=[.!?;]|$)/g, "to sign up")
    .replace(/\b(welcome|invited|encouraged) to drop-in\b/g, "$1 to drop in")
    .replace(/\bor jump-in with others\b/g, "or jump in with others")
    .replace(/\bWe welcome drop ins!/g, "We welcome drop-ins!")
    .replace(/\bNo registration or sign up required\./g, "No registration or sign-up required.")
    .replace(/\bchild can Read to a volunteer\b/g, "child can read to a volunteer")
    .replace(/\bMaterials will be provided\. While supplies last\./g,
      "Materials will be provided while supplies last.")
    .replace(/\badded on a waitlist\b/g, "added to a waitlist")
    .replace(/\bprovide instructions, and offer advice\b/g, "provide instructions and offer advice")
    .replace(/\bFollow provided directions, to make your bouquet\./g,
      "Follow provided directions to make your bouquet.")
    .replace(/\bbetween (\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2} [AP]M)\b/g,
      "between $1 and $2")
    .replace(/\bbetween the ages of (\d+)\s*[-–]\s*(\d+)\b/g,
      "between the ages of $1 and $2")
    .replace(/\bIn person registration required\b/g, "In-person registration required")
    .replace(/\b(Runtime: \d+ hours?(?: \d+ minutes?)?) Rating: (G|PG(?:-13)?|R) (?=This program\b)/g,
      "$1. Rating: $2. ")
    .replace(/^Book Talk with ([^"]+) "([^"]+[.!?])$/,
      'Book talk with $1. "$2"');

  // Localist can cut an excerpt at the first initial of a sponsor's name.
  // An isolated attribution fragment has no usable description to preserve.
  if (/^Made possible by the [A-Z]\.$/.test(t)) t = "";

  // This university preview ends inside an organization's name and contains
  // no complete sentence. Leave the description empty rather than inventing
  // the missing co-host or an invitation.
  if (/^As we celebrate the Jesuit tradition of cura personalis\b.*and the St\.$/.test(t)) t = "";

  return t
    .replace(/\uE003(\d+)\uE004/g, (_, index) => sourceNames[Number(index)])
    .replace(/\uE001(\d+)\uE002/g, (_, index) => urls[Number(index)]);
}

// Localist ("Sign in to download the location") and similar calendars put an
// access prompt in the location field when an event is gated. It is a paywall
// notice, not a place, and must never reach a venue label.
const LOGIN_WALLED_LOCATION = /^(?:sign|log)\s*-?\s*in\s+to\b|^register\s+to\s+(?:see|view|download)\b/i;

/**
 * Clean a raw iCal LOCATION field into a display-friendly venue name.
 * iCal LOCATION blobs often contain "- Venue Name  City CA 95000" or similar.
 * Strips leading dashes, trailing city/state/zip, and HTML tags.
 */
function cleanVenue(raw) {
  if (!raw) return raw;
  // Strip iCal backslash-escaping (\; and \,) before HTML entity decoding so
  // entities like "&nbsp\;" survive as "&nbsp;" and get cleaned by the regex below.
  let v = raw.replace(/\\;/g, ";").replace(/\\,/g, ",");
  // Decode common HTML entities to their real glyph BEFORE the catch-all
  // entity stripper turns them into spaces. Without this, "Hobee&apos;s"
  // becomes "Hobee s" instead of "Hobee's".
  v = v
    .replace(/&apos;|&#39;|&#x27;/gi, "'")
    .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;|&#x2019;|&#x2018;/gi, "'")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;|&#x201C;|&#x201D;/gi, '"')
    .replace(/&ndash;|&mdash;|&#8211;|&#8212;|&#x2013;|&#x2014;/gi, "-")
    .replace(/&amp;|&#38;/gi, "&");
  // CivicPlus rich-text LOCATION fields wrap each line in <p> / <br>: Saratoga's
  // "<p>West Valley College</p><p>Fox Building - Fox 120</p>" shipped as
  // "West Valley CollegeFox Building - Fox 120" on 2026-09-22 because the tag
  // strip below glued the lines together. Turn line breaks into ", " first.
  v = v.replace(/<\/(?:p|div|li|h\d)>\s*(?=<(?:p|div|li|h\d)\b)|<br\s*\/?>/gi, ", ");
  v = v.replace(/<[^>]+>/g, "").replace(/&[a-zA-Z]+;|&#\d+;/g, " ").replace(/\s+/g, " ").replace(/\s*,\s*(?:,\s*)+/g, ", ").trim();
  // Stanford's Waterways field-trip page misspells the museum in its venue
  // field; the same page's program details use the correct institution name.
  v = v.replace(/\bSan Jos[eé] Musuem of Art\b/gi, "San José Museum of Art");
  // The county names the park for Ed R. Levin; Ed is not an acronym.
  // https://parks.santaclaracounty.gov/locations/ed-r-levin-county-park
  v = v.replace(/\bED Levin Park\b/g, "Ed Levin Park");
  // The venue's own location page confirms this Meetup venue-field typo.
  // https://www.luckystrikeent.com/location/lucky-strike-milpitas
  v = v.replace(/\bLucky Strike Milpitasu\b/gi, "Lucky Strike Milpitas");
  // Remove leading "- " dash artifact from CivicPlus iCal
  v = v.replace(/^-\s+/, "");
  // LiveWhale pipes the street address after the place name:
  // "Saint Mary's College of California | 1928 Saint Marys Rd Moraga, CA ...".
  v = v.replace(/\s*\|\s*\d+\s.*$/, "").trim();
  // Bibliocommons puts the street address in a parenthetical after the place
  // name: "Backesto Park (551 N. 13th Street, San Jose, CA 95112)". Strip the
  // whole parenthetical when it opens with a house number — the address field
  // already carries it. Must run BEFORE the ", City, CA 9xxxx" pass below,
  // which otherwise eats the closing paren and leaves a dangling
  // "Backesto Park (551 N. 13th Street" (shipped 2026-09-09).
  v = v.replace(/\s*\(\s*\d+\s+[^()]*\)\s*$/, "").trim();
  // Localist/athletics feeds prefix the city+state onto the venue field, e.g.
  // "Santa Clara, Calif., Stevens Stadium - Buck Shaw Field". Strip a leading
  // "<City>, Calif.," / "<City>, CA," block only when a real venue name follows
  // (the required comma after the state token protects names like "Palo Alto,
  // California Avenue Station"); a bare city/state is handled below.
  v = v.replace(/^[A-Z][A-Za-z.'\- ]+,\s*(?:Calif\.?|California|CA)\.?,\s*(?=\S)/, "");
  // Localist also publishes bare "San Jose, Calif." locations. Normalize the
  // trailing state token before the address/city passes so those placeholders
  // get the same treatment as "San Jose, CA", without touching venue names
  // such as California Theatre or California Avenue Station.
  v = v.replace(/,\s*(?:Calif\.?|California)\s*$/i, ", CA");
  // If the string is meeting directions ("Meet at...", "Check in at..."), not a venue name
  if (/^(meet|check\s+in)\s+(at|in)\s+/i.test(v)) return "";
  // Localist (SJSU Events) gates the location behind a campus login and puts the
  // prompt itself in the location field: "Sign in to download the location". It
  // is a paywall notice, not a place — twelve SJSU events shipped with it as
  // their venue on 2026-08-25, two of them into the San José city briefing.
  // Return empty so the caller falls back to the source/civic-venue guess.
  if (LOGIN_WALLED_LOCATION.test(v)) return "";
  // Locational sentences slip into the venue field on some CivicPlus calendars,
  // e.g. Los Altos "Downtown Park Outreach" booths whose location reads
  // "Booth is located near State St & Third St." or "Booth located near the
  // front door of the community center". A real venue name never contains the
  // verb "located", so treat any such string as directions, not a place name,
  // and let the caller fall back to a civic venue guess or the city.
  if (/\blocated\s+(at|near|in|by|on|next|across|behind|inside|outside)\b/i.test(v)) return "";
  // Same CivicPlus calendars also write the location as a full sentence with the
  // place name at the end, e.g. Los Altos "Downtown Park Outreach" workshops whose
  // location reads "Workshop will take place on Plaza 3". Unlike the "located
  // near ..." case above these DO carry a usable venue name, so lift out the tail
  // after the verb phrase rather than dropping the field.
  const heldMatch = v.match(
    /^.*?\b(?:will\s+take\s+place|takes\s+place|will\s+be\s+held|is\s+being\s+held|will\s+occur)\s+(on|at|in|inside|near|by|behind|outside|next\s+to|across\s+from|adjacent\s+to)\s+(?:the\s+)?(\S.*)$/i,
  );
  if (heldMatch) {
    // Only a containment preposition introduces a place NAME. A directional one
    // ("... will take place near the front door") introduces directions, so drop
    // the field and let the caller fall back to a civic-venue guess.
    if (!/^(?:on|at|in|inside)$/i.test(heldMatch[1])) return "";
    v = heldMatch[2].trim().replace(/[.,;]+$/, "");
    if (!v || /\b(?:located|near|corner\s+of|across\s+from|next\s+to)\b/i.test(v)) return "";
  }
  // Meetup organizers sometimes type a parking note into the venue-name field
  // ("Street Parking for Free", "Free Parking"). That's an instruction, not a
  // place name — return empty so the caller falls back to the group/source name.
  // Anchored to the whole string so legitimate "<Place> Parking Lot" venues
  // (e.g. "De Anza College Parking Lot A") are untouched.
  if (/^(?:free\s+|street\s+)*parking(?:\s+lot)?(?:\s+(?:is\s+)?(?:for\s+)?free)?$/i.test(v)) return "";
  // If the entire string is just "City, CA Zip" or "City CA Zip" (no venue name), return empty
  if (/^[A-Za-z][a-zA-Z\s]+,?\s+CA\s+\d{5}/.test(v) && v.split(",").length <= 3) return "";
  // Remove trailing "  City ST zip" pattern (double-space before city)
  v = v.replace(/\s{2,}[A-Za-z][A-Za-z\s]+[A-Z]{2}\s+\d{5}.*$/, "");
  // Remove inline address blob: "Name  123 Street..." or "Name 123 Street..." with double-space
  v = v.replace(/\s{2,}\d+\s+.*$/, "");
  // SCU appends its numbered El Camino Real street address after a room name.
  // "Real" is part of this street name, rather than a conventional suffix.
  v = v.replace(/,\s*\d+\s+El Camino Real\b(?:,\s*Santa Clara(?:,\s*CA(?:\s+\d{5})?)?)?\s*$/i, "");
  // Remove single-space inline address blob: "Vasona Park 233 Blossom Hill Rd." → "Vasona Park"
  // Trigger only when the trailing chunk starts with a number and ends with a street suffix
  // so we don't chop legitimate venue names that contain numbers (e.g. "Building 5").
  // The suffix list carries BOTH the abbreviation and the spelled-out word: "St"
  // alone is word-boundary-anchored, so it never matched "Street", and the Los
  // Gatos town calendar writes it out in full. "Civic Center Lawn 110 E. Main
  // Street" shipped as the display venue for Oktoberfest and the Art and Wine
  // Festival on 2026-08-28.
  // Stanford is also a postal city here; organizers sometimes write "CA.".
  // Both belong to the address tail, rather than the display venue name.
  v = v.replace(
    /[,\s]+\d+\s+[A-Z][a-zA-Z\.\s]*?\b(St|Street|Ave|Avenue|Blvd|Boulevard|Rd|Road|Way|Ln|Lane|Dr|Drive|Ct|Court|Pl|Place|Hwy|Highway|Pkwy|Parkway|Cir|Circle|Ter|Terrace)\b\.?\s*(?:,?\s+(Campbell|Cupertino|Los Altos|Los Gatos|Milpitas|Mountain View|Palo Alto|San Jose|San José|Santa Clara|Saratoga|Stanford|Sunnyvale))?(?:,?\s+CA\.?(?:\s+\d{5})?)?\s*$/i,
    "",
  );
  // Remove trailing ", City, CA 9xxxx" or " City CA 9xxxx" pattern only
  // after the street-address pass. Running this first turned
  // "History Park, 635 Phelan Ave, San Jose, CA 95112" into
  // "History Park, 635", leaving a raw house number in the display venue.
  //
  // The city token must not span a comma. The old character class
  // (`[a-zA-Z\s,]+`) did, so it ate real venue words on its way back to the
  // nearest period or digit: "Peter T. Gill Park, Milpitas, CA 95035" shipped
  // as the venue "Peter T." — a person's name — in upcoming-events.json on
  // 2026-08-27. Comma-delimited form first, then the comma-less variant
  // restricted to the South Bay city names so a plain venue word
  // ("Community Center Milpitas CA 95035") is never mistaken for the city.
  v = v.replace(/,\s*[A-Za-z][A-Za-z.\s]*,?\s*CA\b[,\s]+9\d{4}\b.*$/, "");
  v = v.replace(
    /[,\s]+(?:Campbell|Cupertino|Los Altos|Los Gatos|Milpitas|Mountain View|Palo Alto|San Jose|San José|Santa Clara|Saratoga|Sunnyvale),?\s*CA\b[,\s]+9\d{4}\b.*$/i,
    "",
  );
  // Some sources omit the street suffix after a numbered street:
  // "UC Student and Policy Center, 1115 11th" → "UC Student and Policy Center".
  v = v.replace(/,\s*\d+\s+\d+(?:st|nd|rd|th)?\s*$/i, "");
  // Same pattern but tolerant of a unit/building tail AFTER the street suffix:
  // "Koll Oakmead Park, 3350 Scott Blvd Building 54" → "Koll Oakmead Park".
  // Meetup organizers append a full street address (number + street + unit) into
  // the venue-name field; the address field already carries it, so strip from the
  // house number onward when a street-suffix token is followed by a unit keyword.
  v = v.replace(/[,\s]+\d+\s+[A-Z][a-zA-Z\.\s]*?\b(St|Street|Ave|Avenue|Blvd|Boulevard|Rd|Road|Way|Ln|Lane|Dr|Drive|Ct|Court|Pl|Place|Hwy|Highway|Pkwy|Parkway|Cir|Circle|Ter|Terrace)\b\.?\s+(Building|Bldg|Suite|Ste|Unit|Floor|Fl|Room|Rm|Apt|#)\b.*$/i, "");
  // Strip trailing "<truncated dir>" e.g. "Los Altos History Museum, 51 So." or
  // "Civic Center Lawn 110 E." (truncated address) — comma OR space separated.
  v = v.replace(/[,\s]+\d+\s+(N|S|E|W|N\.|S\.|E\.|W\.|No|So|Ea|We)\.?\s*$/i, "");
  // Strip trailing bare number after a street/trail suffix: "Balzer Field and
  // LG Creek Trail 41" → "Balzer Field and LG Creek Trail". Happens when the
  // street/zip tail upstream got truncated, leaving an orphan house number.
  // Guarded by a street-suffix word so legitimate "Building 80" / "Room 317"
  // / "Hall 5" style venue names aren't chopped.
  v = v.replace(
    /\b(Trail|Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Boulevard|Blvd|Lane|Ln|Way|Court|Ct|Place|Pl|Highway|Hwy|Parkway|Pkwy|Circle|Cir|Terrace|Ter)\.?\s+\d{1,5}\s*$/i,
    (_m, suffix) => suffix,
  );
  // CivicPlus duplicates a street-directions tail onto the place name:
  // Saratoga's "Historic Saratoga Village - Along Big Basin Way, - Big Basin
  // Way" (2026-10-08). "Along <street>" is directions, not part of the name.
  v = v.replace(/\s+-\s+Along\b.*$/i, "");
  // Strip trailing " - " or lone dash at end
  v = v.replace(/\s*-\s*$/, "");
  // Strip " - <address>" suffix where address starts with a number, e.g.
  // "Council Chambers - 110 E. Main St" or just a partial street number
  // "Saratoga Senior Center - 19655" (CivicPlus often appends only the number).
  // The house number may carry a unit letter: Saratoga's "Odd Fellows Lodge -
  // 144414A Oak Street" shipped as the display venue on 2026-09-24.
  v = v.replace(/\s+-\s+\d+[A-Za-z]?(\s+.*)?$/, "");
  // Strip a bare trailing state ", CA" (no zip) so the city-suffix strip below
  // can then remove the city. Handles Meetup's "Sanborn-Skyline County Park,
  // Saratoga, CA" → drop ", CA", then ", Saratoga" → "Sanborn-Skyline County
  // Park". A real venue name ending in a lone ", CA" token doesn't occur; it's
  // always the trailing state abbreviation.
  v = v.replace(/,\s*CA\s*$/i, "");
  // Strip trailing ", <SouthBayCity>" when no street/state/zip follows.
  // Example: "West Valley College, Saratoga" → "West Valley College".
  // The `city` field already carries this info; duplicating it in the venue
  // is redundant and reads awkwardly in the UI. Runs AFTER the dash-address
  // strip above because Saratoga's iCal often emits
  // "West Valley College, Saratoga - 14000 Fruitvale Ave..." — once the
  // address tail is removed the city suffix becomes the new tail.
  v = v.replace(
    /,\s+(Campbell|Cupertino|Los Altos|Los Gatos|Milpitas|Mountain View|Palo Alto|San Jose|San José|Santa Clara|Saratoga|Sunnyvale)\s*$/i,
    "",
  );
  // Meetup/Eventbrite organizers routinely lowercase the place-type word that
  // ends a venue name ("Martial Cottle park"). Uppercase it when the preceding
  // token is already capitalized, so the venue reads the way the place brands
  // itself. Scoped to a place-type whitelist in final position, so venues with
  // no trailing type word ("The Tech Interactive") are left alone.
  v = v.replace(
    /(?<=\b[A-Z][\w'’.&-]*\s)(park|library|center|centre|theatre|theater|museum|plaza|gardens?|stadium|ballpark|college|university|school|church|winery|brewery|taproom)$/,
    (w) => w[0].toUpperCase() + w.slice(1),
  );
  // Source-typo fixes (sources occasionally publish misspelled venue names)
  // Meetup's 460 Lincoln Ave sketch outing names "Chromatic Cafeun"; the
  // operator identifies that cafe as Chromatic Coffee. Match only this typo.
  v = v.replace(/^Chromatic Cafeun$/i, "Chromatic Coffee");
  // Stanford's Campus Access Guide uses two t's at 589 Governor's Avenue.
  // https://maps.stanford.edu/ada/building-ada.cfm?FACIL_ID=05-720
  v = v.replace(/^Elliot Program Center$/i, "Elliott Program Center");
  v = v.replace(/\bNursey\b/g, "Nursery");
  v = v.replace(/\bInfront\b/g, "In Front");
  // SJDA's WP feed occasionally drops the "&" between "Quilts" and "Textiles"
  // (likely a double-encoded entity that the entity-stripper turned into a space).
  v = v.replace(/Museum of Quilts\s+Textiles/g, "Museum of Quilts & Textiles");
  // Canonicalize SJSU's "Hammer Theater Center" feed and Ticketmaster's
  // identical variant. The venue's official name uses British "Theatre".
  v = v.replace(/\bHammer Theater Center\b/g, "Hammer Theatre Center");
  // ICA San José uses the accented form per icasanjose.org branding.
  v = v.replace(/\bICA San Jose\b/g, "ICA San José");
  // Truncated library name ("Dr. Martin Luther King" with no ", Jr. Library" tail).
  v = v.replace(/^Dr\.?\s+Martin\s+Luther\s+King\s*$/i, "Dr. Martin Luther King, Jr. Library");
  // SJSU's Localist feed emits the SJSU/SJPL joint library as
  // "Martin Luther King Junior Library" (no "Dr.", "Junior" spelled out).
  // Normalize to the canonical "Dr. Martin Luther King, Jr. Library".
  v = v.replace(/^(?:Dr\.?\s+)?Martin\s+Luther\s+King\s+(?:Jr\.?|Junior)\s+Library$/i, "Dr. Martin Luther King, Jr. Library");
  // Meetup group names use literal asterisks as emphasis ("South Bay *Brazilian*
  // Portuguese Conversation and Culture"). Markdown doesn't render in a venue
  // label, so the stars ship as visible punctuation. Drop them and re-collapse
  // whitespace; no real venue name contains an asterisk.
  if (v.includes("*")) v = v.replace(/\*/g, "").replace(/\s+/g, " ").trim();
  // Strip trademark/copyright/service-mark glyphs from venue names. Parity
  // with cleanTitle — Ticketmaster's feed often emits "Levi's® Stadium",
  // which then sits next to clean "Levi's Stadium" entries from other feeds
  // and creates duplicate-looking entries in venue lists.
  v = v.replace(/[®©™℠℗]/g, "").replace(/\s{2,}/g, " ").trim();
  // SJDA's WP feed publishes "Dr Funk" (no period) for the downtown SJ bar,
  // whose owner-branded name uses "Dr." with the period (dr-funk.com).
  // Normalize so the venue and any blurb generated from the venue field
  // ("Test your knowledge … at Dr. Funk") read naturally.
  v = v.replace(/^Dr\s+Funk\b/, "Dr. Funk");
  // Safety net for the same parenthetical-address case when an upstream pass
  // already consumed the closing paren: an unmatched "(" whose contents start
  // with a house number is a truncated address, never part of a venue name.
  if (v.split("(").length - 1 > v.split(")").length - 1) {
    v = v.replace(/\s*\(\s*\d+\s+[^()]*$/, "").trim();
  }
  // If the entire string is just a raw address (starts with a number), return empty so caller can use fallback
  if (/^\d+\s/.test(v)) return "";
  // Organizer typed raw GPS coordinates into the venue-name field (e.g.
  // "37°19'05.5\"N 121°54'25.9\"W" or "37.318, -121.907"). Coordinates aren't a
  // display name — return empty so the caller falls back to the group/source name.
  if (/\d\s*°/.test(v) || /^[-+]?\d{1,3}\.\d{3,}\s*,\s*[-+]?\d{1,3}\.\d{3,}$/.test(v)) return "";
  // If the cleaning passes left only digits behind (e.g. "41" or "457" — typically
  // a CivicPlus location field that contained only an event ID or partial address),
  // return empty so the caller falls back to the source name.
  if (/^\d+$/.test(v)) return "";
  // If the cleaned value is just a South Bay city/state name with no actual venue,
  // return empty so the caller emits null rather than rendering "Campbell" as a venue.
  if (/^(Campbell|Cupertino|Los Altos|Los Gatos|Milpitas|Mountain View|Palo Alto|San Jose|San José|Santa Clara|Saratoga|Sunnyvale)(,?\s+CA)?$/i.test(v.trim())) return "";
  return cleanDisplayName(v);
}

/**
 * For civic calendar events whose iCal/RSS feed didn't include a LOCATION,
 * infer a sensible default venue from the title. Council/commission/board
 * meetings happen at council chambers; everything else stays null so the
 * caller can decide. Existing Los Gatos data already uses "Council Chambers"
 * for these — this matches that convention so backfill blends in cleanly.
 */
function inferCivicVenueFromTitle(title) {
  if (!title) return null;
  const t = title.toLowerCase();
  if (
    /\b(town council|city council|council meeting|council\s+study\s+session|study session|public hearing|zoning\s+administrator|planning commission|civic improvement commission|parks (?:and|&)\s+sustainability commission|parks (?:and|&)\s+recreation commission|arts commission|library commission|board meeting|city manager|special meeting)\b/.test(
      t,
    )
  ) {
    return "Council Chambers";
  }
  if (/\bcommission\b/.test(t) && /\b(meeting|hearing)\b/.test(t)) {
    return "Council Chambers";
  }
  return null;
}

function inferCity(location, address) {
  const text = `${location} ${address}`.toLowerCase();
  if (text.includes("campbell")) return "campbell";
  if (text.includes("cupertino")) return "cupertino";
  if (text.includes("los gatos")) return "los-gatos";
  if (text.includes("mountain view") || text.includes("moffett")) return "mountain-view";
  if (text.includes("saratoga")) return "saratoga";
  if (text.includes("sunnyvale")) return "sunnyvale";
  if (text.includes("san jose") || text.includes("san josé") || text.includes("sj ")) return "san-jose";
  if (text.includes("santa clara") && !text.includes("county")) return "santa-clara";
  if (text.includes("los altos")) return "los-altos";
  if (text.includes("palo alto") || text.includes("stanford")) return "palo-alto";
  if (text.includes("milpitas")) return "milpitas";
  return null;
}

const FILM_SCREENING_TITLE = /^(?:(?:teen\s+)?movie|family movie club)\s*:\s*\S|\b(movie|film)\s+(?:event|day|night|screening)\b|\b(?:test|documentary)\s+screening\b|\bscreening\s+of\b/i;
const STARTUP_PITCH_EVENT = /\b(pitch\s+jam|incubator\s+pitch|startup\s+pitch|pitch\s+competition|pitch\s+night|pitch\s+circuit)\b/i;

const TEAM_SPORT = /\b(football|basketball|baseball|softball|soccer|hockey|volleyball|lacrosse|water polo|rugby|gymnastics)\b/;

function inferCategory(title, desc, type, venue = "", sourceAudiences = []) {
  // Some callers pass raw RSS HTML descriptions. Strip tags/entities defensively
  // so anchor hrefs and class names ("...athletics-page", class="sports-tag")
  // can't trigger false-positive keyword matches in the rules below.
  const cleanDesc = stripHtml(desc || "");
  const t = `${title} ${cleanDesc} ${type} ${venue}`.toLowerCase();
  const titleLower = title.toLowerCase();
  // Library Friends groups use these titles for public sales of books and media.
  // BiblioCommons may prefix the source title before display cleanup.
  // https://www.sjpl.org/friends/
  if (/^(?:external event:\s*)?(?:friends of\b.*|foundation and friends|fopal|persian)\s+book\s*sale$/.test(titleLower.trim())) return "market";
  // Vineland puts the Friends group after the sale, and lists children's books in the inventory.
  if (/^(?:holiday )?book (?:&|and) media sale with friends of the .+ library$/.test(titleLower.trim())) return "market";
  // Bookstores host author talks and book launches — even when the description
  // mentions sports (e.g. a runner discussing a memoir), it's an arts/literary
  // event, not a sports event. Check before the sports/education rules below.
  const venueLower = venue.toLowerCase();
  const isComedyVenue = /\b(improv|comedy\s+club|rooster\s+t)\b/.test(venueLower);
  const isBookstoreVenue = /\b(books?|bookshop|bookstore)\b/.test(venueLower);
  if (isBookstoreVenue) return "arts";
  // Rinconada lists Pageturners under Book Clubs. Its raw reading list
  // doesn't say "book group" until the reviewed copy is applied.
  if (venueLower === "rinconada library" && /^pageturners:/.test(titleLower)) return "arts";
  // Saratoga lists the series under Author Visits & Book Clubs, including
  // sessions with Silicon Valley Reads before or after the series title.
  // https://sccl.bibliocommons.com/events/6ad5102511bbf300684c741c
  if (venueLower === "saratoga library"
      && /^(?:teatime book chatter(?:$|:\s*\S)|silicon valley reads:\s*teatime book chatter$)/.test(titleLower.trim())) return "arts";
  // This is a book discussion. The newsletter includes the street address
  // after the branch name. https://www.losgatosca.gov/2338/Book-Clubs
  if (/^los gatos library(?:,|$)/.test(venueLower) && /^cookbook club(?:$|:\s*\S)/.test(titleLower.trim())) return "arts";
  // Palo Alto files both sewing programs under Arts & Crafts, including
  // open studio sessions that mention learning to use the machines.
  // https://paloalto.bibliocommons.com/events/6acefb46a85a2c00337f6201
  // https://paloalto.bibliocommons.com/events/6aceffd4ebad220045453a87
  if (venueLower === "mitchell park library"
      && /^(?:open sewing studio$|community threads:\s)/.test(titleLower.trim())) return "arts";
  // County library categories are Arts & Culture or Crafts, Maker, & DIY.
  // https://sccl.bibliocommons.com/events/6afe024704009d0033897865
  // https://sccl.bibliocommons.com/events/6b19d2b2bc2a230033561810
  if (venueLower === "cupertino library"
      && /^(?:teen holiday tote bag decorating$|teen story workshop with joss lee:)/.test(titleLower.trim())) return "arts";
  if (isLibraryPoetryReading(title, venue)) return "arts";
  // SJPL lists these counseling appointments under Community Resources.
  // The "Book online" link in Evergreen's description can trigger Education.
  // https://sjpl.bibliocommons.com/events/6a6d2d5688e9bf280034b7a4
  if (/\blibrary\b/.test(venueLower)
      && /^health insurance counseling (?:&|and) advocacy program \(hicap\)$/.test(titleLower.trim())
      && /\bone-on-one\b/i.test(cleanDesc)) return "community";
  // These social meetups mention a class or training to explain what they
  // don't offer. The county feed includes the branch in its raw titles.
  if (/\blibrary\b/.test(venueLower)
      && /^(?:knit-alongs(?: at cupertino library)?|knit (?:&|and) crochet circle(?: at milpitas library)?|willow glen library knitters)$/.test(titleLower.trim())
      && /\b(?:social group|focuses on socializing|limited instruction|no training or supplies)\b/i.test(cleanDesc)) return "community";
  // Palo Alto lists both branches under Computers & Technology and History
  // & Genealogy. The Mitchell Park location also mentions a volunteer.
  // https://paloalto.bibliocommons.com/events/6af377f415292a005cfb87b9
  // https://paloalto.bibliocommons.com/events/6a270e7b703c3363002d255f
  if (/^(?:mitchell park|rinconada) library$/.test(venueLower) && titleLower.trim() === "vintage media lab") return "education";
  // The county files Joan Sparks' wildlife talk under STEM and science.
  // https://sccl.bibliocommons.com/events/6b17366f6aa6bd003a335d81
  if (venueLower === "los altos library" && titleLower.trim() === "warlords of the air: raptors") return "education";
  // Edenvale's drop-in anime screenings have no instructional component.
  // https://sjpl.bibliocommons.com/events/6aecc7e4f4d1423e2ce5c79f
  if (venueLower === "edenvale library" && titleLower.trim() === "nameless anime club") return "arts";
  // Library board game sessions and Family Bingo are open play for families.
  if (/\blibrary\b/.test(venueLower) && /^(?:board game zone|family bingo)$/.test(titleLower.trim())) return "family";
  // The library's countdown for children includes dancing and craft stations.
  // https://sjpl.bibliocommons.com/events/6b0f19d9f73c4c0284f3f291
  if (/\blibrary\b/.test(venueLower) && audienceLabelsInviteKids(sourceAudiences)
      && /^noon year['’]s eve(?: (?:dance )?party| celebration)?!?$/.test(titleLower.trim())) return "family";
  // Use the library's audience for family activities whose descriptions
  // sometimes say only "all ages". Ordinary trivia remains a community event.
  if (/\blibrary\b/.test(venueLower) && audienceLabelsInviteKids(sourceAudiences)
      && /^(?:family trivia day|family coloring|wee explore the north pole|elf on the bookshelf|cambrian pok[eé]mon club|winter reading bingo)$|\b(?:winter magic show|winter ventriloquist)$/.test(titleLower.trim())) return "family";
  // SJPL lists its English language learner conversation club under Adult Literacy & ESL.
  if (/\blibrary\b/.test(venueLower) && /^(?:ell\s*\/\s*)?ell conversation club$/.test(titleLower.trim())) return "education";
  // Hillview's Game Zone is drop-in recreation for preteens and teens.
  // https://sjpl.bibliocommons.com/v2/events/6a67cb469943bdf31ea202fe
  if (venueLower === "hillview library" && titleLower.trim() === "game zone") return "community";
  // Village Square files this social gathering under Health & Wellness.
  // Art is one of several activities. https://sjpl.bibliocommons.com/events/68d6c3c797cf5a912eb0d221
  if (venueLower === "village square library"
      && /^insiders: activities(?: at the village square branch)?$/.test(titleLower.trim())
      && /\bsocializing\b/i.test(cleanDesc)) return "community";
  // Library LEGO clubs can list a grade range without saying "kids" in the copy.
  if (/\blibrary\b/.test(venueLower) && /^lego club$/.test(titleLower.trim())
      && audienceLabelsInviteKids(sourceAudiences)) return "family";
  // Santa Teresa Library lists this as an open gathering for games and crafts.
  if (/\blibrary\b/.test(venueLower) && /^community game (?:&|and) craft day$/.test(titleLower.trim())) return "community";
  // The library's mindfulness series stays a wellness program when its
  // location changes or the description includes an age supervision rule.
  if (/^(?:location change:\s*)?mindfulness meditation$/.test(titleLower.trim())) return "community";
  // Calabazas calls this a drop-in game club. Learning a game is optional.
  if (venueLower === "calabazas library" && /^calabazas adult activities:\s*games$/.test(titleLower.trim())) return "community";
  // Library tutoring belongs with educational programs across branches.
  if (/\blibrary\b/.test(venueLower) && /^homework help\b/.test(titleLower.trim())) return "education";
  // SJPL lists these under Academic Support & Homework Help or Learn a Language.
  // Math Olympiad Club meets online. The children's audience stays on the listing.
  if ((/\blibrary\b/.test(venueLower) || venueLower === "online")
      && /^(?:math (?:buddies|club|olympiad club)|tutoring kidz|vietnamese class for kids)$/.test(titleLower.trim())) return "education";
  // SJPL and Palo Alto list these workshops under Coding or STEAM. Keep
  // their subject independent of age tags and the week's art materials.
  if (/\blibrary\b/.test(venueLower)) {
    const program = titleLower.trim();
    // SJPL tags these as STEAM, Artificial Intelligence and Academic Support.
    // Leave family storytimes and Reading Buddies in their existing categories.
    if (/^(?:the science of viruses for kids|one-on-one reading coach for kids|explore ai together! \(grades \d+[-–]\d+\))$/.test(program)) return "education";
    if (/^(?:engineering explorers|stea?m club|everyone can code|computer science education week|fun with micro\s*:\s*bit and microblocks|make a holiday stop[- ]motion animation)(?:\s*:|$)/.test(program)) return "education";
    // Mitchell Park added the Spring of Play prefix and dropped the activity
    // subtitle from its diffusion lesson. The same prefix also covers storytimes.
    if (/^(?:spring of play:\s*)?steam lab saturday(?:\s*:|$)/.test(program)) return "education";
    if (/^(?:saturday stem|stem wednesdays|steam sunday)\s*:|^tlab presents:\s*stem sense workshop\b/.test(program)) return "education";
    // This session tests structures under simulated earthquakes and wind.
    // Other Rose STEM Arts & Crafts sessions can be ordinary art projects.
    // https://sjpl.bibliocommons.com/events/6b172b9bbc2a2300335586da
    if (program === "rose stem arts & crafts: gingerbread construction") return "education";
    if (/^everyone can create:\s*(?:beginning stop[- ]motion animation|green screen effects|winter holidays vision board)$/.test(program)) return "education";
    if (/^(?:alum rock 3d printing club|drop[- ]in for tinkercad 3d printing)$/.test(program)) return "education";
  }
  // SJPL lists Teens Reach meetings as volunteer opportunities. Descriptions
  // mention children's programs and training that the volunteers help provide.
  // https://www.sjpl.org/teens/teensreach/
  if (/\blibrary\b/.test(venueLower)
      && /(?:^teens reach|\bteens reach meeting)$/.test(titleLower.trim())) return "community";
  // SJPL's fine-credit shifts are library volunteering. Keep sessions advertised for families in Family.
  // https://sjpl.bibliocommons.com/v2/events/6984cee8cbf6405d35666d14
  if (/\blibrary\b/.test(venueLower) && /\bbranch buddy\b|^volunteer away your fines\b/.test(titleLower)) {
    return /\bfor families\b/.test(titleLower) ? "family" : "community";
  }
  // Title-anchored overrides for terms that source-supplied category tags
  // routinely override (e.g. SJDA tags SoFA Market trivia nights "Music"
  // because the venue is music-coded; tags Marriott live-music nights
  // "Family"; "Amphitheater" / "Theatre" venues otherwise route concerts to
  // arts). A murder-mystery show at a comedy club uses trivia as part of the
  // performance. Ordinary trivia nights are community events.
  if (/\btrivia\b/.test(titleLower)) {
    return isComedyVenue && /\bmurder mystery\b/.test(titleLower) ? "arts" : "community";
  }
  if (/\blive\s+music\b/.test(titleLower)) return "music";
  // Holiday vendor markets often mention music and family activities in
  // their descriptions. A separately titled concert still counts as music.
  if (/^holiday\s+(?:market(?:place)?|bazaar)(?:\s*[-–—:]\s*(?:indoor\s+)?(?:handmade\s+)?craft fair)?$/.test(titleLower.trim())) return "market";
  if (/^(?:san jos[eé] )?winter wonder market$/.test(titleLower.trim())) return "market";
  // A ballet company's production remains performing arts even when its
  // title or score contains "symphony" (Nutcracker: Symphony of Lights).
  if (/\bballet(?:\s+company\s*:|(?:\s*[-–—]\s*ca)?\s+(?:presents|performs)\b)/.test(titleLower)) return "arts";
  // A play can mention kids or childhood without being children's programming.
  // Preserve explicitly named children's theater productions as family events.
  if (/\bstaged\s+reading\b/.test(titleLower)
    || (/\btheat(?:er|re)\s+presents\b/.test(titleLower)
      && !/\b(?:children['’]?s|kids|family)\s+(?:musical\s+)?theat(?:er|re)\b/.test(titleLower))) return "arts";
  // Title-first rules must beat incidental venue/body words. A civic town hall
  // held in a theater is not an arts event, and a campus tour that mentions
  // lunch is not food programming.
  if (/\b(public input|public-input).*\b(town hall|meeting|session)\b|\btown hall\b.*\bpublic input\b/.test(titleLower)) return "community";
  // A park renovation input meeting can take place indoors at City Hall.
  // Its project subject must not turn a community open house into an outing.
  if (/\b(?:community|public)\s+open\s+house\b/.test(titleLower)
    && /\b(?:renovation|planning|infrastructure)\b/.test(titleLower)) return "community";
  if (/\bstate of the (?:city|town)\b/.test(titleLower)) return "community";
  // "Park" can be a housing property's name; carnival games are not sports.
  if (/\bhousing\s+application\s+(?:help\s+)?session\b/.test(titleLower)) return "community";
  // The Animal Care Center's adoption day mentions food trucks as amenities.
  // https://www.habbaslaw.com/community/pet-adoption-day/
  if (/\bpet adoption (?:event|day|fair|drive)$/.test(titleLower.trim())) return "community";
  // Referrals to food, shelter and legal help are social services, not a meal.
  if (/\bsocial\s+workers?\s+in\s+the\s+library\b/.test(titleLower)) return "community";
  if (/\bhalloween\s+(?:festival|carnival|party)\b/.test(titleLower)) return "family";
  // Election forums and police meet-and-greets are civic, whatever the venue.
  // "Chamber of Commerce Candidate Forum" at Los Gatos Theater and "National
  // Coffee with a Cop Day" at Sue's Gallery Café both shipped as arts via the
  // theater/gallery venue words.
  if (/\bcandidates?\s+(?:forum|debate|night|meet\s*(?:&|and)\s*greet)\b|\bcoffee\s+with\s+a\s+cop\b/.test(titleLower)) return "community";
  if (/\b(?:college|campus)\s+tour\b/.test(titleLower)) return "education";
  // Milpitas advertises a college application seminar for teens and families.
  // https://sccl.bibliocommons.com/v2/events/6b25922b89c5d52f83614ba4
  if (venueLower === "milpitas library"
      && /^extracurricular (?:&|and) summer planning strategies$/.test(titleLower.trim())) return "education";
  if (/\bpwhl\b/.test(titleLower)) return "sports";
  // A screening is an arts event even when a library or teen center frames it
  // as a family/community night or the program opens with live music. Limit
  // the added screening terms so health screenings keep their own category.
  if (FILM_SCREENING_TITLE.test(titleLower)) return "arts";
  // Clinical education can name a sport injury without becoming a sports
  // event. Keep the rule anchored to explicit medical-course language.
  if (/\borthop(?:a)?edic\s+academy\b|\bsurgical\s+reconstruction\b/.test(titleLower)) return "education";
  // Library recital titles sometimes name only the composer, with no generic
  // music word for the broader heuristic to catch.
  if (/\b(bach|beethoven|mozart|vivaldi|chopin|tchaikovsky|brahms|debussy|rachmaninoff)\b/.test(titleLower)) return "music";
  // Parades are civic/community gatherings even when their descriptions say
  // attendees can dance or mention performers along the route.
  if (/\bparade\b/.test(titleLower)) return "community";
  // Memorial observances stay civic even at MacArthur Park Restaurant & Bar.
  if (/\bveterans?['’]?\s+day\b/.test(titleLower)
    && /\b(?:celebration|ceremony|memorial|observance|event)\b/.test(titleLower)) return "community";
  // Leadership fairs are campus opportunity expos. Descriptions commonly
  // promise "fun games," which otherwise trips the broad sports detector.
  if (/\bleadership\s+fair\b/.test(titleLower)) return "community";
  // One-on-one computer/technology help is an educational service. SJPL's
  // description mentions ebooks, which otherwise lets the broad literary/art
  // heuristic below misclassify the series as arts.
  if (/\b(digital\s+skills?|tech\s+(?:help|assistance|mentor(?:ing)?)|computer\s+(?:help|assistance|skills?))\b/.test(titleLower)) return "education";
  // Evergreen's Vietnamese-language computer skills series can omit the English prefix.
  // https://sjpl.bibliocommons.com/events/6b062fd3614b8b0045fa1351
  if (venueLower === "evergreen library" && /^trợ giúp kỹ năng máy tính bằng tiếng việt$/u.test(titleLower.trim())) return "education";
  // National Night Out is a nationwide police/neighborhood block party. Cities
  // list it with whatever entertainment they booked ("chalk art, live DJ
  // music"), which split one evening across three categories — Los Altos and
  // Gamble Garden filed community while Mountain View's blurb pulled it into
  // arts. It is a community event in every city, every year.
  if (/\bnational\s+night\s+out\b/.test(titleLower)) return "community";
  // A title that names a team sport AND a matchup ("Stanford football vs.
  // Miami", "SCU Men's Soccer vs Sacramento State - Exhibition") is a game,
  // full stop. Without this the game loses to a later rule on incidental
  // wording: "Exhibition" hits the `exhibit` art-show substring, a halftime
  // "artist" in the description hits the arts rule, and "Cardinal Kids Day"
  // hits the family rule. All three shipped as miscategorized games.
  const titleHasVs = titleLower.includes("vs.") || titleLower.includes(" vs ");
  if (titleHasVs && TEAM_SPORT.test(titleLower)) return "sports";
  // The organizer's Rivalry Tour is a basketball game. Tech CU Arena's
  // sponsor name must not turn it into a technology lesson. Match the tour
  // title, leaving lectures and separately named ticket upgrades alone.
  if (/^harlem\s+globetrotters\s*:\s*rivalry\s+tour\b/.test(titleLower)) return "sports";
  // Pro and club matchups name the teams, not the sport, so the rule above
  // misses them: "San Jose Earthquakes vs LAFC - Prime Time" has no sport word
  // anywhere in the title. Feeds that carry a classification (Ticketmaster)
  // still land these on sports, but the City Newsletter feed carries none, and
  // that one shipped as ARTS because its blurb mentioned a "halftime
  // performance by Clave Especial" — the same incidental-wording trap the rule
  // above was written for, one rung lower. Anchor on the local club names so a
  // matchup title beats a description's stray performance/artist cue.
  const LOCAL_TEAM = /\b(earthquakes|quakes|sharks|barracuda|bay fc|sj giants|san jose giants|49ers|valkyries|warriors|athletics|lafc|mls|nwsl|nhl|nfl|broncos|cardinal|spartans)\b/;
  // Playoff sellers also use "Away at Home: Western Conference Round One".
  // Require both a matchup and a playoff round so a team-related conference
  // or public talk keeps its own category instead of becoming a game.
  const titleHasPlayoffMatchup = /\s+at\s+/.test(titleLower)
    && /\b(?:western|eastern)\s+conference\s+(?:round|(?:semi)?finals?)\b/.test(titleLower);
  if ((titleHasVs || titleHasPlayoffMatchup) && LOCAL_TEAM.test(titleLower)) return "sports";
  // Title-anchored "concert" / "choir" / "symphony" / "orchestra" / "philharmonic"
  // wins over the arts rule below — venues like "Heritage Theatre" or "Hammer
  // Theatre Center" otherwise capture symphony/concert performances (Peninsula
  // Symphony, San Jose Wind Symphony, Brandi Carlile, hand bell choir) into arts
  // because of a "theater"/"theatre" / "performance" substring match in the
  // venue or description.
  if (/\bconcert\b/.test(titleLower) || /\bchoir\b/.test(titleLower) || /\bsymphony\b/.test(titleLower) || /\borchestra\b/.test(titleLower) || /\bphilharmonic\b/.test(titleLower)
      || /\b(?:band|ensemble)\s+presents?\b/.test(titleLower)
      || /\bmessiah sing$/.test(titleLower.trim())
      // Rinconada's HTML ends boldface a letter early ("concer</strong>t").
      // Classification sees the space from stripHtml before copy cleanup.
      || (/^performance:/.test(titleLower) && /\bconcer\s*t\b/i.test(cleanDesc))) return "music";
  // A library's room directions or referral to other programs can mention
  // children even when the listed audience is teens and adults.
  const familyText = audienceLabelsInviteKids(sourceAudiences) === false
    ? t.replace(/\bchildren['’]s\s+(?:area|section)\b|\bbrowse\s+children['’]s\s+events\b/g, "")
    : t;
  // "baby" check: only match when it's not a proper name (e.g. "Baby Bash" the rapper)
  const hasBaby = /\bbaby\b/.test(familyText) && !/\bbaby\s+bash\b/i.test(familyText);
  // A title that says the program is FOR adults outranks a keyword that only
  // appears in the blurb. "Milpitas Adult Book Discussion Group - The Last
  // Cuentista" shipped as `family` because the library blurb describes a
  // children's book — the group itself is for adults. Mirrors the title-anchored
  // adult-only override on kidFriendly in the SCCL fetcher.
  const titleSaysAdult = /\b(adults?|seniors?|18\+|21\+)\b/.test(titleLower)
    && !/\b(kid|kids|child|children|family|families|teen|toddler|baby|preschool|all ages)\b/.test(titleLower);
  // The library's explicit adult-only audience outranks incidental references
  // to children in a novel's plot or a presenter's app. Mixed audiences do not.
  const sourceSaysAdult = sourceAudiences.length > 0 && sourceAudiences.every((audience) => {
    const name = typeof audience === "string" ? audience : audience?.name || "";
    return /\b(adults?|seniors?)\b/i.test(name)
      && !/\b(kids?|children|families|teens?|all ages)\b/i.test(name);
  });
  if (!titleSaysAdult && !sourceSaysAdult && (
    familyText.includes("story time") || familyText.includes("storytime")
    || /\bstories\s+(?:and|&)\s+songs\b/.test(titleLower) || familyText.includes("toddler")
    || hasBaby || familyText.includes("preschool") || familyText.includes("kids")
    || familyText.includes("children") || /\bbedtime\b/.test(titleLower) || /\bpuppet\s+show\b/.test(familyText)
  )) return "family";
  // Medical/clinical procedure courses are always education, never arts — even if descriptions
  // contain "performance" (as in "procedural performance") or the venue has "theater" (OR).
  const isMedicalProcedureEvent = /\b(bronchoscopy|endoscopy|radiology|biopsy|anesthesia|cone beam ct|cbct imaging|surgical technique|clinical training|colonoscopy|laparoscopy|bronchoscop)\b/.test(t);
  if (isMedicalProcedureEvent) return "education";
  // Startup pitch events hosted in campus theaters should be community, not arts.
  const isStartupPitch = STARTUP_PITCH_EVENT.test(t);
  if (isStartupPitch) return "community";
  // Academic/professional conferences in the title are always education — must run BEFORE
  // the arts check so medical/health conference descriptions containing "performance" (clinical
  // context) don't get misclassified as arts.
  if (/\bconference\b/.test(titleLower)) return "education";
  // Exhibits, galleries, and book discussions must be checked BEFORE music — descriptions can
  // mention "music" incidentally (e.g. a printed-books exhibit about a collector who liked music)
  // but the primary category is "arts" when these visual/literary cues are present.
  // Use word-boundary match for "art/arts/artist/artwork" to avoid false positives from
  // words like "department" (dep-ART-ment), "participants" (p-ART-icipants), "party", "earth", etc.
  // Farmers markets must be categorized as "market" before music/arts checks —
  // descriptions often mention "live music" incidentally, which would otherwise win.
  // The possessive spellings need matching too: `farmers?\s+market` requires
  // whitespace right after "farmer(s)", so "Farmers' Market" (straight OR curly
  // apostrophe) slipped past this rule entirely. "Downtown Palo Alto Farmers'
  // Market" then fell through to the music check on its live-music blurb and
  // shipped as a concert in the Palo Alto city briefing; Santana Row's plain
  // "Farmers' Market" landed in community. The unpossessed titles (Campbell,
  // Saratoga, Sunnyvale, Los Gatos) matched fine, which is why the gap held.
  // Civic events hosted AT a market — mayor office hours, council meet-and-greets
  // — stay community; without this guard, catching the possessive form would
  // pre-empt the government/civic rule further down that currently claims them.
  const isCivicAtMarket = /\b(office hours|mayor|city council|council member|supervisor)\b/.test(t);
  if (/\bfarmers?['’]?\s+market\b/.test(titleLower) && !isCivicAtMarket) return "market";
  // Adult-education classes (ESL, literacy) and meditation/movement classes (Qi Gong,
  // Falun Dafa, Tai Chi) are routinely miscategorized as "arts" because their
  // descriptions mention boilerplate like a "Classical Arts Foundation" sponsor or
  // "language arts" framing. Anchor on the title and short-circuit before the arts
  // heuristic so a stray "art" in the description can't override the actual subject.
  if (/\b(?:esl|literacy|english\s+(?:class|conversation|tutoring)|clases?\s+de\s+ingl[eé]s)\b/i.test(titleLower)) return "education";
  // Library travel-talk series ("Tuesday Travel Nights - Mexico: Exploring Cabo
  // and the Baja Peninsula") are presentations about a destination, but the
  // blurbs sell that destination's cuisine and wine — which the broad food rule
  // further down reads as a food event. A talk about traveling somewhere is
  // education no matter what the blurb name-drops.
  if (/\btravel\s+(?:night|talk|series|presentation|program)s?\b/i.test(titleLower)) return "education";
  // A gardening lesson's "art of harvesting" is horticulture, not visual art.
  // Keep this tied to an explicit growing/planting subject in the title.
  if (/\b(?:growing|planting|harvesting|pruning)\b[^.!?]*\b(?:garlic|shallots|vegetables?|fruit trees?|native plants?|herbs?)\b/i.test(titleLower)
      && !/\b(?:painting|drawing|watercolou?r|printmaking|art)\b/i.test(titleLower)) return "education";
  if (/\b(qi\s*gong|qigong|falun\s+dafa|tai\s+chi)\b/i.test(titleLower)) return "community";
  // Meditation / mindfulness / yoga / pilates classes are community wellness, not arts —
  // anchor on title so a stray "Art of Living" sponsor name (a meditation org) can't
  // promote the event into the arts bucket via the isArtWord check below.
  if (/\b(meditation|mindfulness|yoga|pilates)\b/i.test(titleLower)) return "community";
  const isArtWord = /\barts?\b|\bartist|\bartwork|\bartistry/.test(t);
  // An art word in the TITLE or the VENUE is a strong signal and stays in the
  // early check below — "Center for the Performing Arts" is how the touring
  // Broadway musicals (Beauty and the Beast, The Who's Tommy) hold their place
  // in arts. The same word in a scraped body is not a signal: every touring
  // musician's bio says "artist" and every concert blurb says "performances",
  // which is what filed Juanes, Codiciado, Jamey Johnson, and the '90s Corridos
  // Tour under arts. That version runs after the music check instead.
  const isArtWordStrong = /\barts?\b|\bartist|\bartwork|\bartistry/.test(`${titleLower} ${venueLower}`);
  // "exhibition game/match/scrimmage" is preseason athletics, not an art
  // exhibit — the bare "exhibit" substring below matches it either way.
  const isExhibitionGame = /\bexhibition\s+(?:game|match|contest|scrimmage)\b/.test(t);
  // "amphitheatre" contains the "theatre" substring, so matching it bare sent
  // every Shoreline Amphitheatre concert to arts even when Ticketmaster's own
  // classification said Music. Exclude the amphi- prefix; a genuine theatre
  // booking there still carries "Arts & Theatre" in its classification text.
  const isTheaterWord = /(?<!amphi)theat(?:er|re)/.test(t);
  const hasDanceWord = /\bdanc(?:e|es|ed|ing|er|ers)\b/.test(t);
  if ((t.includes("exhibit") && !isExhibitionGame) || t.includes("gallery") || isTheaterWord || t.includes("film") || t.includes("cinema") || hasDanceWord || t.includes("museum") || (isArtWordStrong && !`${titleLower} ${venueLower}`.includes("martial art"))) return "arts";
  // Theater play descriptions — university/community theaters often title shows by the
  // play name alone ("Exit... Pursued by a Bear") with no overt arts keyword. Detect
  // the production-credit pattern in the description: "Directed by X", "Written and
  // directed by", "Playwright", "By [Author] Directed by [Director]", etc.
  if (/\bdirected\s+by\b/i.test(cleanDesc) || /\bplaywright\b/i.test(cleanDesc) || /\bplay\s+by\b/i.test(cleanDesc)) return "arts";
  // Book clubs and discussions are arts/reading events, not formal education
  if (/\bbook\s+(club|discussion|group)\b/.test(t)) return "arts";
  // Brunch and luncheons with optional ambient live music are primarily food
  // event, not music. SJDA tags Mother's Day brunches at hotel restaurants as "Music"
  // because of background entertainment, but the title-anchored meal is the headline.
  // Skip if title is explicitly a music format (concert, recital, jazz brunch is fine
  // as music — "jazz" in title is enough to override).
  if (/\b(?:brunch|luncheons?)\b/.test(titleLower) && !/\b(jazz|concert|recital|symphony|live\s+music)\b/.test(titleLower)) return "food";
  // Genre tour titles ("Usher & Chris Brown - The R&B Tour", hip-hop bills) come in
  // from the City Newsletter feed with no Ticketmaster classification to lean on,
  // so the bare "music" keyword check above misses them. R&B and hip-hop are
  // unambiguous music genre markers — anchor on word boundary so "rapture",
  // "hop" by itself, and stray ampersands don't false-positive.
  if (/\br\s*&\s*b\b|\bhip[-\s]?hop\b/i.test(t)) return "music";
  // Word-boundary the music keywords. As bare substrings they also matched
  // "abandoned", "bandwidth", and "soft bands of light" — the last one filed a
  // Stanford Art & Architecture Library listing under music. "bands" plural
  // only counts alongside a performance cue, since bands of light/color/fog are
  // the common non-musical use.
  // San Jose Civic books a lot of Spanish-language bills whose blurbs are also
  // in Spanish ("la banda", "rock latino"), so the Spanish cognates carry the
  // same weight — "banda" is both the word for band and a regional genre.
  // Library programs routinely name-check music in passing — "snacks, music,
  // and cozy vibes" at a teen self-care social, a STEAM club whose session list
  // includes sound, a book sale that also moves music CDs, a line-dancing class
  // set to "a variety of international music", an author talk about a record
  // label. Against a bare keyword match that stray word beat the actual program
  // and filed all five under music. Mirror the sports detector's treatment of
  // library venues below and anchor on the TITLE: a library that books a
  // concert says so up front ("Indian Carnatic Music Concert", "Indoor Music
  // and Movement", "Band Jam: Guitar & Ukulele").
  // Libraries do program real music, and their titles say so without ever using
  // the word "music" — an open mic, a guitar/ukulele jam, a drum circle. Keep
  // these in the title-anchored signal so narrowing the haystack doesn't strand
  // them (Saratoga's Open Mic — "share your musical talents, bring your guitar,
  // ukulele, voice" — is exactly the case).
  const hasInstrumentTitle = /\b(open\s+mic|guitar|ukulele|drum\s+circle|sing[-\s]?along|karaoke)\b/.test(titleLower);
  const musicHaystack = /\b(library|libraries)\b/.test(venueLower) && !hasInstrumentTitle ? titleLower : t;
  // "Band" is also what tribal nations call themselves — "the federally
  // recognized Verona Band" in an SJSU talk on reviving the Chochenyo Ohlone
  // language filed a lecture under music (with a concert stock photo) on
  // 2026-09-21. In that context the bare word needs the same performance cue
  // as the plural before it counts.
  const hasTribalContext = /\b(ohlone|muwekma|rancheria|tribal|tribes?|indigenous|native\s+american)\b/.test(t);
  const hasPerformanceCue = /\b(play|playing|perform|stage|tour|album|concert|live)\b/.test(musicHaystack);
  const hasBandWord = (/\b(?:band|banda)\b/.test(musicHaystack) && (!hasTribalContext || hasPerformanceCue))
    || (/\bbands\b/.test(musicHaystack) && hasPerformanceCue);
  if (/\bconcerts?\b|\bmusic(?:al|ians?)?\b|\bm[úu]sic[ao]s?\b|\bconciertos?\b|\bjazz\b|\bsymphon(?:y|ies)\b|\borchestras?\b|\bchoirs?\b/.test(musicHaystack) || hasBandWord) return "music";
  if (t.includes("comedy") || t.includes("stand-up") || t.includes("standup") || t.includes("improv show") || t.includes("comedian")) return "arts";
  // Comedy-club venues (San Jose Improv, Rooster T. Feathers, etc.) host
  // stand-up almost exclusively — many tour titles are just a performer's
  // name ("Phil Medina", "Shawn Felipe") with no comedy keyword, which
  // otherwise falls through to the "community" default. The venue itself
  // is the unambiguous signal. Runs after the title-anchored music/family
  // checks above so a hypothetical music night wouldn't be miscategorized.
  if (isComedyVenue) return "arts";
  // Body-copy art cues ("featuring local artists", "an evening of performances").
  // Weaker than the title-anchored version above — a concert bio trips both — so
  // this runs only after the music and comedy rules have had their say.
  if ((isArtWord && !t.includes("martial art")) || t.includes("performance")) return "arts";
  // Nature / wildlife events — check BEFORE sports to avoid false positives.
  // Guard against swim-stroke names ("butterfly", "freestyle", etc.) that share
  // vocabulary with insect/bird watching but describe swimming clinics.
  // Also guard against library venues — wildlife presentations at libraries are
  // indoor educational talks, not outdoor activities.
  const isSwimContext = /\b(swim|stroke|freestyle|breaststroke|backstroke|aquatic)\b/.test(t);
  const isLibraryVenueEarly = /\b(library|libraries)\b/.test(venueLower);
  if (!isSwimContext && !isLibraryVenueEarly && /\b(wildlife|bird watching|birdwatching|birding|egret|heron|pelican|raptor|owl|hawk|falcon|butterfly|butterflies|monarchs?|pollinators?|dragonfly|wildflower|tide pool|tidepool|nature walk|nature tour)\b/.test(t)) return "outdoor";
  // Volunteering (farm, park, trail) is community, not sports — check before sports rules
  if (/\b(volunteer|volunteering)\b/.test(t) && /\b(farm|garden|trail|park|nature)\b/.test(t)) return "community";
  // Public road/trail races (5K, 10K, half marathon, marathon, triathlon, fun
  // runs) are participatory community events — entrants register, run, go home.
  // Spectator pro/college sports never use these distance/race tokens and come
  // from dedicated scrapers (PayPal Park, SAP Center, Excite Ballpark), so this
  // is safe to flip from sports → community without affecting league games.
  // Catches the recurring "Jolly 10K" miscategorization on the Town of Los
  // Gatos calendar that the previous (school-fundraiser-only) carve-out missed.
  if (/\b(5k|10k|half marathon|marathon|triathlon|fun run|road run|trail run|color run)\b/.test(t)) return "community";
  // Government/civic commission and committee meetings are always community events.
  // Must run BEFORE the sports check because "transportation" contains "sport" as substring.
  // Match either "<body> meeting/hearing/session" or a title that is purely a commission/
  // committee/board name (e.g. "Parks and Sustainability Commission") — city RSS feeds
  // often surface these as bare titles with no "meeting" suffix.
  if (/\b(commission|committee|council|board)\s+(meeting|hearing|session)\b/i.test(title) ||
      /\b(commission|committee|board)\s*$/i.test(title) ||
      /\b(city council|town council|planning commission|city manager|public works)\b/i.test(title)) return "community";
  // Public-input meetings (community meeting, town hall, listening session, survey
  // meeting) are civic gatherings even when the title names a sport — e.g. a
  // "Tennis & Pickleball Survey Community Meeting" is residents weighing in on
  // rec facilities, not an athletic event. Must run BEFORE the sports check, which
  // would otherwise catch the "tennis"/"pickleball" token.
  if (/\b(community meeting|public meeting|input meeting|town hall|listening session|survey (meeting|community))\b/i.test(title)) return "community";
  // Yoga, pilates, and wellness classes are community, not sports — check before sports block
  // (event type fields from sources like SJDA can include "Sports & Activities" even for yoga)
  if (/\b(yoga|pilates|meditation|mindfulness|tai chi)\b/.test(t)) return "community";
  // Recreational swim sessions (rec swim, lap swim, open swim, family swim, public swim)
  // are community/family wellness, not competitive sports. Anchor on the title so a
  // generic "swim" word in a description can still hit the sports check below.
  if (/\b(rec(?:reational)?\s+swim|lap\s+swim|open\s+swim|family\s+swim|public\s+swim|adult\s+swim)\b/i.test(titleLower)) {
    return /\b(family|kid|child|tot)\b/i.test(titleLower) ? "family" : "community";
  }
  // Robotics events are STEM education — competitions and demos use words like
  // "game", "match", "competition" that would otherwise hit the sports branch.
  if (/\brobotics?\b/.test(titleLower)) return "education";
  // Board games, card games, tabletop games and D&D are community, not sports
  const isBoardGame = /\b(board games?|card games?|tabletop|dungeons.{0,5}dragons|d&d|rpg club|wargame)\b/.test(t);
  // "Games, crafts, and activities" in library/family program descriptions is not sports.
  // Protects against events like "Fabulous Friday: games, crafts, activities" being misclassified.
  // Also: any event hosted at a library — libraries don't host athletic sports, so a stray
  // "games" / "play games" reference (teen lock-ins, board game nights, etc.) shouldn't
  // override the program type. Explicit sport names like "soccer"/"basketball" still trigger.
  const isLibraryVenue = /\b(library|libraries)\b/.test(venueLower);
  if (isLibraryVenue && /\bhomework (?:club|help)\b/.test(titleLower)) return "education";
  const isLibraryActivityGames = isLibraryVenue ||
    /\bgames[,;]?\s*(crafts?|activities|bubbles|more|food|prizes|drinks|raffles?)/i.test(t) ||
    /\b(crafts?|activities|food|prizes|drinks|raffles?)\s+(?:and\s+)?games\b/i.test(t) ||
    /\bgames\s+and\s+(activities|prizes|food|drinks|raffles?)\b/i.test(t) ||
    // BBQ/cookout/potluck/mixer/social title signals: "games" in the description
    // here describes lawn games (cornhole, ladder ball, trivia) at a networking
    // gathering, not athletic sports. Title-anchored to avoid matching legitimate
    // sports events that mention socializing in their description.
    /\b(bbq|barbecue|barbeque|cookout|potluck|mixer|reception|networking)\b/i.test(title) ||
    // "lawn games" anywhere (cornhole, ladder ball, giant Jenga) are casual
    // recreation at park pop-ups / community series, not athletic sports.
    /\blawn games?\b/i.test(t) ||
    // Culinary/tasting socials (e.g. the View Teen Center "AfterHours" series:
    // "sensory speed-round games", "mystery drink tastings", "food assembly")
    // describe party games at a food event, not athletics. Let these fall
    // through to the food check below.
    /\b(culinary|tasting|tastings|food\s+assembly)\b/i.test(t);
  // Carnivals (school carnivals, business carnivals, festival carnivals) are community
  // events — descriptions often mention "carnival games" which would otherwise hit the
  // sports branch via t.includes("game"). Music/arts carnivals (e.g. Mötley Crüe's
  // "Carnival of Sins", Saint-Saëns' "Carnival of the Animals") are caught by the
  // earlier music/arts checks and never reach this point.
  if (/\bcarnival\b/.test(titleLower)) return "community";
  // Picnics are community/social gatherings — descriptions mention "games"
  // (lawn games, raffles, activities) that would otherwise hit the sports branch.
  if (/\bpicnic\b/.test(titleLower)) return "community";
  // Family Halloween celebrations describe costume parades, crafts and games;
  // those games do not establish an athletic event. Keep the earlier arts and
  // music rules, and explicitly named sports in the title, authoritative.
  // Newsletters also describe family programming as "for the whole family".
  const isFamilyHalloween = /\bhalloween\b/.test(titleLower)
    && /\b(?:family[-\s]friendly|for the whole family)\b/.test(cleanDesc.toLowerCase())
    && /\b(celebration|crafts|costume parade)\b/.test(cleanDesc.toLowerCase())
    && !/\b(sports?|athletics?|soccer|basketball|baseball|softball|volleyball|football|hockey|rugby|lacrosse|golf|tennis|swim(?:ming)?|race|marathon)\b/.test(titleLower);
  if (!titleSaysAdult && !sourceSaysAdult && isFamilyHalloween) return "family";
  // NOTE: `titleHasVs` is computed near the top of this function — "vs." and
  // "vs " are sports indicators only in the TITLE, never in descriptions, which
  // use "vs." for technical comparisons ("DataFrames vs. Series").
  // For library venues, restrict the sports detector to the TITLE (not desc + type
  // + venue). Library events about gardening or insects pick up "sports" tags from
  // BiblioCommons type fields ("Activity / Sports") or descriptions that mention
  // physical activities incidentally, even when the actual program is a lecture.
  // An exhibition can feature sports equipment without hosting a sport.
  const sportsDescription = cleanDesc.replace(/\bsports\s+equipment\b/gi, "equipment");
  const sportsHaystack = isLibraryVenue
    ? titleLower
    : `${title} ${sportsDescription} ${type} ${venue}`.toLowerCase();
  // Use word-boundary regex (not substring includes) for short sports tokens that
  // collide with common words/proper nouns: "game" → "Burlingame", "polo" →
  // "metropolitan", "track" → "soundtrack"/"racetrack", "crew" → "screw"/"crewneck".
  // "track" by itself is too idiomatic ("stay on track", "track record", "fast-track")
  // and was mis-routing SJSU's SHRM Test Prep description ("...stay on track with a…")
  // into the sports bucket. Require sports context — "track and field", "track meet",
  // "track team", or a track-modifier compound — before treating "track" as athletics.
  const isTrackSport = /\btrack\s+(?:and|&)\s+field\b|\btrack\s+(?:meet|event|race|season|team|coach|practice|tryouts?|workout|relay)\b|\b(?:relay|cinder|running|all[-\s]weather|spartan)\s+track\b/.test(sportsHaystack);
  if (!isBoardGame && (!isLibraryActivityGames && /\bgames?\b/.test(sportsHaystack) || /\bsports?\b/.test(sportsHaystack) || /\bathletics?\b/.test(sportsHaystack) || sportsHaystack.includes("golf") || sportsHaystack.includes("tennis") || sportsHaystack.includes("soccer") || sportsHaystack.includes("basketball") || sportsHaystack.includes("baseball") || sportsHaystack.includes("softball") || sportsHaystack.includes("volleyball") || /\bswim(s|ming|mer|mers)?\b/.test(sportsHaystack) || sportsHaystack.includes("swim meet") || sportsHaystack.includes("freestyle") || sportsHaystack.includes("breaststroke") || sportsHaystack.includes("backstroke") || isTrackSport || sportsHaystack.includes("cross country") || sportsHaystack.includes("lacrosse") || sportsHaystack.includes("football") || sportsHaystack.includes("gymnastics") || sportsHaystack.includes("wrestling") || sportsHaystack.includes("water polo") || /\bpolo\b/.test(sportsHaystack) || sportsHaystack.includes("hockey") || sportsHaystack.includes("rugby") || /\browing\b/.test(sportsHaystack) || /\bcrew\b/.test(sportsHaystack) || /\bdiving\b/.test(sportsHaystack) || sportsHaystack.includes("fencing") || sportsHaystack.includes("skiing") || sportsHaystack.includes("snowboard") || /\bcycling\b/.test(sportsHaystack) || sportsHaystack.includes("equestrian") || titleHasVs)) return "sports";
  // Government/civic events at markets are still community events
  if (/\b(office hours|mayor|city council|council member|supervisor)\b/.test(t) && t.includes("market")) return "community";
  // "craft" alone is too broad — "well-crafted resume", "refine your craft" → require craft market context
  const isCraftMarket = /\bcraft\s*(fair|market|show|sale|night|bazaar|booth|vendor)\b/.test(t);
  // "fair" alone is too broad — only match community/arts fairs, not job/health/resource/housing fairs
  const isFairEvent = /\b(craft|art|artisan|maker|vendor|street|holiday|county|state|flea|antique|swap|harvest|spring|summer|fall|winter) fair\b/.test(t);
  // Title-only market match: a venue or restaurant brand containing "Market" (e.g.
  // "San Pedro Square Market", "SoFA Market", "Hobee's Pancake Market") shouldn't
  // override the actual event type. Match real market activities only.
  // "farmers?['’]?\s+market" for the same possessive reason as the early
  // farmers-market rule above — this list is the fallback when that one is
  // skipped (civic-at-market titles), so it must not reintroduce the blind spot.
  const titleMarketActivity = /\b(farmers?['’]?\s+market|swap meet|night market|street market|food market|art market|craft market|holiday market|flea market|antique market|maker market|vendor market|artisan market|public market|outdoor market|pop-?up market|christmas market|harvest market)\b/.test(titleLower);
  const titleEndsInMarketWord = /(?:^|\s)markets?\s*$/.test(titleLower); // "Muse Markets"
  const titleHasAtMarketVenue = /\bat\s+[\w'’ ]*\bmarkets?\b/i.test(titleLower); // "...at San Pedro Square Market"
  const titleHasBrandPossessiveMarket = /\b\w+(?:'|’)s\s+[\w ]*\bmarkets?\b/i.test(titleLower); // "Hobee's Pancake Market"
  const isMarketTitle = (titleMarketActivity || titleEndsInMarketWord) && !titleHasAtMarketVenue && !titleHasBrandPossessiveMarket;
  // A market/fair is an in-person gathering. Online/virtual talks ABOUT a fair
  // (e.g. "State Fair Crafts with Smithsonian Curator") are lectures, not markets —
  // skip the market bucket so they fall through to the education/arts checks below.
  const isOnlineEvent = /\b(online|virtual|webinar|zoom|livestream)\b/.test(venueLower);
  if (!isOnlineEvent && (isMarketTitle || isFairEvent || /\bvendor\b/.test(titleLower) || isCraftMarket)) return "market";
  // Workshops/classes/lectures in the TITLE are educational — check before outdoor to avoid false positives
  if (/\b(workshop|webinar|seminar|lecture|class|tutorial|training|course)\b/.test(titleLower)) return "education";
  // Indoor venues (libraries, aquatic centers, etc.) host gardening/nature talks and rec swims —
  // skip the outdoor branch so a venue keyword like "Central Park Library" or "Master Gardeners"
  // talk in a library doesn't get mis-tagged outdoor.
  const isIndoorVenue = /\b(library|libraries|aquatic|aquatics)\b/.test(venueLower);
  // Outdoor keywords come ONLY from title/desc/type, never the venue alone — names like
  // "PayPal Park" (soccer stadium), "History Park" (museum), or "Rose Garden Library"
  // contain "park"/"garden" but the events themselves aren't outdoor activities.
  // Use word-boundary anchors so substrings like "spark"/"sparking" don't trigger the
  // park rule (real bug: "Fandom Swap" desc with "sparking joy" got tagged outdoor).
  // Match only "park"/"parks" — NOT "parking"/"parked"/"parkway". Logistics boilerplate
  // ("arrive early to find parking", "parking is validated") appears in a huge share of
  // event descriptions and is not a signal about the event (real bug: SJSU's indoor
  // "ISSS Campus Tours" shipped as outdoor, with a nature stock photo, on that word alone).
  // A description can repeat the building's name. "Park Community Center"
  // alone gives no reason to put an indoor celebration in Outdoors.
  const outdoorHaystack = `${title} ${cleanDesc} ${type}`.toLowerCase();
  const hasOutdoorWord = /\b(hik\w*|outdoor\w*|garden\w*|nature|trail\w*|parks?(?!\s+community\s+cent(?:er|re)\b))\b/.test(outdoorHaystack);
  if (!isIndoorVenue && hasOutdoorWord) return "outdoor";
  // "Systems" in a venue name (Mission Trail Waste Systems) isn't STEM.
  // Keep ecosystem lessons such as the library's Make an Ocean in a Jar.
  if (/\b(?:stem|ecosystems?)\b/.test(t)) return "education";
  if (t.includes("book") || t.includes("reading") || t.includes("lecture") || t.includes("workshop") || t.includes("class") || t.includes("learn") || t.includes("seminar") || t.includes("talk") || t.includes("discussion") || t.includes("curator") || t.includes("science") || t.includes("coding") || t.includes("tech")) return "education";
  if (t.includes("food") || t.includes("cooking") || t.includes("taste") || t.includes("chef") || t.includes("wine") || t.includes("beer") || t.includes("culinary") || /\b(pancake|breakfast|brunch|bake sale|food truck|barbecue|bbq|bake-off|chili cook-off)\b/.test(t)) return "food";
  return "community";
}

// Cost from a Localist (events.stanford.edu-style) event record. See the
// Stanford ingest for why "not flagged free" must not mean "paid".
function localistCost(ev) {
  const price = String(ev?.ticket_cost ?? "").trim();
  // "Free-$390" and "free for affiliates" describe conditional admission.
  // A published positive ticket tier outranks the opt-in free flag. Do not
  // mistake an age such as "Free; ages 18+" for a price.
  const amounts = [...price.matchAll(/(?:^|[$€£]\s*)(\d+(?:\.\d+)?)/g)];
  if (amounts.some((match) => Number(match[1]) > 0)) return "paid";
  if (/^(?:\$\s*)?0(?:\.0+)?$/.test(price)) return "free";
  if (ev?.free || /\bfree\b/i.test(price) || /\balcoholics anonymous\b/i.test(ev?.title ?? "")) return "free";
  if (/\d/.test(price)) return "paid";
  return null;
}

// A mixed ticket range alone does not establish free public admission. Only
// an explicit, unrestricted no-credit tier followed by a priced CE tier does.
// Read the complete current body before truncation, and reject a conflicting
// ticket label. Stanford's Nov 18 course uses Free–$65 for this distinction.
function localistCreditAdmission(ev) {
  const lines = String(ev.description || ev.description_text || "")
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])\s*>/gi, "\n")
    .split(/\r?\n/).map(line => stripHtml(line).trim()).filter(Boolean);
  const index = lines.findIndex(line => /^No CE Credit(?:\s*[-–—]\s*you will not be able to obtain credit)?\s*:\s*Free\.?$/i.test(line));
  if (index === -1) return null;
  const credit = lines[index + 1]?.match(/^CE Credit:\s*\$(\d+(?:\.\d{1,2})?)\.?$/i);
  if (!credit || Number(credit[1]) <= 0) return null;
  const ticket = stripHtml(ev.ticket_cost || "").trim();
  if (ticket) {
    const range = ticket.match(/^Free\s*[-–—]\s*\$(\d+(?:\.\d{1,2})?)$/i);
    if (!range || Number(range[1]) !== Number(credit[1])) return null;
  }
  return { cost: "free", costNote: `Free without CE credit; $${credit[1]} with CE credit.` };
}

function isOngoingExhibitLike(title, desc = "", venue = "") {
  const cleanDesc = stripHtml(desc || "");
  const haystack = `${title || ""} ${cleanDesc} ${venue || ""}`.toLowerCase();

  // A symposium or archaeology showcase can present research.
  // Use the program's title, not a symposium mentioned by a real exhibition.
  // Keep multi-day symposia on their published occurrence dates and clocks.
  if (/\bsymposium\b/i.test(title || "") || ARCHAEOLOGY_STUDENT_SHOWCASE.test(title || "")) return false;

  // Museum tours, drawing sessions, and gallery conversations keep their
  // occurrence dates and clocks even when their series spans an exhibition.
  // Match activity names, not a figurative "A Tour of ..." exhibition title.
  if (/\b(?:(?:public|guided|docent[ -]led)\s+tours?|drop[ -]in\s+drawing|gallery\s+conversations?|(?:psychic|gallery)\s+readings?)\b/i.test(title || "")) {
    return false;
  }
  // A gallery-style psychic reading is a timed performance, not an art
  // display. Squarespace excerpts can leave only the shorter title Readings.
  if (/\b(?:gallery\s+(?:psychic\s+)?readings?|psychic\s+readings?)\b/i.test(cleanDesc)) return false;

  // These are recurring programs, talks, trainings, or services that Localist
  // can model as long-running series. They are not "on view" listings.
  if (/\b(yoga|pilates|meditation|mindfulness|workshop|training|class|course|rounds?|speaker series|lecture series|guest speaker|worship|service|volunteer|volunteering|al-anon|qualtrics|upstander|book club|storytime)\b/.test(haystack)) {
    return false;
  }

  return /\b(exhibit|exhibition|showcase|installation|on view|gallery|art\s+show|book display|map exhibit|sculpture walk|works by|mfa thesis|archive room|collection|artist|artwork|sculpture|painting|photography|printmaker|contemporary art|art and architecture)\b/.test(haystack);
}

function exhibitionEnd(start, end, { title, description, venue } = {}) {
  // A timed, single-day activity cannot become a clock-free exhibition just
  // because its title says "Build a Mini ... Exhibit" after it has started.
  if (!end || isoDate(start) === isoDate(end)) return null;
  return isOngoingExhibitLike(title, description, venue) ? end : null;
}

// A listing whose start date has passed but whose run is still open is a show
// you can still walk into today, not a past event. Sources that carry both a
// start and an end were dropping these on the start date alone, which hides a
// multi-week exhibition for its entire run — MACLA's fall exhibition opens
// Sep 4 and closes Nov 15, so it would have vanished on Sep 5 and stayed gone
// for ten weeks. Stanford has resolved this correctly since the ongoing rule
// landed; this is the same rule, shared, so the arts venues match it.
//
// Returns null when the item really is over (or when a stale start is not an
// exhibit — a talk that started an hour ago is past, not ongoing), otherwise
// `{ date, ongoing }`. Ongoing runs anchor to today and drop their clock
// times: "7:00 PM" is meaningless on an exhibition that is simply open.
function resolveRunWindow(start, end, now, details) {
  if (!start) return null;
  if (start >= now) return { date: start, ongoing: false };
  if (!end || end < now) return null;
  if (!exhibitionEnd(start, end, details)) return null;
  return { date: now, ongoing: true };
}

function inferUniversityCategory(title, desc, type, venue = "") {
  const titleLower = String(title || "").toLowerCase();
  const cleanDesc = stripHtml(desc || "");
  const haystack = `${title || ""} ${cleanDesc} ${type || ""} ${venue || ""}`.toLowerCase();

  // College athletics schedule preseason games as "- Exhibition" / "(exhibition)".
  // That word hits the `exhibit` art-show pattern in isOngoingExhibitLike below,
  // so every SCU/SJSU exhibition match shipped as `arts` (and, on the SJSU path,
  // as `cost: free` since the cost rule keys off `category === "sports"`).
  // inferCategory already guards this case, but it only runs as the fallback at
  // the bottom of this function — too late. Run the same matchup test first.
  const hasMatchup = titleLower.includes("vs.") || titleLower.includes(" vs ");
  if (hasMatchup && TEAM_SPORT.test(titleLower)) return "sports";
  // Away fixtures may say "Soccer at Stanford" instead of "vs". The
  // publisher's Athletics format establishes a sporting event; "University"
  // alone must not route it to education. Do not infer this from a venue.
  if (/^athletics$/i.test(type.trim()) && TEAM_SPORT.test(titleLower)) return "sports";

  // Concert program notes and performer biographies can mention research,
  // reading or a class. The performance title outranks that body wording;
  // explicitly titled music lectures and courses remain educational.
  if (/\b(?:concerts?|recitals?|chamber music showcase)\b|\bmusic\s*@\s*noon\b/.test(titleLower)
    && !/\b(lectures?|workshops?|class|classes|courses?|seminars?|training)\b/.test(titleLower)) return "music";

  // A public film can accompany a course, and a startup can "showcase" its
  // product without becoming an art exhibit. Use the explicit title before
  // the university body's course/reading/exhibition heuristics.
  if (FILM_SCREENING_TITLE.test(titleLower) || STARTUP_PITCH_EVENT.test(titleLower)) {
    return inferCategory(title, cleanDesc, type, venue);
  }

  if (ARCHAEOLOGY_STUDENT_SHOWCASE.test(titleLower)) return "education";

  // Stanford's Tech Hub lists these webinars as research panels.
  // https://thetechhub.stanford.edu/events
  if (/^mental health technology \+ innovation hubinar:/.test(titleLower)) return "education";

  if (isOngoingExhibitLike(title, desc, venue)) return "arts";
  // A seminar's speaker biography may mention yoga or volunteering. Those
  // hobbies do not classify the talk; keep genuinely wellness-themed titles.
  if (/\bseminar\b/.test(titleLower)
    && !/\b(yoga|pilates|meditation|mindfulness|wellness|al-anon|worship|volunteer|volunteering)\b/.test(titleLower)) return "education";
  if (/\b(yoga|pilates|meditation|mindfulness|wellness|al-anon|worship|volunteer|volunteering)\b/.test(haystack)) return "community";
  if (/\b(guest speaker|speaker series|lectures?|symposium|workshop|training|class|course|rounds?|seminar|qualtrics|research|science|book display|reading)\b/.test(haystack)) return "education";
  if (/\b(concerts?|carillon|recitals?|choir|orchestra|jazz|music)\b/.test(titleLower)) return "music";

  const inferredCategory = inferCategory(title, cleanDesc, type, venue);
  // A fireside chat can use a recital hall or mention "baby" in its title.
  // Preserve arts topics, but do not infer a concert or children's audience
  // from incidental venue/topic words in these academic conversations.
  return /\bfireside chat\b/.test(haystack) && ["family", "music"].includes(inferredCategory)
    ? "education" : inferredCategory;
}

// ── RSS Parser (regex-based, no dependencies) ──

function parseRssItems(xml) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const x = match[1];
    const get = (tag) => {
      const m = x.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
      return m ? m[1].trim().replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") : "";
    };
    items.push({
      title: get("title"),
      link: get("link"),
      description: get("description"),
      pubDate: get("pubDate"),
      content: get("content:encoded"),
      // CivicPlus-specific (various field names used across city deployments)
      startDate: get("calendarEvent:startDate") || get("startDate"),
      eventDates: get("calendarEvent:EventDates") || get("calendarEvent:eventDates") || "",
      eventTimes: get("calendarEvent:EventTimes") || get("calendarEvent:eventTimes") || "",
      location: get("calendarEvent:location") || get("calendarEvent:Location") || get("location"),
      livewhaleId: get("livewhale:id"),
      livewhaleEnd: get("livewhale:ends"),
      // Source IANA zone; never infer a physical destination from it alone.
      livewhaleTimezone: get("livewhale:timezone"),
      livewhaleCategories: get("livewhale:categories"),
      livewhaleTags: get("livewhale:tags"),
      georssPoint: get("georss:point"),
      georssFeatureName: get("georss:featurename"),
      // Localist-specific
      guid: get("guid"),
      georss_point: get("georss:point"),
      s_localtime: get("s:localtime"),
      // MEC (Modern Events Calendar) WordPress plugin
      // MACLA's feed uses mec:startHour / mec:endHour ("7:30 pm"); other MEC
      // deployments use mec:startTime ("19:30:00"). Read both, prefer hour.
      mecStartDate: get("mec:startDate"),
      mecEndDate: get("mec:endDate"),
      mecStartTime: get("mec:startTime"),
      mecEndTime: get("mec:endTime"),
      mecStartHour: get("mec:startHour"),
      mecEndHour: get("mec:endHour"),
    });
  }
  return items;
}

// ── iCal Parser ──

// A calendar host that moves or retires its export tends to keep answering the
// old URL with HTTP 200 and an HTML page: sanjosetheaters.org's iCal export
// began returning Visit San Jose's theaters landing page on 2026-09-22.
// parseIcalEvents finds no VEVENT blocks in that and the adapter reports an
// empty season, which the per-source regression guard can only read as every
// upcoming show vanishing. Every real iCal body opens a VCALENDAR — even one
// with no events in it — so anything else is a source error, not a season.
function assertIcalCalendar(body, label) {
  assertOfficialSourceResponse(body, label);
  const raw = String(body ?? "");
  if (/^\s*BEGIN:VCALENDAR\b/i.test(raw.replace(/^\uFEFF/, ""))) return raw;
  const trimmed = raw.trimStart();
  const title = trimmed.match(/<title[^>]*>([^<]*)/i)?.[1]?.replace(/\s+/g, " ").trim();
  const shape = trimmed.startsWith("<")
    ? `an HTML page${title ? ` titled "${title}"` : ""}`
    : `${raw.length} bytes that do not open a VCALENDAR`;
  throw new Error(`${label} iCal feed returned ${shape}, not a calendar`);
}

function parseIcalEvents(ical) {
  const events = [];
  // RFC 5545 §3.1: long lines are folded with CRLF + whitespace. Unfold before parsing.
  const unfolded = ical.replace(/\r?\n[ \t]/g, "");
  const eventBlocks = unfolded.split("BEGIN:VEVENT");
  for (let i = 1; i < eventBlocks.length; i++) {
    const block = eventBlocks[i].split("END:VEVENT")[0];
    const getAll = (prop) => {
      // Consume any property parameters before the value starts. Colons
      // inside a URL or description belong to the value.
      const regex = new RegExp(`^${prop}(?:;[^:\\r\\n]*)?:(.*)`, "gmi");
      return [...block.matchAll(regex)].map((match) => match[1].trim());
    };
    const get = (prop) => getAll(prop)[0] ?? "";
    const summary = get("SUMMARY");
    const dtstart = get("DTSTART");
    const dtend = get("DTEND");
    const location = get("LOCATION");
    const description = get("DESCRIPTION");
    const categories = get("CATEGORIES");
    const url = get("URL");
    const uid = get("UID");

    if (!summary) continue;

    events.push({
      summary, dtstart, dtend, location, description, categories, url, uid,
      status: get("STATUS"),
      rdates: getAll("RDATE").flatMap((line) => line.split(",")),
      exdates: getAll("EXDATE").flatMap((line) => line.split(",")),
    });
  }
  return events;
}

function parseIcalDate(dtStr) {
  if (!dtStr) return null;
  // Format: 20260401T180000 or 20260401
  const clean = dtStr.replace(/[^0-9T]/g, "");
  if (clean.length >= 8) {
    const y = clean.substring(0, 4);
    const m = clean.substring(4, 6);
    const d = clean.substring(6, 8);
    // VALUE=DATE entries are all-day calendar dates. Treating midnight as
    // hard-coded PDT shifts winter dates back to 11 PM on the prior day once
    // Pacific time is on UTC-8. parseDatePT preserves the source calendar day
    // and displayTime() correctly returns null for the midnight marker.
    if (clean.length === 8) return parseDatePT(`${y}-${m}-${d}`);
    const h = clean.length >= 11 ? clean.substring(9, 11) : "00";
    const min = clean.length >= 13 ? clean.substring(11, 13) : "00";
    const sec = clean.length >= 15 ? clean.substring(13, 15) : "00";
    // Floating/TZID=America/Los_Angeles values are Pacific wall clocks on the
    // event date, not permanently PDT. A trailing Z is an actual UTC instant.
    return parseDatePT(`${y}-${m}-${d}T${h}:${min}:${sec}${/Z$/i.test(dtStr) ? "Z" : ""}`);
  }
  return parseDate(dtStr);
}

// ── Source-published "is this online?" lookups ──
//
// Title/description regex is not enough. SJSU's "Collegiate Recovery
// Community (CRC) All Recovery Meeting" is listed VIRTUAL on events.sjsu.edu
// and says so nowhere in its title or blurb, so on 2026-08-05 it shipped as
// the newsletter's in-person afternoon pick with a lunch paired to it. Both
// campus platforms publish the answer in a dedicated field; read it.
//
// Neither lookup is load-bearing for the listing itself — a failure returns
// an empty map and the text fallback still applies — but each logs loudly and
// the caller re-throws under STRICT_EVENT_REFRESH so the nightly refresh fails
// rather than silently republishing unverified location types.

/**
 * Localist (SJSU, Stanford): /api/2/events exposes `experience` =
 * "virtual" | "inperson" | "hybrid". The RSS feed we list from does not.
 * Keep audience filters alongside attendance mode: SJSU calls its audience
 * field `event_target_audience`, while Stanford uses `event_audience`.
 * Admission comes from `free` / `ticket_cost`; an unset price is unknown,
 * and a ticket URL alone may be free registration.
 * Keep the source location name and address too: away games may publish only
 * a city/state location with an empty address. Neither the publishing campus
 * nor an absent street address establishes a local destination.
 * Retain every occurrence's start/end pair: a URL can repeat across dates or
 * pages, and its latest finish must never be copied to a different session.
 * Returns event metadata keyed by Localist URL, including the published room
 * and each occurrence's start and end.
 */
async function fetchLocalistMetadataMap(origin, { days = 370, maxPages = 12 } = {}) {
  const map = new Map();
  const start = todayPT();
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, maxPages); page++) {
    const url = `${origin}/api/2/events?start=${start}&days=${days}&pp=100&page=${page}`;
    const data = await fetchJson(url, { timeout: 30_000 });
    pages = data?.page?.total ?? 1;
    for (const wrapper of data?.events ?? []) {
      const ev = wrapper?.event;
      if (!ev?.localist_url) continue;
      const key = ev.localist_url.replace(/\/+$/, "");
      const instances = [...(map.get(key)?.instances || []),
        ...(ev.event_instances || []).map(row => row?.event_instance).filter(Boolean)];
      map.set(key, {
        experience: ev.experience, filters: ev.filters,
        free: ev.free, ticket_cost: ev.ticket_cost,
        locationName: typeof ev.location_name === "string" ? ev.location_name : "",
        roomNumber: typeof ev.room_number === "string" ? ev.room_number : "",
        address: typeof ev.address === "string" ? ev.address : "",
        instances: [...new Map(instances.map(instance =>
          [JSON.stringify([instance.start, instance.end, instance.all_day]), instance])).values()],
      });
    }
  }
  if (pages > maxPages) {
    console.warn(`  ⚠️  ${origin}: location-type lookup capped at ${maxPages} of ${pages} pages — later events fall back to text matching`);
  }
  return map;
}

/**
 * LiveWhale (SCU): /live/json/events exposes `online_type` =
 * "Online only" | "Hybrid" and `is_online`. Its RSS feed does not.
 * Keyed by the numeric event id, because the JSON `url` omits the group
 * path segment the RSS `<link>` carries
 * (/event/469593-… vs /archives-and-special-collections/event/469593-…).
 * Keep the canonical URL even when online_type is absent. RSS aliases under
 * /live/events/ omit the owning department (Career Center, Accounting, etc.)
 * and must not bypass the campus-program filter.
 * Keep the explicit admission cost too; RSS often omits it entirely.
 * Returns Map<numericId, { onlineType, url, cost }>.
 */
async function fetchLiveWhaleMetadataMap(origin, { maxPages = 14 } = {}) {
  const map = new Map();
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, maxPages); page++) {
    const data = await fetchJson(`${origin}/live/json/events?page=${page}`, { timeout: 30_000 });
    pages = data?.meta?.total_pages ?? 1;
    for (const ev of data?.data ?? []) {
      if (ev?.id === undefined || ev?.id === null) continue;
      // online_type is the descriptive field ("Online only" / "Hybrid");
      // is_online alone can't distinguish those two.
      const signal = ev.online_type ?? (ev.is_online ? "Online only" : null);
      const metadata = { onlineType: signal, url: ev.url, cost: ev.cost };
      map.set(String(ev.id), metadata);
      // Shared LiveWhale copies have their own id but link to the parent's
      // /live/events/<id> URL. RSS may identify either record.
      if (ev.parent !== undefined && ev.parent !== null) map.set(String(ev.parent), metadata);
    }
  }
  if (pages > maxPages) {
    console.warn(`  ⚠️  ${origin}: location-type lookup capped at ${maxPages} of ${pages} pages — later events fall back to text matching`);
  }
  return map;
}

/** LiveWhale event URL → numeric id ("…/event/469593-reflections-of-faith" → "469593"). */
function liveWhaleEventId(url) {
  const m = String(url || "").match(/\/events?\/(\d+)\b/);
  return m ? m[1] : null;
}

// ── Sources ──

const CAMPUS_ONLY_LOCALIST_AUDIENCES = new Set([
  "students", "students - undergraduates", "students - graduates", "postdocs",
  "faculty", "staff", "staff - academic", "staff - managers", "alumni", "affiliates",
  "sjsu employees", "current students", "undergraduate students", "graduate students",
]);

function isCampusOnlyLocalistAudience(filters) {
  const audiences = [...(filters?.event_audience || []), ...(filters?.event_target_audience || [])]
    .map((audience) => String(audience?.name || audience || "").trim().toLowerCase())
    .filter(Boolean);
  // Missing or unfamiliar audience tags do not prove restricted admission.
  // A General Public tag always keeps the event, even alongside campus tags.
  return audiences.length > 0
    && audiences.every((audience) => CAMPUS_ONLY_LOCALIST_AUDIENCES.has(audience));
}

function pacificClockInstant(date, clock) {
  const match = /^(\d{1,2}):([0-5]\d) (AM|PM)$/.exec(clock || "");
  if (!date || !match || Number(match[1]) < 1 || Number(match[1]) > 12) return null;
  const hour = Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0);
  return parseDatePT(`${date}T${String(hour).padStart(2, "0")}:${match[2]}:00`);
}

function stanfordOpeningReception(date, occurrence, description) {
  if (!occurrence || isoDate(occurrence) !== date) return null;
  const publishedDate = occurrence.toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
  const range = description.match(
    /\bOpening Reception\s*([A-Za-z]+, [A-Za-z]+ \d{1,2}, \d{4})\s+(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?\s*[-–—]\s*\d{1,2}(?::\d{2})?\s*[ap]\.?m\b\.?)/i,
  );
  if (range?.[1].toLowerCase() !== publishedDate.toLowerCase()) return null;
  const { time, endTime } = parseCivicPlusEventTimes(range[2]);
  const start = pacificClockInstant(date, time);
  const end = pacificClockInstant(date, endTime);
  return start && end && end > start ? { start, end } : null;
}

async function fetchStanfordEvents() {
  console.log("  ⏳ Stanford Events...");
  try {
    const url = "https://events.stanford.edu/api/2/events?days=60&pp=200";
    const first = await fetchJson(url);
    if (!Array.isArray(first?.events)) throw new Error("Stanford calendar has no events array");
    let rows = first.events;
    // Localist currently caps a page at 100 rows. Read the next page to
    // reach the requested 200 and keep active exhibits past the first page.
    if (rows.length < 200 && first.page?.next_page === 2) {
      const second = await fetchJson(`${url}&page=2`);
      if (!Array.isArray(second?.events)) throw new Error("Stanford calendar page 2 has no events array");
      rows = [...rows, ...second.events].slice(0, 200);
    }
    const now = new Date();
    const todayIso = todayPT();
    const events = rows.map((e) => {
      const ev = e.event;
      // Localist exposes explicit audience tags. A mix of students, faculty,
      // staff, and alumni is still campus-only unless public access is listed.
      if (isCampusOnlyLocalistAudience(ev.filters)) return null;
      // Stanford Localist returns ONE ROW PER OCCURRENCE. `first_date` and
      // `last_date` bound the whole series; `event_instances[0].event_instance`
      // is the occurrence this row stands for and normally carries the clock.
      //
      // Reading the occurrence off `first_date` was wrong twice over: it is a
      // bare calendar date, so `new Date()` resolved it to midnight UTC — the
      // prior Pacific afternoon — which published every timed Stanford event a
      // day early and stamped it with a fabricated "5:00 PM" start (4:00 PM in
      // winter) that no Stanford listing had ever claimed.
      const instance = (ev.event_instances || [])[0]?.event_instance || {};
      let occurrence = parseDate(instance.start);
      let occurrenceEnd = instance.end ? parseDate(instance.end) : null;
      // Compare the series bounds as ISO days so an exhibit stays open
      // through its final day. Only ongoing exhibits publish the run dates.
      const isoDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null);
      const seriesStartIso = isoDay(ev.first_date);
      const seriesEndIso = isoDay(ev.last_date);
      const namedVenue = cleanVenue(ev.location_name || "");
      const venue = namedVenue || "Stanford University";
      const description = stripHtml(ev.description_text || ev.description || "");
      // An all-day, single-date row can describe a timed opening reception.
      // The organizer has to give both clocks and the same date in the body.
      if (instance.all_day === true && seriesStartIso === seriesEndIso) {
        const reception = stanfordOpeningReception(seriesStartIso, occurrence, description);
        occurrence = reception?.start ?? occurrence;
        occurrenceEnd = reception?.end ?? occurrenceEnd;
      }
      // Keep a published late walk-in window active. Stanford's bike sale
      // opens to walk-ins in its final 30 minutes, after the first appointment.
      const hasLateWalkInWindow = /\bwalk[- ]ins are welcome (?:only )?during the last \d+ minutes\b/i.test(description);
      // restricted_to describes eligibility, unlike broad audience tags. Only
      // reject an explicit campus-only audience; a separately stated public
      // Zoom option remains attendable online even when experience is hybrid.
      const restriction = stripHtml(ev.custom_fields?.restricted_to || "").trim();
      if (/^Stanford (?:Community|students,\s*faculty,?\s+(?:and|&)\s+staff)\.?$/i.test(restriction)) return null;
      // The Surgery calendar marks its November 24 Grand Rounds as restricted
      // to the department, even though the hybrid row has no audience tags.
      if (/^Department of Surgery\.?$/i.test(restriction)) return null;
      const campusOnlyInPerson = /\bIn-person attendance is limited to (?:current\s+)?Stanford\b|^In-person (?:only )?for Stanford affiliates(?:[.;]|$)/i.test(restriction);
      // Some hybrid listings put the restriction for both formats in the body.
      if (/(?:^|[.!?]\s+)This event is only open to Stanford students, staff, faculty,?\s+(?:and|&)\s+affiliates[.!?](?:\s|$)/i.test(description)) return null;
      // The Brain Resilience seminars put their series-wide eligibility in
      // the description and can leave the structured audience fields blank.
      if (/\bthese seminars\b[^.!?]*\b(?:only open to members of the Stanford community|open to members of the Stanford community only)\b/i.test(description)) return null;
      // Some organizers use a short two-clause eligibility field without
      // naming a streaming platform. Preserve public online access without
      // inventing Zoom or treating the affiliate-only room as public.
      const publicVirtualOnly = /^In-person for Stanford affiliates;\s*virtual to (?:the )?public\.?$/i.test(restriction);
      // Public audience tags can refer only to the online portion. Some
      // organizers put the Zoom invitation in stream_info, not restricted_to.
      // Require both public eligibility and explicit Zoom access before
      // treating a restricted physical room as publicly attendable online.
      const publicAudience = [...(ev.filters?.event_audience || []), ...(ev.filters?.event_target_audience || [])]
        .some((audience) => /^(?:General Public|Everyone)$/i.test(String(audience?.name || audience || "").trim()));
      // "Members" is ambiguous by itself. An explicit Stanford-community
      // invitation without public audience tags resolves this workshop's
      // eligibility; unfamiliar tags alone still do not exclude an event.
      if (!publicAudience && /\bOpen to all Stanford University community member\s*s\b/i.test(description)) return null;
      // Medicine Grand Rounds uses this invitation without an audience tag.
      // The department's Zoom instructions also address its community.
      // https://medicine.stanford.edu/education/grand-rounds.html
      if (!publicAudience && /\bStanford Department of Medicine would like to invite all Stanford community members to attend this instance of the Medicine Grand Rounds\b/i.test(description)) return null;
      const publicZoomOnly = campusOnlyInPerson
        && (/\bMembers of the public are invited to participate via Zoom\b/i.test(restriction)
          || (ev.experience === "hybrid" && publicAudience
            && /\bZoom\b/i.test(stripHtml(ev.stream_info || ""))));
      if (campusOnlyInPerson && !publicZoomOnly && !publicVirtualOnly && ev.experience !== "virtual") return null;
      const isVirtual = publicZoomOnly || publicVirtualOnly || virtualFromSourceSignal(ev.experience) === true;
      // Some in-person social hours declare affiliate access only in the full
      // description, before co-sponsor credits or other footer text.
      // https://events.stanford.edu/event/coffee-and-card-making-cards-for-seniors
      if (!publicAudience && !isVirtual && ev.experience !== "hybrid"
        && /\bOpen to all Stanford affiliates(?:[.!?](?:\s|$)|$)/i.test(description)) return null;
      // Cantor's exhibition body carries visiting hours and explicit free
      // admission after the display excerpt. Preserve the current source's
      // hours before shortening; do not freeze them in a dated override.
      // https://events.stanford.edu/api/2/events/52880326677126
      const cantorAlwaysFree = venue === "Cantor Arts Center"
        && /\bWe['’]re always free!/i.test(description);
      const cantorHours = venue === "Cantor Arts Center"
        ? description.match(/\bMUSEUM HOURS\s+(.+?)(?=\s+We['’]re always free!|$)/i)?.[1]?.trim()
        : null;
      // This transport class is limited to Stanford students and employees,
      // despite having no audience tags. Read eligibility before shortening.
      // Evidence: docs/qa/2026-10-27-0307-fact-check.md.
      if (/^(?:Learn to Ride|Bicycle Handling Skills) Class$/i.test(ev.title || "")
        && /\bThis is a free class for Stanford Students,\s*Faculty and Staff\b/i.test(description)) return null;
      // Read attendance notices before truncation. The October 27 After
      // Fission listing says registration is at full capacity in its body.
      // Admission terms are separate from the body in Localist. A free event
      // can still require a ticket; a ticket URL alone does not establish that.
      const ticketTerms = stripHtml(ev.ticket_cost || "");
      const ticketRequirement = ticketTerms.match(/(?:^|[.!?]\s+)((?:free\s+)?tickets?\s+(?:(?:is|are)\s+)?required\b[^.!?]*[.!?]?)/i)?.[1]?.trim();
      // Localist keeps online joining instructions outside the description.
      // Only an explicit link-by-registration instruction establishes a gate;
      // a registration URL or an optional online part of a hybrid event does not.
      const streamTerms = isVirtual ? stripHtml(ev.stream_info || "").trim() : "";
      const streamRequirement = streamTerms.match(/^(Register to (?:receive|get) (?:a|the|your) (?:Zoom|meeting|webinar) link(?: via email)?\.?)$/i)?.[1]
        || streamTerms.match(/^(Register for (?:a |the )?Zoom link)(?=:\s*https:\/\/)/i)?.[1]
        || (/^Register in advance for (?:this|the) webinar(?:[.!:]|:\s*https:\/\/\S+)?$/i.test(streamTerms)
          ? "Register in advance through the event page." : null);
      // Localist also puts mandatory joining instructions in ticket_cost.
      // Keep an explicit imperative from online-only admission terms; a bare
      // ticket URL, optional signup, or a hybrid stream is not a booking gate.
      const zoomLinkRequirement = isVirtual
        ? ticketTerms.match(/(?:^|[.!?]\s+)(Register for (?:a |the )?Zoom link\.?)(?=\s*$)/i)?.[1]
        : null;
      const locationRsvpRequirement = (/^RSVP for location$/i.test(venue) && /\bRSVP here\b/i.test(description))
        || /(?:^|[.!?]\s+)RSVP for (?:the )?location[.!?]?$/i.test(ticketTerms.trim())
        ? "RSVP to receive the event location." : null;
      // Explicit instructions can follow the displayed excerpt. A ticket URL
      // or an optional RSVP is insufficient; retain these affirmative requests
      // from the full source body before shortening it.
      const bodyRsvpRequirement = description.match(/(?:^|[.!?]\s+)(Please RSVP at this link to attend the event\.|If planning to attend,\s*please submit an RSVP here\.)/i)?.[1]?.trim();
      // Localist's plain-text export can concatenate a section heading and
      // its first sentence ("RegistrationRegistration is required."). Read
      // the rich-text paragraph before flattening or shortening the body.
      // A registration link or optional signup still does not establish a gate.
      const bodyParagraphs = String(ev.description || ev.description_text || "")
        .split(/(?:\r?\n[\t ]*){2,}|<\/(?:p|div|li|h[1-6])\s*>|(?:<br\s*\/?>\s*){2,}/gi);
      const bodyRegistrationRequirement = bodyParagraphs
        .map(text => stripHtml(text).trim())
        .flatMap(text => text.split(/(?<=[.!?])\s+/))
        .find(sentence => /^(?:advance\s+)?(?:reservations?|registration|rsvps?)\s+(?:(?:is|are)\s+)?required\b[^.!?]*[.!?]?$/i.test(sentence)
          || /^this\s+event\s+requires\s+(?:previous|prior|advance)\s+registration\s*[:.!]*$/i.test(sentence)
          || /^this event is (?:free, open to everyone, and )?by registration only[.!]?$/i.test(sentence));
      // An online-only talk may give joining instructions only in the body.
      // A standalone invitation linked to a Zoom signup form is a gate.
      const bodyZoomSignup = isVirtual && (
        /(?:^|[.!?]\s+)(?:\d+\.\s+)?Sign up for the discussion to receive the meeting['’]s Zoom link[.!?](?:\s|$)/i.test(description)
        || bodyParagraphs.some(paragraph =>
          /<a\b[^>]*\shref\s*=\s*["']https:\/\/(?:[\w-]+\.)*zoom\.us\/(?:meeting|webinar)\/register\/[^"'\s]+["']/i.test(paragraph)
          && /^Register for (?:the|this) (?:talk|lecture|webinar|meeting) (?:over|via|on) Zoom(?: with \p{Lu}[\p{L}\p{M}’'-]*(?: \p{Lu}[\p{L}\p{M}’'-]*)*)?[.!]?$/u.test(stripHtml(paragraph).trim()))
      );
      // The symposium's public application option is conditional admission,
      // not a walk-in invitation. Its terms follow the displayed excerpt.
      const applicationRequirement = /^Wu Tsai Human Performance Alliance Research Symposium 2026$/i.test(ev.title || "")
        && /\bMembers of the Stanford and Alliance communities may register directly, but require an access code\.\s*Anyone else interested in performance research may apply to attend\.\s*Acceptance will be on a rolling basis\b/i.test(description)
        ? "Stanford and Alliance community members need an access code to register. Other attendees must apply and be accepted."
        : null;
      // Preserve the publisher's paragraph boundaries before stripHtml joins
      // them: a credit without final punctuation can precede a closure notice.
      // Stanford's current attendance banner is separate from the body (the
      // Nov 17 Estonia talk closes signup here). Only a direct full/closed
      // notice establishes availability; an absent or revised banner does not.
      const banner = stripHtml(ev.custom_fields?.banner_text || "").trim();
      const bannerNotice = declaredRegistrationAvailability(banner) ? banner : null;
      const registrationNotice = bannerNotice || [ev.description || "", ev.description_text || "", ev.ticket_cost || "", streamTerms]
        .flatMap((text) => String(text).split(/(?:\r?\n[\t ]*){2,}|<\/(?:p|div|li|h[1-6])\s*>|(?:<br\s*\/?>\s*){2,}/gi))
        .map((text) => stripHtml(text).trim())
        .flatMap((text) => text.split(/(?<=[.!?])\s+/))
        .find((sentence) => declaredRegistrationAvailability(sentence));
      // A calendar window can start with food before its lecture. Keep the
      // source's explicit schedule even when it follows the display excerpt;
      // do not infer a replacement start clock or free admission from food.
      const foodLectureSchedule = description.match(/\bFood served from \d{1,2}:\d{2}\s*[ap]\.m\.;\s*lecture \d{1,2}:\d{2}\s*[–—-]\s*\d{1,2}:\d{2}\s*[ap]\.m\./i)?.[0];
      const registration = declaredRegistrationAvailability(registrationNotice)
        || declaredRegistrationAvailability(description)
        || declaredRegistrationAvailability(ticketTerms)
        || declaredRegistrationAvailability(streamTerms)
        // A mandatory booking gate can follow the display excerpt. Require
        // an affirmative statement, not optional signup or no-registration
        // language; published full/closed notices still take precedence.
        || ((ticketRequirement || streamRequirement || zoomLinkRequirement || bodyZoomSignup || locationRsvpRequirement || bodyRsvpRequirement || bodyRegistrationRequirement || applicationRequirement || /(?:^|[.!?:]\s+)(?:advance\s+)?(?:reservations?|registration|rsvps?)\s+(?:(?:is|are)\s+)?required\b/i.test(description))
          ? REGISTRATION_REQUIRED : null);
      const visitorIdRequired = /\bvisitors must present a valid, physical government-issued photo ID to sign-in at the front desk\b/i.test(description);
      // The farm's minimum age and active guardian requirement follow the
      // display excerpt. Preserve the current source wording before truncation;
      // neither an Everyone audience tag nor missing text establishes all ages.
      const isFarmVolunteering = /^Volunteering at Stanford Educational Farm(?: - Weekday)?$/i.test(ev.title || "");
      const farmVolunteerEligibility = isFarmVolunteering
        ? description.match(/\bWe welcome volunteers \d{1,2} years old and older\.\s*Those between \d{1,2} and \d{1,2} years old are required to have a guardian actively volunteering alongside them for the duration of the volunteer session\./i)?.[0]
        : null;
      const farmVolunteerWaiver = isFarmVolunteering
        && /\bALL VOLUNTEERS MUST COMPLETE A SAFETY WAIVER\b/i.test(description)
        ? "All volunteers must complete a safety waiver on arrival."
        : null;
      // The clinic's Everyone tag conflicts with its explicit campus-only
      // eligibility section. Read the full body before display truncation.
      // https://events.stanford.edu/event/ehs-flu-covid-19-vaccination-clinic-640
      // The Page Mill occurrence repeats the same restriction without tags.
      // https://events.stanford.edu/event/page-mill-flu-covid-19-vaccination-clinic
      if (/^(?:EH&S|Page Mill):\s*Flu\s*&\s*COVID-19 Vaccination Clinic$/i.test(ev.title || "")
        && /\bwho is eligible\?\s*all students,\s*faculty,\s*staff,\s*postdocs,\s*retirees,\s*and campus affiliates are welcome to participate\b/i.test(description)) return null;
      // Room metadata can carry building-entry restrictions that the body and
      // generic Everyone audience omit. This verified Stanford instruction
      // requires a campus ID; it does not restrict an online-only occurrence.
      // Evidence: docs/qa/2026-10-26-0307-fact-check.md.
      const room = typeof ev.room_number === "string" ? stripHtml(ev.room_number).trim() : "";
      if (!isVirtual && /\bbring your Stanford ID card\/mobile ID to enter the building\b/i.test(room)) return null;
      // University ownership does not place a satellite campus in Palo Alto.
      // Filter before the source cap so off-site rows cannot displace local
      // programs. Keep online-only events and locally organized field trips.
      if (!isVirtual && (namesUncoveredCaPostalCity(ev.address)
        || hasOutOfAreaDestination({ venue, address: ev.address }))
        && !LOCAL_DEPARTURE_TRIP.test(ev.title || "")) return null;
      // A multi-day exhibit that is open today is a run, not an appointment:
      // anchor it to today with no clock so it files under Exhibits. This has
      // to be decided from the series bounds rather than from the occurrence —
      // an exhibit's occurrences are all-day, so a future one carries no time
      // and would be dropped by the "real start time" gate downstream.
      const isOpenRun =
        seriesStartIso && seriesEndIso &&
        seriesStartIso < seriesEndIso &&
        seriesStartIso <= todayIso && seriesEndIso >= todayIso &&
        // Tours and performances keep their individual dates and clocks. A
        // play's guest-artist credit can trigger the exhibition word heuristic;
        // its multi-day series bounds do not make it a walk-in exhibition.
        !(ev.filters?.event_types || []).some(type => /^(?:Tour|Performance)$/i.test(type.name || "")) &&
        isOngoingExhibitLike(ev.title, description, venue);
      let eventDate;
      let isOngoing = false;
      if (isOpenRun) {
        eventDate = now;
        isOngoing = true;
      } else if (occurrence && (occurrence >= now || (hasLateWalkInWindow && occurrenceEnd && occurrenceEnd > now))) {
        eventDate = occurrence;
      } else {
        return null; // the start passed and there is no remaining walk-in window
      }
      const inferredCategory = inferUniversityCategory(ev.title, description, "", venue);
      // A declared lecture or seminar is not children's programming or an
      // outdoor visit because its subject mentions children or an industrial
      // park. Use the organizer's topics when a speaker bio suggests arts.
      const sourceSaysLecture = (ev.filters?.event_types || [])
        .some((type) => /^(?:Lecture\/Presentation\/Talk|Class\/Seminar)$/i.test(type.name || ""));
      const subjects = ev.filters?.event_subject || [];
      const publicAffairsOrReligionLecture = sourceSaysLecture
        && subjects.some(({ name }) => /^(?:International Affairs|Law\/Public Policy\/Politics|Religion\/Spirituality|Social Justice\/Human Rights)$/i.test(name || ""))
        && !subjects.some(({ name }) => /\b(?:arts?|music|film|literature|poetry|dance|theat(?:er|re))\b/i.test(name || ""));
      // A research/technology conference can include a demo "showcase".
      // Its declared format outranks that exhibition heuristic, while an
      // explicitly named art show or performance keeps its subject category.
      const sourceSaysConference = (ev.filters?.event_types || [])
        .some((type) => /^Conference\/Symposium$/i.test(type.name || ""));
      // A defense is an academic presentation even when its sparse calendar
      // body falls through to arts. Everyone remains a public audience; this
      // format does not establish campus-only admission.
      const sourceSaysDefense = (ev.filters?.event_types || [])
        .some((type) => /^(?:PhD|Dissertation|Thesis) Defense$/i.test(type.name || ""));
      // Use the declared format for generic community results. A book talk
      // can have just the author and book title, with no lecture keywords.
      const sourceSaysExhibition = (ev.filters?.event_types || [])
        .some((type) => /^Exhibition$/i.test(type.name || ""));
      // A performance can have an opaque title and an academic performer bio.
      // Use Stanford's declared format and music subject before treating it
      // as education; keep explicit lectures/classes and arts classifications.
      const sourceSaysMusicPerformance = !sourceSaysLecture
        && (ev.filters?.event_types || []).some((type) => /^Performance$/i.test(type.name || ""))
        && subjects.some((subject) => /^Music$/i.test(subject.name || ""))
        && !/\b(?:lectures?|workshops?|class|classes|courses?|seminars?|training)\b/i.test(ev.title || "");
      const academicEventMisreadAsArt = inferredCategory === "arts"
        && (sourceSaysConference || (publicAffairsOrReligionLecture && !sourceSaysExhibition))
        && !/\b(?:exhibit(?:ion)?|gallery|art|concert|recital|performance|film|dance)\b/i.test(ev.title || "");
      const category = sourceSaysDefense ? "education"
        : inferredCategory === "community" && sourceSaysExhibition ? "arts"
        : sourceSaysMusicPerformance && inferredCategory === "education"
        ? "music"
        : academicEventMisreadAsArt || (["community", "family", "outdoor"].includes(inferredCategory) && sourceSaysLecture)
          ? "education" : inferredCategory;
      const creditAdmission = localistCreditAdmission(ev);
      // Localist publishes the optional stream separately from the physical
      // location. Keep both where the organizer supplies a hybrid address.
      const onlineUrl = ev.experience === "hybrid" && !isVirtual
        && typeof ev.address === "string" && ev.address.trim()
        ? normalizeAbsoluteHttpUrl(ev.stream_url)
        : null;
      // Keep room codes in the attendance note. Venue matching uses the
      // building name for eligibility, availability and location corrections.
      const roomCode = room.match(/^(?:Room\s+)?([A-Z]?\d{1,4}[A-Z]?)$/i)?.[1];
      const roomNote = !isVirtual && !locationRsvpRequirement && namedVenue && roomCode
        && !new RegExp("\\b" + roomCode + "\\b", "i").test(namedVenue)
        ? `Room ${roomCode}.`
        : null;
      // A Zoom registration URL is a signup for the online option only.
      const onlineNote = /^https:\/\/(?:[\w-]+\.)*zoom\.us\/(?:meeting|webinar)\/register\//i.test(onlineUrl ?? "")
        ? "Register through the event page to attend on Zoom."
        : "Livestream available through the event page.";
      const attendanceNotes = [
        ...(roomNote ? [roomNote] : []),
        ...(onlineUrl ? [onlineNote] : []),
        ...(publicVirtualOnly ? ["Public attendance is online. In-person attendance is limited to Stanford affiliates."] : []),
        ...(publicZoomOnly ? [`Public attendance is via Zoom. ${restriction}`] : []),
        ...(cantorHours ? [`Museum hours: ${cantorHours.replace(/[.!?]+$/, "")}.`] : []),
        ...(visitorIdRequired ? ["Visitors must present a valid, physical government-issued photo ID and sign in at the front desk."] : []),
        ...(farmVolunteerEligibility ? [farmVolunteerEligibility] : []),
        ...(farmVolunteerWaiver ? [farmVolunteerWaiver] : []),
        ...(ticketRequirement ? [ticketRequirement] : []),
        ...(streamRequirement ? [streamRequirement] : []),
        ...(zoomLinkRequirement ? [zoomLinkRequirement] : []),
        ...(bodyZoomSignup ? ["Sign up through the event page to receive the Zoom link."] : []),
        ...(locationRsvpRequirement ? [locationRsvpRequirement] : []),
        ...(bodyRsvpRequirement ? [bodyRsvpRequirement] : []),
        ...(bodyRegistrationRequirement ? [bodyRegistrationRequirement] : []),
        ...(applicationRequirement ? [applicationRequirement] : []),
        ...(registrationNotice ? [registrationNotice] : []),
        ...(foodLectureSchedule ? [foodLectureSchedule] : []),
        // Static event pages display attendance notes rather than costNote.
        ...(creditAdmission ? [creditAdmission.costNote] : []),
      ];
      let publishedVenue = venue;
      if (publicZoomOnly || bodyZoomSignup) publishedVenue = "Online (Zoom)";
      else if (isVirtual && virtualFromSourceSignal(venue) !== true) publishedVenue = "Online";
      else if (locationRsvpRequirement && /^In person at Stanford$/i.test(venue)) publishedVenue = null;
      return {
        // A series shares one Localist id across every occurrence, so scope the
        // id to the day — otherwise Tuesday's session and Wednesday's collapse
        // into one card. Ongoing runs keep the bare id: they re-anchor to today
        // on every refresh, and a date-scoped id would read as a new event each
        // morning to anything tracking first-seen.
        id: isOngoing ? `stanford-${ev.id}` : `stanford-${ev.id}-${isoDate(eventDate)}`,
        title: ev.title,
        date: isoDate(eventDate),
        displayDate: displayDate(eventDate),
        time: isOngoing ? null : displayTime(occurrence),   // no time for ongoing exhibits
        endTime: isOngoing ? null : (occurrenceEnd ? displayTime(occurrenceEnd) : null),
        ongoing: isOngoing,
        ...(isOngoing ? { startDate: seriesStartIso, endDate: seriesEndIso } : {}),
        venue: publishedVenue,
        address: isVirtual ? "" : ev.address || "",
        city: "palo-alto",
        ...(onlineUrl ? { onlineUrl } : {}),
        ...(isVirtual ? { virtual: true } : {}),
        category,
        // Localist's `free` flag is opt-in and most Stanford posters never set
        // it, so "not free" used to publish as "paid": a PhD dissertation
        // defense and an NSO library tour both carried a paid badge on
        // 2026-09-14, and three-quarters of the feed has neither the flag nor
        // a ticket price. Only a stated price is evidence of a charge; a bare
        // ticket URL is often free registration, so it stays unknown (null).
        cost: creditAdmission?.cost ?? localistCost(ev) ?? (cantorAlwaysFree ? "free" : null),
        ...(creditAdmission ? { costNote: creditAdmission.costNote } : {}),
        ...(attendanceNotes.length ? { attendanceNote: attendanceNotes.join(" ") } : {}),
        ...(registration ? { registration } : {}),
        description: truncate(description),
        url: ev.localist_url || `https://events.stanford.edu/event/${ev.id}`,
        source: "Stanford Events",
        // Stanford labels lectures as public too. Require an explicit invitation
        // to families in the original copy before shortening the description.
        kidFriendly: /\bfamily\b/i.test(ev.title || "")
          && /\bfamily[- ]friendly\b[^.!?]{0,60}\bfor all ages\b/i.test(description)
          && classifyAudienceAge({ title: ev.title, description }) !== "adult",
      };
    }).filter(Boolean);
    // Localist gives an open exhibit one row per day it is open, and every one
    // of those rows collapses to the same anchored-to-today card. Fold them
    // here rather than downstream: Stanford is capped at 30 events, the cap
    // counts a date-sorted list, and forty-odd identical exhibit rows all dated
    // today would spend the entire budget before a single dated event is read.
    const seen = new Set();
    const deduped = events.filter((e) => {
      if (!e.ongoing) return true;
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });
    console.log(`  ✅ Stanford: ${deduped.length} events`);
    return deduped;
  } catch (err) {
    console.log(`  ⚠️  Stanford: ${err.message}`);
    // A failed request is not an empty calendar. Keep the failure visible so
    // the source policy can retain previously verified future occurrences.
    throw err;
  }
}

// Filter out student-internal events from university feeds.
// These are org meetings, advising sessions, career fairs for enrolled students, etc.
// Public-facing events (exhibits, performances, athletics, lectures) should pass through.
// `executive-education` covers Leavey School of Business paid short-courses
// for working professionals (e.g. "Corporate Governance for Executives") —
// these are multi-thousand-dollar enrollment-required programs, not public
// events. `osher` covers SCU's Osher Lifelong Learning Institute, a
// paid-membership program for adults 50+ whose listings ("Tech SIG",
// "Volunteer Luncheon Reception") are members-only.
const STUDENT_ONLY_URL_PATHS = /\/(school-of-law|career-center|global-engagement|(?:office-of-the-)?registrar|financial-aid|residence-life|housing|student-life|orientation|commencement|human-resources|technology-training|advancement-services|teaching-and-learning|faculty-development|campus-ministry|provost|governance|lead-scholars|executive-education|osher|accounting)\//i;
// `scuaa` is the SCU Accounting Association student club. The Bronco Ventures
// Accelerator is a cohort program. Its separate BVA Café meetup is public:
// https://www.scu.edu/cioccacenter/bronco-ventures/bronco-venture-accelerator/bva-cafe/
// `alumni panel` is consistently a student career-prep event ("hear from
// alumni at Firm X") — surfaced via SCU Accounting Association feed.
// SJSU's Department Door Decorating Competition asks campus departments to
// decorate their office doors and lists Students as its audience; it is not a
// public outing: events.sjsu.edu/event/departemnt-door-decorating-competition.
const STUDENT_ONLY_TITLE = /\b(board meeting|drop-in advising|office hours|spartan safe|wellness and recovery meeting|register now on handshake|sample class|performance conversations?|spark60|beyond the major|improv@work|alumni panel|department door decorating competition)\b|^workshop\s*\||\bbucky['’]?s\s+closet\b|\bsanta\s+claran\b|\bscuaa\b|\bbronco\s+ventures\s+accelerator\b/i;
const STUDENT_ONLY_DESC = /\b(for international students|requesting classroom|register now on handshake|brown bag|forge garden)\b|\bregister\b.{0,80}\b(?:on|in)\s+handshake\b/i;
// SCU brands students/alumni as "Broncos". Marketing language addressed to
// "Broncos" (Free to all Broncos! / Bronco community / MBA students and alumni
// — join…) reliably signals a campus-internal event even when the title looks
// generic. Conservative phrases only — bare "Broncos" appears in public sports
// coverage too.
const SCU_INTERNAL_DESC = /\b(?:free|open)\s+to\s+(?:all\s+)?broncos\b|\bbronco\s+(?:community|family)\b|\b(?:mba|ms|phd|undergraduate|graduate)\s+(?:and\s+\w+\s+)?students?\s+and\s+alumni\b/i;
// Audience gating: a university-feed event explicitly addressed to "students"
// (or limited to them) is campus-internal, not for the general public —
// e.g. "Free Chair Massages for Students" / "during finals week, students only".
// Only applied to the SJSU + SCU feeds (see isStudentOnlyEvent callers), so
// "for students" here is a reliable internal signal; a public lecture or
// performance won't address its audience as "students". Matched against both
// title and description. Deliberately NOT triggered by a bare "student"
// (e.g. "student art exhibition open to the public" stays).
const STUDENT_ONLY_AUDIENCE = /\b(?:students?[\s-]only|for\s+(?:scu\s+|sjsu\s+|spartan\s+|bronco\s+|current\s+|currently[\s-]enrolled\s+|enrolled\s+|all\s+|our\s+|fellow\s+)?students\b|open\s+to\s+(?:all\s+)?students\b|currently\s+enrolled|valid\s+student\s+id|with\s+(?:a\s+)?(?:valid\s+)?student\s+id|finals?\s+week|during\s+finals|study\s+break)\b/i;

function isStudentOnlyEvent(item) {
  // Faculty portal training and a department's new-major welcome are internal
  // programs, unlike a public faculty recital or student art exhibition.
  // Group advising likewise serves enrolled students, even when its department
  // URL looks public and its audience says "first-year and new transfer".
  if (/\bfaculty\s+portal\s+training\b|\bnew\s+major\s+welcome\b|\bgroup\s+advising\b/i.test(item.title || "")) return true;
  // SCU's RSS can use a /live/events/ alias that hides /career-center/.
  // The source category still identifies the internal recruiting program.
  if (/\bCareer\s*&(?:amp;)?\s*Employer\s+Events\b/i.test(item.livewhaleCategories || "")) return true;
  if (STUDENT_ONLY_URL_PATHS.test(item.link || "")) return true;
  if (STUDENT_ONLY_TITLE.test(item.title || "")) return true;
  if (STUDENT_ONLY_AUDIENCE.test(item.title || "")) return true;
  const desc = stripHtml(item.description || "");
  // LiveWhale's marketing panel is listed under Student Organizations,
  // with no public invitation. Public panels can carry both categories.
  const categories = (item.livewhaleCategories || "").split(",").map(label => label.trim().toLowerCase());
  if (categories.includes("student organizations") && /\balumni speaker panel\b/i.test(item.title || "")
      && !categories.includes("open to the public") && !/\bopen to the (?:general )?public\b/i.test(desc)) return true;
  if (STUDENT_ONLY_DESC.test(desc)) return true;
  if (SCU_INTERNAL_DESC.test(desc)) return true;
  if (STUDENT_ONLY_AUDIENCE.test(desc)) return true;
  return false;
}

// SJSU's Localist feed title-cases all words including acronyms, so
// "SHRM Test Prep Course" arrives as "Shrm Test Prep Course". Restore the
// uppercase for the few professional-cert acronyms we've actually seen in
// the feed so the displayed title and description match the real program.
function restoreSjsuAcronyms(text) {
  if (!text) return text;
  // SJSU's Localist feed title-cases acronyms, so "ISSS Campus Tours" arrives as
  // "Isss Campus Tours". Restore the ones that actually appear in the feed.
  // NB: only add acronyms that are not also ordinary words. "Mosaic" (the SJSU
  // MOSAIC Cross Cultural Center) is deliberately absent — uppercasing it would
  // wreck every mosaic art workshop in the feed.
  return text
    // These degree names must be canonical before source-fact matching, not
    // only in the final copy polish, or their verified access details vanish.
    .replace(/\bMlis\b/g, "MLIS")
    .replace(/\bMsidt\b/g, "MSIDT")
    .replace(/\bShrm\b/g, "SHRM")
    .replace(/\bIsss\b/g, "ISSS")
    .replace(/\bUsrc\b/g, "USRC")
    .replace(/\bIfc\b/g, "IFC")
    .replace(/\bUsc\b/g, "USC")
    .replace(/\bSrea\b/g, "SREA")
    .replace(/\bCre\b/g, "CRE");
}

// Localist lets campus offices publish front-desk kiosk rows as all-day
// "events" — SJSU's "Event Center Check in" and "Mosaic & USRC Check in Kiosk"
// are visitor sign-in systems, not things anyone can attend. They recur every
// weekday, so they made up 8 of the feed's 30 entries, and on 2026-08-29 the
// city-briefing picker chose "Event Center Check in" as one of San José's two
// event highlights over Chicano Soul Fest. Drop them at ingest.
// "Check-in kiosk" / "check-in desk" in a title is never an attendable event.
const ADMIN_KIOSK_TITLE = /\bcheck[\s-]?in\s+(kiosk|desk|station|table)\b|\bfront\s+desk\s+check[\s-]?in\b|\bevent\s+center\s+check[\s-]?in\b/i;
// "Event Center Check in" is named outright above because the blurb-gated bare
// rule below cannot catch it: the SJSU row reaches this filter with an empty
// description, so ADMIN_CHECKIN_BLURB has nothing to match on, and the visitor
// wording ("during your visit") only appears after the later enrichment pass.
// Four daily instances slipped into upcoming-events.json this way (2026-09-05..08)
// even though the 2026-08-29 filter was already in place.
// A title that is only "<place> Check in" is ambiguous — "5K Race Packet Check
// In" is a real thing attendees do. Require kiosk/front-desk/visitor-sign-in
// framing in the blurb before dropping these.
const ADMIN_BARE_CHECKIN_TITLE = /^\s*[\w&'’.\s-]*\bcheck[\s-]?in\s*$/i;
const ADMIN_CHECKIN_BLURB = /\bkiosk\b|\bfront\s+desk\b|\b(?:sign|check)[\s-]?in\s+system\b|\bfor\s+visitors?\b|\bduring\s+your\s+visit\b|\bwhen\s+you\s+(?:arrive|visit)\b/i;
// An hours notice is not an event — nothing happens at the listed time, the row
// just announces that a building's schedule changed. Stanford's Localist feed
// publishes these ("Labor Day Facility Hours", 9 AM, venue "Stanford
// University") and one was picked up as a Palo Alto weekly-briefing highlight.
// The qualifier list is deliberately closed: bare "hours" is common in real
// event names ("Open Lab Hours", "Volunteer Workday Hours") and must not match.
const ADMIN_HOURS_NOTICE = /\b(?:facility|facilities|operating|holiday|modified|adjusted|reduced)\s+hours\b|\bhours\s+of\s+operation\b|\bhours\s+(?:change|update|adjustment)\b/i;
// A library's early-closing time is when attendance ends, not when an event
// starts. The library calendars also title notices "Campbell Library Closes at 5pm for Christmas."
const ADMIN_EARLY_CLOSURE = /^\s*(?:(?:all\s+)?(?:library|libraries|branches)\s+)?(?:early\s+(?:closure|clos(?:ing|es?))|clos(?:ing|es?)\s+early)\b/i;
const ADMIN_TIMED_LIBRARY_CLOSURE = /\b(?:library|libraries|branches)\s+clos(?:e|es|ing)\s+at\s+\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?(?:\s+(?:for|on)\b|$)/i;

function isAdminNonEvent(title, description = "") {
  // Localist sometimes prefixes the raw RSS title with a date. Normalize it
  // before applying anchored kiosk rules; cleanTitle later removes the same
  // prefix from visitor-facing output, which previously hid the escape.
  const t = cleanTitle(String(title || ""));
  if (ADMIN_KIOSK_TITLE.test(t)) return true;
  if (ADMIN_HOURS_NOTICE.test(t)) return true;
  if (ADMIN_EARLY_CLOSURE.test(t) || ADMIN_TIMED_LIBRARY_CLOSURE.test(t)) return true;
  // Almaden takes print requests by email for later pickup. Its calendar
  // shows an all-day service entry with no session to attend.
  // https://sjpl.bibliocommons.com/v2/events/6ac02dd2de300e004517d41b
  if (/^3d printing service over email$/i.test(t)) return true;
  if (ADMIN_BARE_CHECKIN_TITLE.test(t)) return ADMIN_CHECKIN_BLURB.test(`${t} ${description}`);
  return false;
}

// SJSU's Localist feed defaults every event to the San Jose campus, but
// `item.location` sometimes names an off-campus partner venue in another
// covered city (D56: "Cupertino Community Hall" for an SBDC pitch
// competition). Cross-check the venue string against the other covered
// cities' name tokens — SJSU's own campus buildings never contain another
// city's name, so a match is a confident correction, not a false positive.
// Excludes the curated out-of-area slugs (santa-cruz, santa-clara-county) —
// those are hand-picked elsewhere, not something this feed should infer.
const SJSU_OTHER_CITY_TOKENS = Object.entries(SLUG_TO_CITY_TOKENS)
  .filter(([slug]) => slug !== "san-jose" && slug !== "santa-cruz" && slug !== "santa-clara-county");

function inferSjsuCity(venue) {
  const v = String(venue || "").toLowerCase();
  for (const [slug, tokens] of SJSU_OTHER_CITY_TOKENS) {
    if (tokens.some((t) => v.includes(t))) return slug;
  }
  return "san-jose";
}

async function fetchSjsuEvents() {
  console.log("  ⏳ SJSU Events...");
  try {
    const xml = await fetchText("https://events.sjsu.edu/calendar.xml", { timeout: 45_000 }); // large feed ~1.4MB
    if (!/<rss\b/i.test(xml) || !/<channel\b/i.test(xml)) {
      throw new Error("SJSU calendar response has no RSS channel");
    }
    const items = parseRssItems(xml);
    // The RSS carries no location field at all — SJSU's Localist API does,
    // and its `localist_url` joins 1:1 with the RSS <link>. Without this, ~20%
    // of the SJSU feed is online-only and looks in-person.
    const metadataByUrl = await fetchLocalistMetadataMap("https://events.sjsu.edu");
    let skipped = 0;
    let adminSkipped = 0;
    let locationSkipped = 0;
    let venueCityFixes = 0;
    let virtualFromSource = 0;
    const parsed = items.map((item) => {
      const metadata = metadataByUrl.get(String(item.link || "").replace(/\/+$/, ""));
      if (isCampusOnlyLocalistAudience(metadata?.filters)) { skipped++; return null; }
      if (isStudentOnlyEvent(item)) { skipped++; return null; }
      const start = parseDate(item.pubDate);
      if (!start) return null;
      // RSS has no finish. Use only a unique, later end from the API's exact
      // start instant; absent, all-day, conflicting or other-date ends stay unknown.
      const instancesAtStart = (metadata?.instances || [])
        .filter(instance => parseDate(instance.start)?.getTime() === start.getTime());
      const occurrenceEnds = new Set(instancesAtStart
        .map(instance => instance.all_day ? undefined : parseDate(instance.end)?.getTime()));
      const [endMs] = occurrenceEnds;
      const end = occurrenceEnds.size === 1 && Number.isFinite(endMs) && endMs > start.getTime()
        ? new Date(endMs) : null;
      const date = isoDate(start);
      const time = displayTime(start);
      // A shared page URL and a display clock cannot identify a showtime.
      // Match the RSS instance ID and zoned timestamp to the timed API row.
      const sourceOccurrenceId = /^tag:localist\.com,2008:EventInstance_(\d+)$/.exec(item.guid)?.[1];
      const verifiedStart = sourceOccurrenceId && time && /\d{2}:\d{2}:\d{2} [+-]\d{4}$/.test(item.pubDate)
        && instancesAtStart.some(instance => String(instance.id) === sourceOccurrenceId
          && instance.all_day === false && /T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(instance.start));
      item.title = restoreSjsuAcronyms(item.title);
      item.description = restoreSjsuAcronyms(item.description);
      if (isAdminNonEvent(item.title, stripHtml(item.description || ""))) {
        adminSkipped++;
        return null;
      }
      // Localist hides the location of campus-only events behind a login and
      // ships the prompt itself in the location field ("Sign in to download the
      // location"). Treat that as no location at all so the fallback chain runs;
      // twelve events published the prompt as their venue on 2026-08-25.
      const rawSjsuLocation = [metadata?.locationName, item.location]
        .find((value) => typeof value === "string" && value.trim() && !LOGIN_WALLED_LOCATION.test(value)) || "";
      const venue = rawSjsuLocation || extractVenueFromTitle(item.title) || "San Jose State University";
      const city = inferSjsuCity(venue);
      if (city !== "san-jose") {
        venueCityFixes++;
        console.warn(`[sjsu] venue "${venue}" names ${city}, not san-jose — correcting city (${item.title})`);
      }
      const category = inferUniversityCategory(item.title, item.description, "", venue);
      // SJSU's Localist platform emits a 224x42 wordmark as og:image which
      // crops to "SAN UNI" on a square tile. Pin a real square asset:
      // Spartan helmet for athletics, SJSU monogram for everything else.
      const image = category === "sports" ? "/logos/sjsu-spartan.png" : "/logos/sjsu-monogram.png";
      // RSS omits admission, but our existing Localist metadata request has
      // it. Campus venues and sports categories cannot establish a price:
      // Sanctuary City ($16–$27) shipped free under the former default.
      const cost = localistCost({ ...metadata, title: item.title });
      const isVirtual =
        virtualFromSourceSignal(metadata?.experience) === true;
      if (isVirtual) virtualFromSource++;
      // Localist carries the room separately from the building and its address.
      const room = !isVirtual && rawSjsuLocation && rawSjsuLocation === metadata?.locationName
        ? cleanVenue(metadata.roomNumber) : "";
      const displayVenue = room && !venue.toLowerCase().includes(room.toLowerCase()) ? `${venue}, ${room}` : venue;
      const address = metadata?.address || "";
      // Check the original athletics title before venue-suffix cleanup can
      // erase "at UC Irvine" / "at UC Davis" and conceal an away game.
      if (!isVirtual && (isAwayGame(item.title) || namesUncoveredCaPostalCity(address) || hasOutOfAreaDestination({ venue, address }))) {
        locationSkipped++;
        return null;
      }
      return applyVerifiedSjsuEventOverride({
        id: h("sjsu", item.link || item.title, item.pubDate),
        // The RSS suffix names the building, not the building plus room.
        title: displayVenue === venue ? item.title : stripRedundantVenueSuffix(item.title, venue),
        date,
        displayDate: displayDate(start),
        time,
        endTime: displayEndTime(start, end),
        venue: isVirtual ? "Online" : displayVenue,
        address: isVirtual ? "" : address,
        city,
        ...(isVirtual ? { virtual: true } : {}),
        category,
        cost,
        description: truncate(stripBareUrls(stripHtml(item.description))),
        url: item.link,
        source: "SJSU Events",
        image,
        kidFriendly: false,
        _startMs: start.getTime(),
        ...(verifiedStart ? { _timedOccurrence: {
          kind: "first-party-localist-instance", sourceUrl: item.link, sourceOccurrenceId, date, time,
        } } : {}),
      });
    }).filter(Boolean);

    // SJSU's Localist RSS emits each occurrence of a recurring event as a
    // separate item — a single exhibit like "Fists of Fury" floods Today
    // with 9 identical 4 PM entries on consecutive days. Stanford's Localist
    // API exposes first_date/last_date so its scraper collapses series at
    // ingest; the RSS feed gives us only per-occurrence rows. Group by event
    // detail URL and, when the same URL appears on 3+ dates, emit a single
    // ongoing entry at the earliest future date. 2-occurrence URLs remain
    // separate sessions (real workshops often run 2 dates).
    const byUrl = new Map();
    const collapsibleUrlPattern = /^https?:\/\/events\.sjsu\.edu\/event\//i;
    for (const e of parsed) {
      if (!e.url || !collapsibleUrlPattern.test(e.url)) continue;
      if (!byUrl.has(e.url)) byUrl.set(e.url, []);
      byUrl.get(e.url).push(e);
    }
    const dropIds = new Set();
    let collapsed = 0;
    for (const [url, occurrences] of byUrl) {
      // A verified all-day run remains an exhibit when the feed has only
      // one or two days left. Otherwise the missing clock drops those days.
      const libraryExhibit = occurrences.every(event => isKingLibraryExhibitDay(event));
      if (libraryExhibit || occurrences.length >= 3) {
        occurrences.sort((a, b) => a._startMs - b._startMs);
        const keep = occurrences[0];
        if (libraryExhibit || isOngoingExhibitLike(keep.title, keep.description, keep.venue)) {
          keep.time = null;
          keep.endTime = null;
          keep.ongoing = true;
          for (let i = 1; i < occurrences.length; i++) dropIds.add(occurrences[i].id);
          collapsed += occurrences.length - 1;
          continue;
        }
      }

      if (!url.startsWith("https://")) continue;
      // Pass evidence to dedup only for separately sourced same-day clocks.
      const timed = occurrences.filter(e => e._timedOccurrence
        && e._timedOccurrence.date === e.date && e._timedOccurrence.time === e.time
        && e._timedOccurrence.sourceUrl === e.url);
      for (const event of timed) {
        if (timed.some(other => other.date === event.date && other.time !== event.time
          && other._timedOccurrence.sourceOccurrenceId !== event._timedOccurrence.sourceOccurrenceId)) {
          event.occurrenceEvidence = event._timedOccurrence;
        }
      }
    }
    const events = parsed
      .filter((e) => !dropIds.has(e.id))
      .map(({ _startMs, _timedOccurrence, ...e }) => e);

    console.log(`  ✅ SJSU: ${events.length} events (${skipped} student-only filtered${adminSkipped ? `, ${adminSkipped} front-desk kiosk rows filtered` : ""}${locationSkipped ? `, ${locationSkipped} out-of-area locations filtered` : ""}${collapsed ? `, ${collapsed} occurrences collapsed into exhibits` : ""}${venueCityFixes ? `, ${venueCityFixes} venue-vs-city corrections` : ""}${virtualFromSource ? `, ${virtualFromSource} flagged virtual by source` : ""})`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SJSU: ${err.message}`);
    // A failed request is not an empty calendar, including non-strict refreshes.
    throw err;
  }
}

const SOUTH_BAY_GEO_CENTERS = [
  { city: "campbell", lat: 37.2872, lon: -121.9500 },
  { city: "cupertino", lat: 37.3230, lon: -122.0322 },
  { city: "los-altos", lat: 37.3852, lon: -122.1141 },
  { city: "los-gatos", lat: 37.2261, lon: -121.9822 },
  { city: "milpitas", lat: 37.4323, lon: -121.8996 },
  { city: "mountain-view", lat: 37.3861, lon: -122.0839 },
  { city: "palo-alto", lat: 37.4419, lon: -122.1430 },
  { city: "san-jose", lat: 37.3382, lon: -121.8863 },
  { city: "santa-clara", lat: 37.3541, lon: -121.9552 },
  { city: "saratoga", lat: 37.2638, lon: -122.0230 },
  { city: "sunnyvale", lat: 37.3688, lon: -122.0363 },
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestSouthBayCityFromGeoPoint(point) {
  const [latRaw, lonRaw] = String(point || "").trim().split(/\s+/).map(Number);
  if (!Number.isFinite(latRaw) || !Number.isFinite(lonRaw)) return null;
  let best = null;
  for (const center of SOUTH_BAY_GEO_CENTERS) {
    const km = haversineKm(latRaw, lonRaw, center.lat, center.lon);
    if (!best || km < best.km) best = { ...center, km };
  }
  // Far enough to catch San Luis Obispo / SF / Oakland / other regional alumni
  // events, wide enough to keep normal South Bay edge cases.
  return best && best.km <= 35 ? best.city : null;
}

function inferScuCost(item, sourceCost) {
  // LiveWhale's dedicated cost field describes admission, while an RSS
  // excerpt can end before it or mention unrelated free refreshments.
  const price = String(sourceCost ?? "").trim();
  if (/^(?:free|\$?0(?:\.00)?)$/i.test(price)) return "free";
  if (/\$\s*[1-9]\d*(?:\.\d{1,2})?\b/.test(price)) return "paid";
  if (price) return "";
  const haystack = [
    item.livewhaleCategories,
    item.livewhaleTags,
    item.description,
  ].filter(Boolean).join(" ");
  if (/\bfree\b/i.test(haystack)) return "free";
  return "";
}

async function fetchScuEvents() {
  console.log("  ⏳ Santa Clara University Events...");
  try {
    const xml = await fetchText("https://events.scu.edu/live/rss/events");
    if (!/<rss\b[^>]*>[\s\S]*<channel\b[^>]*>[\s\S]*<\/channel>\s*<\/rss>/i.test(xml)) {
      throw new Error("Santa Clara University calendar response has no complete RSS channel");
    }
    const items = parseRssItems(xml);
    // The RSS exposes no online/location-type field; LiveWhale's JSON API does.
    // Ids missing from the map (paging drift between the two endpoints) fall
    // through to the text patterns rather than being assumed in-person.
    const metadataById = await fetchLiveWhaleMetadataMap("https://events.scu.edu");
    let skippedScu = 0;
    let virtualFromSourceScu = 0;
    const parsed = items.map((item) => {
      const metadata = metadataById.get(String(item.livewhaleId || liveWhaleEventId(item.link)));
      if (isStudentOnlyEvent({ ...item, link: metadata?.url || item.link })) { skippedScu++; return null; }
      const start = parseDate(item.pubDate);
      if (!start) return null;
      // Online attendance outranks an RSS venue/geocode. The UC Santa Cruz
      // Grad Fair names a physical university in RSS but is online-only in
      // LiveWhale; its geocode otherwise snaps to nearby Los Gatos.
      const isVirtual = virtualFromSourceSignal(metadata?.onlineType) === true;
      const geoCity = !isVirtual && item.georssPoint ? nearestSouthBayCityFromGeoPoint(item.georssPoint) : null;
      if (!isVirtual && item.georssPoint && !geoCity) {
        skippedScu++;
        return null;
      }
      if (!isVirtual && namesUncoveredCaPostalCity(item.location || item.georssFeatureName)) {
        skippedScu++;
        return null;
      }
      // The publishing university does not locate a regional alumni event.
      // Sips NYC has no geocode or street address, but its title, explicit
      // invitation to alumni "in NYC", and source timezone agree. Require
      // all three; a speaker's New York biography or timezone alone cannot
      // relocate a campus event. Online attendance remains eligible.
      if (!isVirtual && item.livewhaleTimezone === "America/New_York"
        && /\b(?:NYC|New York(?: City)?)\s*$/i.test(item.title || "")
        && /\b(?:alumni|friends)\s+in\s+(?:NYC|New York(?: City)?)\b/i.test(stripHtml(item.description || ""))) {
        skippedScu++;
        return null;
      }
      // LiveWhale's location is whatever the campus department typed, which is
      // often a bare room ("Learning Commons, Lab 206", "The Aloysius Varsi
      // Hall, Room 222"). On the site that reads as a venue nobody can place —
      // a city briefing shipped "Gmail: Conquering Your Inbox at Learning
      // Commons, Lab 206" with no hint it was on the SCU campus. Qualify a
      // room-only string with the university; leave named venues alone
      // ("Stevens Stadium", "Mission Church") since they already locate
      // themselves.
      // georss:featurename is sometimes a geocoder echo rather than a venue —
      // "Benson Memorial Center Alviso Santa Clara Ca" (building + cross
      // street + city + state, no punctuation) shipped as-is on 2026-09-14.
      // Peel the "<street> Santa Clara Ca" tail off; the street list is the
      // handful bordering the SCU campus that LiveWhale has been seen to echo.
      const scuLocation = cleanVenue(
        String(item.location || item.georssFeatureName || "")
          .replace(/\s+(?:Alviso|Franklin|Palm|Lafayette|Bellomy|Market|Benton|Sherman|El Camino Real|The Alameda)\s+Santa Clara,?\s+Ca\.?$/i, "")
          .replace(/,?\s+Santa Clara,?\s+Ca\.?$/i, ""),
      );
      const namesCampus = /\b(santa clara university|scu)\b/i.test(scuLocation);
      const isRoomOnly = /\b(?:lab|room|rm|suite|ste)\.?\s*\d+/i.test(scuLocation);
      const venue = isVirtual ? "Online" : !scuLocation
        ? "Santa Clara University"
        : (isRoomOnly && !namesCampus ? `Santa Clara University — ${scuLocation}` : scuLocation);
      // College and audience tags are administrative, not content genres.
      // Lecture and Athletics are explicit formats, including sparse away
      // fixtures whose titles name the university and an opponent with "at".
      const scuFormat = (item.livewhaleCategories || "").split(",")
        .find((label) => /^(?:lectures?|athletics)$/i.test(label.trim())) || "";
      const time = displayTime(start);
      // LiveWhale publishes the occurrence's end as an RSS timestamp with a zone.
      const end = /\b\d{2}:\d{2}:\d{2}\s+(?:[+-]\d{4}|GMT|UTC)$/i.test(item.livewhaleEnd)
        ? parseDate(item.livewhaleEnd) : null;
      if (isVirtual) virtualFromSourceScu++;
      return {
        id: h("scu", item.link || item.title, item.pubDate),
        title: item.title,
        date: isoDate(start),
        displayDate: displayDate(start),
        time,
        endTime: time ? displayEndTime(start, end) : null,
        venue,
        address: "",
        city: isVirtual ? "santa-clara" : geoCity || "santa-clara",
        ...(isVirtual ? { virtual: true } : {}),
        category: inferUniversityCategory(item.title, item.description, scuFormat, venue),
        cost: inferScuCost(item, metadata?.cost),
        description: truncate(stripHtml(item.description)),
        url: item.link,
        source: "Santa Clara University",
        kidFriendly: false,
        _startMs: start.getTime(),
      };
    }).filter(Boolean);

    // LiveWhale also republishes occurrences under /live/events/ with a
    // different item ID but the same event ID in the link. Count the owning
    // department's copy once so duplicate rows do not consume the source cap.
    const byOccurrence = new Map();
    const sharedLink = /\/live\/events\//i;
    for (const event of parsed) {
      const sourceId = liveWhaleEventId(event.url);
      const key = sourceId ? `${sourceId}|${event._startMs}` : event.id;
      const existing = byOccurrence.get(key);
      if (!existing || (sharedLink.test(existing.url) && !sharedLink.test(event.url))) {
        byOccurrence.set(key, event);
      }
    }
    const distinct = [...byOccurrence.values()];

    // SCU's LiveWhale RSS emits each occurrence of a multi-day exhibit as a
    // separate item with `pubDate = T00:00:00` — displayTime() returns
    // "12:00 AM" on non-PT runtimes, slipping past the global no-time
    // exhibit-collapse rule. Mirror the SJSU URL-collapse: group by event
    // detail URL, and when the same URL appears on 3+ dates, emit a single
    // ongoing entry at the earliest future date. 2-occurrence URLs stay
    // separate (real two-day workshops exist).
    const byUrl = new Map();
    const collapsibleUrlPattern = /^https?:\/\/events\.scu\.edu\/.+\/event\//i;
    for (const e of distinct) {
      if (!e.url || !collapsibleUrlPattern.test(e.url)) continue;
      if (!byUrl.has(e.url)) byUrl.set(e.url, []);
      byUrl.get(e.url).push(e);
    }
    const dropIds = new Set();
    let collapsed = 0;
    for (const [, occurrences] of byUrl) {
      if (occurrences.length < 3) continue;
      occurrences.sort((a, b) => a._startMs - b._startMs);
      const keep = occurrences[0];
      if (!isOngoingExhibitLike(keep.title, keep.description, keep.venue)) continue;
      keep.time = null;
      keep.endTime = null;
      keep.ongoing = true;
      for (let i = 1; i < occurrences.length; i++) dropIds.add(occurrences[i].id);
      collapsed += occurrences.length - 1;
    }
    const events = distinct
      .filter((e) => !dropIds.has(e.id))
      .map(({ _startMs, ...e }) => e);

    const duplicates = parsed.length - distinct.length;
    console.log(`  ✅ SCU: ${events.length} events (${skippedScu} student-only filtered${duplicates ? `, ${duplicates} duplicate occurrences removed` : ""}${collapsed ? `, ${collapsed} occurrences collapsed into exhibits` : ""}${virtualFromSourceScu ? `, ${virtualFromSourceScu} flagged virtual by source` : ""})`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SCU: ${err.message}`);
    throw err;
  }
}

// ── CivicPlus EventDates parser ──
// Parses strings like "March 28, 2026" or "April 6, 2026 - April 10, 2026"
function parseCivicPlusEventDates(eventDatesStr) {
  if (!eventDatesStr) return null;
  // Strip trailing date range (take the start date only)
  const start = eventDatesStr.split(/\s*[-–]\s*/)[0].trim();
  // Append noon to avoid UTC-midnight off-by-one: if process runs in UTC,
  // new Date("April 21, 2026") = midnight UTC = April 20 PT after isoDate().
  const d = new Date(start + " 12:00:00");
  if (!isNaN(d.getTime())) return d;
  return null;
}

// CHM event pages use the canonical template "<h2>{Month} {Day}, {Year}<br />{H}:{MM} {am|pm}</h2>".
// The RSS feed only carries pubDate (= announcement date) so we have to fetch each item.
async function fetchChmEventDateTime(url) {
  try {
    const html = await fetchText(url, { timeout: 30_000 });
    return parseChmEventDateTime(html);
  } catch (err) {
    if (STRICT_EVENT_REFRESH) throw err;
    return null;
  }
}

// The explicit status heading wins over the stale date block. Do not scan
// unrelated page prose or infer a replacement date from a postponement notice.
function parseChmEventDateTime(html) {
  const headings = [...html.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)];
  if (headings.some(([, body]) => /^(?:postponed|cancell?ed)\b/i.test(stripHtml(body).trim()))) return null;
  const m = html.match(
    /<h2>\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s*\d{4})\s*<br\s*\/?\s*>\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i,
  );
  if (!m) return null;
  const dt = new Date(`${m[1]} ${m[2]}`);
  if (isNaN(dt.getTime())) return null;
  return { date: dt, time: m[2] };
}

// CHM RSS descriptions are wrapped in WordPress excerpt boilerplate:
//   - Leading sold-out notice: "In-person attendance for this event is full.
//     Please join the waitlist or sign up to see the show virtually.
//     Unfortunately, we will not be able to admit walk-ins." — eats ~140 of the
//     200-char description budget when present, leaving a sliver of real content
//     and causing the Sonnet blurb resolver to write "Watch virtually or join the
//     waitlist…" instead of describing the actual event.
//   - Trailing WordPress excerpt footer: "[…] The post <title> appeared first on
//     CHM." — usually clipped by truncate() at 200 chars, but stripping pre-cut
//     widens the budget for real content on shorter descriptions.
function stripChmRssBoilerplate(text) {
  if (!text) return "";
  let t = text;
  // Lead boilerplate — three optional sentences in fixed order.
  t = t.replace(
    /^\s*In-person attendance for this event is full\.\s*/i,
    "",
  );
  t = t.replace(
    /^\s*Please join the waitlist or sign up to see the show virtually\.\s*/i,
    "",
  );
  t = t.replace(
    /^\s*Unfortunately, we will not be able to admit walk-ins\.\s*/i,
    "",
  );
  // Trailing WordPress footer: "[<a>&hellip;</a>] The post <a>title</a> appeared first on <a>CHM</a>."
  // stripHtml replaces inline anchor tags with single spaces, so the bracketed
  // ellipsis arrives as "[ … ]" (not "[…]"), the title is bracketed by spaces from
  // its own anchors, and the closing tag before the period turns "CHM." into "CHM ."
  // Allow optional whitespace inside the brackets and around the period so the
  // anchor regex still matches after stripHtml has run.
  t = t.replace(/\s*\[\s*…\s*\]\s*The post\b.*?\bappeared first on\s+CHM\s*\.?\s*$/i, "");
  t = t.replace(/\s*The post\b.*?\bappeared first on\s+CHM\s*\.?\s*$/i, "");
  return t.trim();
}

async function fetchChmEvents() {
  console.log("  ⏳ Computer History Museum...");
  try {
    const xml = await fetchText("https://computerhistory.org/events/feed/");
    const items = parseRssItems(xml);
    const today = todayPT();
    const results = await Promise.all(items.map(async (item) => {
      if (!item.link) return null;
      const dt = await fetchChmEventDateTime(item.link);
      if (!dt) return null;
      const iso = isoDate(dt.date);
      if (iso < today) return null; // past event — drop
      const rawDesc = stripHtml(item.description || item.content);
      return {
        id: h("chm", item.link, iso),
        title: item.title,
        date: iso,
        displayDate: displayDate(dt.date),
        time: dt.time,
        endTime: null,
        venue: "Computer History Museum",
        address: "1401 N Shoreline Blvd, Mountain View",
        city: "mountain-view",
        category: inferCategory(item.title, item.description, "", "Computer History Museum"),
        cost: "paid",
        ongoing: false,
        description: truncate(stripChmRssBoilerplate(rawDesc)),
        url: item.link,
        source: "Computer History Museum",
        kidFriendly: false,
      };
    }));
    const events = results.filter(Boolean);
    console.log(`  ✅ CHM: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  CHM: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// Montalvo's JSON-LD stamps every startDate with "+00:00" but the value is
// local wall-clock time, not UTC. Honoring the offset shifts every event 7-8
// hours earlier: a 09:00 summer camp became "2:00 AM", Opera San Jose's 19:00
// curtain became "12:00 PM". Dropping the offset hands parseDatePT a naive
// timestamp, which it already resolves as PT. Confirmed against Montalvo's own
// listings and the city newsletter (Marcus Fest 18:00 = 6:00 PM).
function stripBogusUtcOffset(str) {
  return typeof str === "string" ? str.replace(/(?:Z|\+00:00)$/, "") : str;
}

async function fetchMontalvoEvents({ previousEvents = readJsonFile(OUT_PATH)?.events ?? [], now = new Date() } = {}) {
  console.log("  ⏳ Montalvo Arts Center...");
  try {
    const calendarUrl = "https://montalvoarts.org/experience/events-calendar/";
    const parseCalendar = (html) => {
      // Extract JSON-LD blocks from the page
      const jsonLdMatches = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
      const events = [];

      for (const match of jsonLdMatches) {
        let data;
        try { data = JSON.parse(match[1]); } catch { continue; }
        const graph = data["@graph"] || (data["@type"] ? [data] : []);
        for (const item of graph) {
          if (!["Event", "EventSeries"].includes(item["@type"])) continue;
          if (/EventCancelled$/.test(item.eventStatus || "")) continue;
          const name = item.name;
          const startDate = item.startDate;
          const endDate = item.endDate;
          const url = item.url;
          if (!name || !startDate || !url) continue;
          const start = parseDatePT(stripBogusUtcOffset(startDate));
          const end = endDate ? parseDatePT(stripBogusUtcOffset(endDate)) : null;
          // Montalvo's Project Space shows run for weeks; the performances don't.
          // resolveRunWindow keeps the former and still drops the latter.
          const run = resolveRunWindow(start, end, now, {
            title: name,
            description: item.description || "",
            venue: "Montalvo Arts Center",
          });
          if (!run) continue;
          // null means unverified. A missing offer is not evidence of either
          // free or paid admission; a verified ticket page can supply it below.
          const rawPrice = item.offers?.price;
          const price = rawPrice != null && String(rawPrice).trim() !== ""
            ? Number(rawPrice) : NaN;
          events.push({
            id: h("montalvo", url, startDate),
            title: name,
            date: isoDate(run.date),
            displayDate: displayDate(run.date),
            time: run.ongoing ? null : displayTime(start),
            endTime: run.ongoing
              ? null
              : (end && isoDate(end) === isoDate(start) ? displayTime(end) : null),
            ...(run.ongoing ? { ongoing: true } : {}),
            venue: "Montalvo Arts Center",
            address: "15400 Montalvo Rd, Saratoga",
            city: "saratoga",
            category: inferCategory(name, item.description || "", "", "Montalvo Arts Center"),
            cost: Number.isFinite(price) && price >= 0 ? (price === 0 ? "free" : "paid") : null,
            description: (item.description && item.description.trim() !== name.trim()) ? item.description : null,
            url,
            source: "Montalvo Arts Center",
            kidFriendly: false,
          });
        }
      }
      return events;
    };

    let events = parseCalendar(await fetchText(calendarUrl));
    // This calendar sometimes omits one still-future show while returning 200
    // and all its other rows (Pablo Cruise, November 13, 2026). Re-read once
    // before accepting a loss. Match aliases by title/date/clock, since the
    // newsletter's production URL and the ticket URL have different IDs.
    // The second response replaces the first; never manufacture a missing row
    // from previousEvents or override a confirmed removal on both reads.
    const missingFuture = previousEvents.some((previous) =>
      previous.source === "Montalvo Arts Center" && !previous.ongoing
      && previous.date >= isoDate(now) && previous.time
      && !events.some((event) => event.date === previous.date && event.time === previous.time
        && (event.url === previous.url || cleanTitle(event.title) === cleanTitle(previous.title))));
    if (missingFuture) {
      console.log("  ↻ Montalvo: rechecking the calendar after a future occurrence disappeared");
      events = parseCalendar(await fetchText(calendarUrl));
    }

    // Dedupe by URL (EventSeries and its nested Event may both appear)
    const seen = new Set();
    const unique = events.filter((e) => {
      if (seen.has(e.url)) return false;
      seen.add(e.url);
      return true;
    });

    // A partial detail-page failure must not replace known admission or
    // audience facts with sparse calendar defaults. The exact ID includes
    // the source start timestamp; require matching date, URL and provenance
    // too. Keep the original check time, never old availability or cached copy.
    function retainedAdmission(event) {
      const previous = previousEvents.find((row) => row.id === event.id
        && row.url === event.url && row.date === event.date
        && row.occurrenceEvidence?.kind === "first-party-occurrence-page"
        && row.occurrenceEvidence.sourceUrl === event.url
        && row.occurrenceEvidence.date === event.date
        && Number.isFinite(Date.parse(row.occurrenceEvidence.checkedAt)));
      if (!previous) return event;
      return {
        ...event,
        cost: previous.costNote ? previous.cost : previous.cost ?? event.cost,
        ...(previous.costNote ? { costNote: previous.costNote, attendanceNote: previous.costNote } : {}),
        kidFriendly: previous.kidFriendly ?? event.kidFriendly,
        ...(previous.sourceAudiences ? { sourceAudiences: previous.sourceAudiences } : {}),
        occurrenceEvidence: previous.occurrenceEvidence,
      };
    }

    const enriched = await Promise.all(unique.map(async (event) => {
      try {
        const detailHtml = await fetchText(event.url);
        let detail = parseMontalvoOccurrencePage(detailHtml);
        if (!detail) return retainedAdmission(event);
        if (detail.date && detail.date !== event.date) return event;
        // An ongoing run is anchored to today and deliberately clock-free; the
        // occurrence page still carries the opening night's curtain time, and
        // stamping that back on would say the exhibition starts at 7:30 PM.
        if (event.ongoing) return { ...event, title: detail.title || event.title };
        let admissionSourceUrl;
        const performanceUrl = findMontalvoPerformanceUrl(detailHtml, event);
        if (performanceUrl) {
          try {
            const performance = parseMontalvoOccurrencePage(await fetchText(performanceUrl));
            if (performance?.date === event.date && performance.time === event.time) {
              detail = { ...detail, ...performance, cost: performance.costNote ? performance.cost : performance.cost || detail.cost };
              if (performance.cost || performance.registration || performance.attendanceStatus) admissionSourceUrl = performanceUrl;
            }
          } catch { /* Keep overview facts when its linked occurrence is unavailable. */ }
        }
        // A booking refusal can hide prices on the performance page. Keep
        // the last verified price for this exact row when the new source
        // supplies availability but no replacement price.
        const pricing = detail.attendanceStatus && !detail.cost && !detail.costNote ? retainedAdmission(event) : event;
        const costNote = detail.costNote ?? pricing.costNote;
        return {
          ...event,
          title: detail.title || event.title,
          time: detail.time || event.time,
          endTime: detail.endTime || event.endTime,
          cost: detail.costNote ? detail.cost : detail.cost || pricing.cost,
          ...(costNote ? { costNote, attendanceNote: costNote } : {}),
          ...(detail.registration ? { registration: detail.registration } : {}),
          ...(detail.attendanceStatus ? { attendanceStatus: detail.attendanceStatus } : {}),
          ...(detail.attendanceNote ? { attendanceNote: detail.attendanceNote } : {}),
          kidFriendly: detail.kidFriendly ?? event.kidFriendly,
          ...(detail.sourceAudiences ? { sourceAudiences: detail.sourceAudiences } : {}),
          occurrenceEvidence: {
            kind: "first-party-occurrence-page",
            sourceUrl: event.url,
            date: event.date,
            checkedAt: new Date().toISOString(),
            ...(admissionSourceUrl ? { admissionSourceUrl } : {}),
          },
        };
      } catch {
        return retainedAdmission(event);
      }
    }));

    console.log(`  ✅ Montalvo Arts Center: ${enriched.length} events`);
    return enriched;
  } catch (err) {
    console.log(`  ⚠️  Montalvo Arts Center: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

async function fetchSvlgEvents({ today = todayPT() } = {}) {
  console.log("  ⏳ Silicon Valley Leadership Group...");
  try {
    // The legacy RSS endpoint fails and pubDate was publication time, not
    // occurrence time. Read the organizer's current dated calendar cards.
    const items = parseSvlgCalendar(await fetchText("https://svlg.org/events/"));
    const events = items.map((item) => {
      if (isBlockedEvent(item.title)) return null;
      if (/\b(?:by invitation only|meeting of members)\b/i.test(item.description)) return null;
      if (/\bvirtual event\b/i.test(item.venue)) return null;
      if (item.date < today) return null;
      const start = parseDate(`${item.date}T12:00:00`);
      // A speaker's city in the biography must not override the event address.
      const city = inferCity(item.address, "") || inferCity(item.venue, "") || inferCity(item.description, "");
      return {
        id: h("svlg", item.url, item.date),
        title: item.title,
        date: item.date,
        displayDate: displayDate(start),
        time: item.time,
        endTime: item.endTime,
        // No venue fallback. The SVLG feed often omits <location>, and the old
        // `|| "Silicon Valley"` default shipped a region name in the venue slot
        // ("Tech & Innovation CoE Q3 Meeting · Silicon Valley"), which reads as
        // a real address the reader can go to. Leave it empty instead.
        venue: item.venue || null,
        address: item.address,
        city: city || "san-jose",
        category: "community",
        cost: "unknown",
        description: truncate(stripHtml(item.description)),
        url: item.url,
        source: "SVLG",
        kidFriendly: false,
      };
    }).filter(Boolean);
    console.log(`  ✅ SVLG: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SVLG: ${err.message}`);
    // Every caller must distinguish a failed calendar from a valid empty one.
    throw err;
  }
}

// ── CivicPlus RSS ──

function cleanCampbellVenue(raw) {
  const location = String(raw || "");
  // Campbell's RSS publishes Jack Fischer Park as only its intersection,
  // while the linked first-party event page supplies the actual facility name.
  // Keep the reader-facing venue stable across future events at this location.
  if (/\bAbbott Ave\.?\s*&\s*Pollard Road\b/i.test(location)) return "Jack Fischer Park";
  if (/^\s*the heritage theatre\s*$/i.test(location)) return "Heritage Theatre";
  return cleanVenue(location);
}

async function fetchCampbellEvents() {
  console.log("  ⏳ Campbell Community Calendar...");
  try {
    const xml = await fetchText(
      "https://www.campbellca.gov/RSSFeed.aspx?ModID=58&CID=14-Community-Event-Calendar",
    );
    const items = parseRssItems(xml);
    const now = new Date();
    let skippedPlaceholder = 0;
    const events = items.map((item) => {
      // Campbell uses calendarEvent:EventDates ("March 28, 2026" or "April 6, 2026 - April 10, 2026")
      // not calendarEvent:startDate. Fall back to pubDate only if EventDates is missing.
      if (isBlockedEvent(item.title)) return null;
      const start = parseCivicPlusEventDates(item.eventDates)
        || parseDate(item.startDate)
        || parseDate(item.pubDate);
      if (!start || start < now) return null;
      const { time, endTime } = parseCivicPlusEventTimes(item.eventTimes);
      const venueLabel = cleanCampbellVenue(item.location) || inferCivicVenueFromTitle(item.title) || null;
      const description = truncate(stripCivicPlusMetadata(stripHtml(item.description)));
      // Same placeholder filter as fetchCivicPlusRssCity — Campbell's RSS also
      // emits bare-title entries ("Theatre Event", "Almaden Spirit Athletics
      // End of Season Showcase") with no description, no venue, no address.
      // Drop them at ingest so the blurb resolver doesn't fabricate filler.
      if (!description && !venueLabel) {
        skippedPlaceholder++;
        return null;
      }
      return {
        id: h("campbell", item.link || item.title, item.eventDates || item.pubDate),
        title: item.title,
        date: isoDate(start),
        displayDate: displayDate(start),
        time,
        endTime,
        venue: venueLabel,
        address: "",
        city: "campbell",
        category: inferCategory(item.title, item.description, ""),
        // The RSS omits CivicPlus's dedicated Cost field. Missing is unknown,
        // never free; the first-party detail page below owns this claim.
        cost: null,
        description,
        url: item.link,
        source: "City of Campbell",
        // Prefix-only boundary — match compounds like "Storytime", "Babies",
        // "Grades K-6". Mirrors the canonical regex in playwright-scrapers.mjs.
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(item.title),
      };
    }).filter(Boolean);

    // RSS omits the named venue and dedicated Cost field even when the linked
    // first-party page publishes both. Enrich only the public rows that
    // survived filtering, sequentially, and degrade to no claim if a detail
    // page is unavailable.
    const enriched = [];
    for (const event of events) {
      let next = event;
      if (/^https:\/\/(?:www\.)?campbellca\.gov\/Calendar\.aspx\?EID=\d+/i.test(String(event.url || ""))) {
        try {
          const detail = parseCivicPlusEventDetail(
            await fetchText(event.url, { timeout: 20_000 }),
          );
          const detailDate = String(detail.startsAt || "").slice(0, 10);
          if (detailDate === event.date) {
            const detailVenue = cleanCampbellVenue(detail.venue);
            next = {
              ...event,
              time: detail.time || event.time,
              endTime: detail.endTime || event.endTime,
              venue: detailVenue || event.venue,
              address: detail.address || event.address,
              cost: detail.cost,
              ...(detail.costNote ? { costNote: detail.costNote } : {}),
              occurrenceEvidence: {
                kind: "first-party-occurrence-page",
                sourceUrl: event.url,
                date: event.date,
                checkedAt: new Date().toISOString(),
              },
            };
          }
        } catch (err) {
          console.log(`  ↳ Campbell detail failed (${event.url}): ${err.message}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      enriched.push(next);
    }
    if (skippedPlaceholder > 0) {
      console.log(`     · skipped ${skippedPlaceholder} placeholder entry/ies (no desc + no venue)`);
    }
    console.log(`  ✅ Campbell: ${enriched.length} events`);
    return enriched;
  } catch (err) {
    console.log(`  ⚠️  Campbell: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── CivicPlus iCal feeds ──

async function fetchCivicPlusIcal(
  name,
  url,
  defaultCity,
  defaultCost = "free",
  { eventFacts = null, failClosed = false } = {},
) {
  console.log(`  ⏳ ${name}...`);
  try {
    const feedOrigin = new URL(url).origin;
    const ical = assertIcalCalendar(await fetchText(url), name);
    const rawEvents = parseIcalEvents(ical);
    const now = new Date();
    const thirtyDaysOut = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    let skippedPlaceholder = 0;
    let skippedUnavailable = 0;
    const events = rawEvents
      .map((ev) => {
        if (isBlockedEvent(ev.summary)) return null;
        const start = parseIcalDate(ev.dtstart);
        if (!start || start < now || start > thirtyDaysOut) return null;
        const end = parseIcalDate(ev.dtend);
        // City-of-X calendars list branded programs ("Let's Hike Saratoga",
        // "Mayor's Office Hours at the Saratoga Farmers' Market") whose
        // trailheads or venues straddle a neighboring city — e.g. Fremont
        // Older Open Space Preserve geocodes to Cupertino but the hike is a
        // Saratoga city program. When the event title explicitly names the
        // host city, trust the host calendar instead of the inferCity geocode.
        const hostCityWords = defaultCity.replace(/-/g, " ");
        const titleNamesHost = new RegExp(`\\b${hostCityWords}\\b`, "i").test(ev.summary || "");
        const city = titleNamesHost ? defaultCity : (inferCity(ev.location, "") || defaultCity);
        const rawDesc = (ev.description || "").replace(/\\n/g, "\n").replace(/\\,/g, ",");
        const descText = truncate(stripHtml(rawDesc));
        // If the DESCRIPTION field is just a URL, use it as the event URL instead.
        // Also catch protocol-relative fragments (`//host/path`) which the
        // Los Altos History Museum feed emits as DonorPerfect donate links.
        const descTrimmed = descText.trim();
        const descIsUrl = /^https?:\/\/\S+$/.test(descTrimmed);
        const descIsProtocolRelative = /^\/\/[a-z0-9.-]+\.[a-z]{2,}\/\S*$/i.test(descTrimmed);
        // Relative iCal feed URLs (e.g. /common/modules/iCalendar/...) are not useful links
        const rawUrl = ev.url || null;
        const urlIsRelativeIcal = rawUrl && rawUrl.startsWith("/common/modules/iCalendar/");
        const uidUrl = /^\d+$/.test(String(ev.uid || "")) ? `${feedOrigin}/Calendar.aspx?EID=${ev.uid}` : null;
        const eventUrl = descIsUrl ? descTrimmed : (!urlIsRelativeIcal ? rawUrl : uidUrl);
        const cleanedVenue = cleanVenue((ev.location || "").replace(/\\,/g, ","));
        const venueLabel = cleanedVenue || inferCivicVenueFromTitle(ev.summary) || null;
        const description = (descIsUrl || descIsProtocolRelative) ? "" : stripBareUrls(descText);
        const facts = typeof eventFacts === "function" ? eventFacts(rawDesc) : {};
        if (facts?.unavailable) {
          skippedUnavailable++;
          return null;
        }
        // Same placeholder filter as fetchCivicPlusRssCity — the Los Gatos iCal
        // feed in particular emits bare-title recurring entries ("Muse Markets")
        // with no description, no venue, no address. Drop them so the blurb
        // resolver doesn't fabricate filler from the title alone.
        if (!description && !venueLabel) {
          skippedPlaceholder++;
          return null;
        }
        // Races (5K/10K/marathon/triathlon/etc.) on civic iCal feeds almost
        // always have an entry fee — the iCal default of "free" is misleading
        // when there's no description or URL to verify cost. Null it out so the
        // card omits the cost badge instead of asserting free.
        const isRace = /\b(5k|10k|half marathon|marathon|triathlon|fun run|road run|trail run|color run)\b/i.test(ev.summary || "");
        const cost = Object.prototype.hasOwnProperty.call(facts || {}, "cost")
          ? facts.cost
          : (isRace ? null : defaultCost);
        return {
          id: h(defaultCity, ev.uid || ev.summary, ev.dtstart),
          title: cleanTitle(ev.summary.replace(/\\,/g, ",").replace(/\\n/g, " ")),
          date: isoDate(start),
          displayDate: displayDate(start),
          time: displayTime(start),
          // Some iCal feeds (e.g. Opera SJ) write dtend == dtstart for events
          // without a published end time. Treat those as "no end time" rather
          // than a zero-duration event.
          endTime: end && end.getTime() !== start.getTime() ? displayTime(end) : null,
          venue: venueLabel,
          address: "",
          city,
          category: inferCategory(ev.summary, ev.description || "", ""),
          cost,
          ...(facts?.costNote ? { costNote: facts.costNote } : {}),
          ...(facts?.registration ? { registration: facts.registration } : {}),
          ...(facts?.attendanceNote ? { attendanceNote: facts.attendanceNote } : {}),
          description,
          url: eventUrl,
          source: name,
          // Prefix-only boundary — match compounds like "Storytime", "Babies",
          // "Grades K-6". Mirrors the canonical regex in playwright-scrapers.mjs.
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(ev.summary),
        };
      })
      .filter(Boolean);

    if (skippedPlaceholder > 0) {
      console.log(`     · skipped ${skippedPlaceholder} placeholder entry/ies (no desc + no venue)`);
    }
    if (skippedUnavailable > 0) {
      console.log(`     · skipped ${skippedUnavailable} explicitly unavailable event(s)`);
    }
    console.log(`  ✅ ${name}: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  ${name}: ${err.message}`);
    if (STRICT_EVENT_REFRESH || failClosed) throw err;
    return [];
  }
}

// The Town of Los Gatos iCal adapter (catID=16, the Town's special-events
// category) was retired on 2026-12-01. The Town's robots.txt has disallowed
// /common/modules/icalendar/ for every user agent since 2026-10-20, and it
// also excludes /calendar.aspx for ClaudeBot, GPTBot and other named AI
// crawlers. See docs/event-source-refresh.md before restoring any Town
// calendar collection.

async function fetchMusicInParkEvents() {
  console.log("  ⏳ Los Gatos Music in the Park lineup...");
  const url = "https://www.losgatosca.gov/350/Music-in-the-Park";
  try {
    const html = await fetchText(url);
    const schedule = parseMusicInParkSchedule(html);
    if (schedule.length === 0) throw new Error("official schedule parser returned no concerts");
    const today = todayPT();
    const events = schedule
      .filter((entry) => entry.date >= today)
      .map((entry) => ({
        id: `los-gatos-music-in-the-park-${entry.date}`,
        title: `Music in the Park - ${entry.performer}`,
        date: entry.date,
        displayDate: displayDate(parseDatePT(`${entry.date}T12:00:00`)),
        time: "5:00 PM",
        endTime: "7:00 PM",
        venue: "Los Gatos Civic Center Lawn",
        address: "110 E. Main Street, Los Gatos, CA 95030",
        city: "los-gatos",
        category: "music",
        cost: "free",
        description: `Free, family-friendly outdoor concert featuring ${entry.performer}.`,
        url,
        source: "Town of Los Gatos",
        kidFriendly: true,
      }));
    console.log(`  ✅ Music in the Park lineup: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Music in the Park lineup: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

async function fetchJazzOnThePlazzEvents({ today = todayPT(), fetchImpl } = {}) {
  console.log("  ⏳ Jazz on the Plazz lineup...");
  // The organizer posts the season link when the schedule is ready. January 1
  // only changes which published seasons can still contain upcoming events.
  const seasons = parseJazzOnThePlazzSeasonLinks(
    await fetchText(JAZZ_ON_THE_PLAZZ_HOME, { fetchImpl }),
  );
  const currentYear = Number(today.slice(0, 4));
  const events = [];
  for (const [year, url] of seasons) {
    if (year < currentYear) continue;
    const html = assertOfficialSourceResponse(await fetchText(url, { fetchImpl }), "Jazz on the Plazz schedule");
    const schedule = parseJazzOnThePlazzSchedule(html);
    if (!schedule.length || schedule.some(({ date }) => !date.startsWith(`${year}-`))) {
      throw new Error(`official Jazz on the Plazz schedule returned no recognizable concerts for ${year}`);
    }

    for (const entry of schedule) {
      if (entry.date < today) continue;
      events.push({
        id: `los-gatos-jazz-on-the-plazz-${entry.date}`,
        title: `Jazz on the Plazz - ${entry.performer}`,
        date: entry.date,
        displayDate: displayDate(parseDatePT(`${entry.date}T12:00:00`)),
        time: "6:30 PM",
        endTime: "8:30 PM",
        venue: "Los Gatos Town Plaza Park",
        address: "Montebello Way, Los Gatos, CA 95030",
        city: "los-gatos",
        category: "music",
        cost: "free",
        description: truncate(entry.description),
        url,
        source: "Los Gatos Music & Arts",
        kidFriendly: false,
      });
    }
  }
  console.log(`  ✅ Jazz on the Plazz lineup: ${events.length} events`);
  return events;
}

async function fetchLosAltosVillageEvents() {
  console.log("  ⏳ Los Altos Village Association...");
  // This public REST feed is advertised by the association's calendar HTML.
  // The city's blocked calendar was retired at Stephen's request, 2026-09-20;
  // this is a separate publisher, not a route around the city's access policy.
  const today = todayPT();
  const events = [];
  const seen = new Set();
  for (let page = 1; page <= 5; page++) {
    const url = new URL("https://downtownlosaltos.org/wp-json/tribe/events/v1/events");
    url.searchParams.set("start_date", today);
    url.searchParams.set("per_page", "50");
    url.searchParams.set("page", String(page));
    const data = await fetchJson(url.toString());
    if (!Array.isArray(data.events) || !Number.isInteger(data.total_pages)
      || data.total_pages < 0 || data.total_pages > 5) {
      throw new Error("Los Altos Village Association returned an invalid or oversized calendar");
    }
    for (const entry of data.events) {
      const title = cleanTitle(stripHtml(entry.title || ""));
      const start = parseDatePT(entry.start_date);
      if (!title || !start || !entry.url) {
        throw new Error("Los Altos Village Association event is missing its title, date, or link");
      }
      const date = isoDate(start);
      const key = `${entry.id || entry.url}|${entry.start_date}`;
      if (date < today || seen.has(key) || isBlockedEvent(title)) continue;
      seen.add(key);
      const end = parseDatePT(entry.end_date);
      const venue = cleanVenue(stripHtml(entry.venue?.venue || "")) || null;
      const description = truncate(stripBareUrls(stripHtml(entry.description || entry.excerpt || "")));
      const price = stripHtml(entry.cost || "").trim();
      events.push({
        id: h("los-altos-village", key),
        title,
        date,
        displayDate: displayDate(start),
        time: entry.all_day ? null : displayTime(start),
        endTime: entry.all_day || !end || end.getTime() === start.getTime() ? null : displayTime(end),
        venue,
        address: [entry.venue?.address, entry.venue?.city,
          entry.venue?.stateprovince || entry.venue?.state, entry.venue?.zip].filter(Boolean).join(", "),
        city: "los-altos",
        category: inferCategory(title, description, venue || ""),
        // Blank pricing means unknown, including the ticketed wine stroll.
        cost: /^free$|^\$?0(?:\.00)?$/i.test(price) ? "free" : (price ? "paid" : null),
        ...(price ? { costNote: price } : {}),
        description,
        url: entry.url,
        source: "Los Altos Village Association",
        ...(entry.image?.url ? { image: entry.image.url } : {}),
        kidFriendly: /\b(kid|child|family|youth|teen|toddler|preschool)/i.test(`${title} ${description}`),
      });
    }
    if (page >= data.total_pages) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  console.log(`  ✅ Los Altos Village Association: ${events.length} events`);
  return events;
}

async function fetchMountainViewEvents() {
  return fetchCivicPlusIcal(
    "City of Mountain View",
    "https://www.mountainview.gov/common/modules/iCalendar/iCalendar.aspx?feed=calendar",
    "mountain-view",
  );
}

async function fetchSunnyvaleEvents() {
  return fetchCivicPlusIcal(
    "City of Sunnyvale",
    "https://www.sunnyvale.ca.gov/common/modules/iCalendar/iCalendar.aspx?feed=calendar",
    "sunnyvale",
  );
}

async function fetchCupertinoEvents() {
  return fetchCivicPlusIcal(
    "City of Cupertino",
    "https://www.cupertino.org/common/modules/iCalendar/iCalendar.aspx?feed=calendar",
    "cupertino",
  );
}

// ── CivicPlus RSS for cities that don't expose an iCal (Milpitas) ──
// Same shape as fetchCampbellEvents — they all use calendarEvent:EventDates +
// calendarEvent:EventTimes fields. Refactored into a generic helper so adding
// another CivicPlus city is a one-liner.

async function fetchCivicPlusRssCity(name, url, defaultCity) {
  console.log(`  ⏳ ${name}...`);
  try {
    const xml = await fetchText(url);
    const items = parseRssItems(xml);
    const now = new Date();
    let skippedPlaceholder = 0;
    const events = items.map((item) => {
      if (isBlockedEvent(item.title)) return null;
      const start = parseCivicPlusEventDates(item.eventDates)
        || parseDate(item.startDate)
        || parseDate(item.pubDate);
      if (!start || start < now) return null;
      const { time, endTime } = parseCivicPlusEventTimes(item.eventTimes);
      const venueLabel = cleanVenue(item.location || "") || inferCivicVenueFromTitle(item.title) || null;
      const description = truncate(stripCivicPlusMetadata(stripHtml(item.description)));
      // CivicPlus city calendars carry bare-title placeholders ("Memorial Day",
      // "Theatre Event", "Week 3: Prepared to Protect", "Muse Markets") that
      // surface with no description, no venue, and no address. The blurb
      // resolver then fabricates a sentence from the title alone — misleading.
      // Drop them at ingest; ceremonies/markets with real info keep their
      // venue or description and pass through normally.
      if (!description && !venueLabel) {
        skippedPlaceholder++;
        return null;
      }
      const titleLower = item.title.toLowerCase();
      return {
        id: h(defaultCity, item.link || item.title, item.eventDates || item.pubDate),
        title: item.title,
        date: isoDate(start),
        displayDate: displayDate(start),
        time,
        endTime,
        venue: venueLabel,
        address: "",
        city: defaultCity,
        category: inferCategory(item.title, item.description, ""),
        cost: "free",
        description,
        url: item.link,
        source: name,
        // Prefix-only boundary — match compounds like "Storytime", "Babies",
        // "Grades K-6". Mirrors the canonical regex in playwright-scrapers.mjs.
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(titleLower),
      };
    }).filter(Boolean);
    if (skippedPlaceholder > 0) {
      console.log(`     · skipped ${skippedPlaceholder} placeholder entry/ies (no desc + no venue)`);
    }
    console.log(`  ✅ ${name}: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  ${name}: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

async function fetchMilpitasEvents() {
  return fetchCivicPlusRssCity(
    "City of Milpitas",
    "https://www.milpitas.gov/RSSFeed.aspx?ModID=58&CID=All-calendar.xml",
    "milpitas",
  );
}

const OPERA_SJ_SEASON_URL = "https://www.operasj.org/26-27-season";
const OPERA_SJ_PRODUCTIONS_SITEMAP = "https://www.operasj.org/productions-sitemap.xml";

/** Production pages linked from the current season lander (stable primary route). */
function operaSanJoseSeasonProductionUrls(html) {
  const urls = new Set();
  for (const match of String(html || "").matchAll(
    /href="(https:\/\/www\.operasj\.org\/productions\/[^"#?]+)"/gi,
  )) {
    urls.add(match[1].replace(/\/$/, ""));
  }
  return [...urls];
}

function parseOperaSanJoseProductionTitle(html) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (h1) return cleanTitle(stripHtml(h1.replace(/\s+/g, " ")).trim());
  const titleTag = html.match(/<title>([^|<]+)/i)?.[1];
  return cleanTitle(stripHtml(titleTag || "").trim());
}

function parseOperaSanJoseClock(text) {
  const match = String(text || "").match(/\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b/i);
  return match ? match[1].replace(/\s+/g, " ").toUpperCase() : null;
}

function parseOperaSanJoseDate(text) {
  const match = String(text || "").match(/\b([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (!match) return null;
  const calendar = parseNaturalDateTime(match[1], match[2], match[3], "12:00", "PM");
  // Performance labels are Pacific calendar days, not host-local instants.
  // Bare new Date("Sun, November 15, 2026") became Nov 14 on UTC runners.
  return calendar ? parseDatePT(calendar.date) : null;
}

/** Per-performance rows from a production page's performances-container. */
function parseOperaSanJosePerformances(html) {
  const performances = [];
  for (const match of String(html || "").matchAll(
    /class="performance-date">([^<]+)<\/div>\s*<div class="performance-time">([^<]+)<\/div>[\s\S]*?href="([^"]+)"/gi,
  )) {
    performances.push({
      dateText: match[1].trim(),
      timeText: match[2].trim(),
      ticketUrl: match[3].trim(),
    });
  }
  return performances;
}

async function fetchOperaSanJoseEvents({
  fetchImpl,
  now = new Date(),
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  // The CivicPlus-era iCal at /events/?ical=1 answered 404 after operasj.org
  // moved to Divi production pages (The Events Calendar iCal/REST disabled).
  // Each production publishes server-rendered performance rows on its own URL;
  // the 26-27-season page lists the current slugs (dongiovanni, fiddler, …).
  console.log("  ⏳ Opera San José...");
  const crawlDelayMs = 10_000; // https://www.operasj.org/robots.txt
  const request = { timeout: 20_000, baseDelayMs: crawlDelayMs, fetchImpl, sleep: wait };
  try {
    const seasonHtml = await fetchText(OPERA_SJ_SEASON_URL, request);
    let productionUrls = operaSanJoseSeasonProductionUrls(seasonHtml);
    if (!productionUrls.length) {
      await wait(crawlDelayMs);
      const sitemap = await fetchText(OPERA_SJ_PRODUCTIONS_SITEMAP, request);
      productionUrls = [...sitemap.matchAll(/<loc>(https:\/\/www\.operasj\.org\/productions\/[^<]+)<\/loc>/g)]
        .map((m) => m[1])
        .filter((url) => url !== "https://www.operasj.org/productions");
    }
    if (!productionUrls.length) throw new Error("no production pages discovered");

    const today = isoDate(now);
    const horizon = isoDate(new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000));
    const events = [];
    const failures = [];

    for (const url of productionUrls) {
      await wait(crawlDelayMs);
      let html;
      try {
        html = await fetchText(url, request);
      } catch (err) {
        failures.push(err.message);
        console.log(`  ↳ Opera San José page failed (${url}): ${err.message}`);
        continue;
      }

      const showTitle = parseOperaSanJoseProductionTitle(html);
      if (!showTitle || isBlockedEvent(showTitle)) continue;
      const performances = parseOperaSanJosePerformances(html);
      if (!performances.length) continue;

      for (const perf of performances) {
        const start = parseOperaSanJoseDate(perf.dateText);
        if (!start || isNaN(start.getTime())) continue;
        const date = isoDate(start);
        if (date < today || date > horizon) continue;
        const time = parseOperaSanJoseClock(perf.timeText);
        if (!time) continue;

        events.push({
          id: h("operasj", url, date, time),
          title: showTitle,
          date,
          displayDate: displayDate(start),
          time,
          endTime: null,
          venue: "California Theatre",
          address: "345 S 1st St, San Jose, CA 95113",
          city: "san-jose",
          category: "arts",
          cost: "paid",
          description: "",
          url: perf.ticketUrl || url,
          source: "Opera San José",
          kidFriendly: false,
        });
      }
    }

    if (failures.length) {
      const reasons = [...new Set(failures)].join("; ");
      throw new Error(`${failures.length}/${productionUrls.length} production pages failed: ${reasons}`);
    }
    if (!events.length) throw new Error("no upcoming performances in season window");

    console.log(`  ✅ Opera San José: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Opera San José: ${err.message}`);
    throw err;
  }
}

async function fetchTheTechEvents() {
  console.log("  ⏳ The Tech Interactive...");
  try {
    const xml = await fetchText("https://thetech.org/feed/");
    const items = parseRssItems(xml);
    const now = new Date();
    const events = items
      .map((item) => {
        const start = parseDate(item.startDate || item.pubDate);
        if (!start || start < now) return null;
        return {
          id: h("thetech", item.link || item.title, item.pubDate),
          title: item.title,
          date: isoDate(start),
          displayDate: displayDate(start),
          time: displayTime(start),
          endTime: null,
          venue: "The Tech Interactive",
          address: "201 S Market St, San Jose",
          city: "san-jose",
          category: inferCategory(item.title, item.description || "", ""),
          cost: "paid",
          description: truncate(stripHtml(item.description || item.content)),
          url: item.link,
          source: "The Tech Interactive",
          kidFriendly: true,
        };
      })
      .filter(Boolean);
    console.log(`  ✅ The Tech Interactive: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  The Tech Interactive: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

async function fetchSanJoseCityEvents() {
  return fetchCivicPlusIcal(
    "City of San Jose",
    "https://www.sanjoseca.gov/common/modules/iCalendar/iCalendar.aspx?feed=calendar",
    "san-jose",
  );
}

// ── BiblioCommons Library Events ──

// BiblioCommons pages are NOT date-ordered — every page returns a mixed slice
// spanning the next ~10 months (verified 2026-08-07: pages 1, 5, 20 and 60 of
// the SJPL feed each ran Aug 2026 → mid-2027). A single unpaginated request
// therefore yields an arbitrary sparse sample, not "the soonest N events":
// SJPL surfaced 9 events in the next 14 days where the full feed holds 344,
// and Palo Alto surfaced 8 where the feed holds 43. Paginate like
// fetchScclEvents does — it's the same API and was already fixed there.
// Cap is a runaway guard, not a budget: the loop below stops as soon as a page
// comes back empty or repeats IDs, so small feeds cost only what they need
// (Palo Alto exhausts at page 13, SCCL at 35). It has to clear the largest
// feed, though — SJPL runs 133 pages / 6,580 events, and because pages aren't
// date-ordered, stopping early drops near-term events at random rather than
// just distant ones.
const BIBLIO_MAX_PAGES = 200;
const BIBLIO_PAGE_SIZE = 50;

function isBiblioEventCancelled(ev) {
  return ev?.definition?.isCancelled === true;
}

// Use these verified deadlines only when the live booking window is unavailable.
const SJPL_REVIEWED_SIGNUP_WINDOWS = new Map([
  // https://sjpl.bibliocommons.com/v2/events/6b199e5149bff129dfdd9d16
  ["6b199e5149bff129dfdd9d16", {
    start: "2027-01-05T00:30:00.000Z", feedCutoff: "2027-01-04T16:30:00.000Z",
    verifiedCutoff: "2027-01-05T00:30:00.000Z",
  }],
  // https://sjpl.bibliocommons.com/v2/events/6b301b1a3c44772f5f58f299
  ["6b301b1a3c44772f5f58f299", {
    start: "2027-01-02T20:30:00.000Z", feedCutoff: "2027-01-02T18:30:00.000Z",
    verifiedCutoff: "2027-01-02T20:30:00.000Z",
  }],
  // Tully's event page resolves registrationWindow.windowEnd to Jan 6 at 00:00 Pacific.
  // https://sjpl.bibliocommons.com/v2/events/6a63cc98f4e5db3d00c40d4f
  ["6a63cc98f4e5db3d00c40d4f", {
    start: "2027-01-07T23:00:00.000Z", feedCutoff: "2027-01-06T18:00:00.000Z",
    verifiedCutoff: "2027-01-06T08:00:00.000Z",
  }],
]);

// Advance-registration state from BiblioCommons' own registrationInfo
// (provider / cap / maxSeats / instructions / registrationClosed). Without
// this, an appointment-only program like Palo Alto's Vintage Media Lab reaches
// the planner looking exactly like a drop-in storytime — which is how the
// Aug 12 2026 newsletter told readers to spend an afternoon at one.
//
// A gated event also gets its published deadline resolved to
// `registrationClosesBy` (an upper bound for mid-series RELATIVE rules — see
// resolveRegistrationClosesBy). A deadline already behind us flips the state
// to `closed` right here, so the feed the 3:50 AM newsletter reads never
// carries "required" for a window that ended before the evening refresh —
// the Sept 1 2026 ukulele defect, where a closed 3-part series ran with a
// "Reserve ahead" tag. An early SJPL cutoff with an unverified waitlist
// is an exception: the feed rule only describes regular signup.
export async function deriveBiblioRegistration(ev, start, end, now, libraryId, options) {
  let registration = registrationFromBiblioCommons(ev);
  let closesBy = requiresAdvanceRegistration(registration)
    ? resolveRegistrationClosesBy(ev, start, end)
    : null;

  if (libraryId === "sjpl" && closesBy && isUnverifiedOrigamiCutoff(ev, start, end, closesBy, registration)) {
    closesBy = null;
  }

  // Educational Park's signup panel closes at the start of bingo, a day
  // after the feed cutoff. Preserve explicit closures and let the verified
  // attendance rule flag the conflicting walk-in instructions.
  // https://sjpl.bibliocommons.com/v2/events/6abc1962035faf0033d92bd8
  if (libraryId === "sjpl" && ev.id === "6abc1962035faf0033d92bd8"
      && registration === REGISTRATION_REQUIRED && start.toISOString() === "2026-12-15T18:30:00.000Z"
      && closesBy?.toISOString() === "2026-12-14T18:30:00.000Z") {
    closesBy = start;
  }

  const info = ev.definition?.registrationInfo;
  const hasEarlyBiblioCutoff = (registration === REGISTRATION_REQUIRED || registration === REGISTRATION_FULL)
    && info?.provider === "BIBLIO_EVENTS" && info.waitlistEnabled === true
    && closesBy && closesBy < start;
  const checkWaitlist = registration === REGISTRATION_CLOSED && needsBiblioWaitlistCheck(ev);
  if (hasEarlyBiblioCutoff || checkWaitlist) {
    // Alviso's robotics workshop has an earlier cutoff in the gateway
    // settings. The library's resolved signup window stays open until the
    // workshop starts, whether a regular seat or the waitlist is available.
    const window = await fetchRegistrationWindow({ libraryId, eventId: ev.id }, options)
      ?? (libraryId === "sjpl" && checkWaitlist ? reviewedSjplWaitlist(ev, start, closesBy) : null);
    const reviewedWindow = libraryId === "sjpl" ? SJPL_REVIEWED_SIGNUP_WINDOWS.get(ev.id) : undefined;
    if (window?.status === "ACTIVE") {
      if (registration === REGISTRATION_CLOSED) registration = REGISTRATION_FULL;
      closesBy = window.closesBy;
    } else if (window?.status === "UPCOMING" && window.closesBy > now) {
      // The instance's resolved window can differ from the template clock
      // even before signup opens. Use it without treating signup as active.
      closesBy = window.closesBy;
    } else if (window?.status === "ENDED") {
      registration = REGISTRATION_CLOSED;
      closesBy = window.closesBy ?? closesBy;
    } else if (hasEarlyBiblioCutoff && reviewedWindow
        && start.toISOString() === reviewedWindow.start
        && closesBy.toISOString() === reviewedWindow.feedCutoff) {
      closesBy = new Date(reviewedWindow.verifiedCutoff);
    } else if (libraryId === "sjpl" && hasEarlyBiblioCutoff && closesBy <= now) {
      // The ordinary signup rule doesn't establish when the waitlist ends.
      // Keep the feed facts, but don't recommend attendance or infer closure.
      return {
        registration,
        registrationClosesBy: closesBy.toISOString(),
        attendanceStatus: "needs-confirmation",
      };
    }
  }
  if (registration !== REGISTRATION_CLOSED && closesBy && closesBy <= now) {
    registration = REGISTRATION_CLOSED;
  }
  return {
    registration,
    registrationClosesBy: closesBy ? closesBy.toISOString() : null,
  };
}

// Venue + address for one BiblioCommons event. The heavy lifting — branch vs.
// non-branch vs. no-location-at-all — lives in lib/biblio-location.mjs, which
// is unit-tested offline against the real feed shapes.
//
// The FOPAL override runs only AFTER the feed has been asked and had no
// location of either kind to give. It was written when Palo Alto attached no
// location entity to that listing at all; the feed now files it under the
// place "Cubberley Community Center" WITH a street address, so consulting the
// feed first is strictly better — pre-empting it would throw the address away.
// It stays purely as a floor for the day that entity disappears again.
//
// No new title-pattern overrides belong here: an event that names a place now
// resolves to it. Extend the feed reading in biblio-location.mjs instead.
function resolveBiblioLocationFields({ libraryId, libraryName, title, event, entities }) {
  const resolved = resolveBiblioLocation({ event, entities, libraryName });
  if (
    resolved.kind === "library-fallback"
    && libraryId === "paloalto"
    && /\bFOPAL Book Sale\b/i.test(title || "")
  ) {
    return { ...resolved, venue: "Cubberley Community Center", kind: "override" };
  }
  return resolved;
}

async function fetchBiblioEvents(libraryId, libraryName, cityMapper, windowOptions) {
  console.log(`  ⏳ ${libraryName} (paginating all branches)...`);
  const results = [];
  const seenIds = new Set();
  const now = new Date();

  try {
    for (let page = 1; page <= BIBLIO_MAX_PAGES; page++) {
      const data = await fetchJson(
        `https://gateway.bibliocommons.com/v2/libraries/${libraryId}/events?limit=${BIBLIO_PAGE_SIZE}&page=${page}`,
      );
      if (data.error) break;

      const entities = data.entities || {};
      const eventList = entities.events ? Object.values(entities.events) : [];
      if (eventList.length === 0) break;

      const freshEvents = eventList.filter((ev) => {
        if (seenIds.has(ev.id)) return false;
        seenIds.add(ev.id);
        return true;
      });
      // A page with nothing new means the feed has wrapped — stop rather than
      // burning the remaining requests against someone else's API.
      if (freshEvents.length === 0) break;

      // The branch/location store is per-page, so events must be mapped with
      // their own page's entities — don't hoist this out of the loop.
      for (const ev of freshEvents) {
        if (isBiblioEventCancelled(ev)) {
          windowOptions?.onCancelledEvent?.(`${libraryId}-${ev.id}`);
          continue;
        }

        const occurrence = biblioEventOccurrence(ev, now);
        if (!occurrence) continue;
        const { start, end } = occurrence;
        const branchId = ev.branchId || ev.definition?.branchLocationId;
        const branchStore = entities.locations || entities.branches;
        const branch = branchId && branchStore ? branchStore[branchId] : null;
        const branchName = branch?.name || "";
        const branchAddr = formatBiblioAddress(branch?.address);
        const locationCode = ev.definition?.branchLocationId || "";
        const city = cityMapper(branchName, branchAddr, locationCode);
        if (!city) continue;

        const title = ev.title || ev.definition?.title || "";
        const desc = ev.description || ev.definition?.description || "";
        const details = libraryEventDetails(ev, entities);
        // BiblioCommons marks online-only library events with definition.isVirtual.
        // Title-pattern fallbacks ("Online …", "Virtual …") miss titles like
        // "Short Story Social" and "Learn English: Online Conversation Group"
        // (where "Online" isn't at the start). Trust the authoritative flag.
        const isVirtual = ev.definition?.isVirtual === true;

        const { registration, registrationClosesBy, attendanceStatus } =
          await deriveBiblioRegistration(ev, start, end, now, libraryId, windowOptions);
        if (attendanceStatus) {
          details.attendanceStatus = attendanceStatus;
          details.attendanceNote = [
            details.attendanceNote,
            SJPL_WAITLIST_WARNING,
          ].filter(Boolean).join(" ");
        }

        const place = resolveBiblioLocationFields({
          libraryId,
          libraryName,
          title,
          event: ev,
          entities,
        });
        const displayVenue = place.venue;

        const listing = {
          id: `${libraryId}-${ev.id}`,
          title,
          ...occurrence.fields,
          venue: displayVenue,
          address: place.address,
          city,
          ...(isVirtual ? { virtual: true } : {}),
          ...(registration !== REGISTRATION_NONE ? { registration } : {}),
          ...(registrationClosesBy ? { registrationClosesBy } : {}),
          // Pass the rendered venue so isIndoorVenue can detect "library" — short
          // branch names like "Cambrian" (no "Library" suffix) used to slip past it.
          category: libraryEventCategory(ev, entities,
            inferCategory(title, stripHtml(desc), ev.type || "", displayVenue, details.sourceAudiences)),
          cost: "free",
          ...details,
          url: ev.registrationUrl || `https://${libraryId}.bibliocommons.com/events/${ev.id}`,
          source: libraryName,
          // Prefix-only boundary on the title+desc regex — match compounds like
          // "Storytime", "Babies", "Grades K-6". Mirrors playwright-scrapers.mjs.
          kidFriendly: (details.sourceAudiences || []).some((a) => {
            const name = typeof a === "string" ? a : a?.name || "";
            return /child|teen|family|baby|toddler/i.test(name);
          }) || /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|puppet show|ages?\s*\d|grades?\s+[K0-9])/i.test(title + " " + stripHtml(desc)),
        };
        // Read the branch's localized activity before display cleanup.
        results.push(Object.assign(listing, calabazasMandarinArtCopy(listing)));
      }
    }

    console.log(`  ✅ ${libraryName}: ${results.length} events`);
    return results;
  } catch (err) {
    console.log(`  ⚠️  ${libraryName}: ${err.message}`);
    // A failed page does not establish an empty or complete calendar. Keep
    // the failure visible so the source policy can retain verified prior rows.
    throw err;
  }
}

async function fetchSjplEvents(options) {
  console.log("  SJPL registration: using the public feed and reviewed signup windows.");
  return fetchBiblioEvents("sjpl", "San Jose Public Library", () => "san-jose", options);
}

// SCCL branch location codes (branchLocationId from BiblioCommons)
const SCCL_LOCATION_MAP = {
  CA: "campbell",
  CU: "cupertino",
  LA: "los-altos",
  WO: "los-altos",   // Woodland branch, Los Altos Hills
  LG: "los-gatos",
  MI: "milpitas",
  SA: "saratoga",
  SC: "santa-clara",
  // MH = Morgan Hill, GI = Gilroy — outside South Bay, omit
};

// SCCL branch display names (used as the `venue` field on the event card so the
// city-specific branch shows in the meta row instead of the generic system name).
// Without this, every SCCL event reads "Santa Clara County Library" and the
// title has to carry the branch (e.g. "ESL Conversation Club at Milpitas
// Library") — we'd rather move the branch info to the venue line.
const SCCL_LOCATION_BRANCH = {
  CA: "Campbell Library",
  CU: "Cupertino Library",
  LA: "Los Altos Library",
  WO: "Woodland Library",
  LG: "Los Gatos Library",
  MI: "Milpitas Library",
  SA: "Saratoga Library",
  SC: "Santa Clara City Library",
};

function scclCityMapper(branch, addr, locationCode) {
  if (locationCode && SCCL_LOCATION_MAP[locationCode]) return SCCL_LOCATION_MAP[locationCode];
  const text = `${branch} ${addr}`.toLowerCase();
  if (text.includes("campbell")) return "campbell";
  if (text.includes("cupertino")) return "cupertino";
  if (text.includes("los altos")) return "los-altos";
  if (text.includes("los gatos")) return "los-gatos";
  if (text.includes("milpitas")) return "milpitas";
  if (text.includes("saratoga")) return "saratoga";
  if (text.includes("santa clara")) return "santa-clara";
  return null;
}

async function fetchScclEvents({ onCancelledEvent } = {}) {
  // SCCL has 2500+ events spread across 50+ pages — paginate to catch all branches (e.g. Campbell)
  console.log("  ⏳ Santa Clara County Library (paginating all branches)...");
  const libraryId = "sccl";
  const libraryName = "Santa Clara County Library";
  const now = new Date();
  const allEvents = [];
  const seenIds = new Set();

  try {
    for (let page = 1; page <= 60; page++) {
      const data = await fetchJson(
        `https://gateway.bibliocommons.com/v2/libraries/${libraryId}/events?limit=50&page=${page}`,
      );
      if (data.error) break;
      const entities = data.entities || {};
      const eventList = Object.values(entities.events || {});
      if (eventList.length === 0) break;
      const locations = entities.locations || entities.branches;

      for (const ev of eventList) {
        if (seenIds.has(ev.id)) continue;
        seenIds.add(ev.id);

        if (isBiblioEventCancelled(ev)) {
          onCancelledEvent?.(`${libraryId}-${ev.id}`);
          continue;
        }

        const locationCode = ev.definition?.branchLocationId || "";
        const city = scclCityMapper("", "", locationCode);
        if (!city) continue; // skip Morgan Hill, Gilroy, etc.

        const occurrence = biblioEventOccurrence(ev, now);
        if (!occurrence) continue;
        const { start, end } = occurrence;
        const title = ev.title || ev.definition?.title || "";
        const desc = ev.description || ev.definition?.description || "";
        const details = libraryEventDetails(ev, entities);
        const branchVenue = SCCL_LOCATION_BRANCH[locationCode] || libraryName;
        // See fetchBiblioEvents: BiblioCommons' definition.isVirtual is the
        // canonical online-only marker. SCCL doesn't typically use it (no
        // hits in current data), but mirror the handling so it stays in sync.
        const isVirtual = ev.definition?.isVirtual === true;

        const { registration, registrationClosesBy } = await deriveBiblioRegistration(ev, start, end, now, libraryId);

        allEvents.push({
          id: `${libraryId}-${ev.id}`,
          title,
          ...occurrence.fields,
          venue: branchVenue,
          address: isVirtual ? "" : formatBiblioAddress(locations?.[locationCode]?.address, { includeRegionAndZip: true }),
          city,
          ...(isVirtual ? { virtual: true } : {}),
          ...(registration !== REGISTRATION_NONE ? { registration } : {}),
          ...(registrationClosesBy ? { registrationClosesBy } : {}),
          category: libraryEventCategory(ev, entities,
            inferCategory(title, stripHtml(desc), ev.type || "", branchVenue, details.sourceAudiences)),
          cost: "free",
          ...details,
          url: ev.registrationUrl || `https://${libraryId}.bibliocommons.com/events/${ev.id}`,
          source: libraryName,
          kidFriendly: (() => {
            const haystack = title + " " + stripHtml(desc);
            // Adult-only override: parent/caregiver workshops, ESL classes,
            // estate planning, etc. trip the family-keyword regex (their
            // descriptions mention "families") but are programmed FOR adults.
            // Title-anchored — descriptions are too noisy.
            if (/\b(parents?|caregivers?|adults?\s+only|seniors?|memoir|estate planning|tax\s+(prep|help)|investing|retirement|widow|grief|alzheimer|dementia|book club for adults|esl)\b/i.test(title)) return false;
            if ((details.sourceAudiences || []).some((a) => {
              const name = typeof a === "string" ? a : a?.name || "";
              return /child|teen|family|baby|toddler/i.test(name);
            })) return true;
            // Prefix-only boundary — match compounds like "Storytime", "Babies",
            // "Grades K-6". Mirrors the canonical regex in playwright-scrapers.mjs.
            return /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|puppet show|ages?\s*\d|grades?\s+[K0-9])/i.test(haystack);
          })(),
        });
      }
    }
    console.log(`  ✅ ${libraryName}: ${allEvents.length} events`);
    return allEvents;
  } catch (err) {
    console.log(`  ⚠️  ${libraryName}: ${err.message}`);
    throw err;
  }
}

// ── Eventbrite geo-search ──
// 25-mile radius around San Jose (37.3382, -121.8863)

async function fetchEventbriteEvents() {
  console.log("  ⏳ Eventbrite...");
  const apiKey = process.env.EVENTBRITE_API_KEY;
  if (!apiKey) { console.log("  ⚠️  Eventbrite: no API key"); return []; }

  try {
    const now = new Date();
    const future = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000); // 60 days out
    const startFloor = now.toISOString().replace(/\.\d{3}Z$/, "Z");
    const endCeil = future.toISOString().replace(/\.\d{3}Z$/, "Z");

    const url = new URL("https://www.eventbriteapi.com/v3/events/search/");
    url.searchParams.set("location.latitude", "37.3382");
    url.searchParams.set("location.longitude", "-121.8863");
    url.searchParams.set("location.within", "25mi");
    url.searchParams.set("start_date.range_start", startFloor);
    url.searchParams.set("start_date.range_end", endCeil);
    url.searchParams.set("expand", "venue,organizer");
    url.searchParams.set("page_size", "200");
    url.searchParams.set("sort_by", "date");

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${apiKey}`, "User-Agent": UA },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();

    const events = (data.events || []).map((e) => {
      const start = parseDate(e.start?.local);
      if (!start) return null;
      const end = e.end?.local ? parseDate(e.end.local) : null;

      const venueName = e.venue?.name || "";
      const address = e.venue?.address?.localized_address_display || "";
      const city = inferCity(venueName, address);
      if (!city) return null;

      const isFree = e.is_free || false;
      const priceStr = e.ticket_availability?.minimum_ticket_price?.display || null;

      return {
        id: `eb-${e.id}`,
        title: stripHtml(e.name?.text || e.name?.html || ""),
        date: isoDate(start),
        displayDate: displayDate(start),
        time: displayTime(start),
        endTime: end && end.getTime() !== start.getTime() ? displayTime(end) : null,
        venue: venueName,
        address,
        city,
        category: inferCategory(e.name?.text || "", stripHtml(e.description?.html || ""), e.category?.name || ""),
        cost: isFree ? "free" : priceStr ? "paid" : "paid",
        costNote: priceStr ? `${priceStr}+` : undefined,
        description: truncate(stripHtml(e.description?.html || e.summary || "")),
        url: e.url,
        source: "Eventbrite",
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test((e.name?.text || "") + (e.description?.html || "")),
      };
    }).filter(Boolean);

    console.log(`  ✅ Eventbrite: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Eventbrite: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── Ticketmaster Discovery API ──
// Covers SAP Center (Sharks), Shoreline, SJ Civic Auditorium, etc.

function ticketmasterItemMinimum(...sourceFields) {
  // Venue-policy copy may be discarded or shortened below. An explicit
  // purchase requirement still belongs in the attendance note. Do not infer
  // it from the venue, or turn a conditional/waived/group offer into a rule.
  const text = sourceFields.join("\n");
  if (/\b(?:no|without)\s+(?:a\s+)?(?:two|2)[ -]item\s+minimum\b|\b(?:two|2)[ -]item\s+minimum[^.!?\n]*\b(?:waived|optional|not\s+required)\b/i.test(text)) return null;
  // A line wrap does not end a condition or historical introduction.
  const sentences = sourceFields.flatMap(field => field.split(/(?<=[.!?])\s+|•/u));
  const required = sentences.some(sentence => /^(?:event\s+info:\s*)?(?:mandatory\s+(?:two|2)[ -]item\s+minimum\s+purchase\s+per\s+person(?:\s+in\s+the\s+showroom)?|there\s+is\s+a\s+(?:two|2)[ -]item\s+minimum\s+purchase\s+requirement\s+in\s+the\s+showroom\s+for\s+all\s+guests)\s*[.!]?$/i.test(sentence.trim()));
  return required ? "Two-item minimum purchase per person." : null;
}

function mapTicketmasterEvent(e) {
  const dateInfo = e.dates?.start;
  const dateStr = dateInfo?.localDate;
  const timeStr = dateInfo?.localTime; // "20:00:00"
  if (!dateStr) return null;

  // Drop cancelled / postponed at the source. Discovery API exposes the
  // booking status as `dates.status.code` ∈ {"onsale", "offsale",
  // "rescheduled", "cancelled", "postponed"}. Postponed events have no real
  // date — keeping them produces "ghost" listings for a date the show isn't
  // happening on.
  const tmStatus = (e.dates?.status?.code || "").toLowerCase();
  if (tmStatus === "cancelled" || tmStatus === "postponed") return null;

  // TicketWeb can prefix the source title with SOLD OUT. Preserve that
  // explicit availability signal for recommendation gates independently of
  // Discovery's on/off-sale code. Offsale alone does not prove sold out,
  // and an artist biography mentioning a past sold-out show is not evidence.
  const soldOut = /^\s*(?:\[\s*|\(\s*)?sold[\s-]+out\b/i.test(e.name || "");

  // Discovery returns a Pacific local wall clock, not an offset-bearing ISO
  // instant. Let the shared parser resolve the actual PST/PDT offset so events
  // after the November fallback do not publish one hour early.
  const start = parseDatePT(`${dateStr}T${timeStr || "00:00:00"}`);
  if (!start) return null;
  const venue = e._embedded?.venues?.[0];
  const venueName = venue?.name || "";
  const city = inferCity(venueName, `${venue?.city?.name || ""} ${venue?.address?.line1 || ""}`);
  if (!city) return null;

  // Ticketmaster omits West on Civic tickets. Use the venue's address only
  // for that incomplete street line, leaving other venues and moves alone.
  // https://www.sanjose.org/theaters/events/max-amini-live-san-jose
  const street = venue?.address?.line1 || "";
  const address = city === "san-jose" && venueName === "San Jose Civic" && street === "135 San Carlos St."
    ? SAN_JOSE_THEATER_ADDRESSES[venueName] : street;

  const priceRange = e.priceRanges?.[0];
  const isTicketWeb = /ticketweb\.com/i.test(e.url || "");
  const rawInfo = (e.info || "").trim();
  const rawNote = (e.pleaseNote || "").trim();
  // The lowest TicketWeb offer can be a standalone upgrade without admission.
  // If the listing says so and names a general-admission price, use that price.
  const generalAdmissionPrice = isTicketWeb && /\bdoes not include a concert ticket\b/i.test(rawInfo)
    ? rawInfo.match(/\bgeneral admission:\s*\$(\d+(?:\.\d{1,2})?)(?![\d,]|\.\d)/i)?.[1]
    : undefined;
  // Discovery sometimes exposes only this venue's two VIP rentals as the
  // "standard" range. Neither the booth nor the room includes admission.
  // https://www.ticketweb.com/event/sparta-public-opinion-the-ritz-tickets/15038543
  const ritzVipOnly = isTicketWeb && venueName === "The Ritz" && city === "san-jose"
    && priceRange?.currency === "USD"
    && ((priceRange.min === 263.35 && priceRange.max === 520.85)
      || (priceRange.min === 263.40 && priceRange.max === 520.90));
  const rangeMinimum = ritzVipOnly ? undefined : priceRange?.min;
  const minPrice = generalAdmissionPrice ? Number(generalAdmissionPrice) : rangeMinimum;
  // The event page exposes this minimum as structured offer data.
  const admissionPrice = Number.isFinite(minPrice) && minPrice > 0
    ? minPrice.toFixed(2).replace(/\.00$/, "")
    : null;
  const generalAdmissionNote = generalAdmissionPrice && admissionPrice
    ? `General admission is $${admissionPrice} before fees.`
    : null;
  // Ticketmaster's TicketWeb passthrough reports San Jose Improv events as
  // $0 even when the venue's canonical event page lists a paid ticket price.
  const isTicketWebImprov = isTicketWeb && /\bimprov\b/i.test(venueName);
  // TicketWeb can report $0–$0 even while a paid show is still on sale
  // (The Ritz, Dec 12, Discovery rZ7HnEZ1Afa7O7). A placeholder alone
  // establishes neither a ticket price nor a sellout.
  const ticketWebZeroOffer = isTicketWeb && minPrice === 0 && priceRange?.max === 0;
  const sourceSaysFree = /(?:^|[.!?]\s+)(?:free\s+(?:admission|entry|event)|admission\s+is\s+free)(?:[.!?]|$)/i.test(rawInfo);
  // A mention of buying tickets can also say "no need to buy a ticket".
  const sourceSaysPaid = /(?:^|[.!?]\s+)ticket prices?\s+(?:are|is)\s+(?:subject to change\b|\$[1-9])/i.test(rawInfo)
    || /(?:^|[.!?]\s+)(?:please )?(?:purchase|buy) (?:a|your|the) ticket(?: at the door| online| for admission)?(?:[.!?]|$)/i.test(rawInfo);
  const cost = ticketWebZeroOffer && (soldOut || !isTicketWebImprov)
    ? sourceSaysFree ? "free" : sourceSaysPaid ? "paid" : null
    : minPrice === 0 && !isTicketWebImprov
    ? "free"
    : minPrice && minPrice < 25
      ? "low"
      : "paid";

  const classifications = Array.isArray(e.classifications) ? e.classifications : [];
  const [classification] = classifications;
  const genre = classification?.genre?.name || "";
  const segment = classification?.segment?.name || "";
  // Dance parties also run under Hip-Hop/Rap and other music genres.
  // Check the seller's segment before "dance" triggers the arts rule.
  const isDanceMusic = (segment === "Music" && /\bdance\s+party\b/i.test(e.name || ""))
    || classifications.some(item =>
      item?.segment?.name === "Music" && item.genre?.name === "Dance/Electronic");
  // Keep music tours in Music even when the venue name contains "Theatre".
  const isMusicTour = segment === "Music" && /\bworld\s+tour\b/i.test(e.name || "");

  // Drop parking-pass listings — Ticketmaster sells these as separate "events"
  // with the same title as the concert (e.g. "BTS World Tour 'Arirang' IN
  // Stanford") but the description is for parking, not the show. They clutter
  // the feed and break city briefings ("BTS plays two nights" while the only
  // entries are parking passes). Detect via Discovery classification or the
  // `info`/`pleaseNote` text that starts with "Event parking".
  const classType = (classification?.type?.name || "").toLowerCase();
  const classSubtype = (classification?.subType?.name || "").toLowerCase();
  if (classType === "parking" || classSubtype === "parking") return null;
  const blurbText = `${e.info || ""} ${e.pleaseNote || ""}`.trim();
  if (/^\s*(event\s+)?parking\b/i.test(blurbText)) return null;

  // Prefer `info` (real event copy). Fall through to `pleaseNote` only if it
  // isn't venue-policy boilerplate — at SAP Center and Tech CU Arena the
  // pleaseNote is bag-policy text that has nothing to do with the show.
  // Admission age gates are facts even when the surrounding venue policy is
  // unsuitable for a description. A venue or legalAgeEnforced boolean
  // alone does not establish an age limit or an ID requirement.
  const minimumAge = `${rawInfo}\n${rawNote}`.match(
    /\b(?:this\s+(?:event|show)\s+is\s+|must\s+be\s+|ages?\s+)(18|21)\s*(?:\+|(?:and|or|&)\s+(?:over|up|older))(?=\s|[.!:;,)]|$)/i,
  )?.[1];
  const ageIdRequirement = /\bAny ticket holder unable to present valid identification(?: indicating that they are at least (18|21) years of age)? will not be admitted\b/i;
  const requiresAgeId = minimumAge && [rawInfo, rawNote].some((field) => {
    const requirement = field.match(ageIdRequirement);
    return requirement && (!requirement[1] || requirement[1] === minimumAge);
  });
  const attendanceNotes = [
    soldOut && "Tickets are sold out according to the ticket seller.",
    minimumAge && `Ages ${minimumAge}+.`,
    requiresAgeId && "Valid ID required.",
    ticketmasterItemMinimum(rawInfo, rawNote),
    generalAdmissionNote,
  ].filter(Boolean);
  let descCandidate = "";
  if (rawInfo && !looksLikeVenuePolicy(rawInfo)) {
    descCandidate = rawInfo;
  } else if (rawNote && !looksLikeVenuePolicy(rawNote)) {
    descCandidate = rawNote;
  }

  return {
    id: `tm-${e.id}`,
    title: normalizeTicketmasterTitle(e.name),
    date: dateStr,
    displayDate: displayDate(start),
    time: timeStr ? displayTime(start) : null,
    endTime: null,
    venue: cleanVenue(venueName),
    address,
    city,
    // Ice Shows is the seller's performance genre. Tech CU Arena's sponsor
    // name must not turn an ice show into a technology lesson.
    category: genre === "Ice Shows" ? "arts"
      : isDanceMusic || isMusicTour ? "music"
      : inferCategory(e.name, genre, segment, venueName),
    cost,
    costNote: generalAdmissionNote ?? (admissionPrice ? `From $${admissionPrice}` : undefined),
    ...(soldOut ? { registration: REGISTRATION_FULL } : {}),
    ...(attendanceNotes.length ? { attendanceNote: attendanceNotes.join(" ") } : {}),
    ...(minimumAge ? { sourceAudiences: [`Adults, ages ${minimumAge}+`] } : {}),
    description: truncate(descCandidate),
    url: fixTicketmasterUrl(e.url, e.name, city, dateStr),
    source: "Ticketmaster",
    kidFriendly: !minimumAge && /\b(kid|child|family|story|youth|teens?\b|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|disney|cirque)/i.test(e.name + " " + genre),
  };
}

// Ticketmaster title-cases ALL-CAPS source strings, leaving artifacts like
// "Everyone'S A Star" and "Presents: THE Rebel Ragers". Fix the obvious ones
// without touching titles that are intentionally mostly-uppercase. Also
// strip Mountain Winery's trailing venue-policy parenthetical ("(Children
// age 3 and older require a ticket)") that gets appended to every concert
// title and pollutes the display, e.g. "Seal (Children age 3 and older
// require a ticket)" → "Seal". The URL slug still includes the policy
// suffix because Ticketmaster builds it from the raw name, which we don't
// touch here.
function normalizeTicketmasterTitle(name) {
  if (!name) return name;
  let working = name;
  // Ticketmaster drops "Wave" from this opponent, turning the NWSL club into
  // the unrelated MLS team San Diego FC. Bay FC's first-party schedule uses
  // the full club name.
  working = working.replace(
    /^Bay FC vs\. San Diego FC$/i,
    "Bay FC vs. San Diego Wave FC",
  );
  // Strip trailing parenthetical ticket-policy boilerplate. Conservative:
  // only matches parens containing "ticket" with an age/children/adult cue,
  // so informative tags like "(Ages 5–10)" or "(Spanish)" are left alone.
  working = working.replace(
    /\s*\((?:children?|kids?|adults?|all ages?|ages?)[^)]*?(?:require|need|must|are required)[^)]*?tickets?[^)]*\)\s*$/i,
    "",
  );
  // Normalize "Group X-" → "Group X -" when Ticketmaster omits the space
  // before the hyphen separating the group label from the matchup, e.g.
  // "World Cup: Match 8 Group B- Qatar vs Switzerland". The rest of the
  // World Cup feed uses " - " consistently, so the missing-space form is a
  // typo at the source. Narrow scope (only after "Group <letter>") so we
  // don't reflow legitimate hyphenated words.
  working = working.replace(/\b(Group\s+[A-Z])-\s+/g, "$1 - ");
  working = working.trim();
  const letters = working.replace(/[^A-Za-z]/g, "");
  if (!letters) return working;
  const lowerRatio = letters.replace(/[^a-z]/g, "").length / letters.length;
  if (lowerRatio < 0.2) return working; // mostly-caps title (BLACKPINK, etc.) — leave alone
  let out = working.replace(/(\w)'S\b/g, (_, p1) => `${p1}'s`);
  out = out.replace(/\b(THE|AND|OF|OR|AN|IN|ON|FOR|TO|WITH)\b/g, (m) => m[0] + m.slice(1).toLowerCase());
  return out;
}

// The TM Discovery API sometimes returns short-form URLs like
// ticketmaster.com/event/<api-id> that 401 publicly.  Working URLs have a
// slug prefix: ticketmaster.com/<slug>/event/<hex-id>.  We reconstruct the
// proper URL from the event name, city, date, and extracted event ID.
// Pattern observed: /{name-slug}-{city-slug}-california-{MM-DD-YYYY}/event/{id}
function fixTicketmasterUrl(url, eventName, city, dateStr) {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (
      u.hostname.endsWith("ticketmaster.com") &&
      /^\/event\/[A-Za-z0-9_-]+$/.test(u.pathname)
    ) {
      const tmId = u.pathname.replace("/event/", "");
      const titleSlug = eventName
        .toLowerCase()
        .replace(/'/g, "")
        .replace(/[.]/g, "")
        .replace(/[^a-z0-9\s-]/g, " ")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
      const citySlug = city || "san-jose";
      // Convert YYYY-MM-DD to MM-DD-YYYY for TM URL format
      const dateParts = (dateStr || "").split("-");
      const dateSlug = dateParts.length === 3
        ? `${dateParts[1]}-${dateParts[2]}-${dateParts[0]}`
        : "";
      const pathSlug = dateSlug
        ? `${titleSlug}-${citySlug}-california-${dateSlug}`
        : titleSlug;
      return `https://www.ticketmaster.com/${pathSlug}/event/${tmId}`;
    }
  } catch { /* keep original */ }
  return url;
}


async function fetchTicketmasterEvents({ now = new Date(), apiKey = process.env.TICKETMASTER_API_KEY, fetchImpl } = {}) {
  console.log("  ⏳ Ticketmaster...");
  if (!apiKey) {
    console.log("  ⚠️  Ticketmaster: no API key");
    if (STRICT_EVENT_REFRESH) throw new Error("Ticketmaster API key is missing");
    return [];
  }

  try {
    const future = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // 90 days out
    const startStr = now.toISOString().replace(/\.\d{3}Z$/, "Z");
    const endStr = future.toISOString().replace(/\.\d{3}Z$/, "Z");

    const fetchOptions = { timeout: 20_000, ...TICKETMASTER_FETCH, fetchImpl };

    const baseParams = {
      apikey: apiKey,
      radius: "25",
      unit: "miles",
      startDateTime: startStr,
      endDateTime: endStr,
      size: "200",
      sort: "date,asc",
    };

    // Fetch from two center points to ensure Shoreline Amphitheatre (Mountain View)
    // and SAP Center (San Jose) are both covered without relying on page depth.
    const centers = [
      "37.3382,-121.8863", // San Jose center
      "37.4266,-122.0804", // Mountain View / Shoreline Amphitheatre
    ];

    const allRaw = [];
    const seenIds = new Set();

    for (const latlong of centers) {
      let page = 0;
      while (true) {
        const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
        for (const [k, v] of Object.entries(baseParams)) url.searchParams.set(k, v);
        url.searchParams.set("latlong", latlong);
        url.searchParams.set("page", String(page));

        const data = await fetchJson(url.toString(), fetchOptions);

        const raw = data?._embedded?.events || [];
        for (const e of raw) {
          if (!seenIds.has(e.id)) {
            seenIds.add(e.id);
            allRaw.push(e);
          }
        }

        const totalPages = data.page?.totalPages ?? 1;
        if (page + 1 >= totalPages || raw.length === 0) break;
        page++;
        // Stay well under Ticketmaster's 5 req/sec ceiling across parallel adapters.
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    const events = allRaw.map(mapTicketmasterEvent).filter(Boolean);

    // The dated 49ers Museum ticket can disappear from the regional query
    // while the exact Discovery record is still on sale with a refund notice.
    const museumId = "G5vYZ_9-BxgKQ";
    const museumStartsAt = "2027-01-31T17:00:00Z";
    if (!seenIds.has(museumId) && startStr <= museumStartsAt && museumStartsAt <= endStr) {
      const url = new URL("https://app.ticketmaster.com/discovery/v2/events/" + museumId + ".json");
      url.searchParams.set("apikey", apiKey);
      try {
        const detail = await fetchJson(url.toString(), { ...fetchOptions, attempts: 1 });
        const museum = detail?.id === museumId && detail.dates?.status?.code === "onsale"
          ? mapTicketmasterEvent(detail) : null;
        if (museum?.date === "2027-01-31" && museum.time === "9:00 AM"
          && applyVerifiedEventFacts(museum).attendanceStatus === "needs-confirmation") {
          events.push(museum);
        }
      } catch (error) {
        console.warn("  ⚠️ Ticketmaster: 49ers Museum detail lookup failed", error.name);
      }
    }

    console.log(`  ✅ Ticketmaster: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Ticketmaster: ${err.message}`);
    throw err;
  }
}

// ── Ticketmaster: Shoreline Amphitheatre (Mountain View) ──
// Targeted fetch for Shoreline — ensures Mountain View concert events always appear
// regardless of the general TM query's source cap.

async function fetchShorelineEvents() {
  console.log("  ⏳ Ticketmaster (Shoreline Amphitheatre)...");
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) { console.log("  ⚠️  Shoreline: no Ticketmaster API key"); return []; }

  try {
    const now = new Date();
    const future = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000); // 180 days out
    const startStr = now.toISOString().replace(/\.\d{3}Z$/, "Z");
    const endStr = future.toISOString().replace(/\.\d{3}Z$/, "Z");

    const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set("keyword", "Shoreline Amphitheatre");
    url.searchParams.set("stateCode", "CA");
    url.searchParams.set("startDateTime", startStr);
    url.searchParams.set("endDateTime", endStr);
    url.searchParams.set("size", "100");
    url.searchParams.set("sort", "date,asc");

    const data = await fetchJson(url.toString(), {
      timeout: 15_000,
      ...TICKETMASTER_FETCH,
    });

    const rawEvents = data?._embedded?.events || [];
    const events = rawEvents
      .map(mapTicketmasterEvent)
      .filter((e) => e && e.city === "mountain-view")
      .map((e) => ({ ...e, source: "Shoreline Amphitheatre" }));

    console.log(`  ✅ Shoreline: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Shoreline: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── NHL: San Jose Sharks ──

// ── Santa Cruz Picks (hardcoded) ──
// Curated Santa Cruz venues Stephen explicitly voted in (2026-04-15).
// We do NOT cover Santa Cruz broadly — only specific picks. Dated events only;
// Mystery Spot and Henry Cowell Redwoods are always-open destinations, not
// event venues, so they're not represented here (would need POI treatment).
//
// Update cadence: refresh seasonally. The Boardwalk's 2026 summer schedule
// ended Aug 7; Roaring Camp has themed rides around holidays; SC Shakespeare
// runs a summer rep season Jun–Aug plus Monday Night Revels in spring.

// Roaring Camp's Holiday Lights Train, December 2026. The railroad's own page
// gives the dates (December 5-6 and 12-23), both departures, the price and the
// boarding spot. https://roaringcamp.com/holiday-lights
//
// Its forest-train Holiday Tree Walk (December 5-6, 12-13, 19-23) is left out
// on purpose. Neither its event page nor the steam-train page gives a
// departure time. They link to FareHarbor's booking calendar, and
// fareharbor.com/robots.txt disallows /embeds/book/ for every user agent. An
// event that lasts one day needs a verified clock, so add the Tree Walk only
// once Roaring Camp publishes its times somewhere we can read.
const ROARING_CAMP_HOLIDAY_LIGHTS_DATES = [
  "2026-12-05", "2026-12-06",
  "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17",
  "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23",
];

const ROARING_CAMP_HOLIDAY_LIGHTS_TRAINS = ROARING_CAMP_HOLIDAY_LIGHTS_DATES.map((date) => ({
  title: "Santa Cruz Holiday Lights Train",
  date,
  time: "5:00 PM",
  venue: "Santa Cruz Beach Boardwalk",
  address: "400 Beach St, Santa Cruz, CA 95060",
  url: "https://roaringcamp.com/holiday-lights",
  source: "Roaring Camp Railroads",
  category: "family",
  costNote: "$58.25 adults, $38.11 children in standard cars; first class costs more. Children under 2 ride free.",
  attendanceNote: "Pick up tickets at the Party Room, to the left of the Boardwalk's main entrance past the Bumper Cars.",
  description: "Vintage train cars strung with thousands of lights roll from the Santa Cruz Beach Boardwalk through city streets on a 60-minute round trip. Steve Bennett leads a holiday sing-along, and Santa and his elves visit while riders sip hot cider. Trains leave at 5:00 and 6:30 PM from in front of the Boardwalk's Merry-Go-Round, and each ticket includes a $10 Boardwalk card. The cars are unheated and trains run rain or shine, so bring a jacket.",
  checkedAt: "2026-12-01T23:34:13Z",
}));

function fetchSantaCruzPicks({ fromDate = todayPT() } = {}) {
  console.log("  ⏳ Santa Cruz picks (hardcoded)...");
  const raw = [
    // ── Santa Cruz Beach Boardwalk — Free Friday Night Bands 2026 ──
    ...BOARDWALK_2026_EVENTS,

    // ── Roaring Camp Railroads — themed seasonal train rides ──
    // Keep only rides verified on Roaring Camp's own pages. The spring and
    // summer 2026 rows that used to sit here have all passed.
    ...ROARING_CAMP_HOLIDAY_LIGHTS_TRAINS,

    // ── Santa Cruz Shakespeare — 2026 summer season ──
    // Summer rep runs in the Grove at DeLaveaga Park (Jun–Aug). Specific plays
    // + show dates update when SCS publishes the 2026 schedule — swap titles
    // in here. Monday Night Revels dates are NOT hardcoded because the SCS
    // 2026 Revels schedule isn't posted yet; guessing dates leads to bad
    // downstream plans (e.g. a "Monday Night" event appearing on a Wednesday).
    {
      title: "Santa Cruz Shakespeare 2026 Summer Season Opens",
      date: "2026-06-22",
      time: "7:30 PM",
      venue: "The Grove at DeLaveaga Park",
      address: "501 Upper Park Rd, Santa Cruz, CA 95065",
      url: "https://santacruzshakespeare.org",
      image: "https://santacruzshakespeare.org/wp-content/uploads/2026/03/home-2026-post-300x300.png",
      description: "Opening night of Santa Cruz Shakespeare's outdoor summer rep season at the Grove at DeLaveaga Park. Season runs through late August.",
    },
  ];
  const events = raw
    .filter((e) => e.date >= fromDate)
    .map((e) => {
      const d = new Date(`${e.date}T12:00:00-07:00`);
      return {
        id: h("sc-picks", e.date, e.title, e.venue),
        title: e.title,
        date: e.date,
        displayDate: displayDate(d),
        time: e.time,
        endTime: e.endTime ?? null,
        venue: e.venue,
        address: e.address,
        city: "santa-cruz",
        category: e.category ?? "arts",
        cost: e.cost ?? "paid",
        ...(e.costNote ? { costNote: e.costNote } : {}),
        ...(e.attendanceNote ? { attendanceNote: e.attendanceNote } : {}),
        description: e.description ?? "",
        url: e.url,
        source: e.source ?? "Santa Cruz Picks",
        ...(e.image ? { image: e.image } : {}),
        ...(e.checkedAt ? {
          occurrenceEvidence: {
            kind: "first-party-occurrence-page",
            date: e.date,
            time: e.time,
            sourceUrl: e.url,
            checkedAt: e.checkedAt,
          },
        } : {}),
        kidFriendly: e.kidFriendly ?? true,
      };
    });
  console.log(`  ✅ Santa Cruz Picks: ${events.length} events`);
  return events;
}

// ── G League: Santa Cruz Warriors ──
// Affiliate of Golden State Warriors. Plays at Kaiser Permanente Arena in
// downtown Santa Cruz. The league also designates the Warriors as the
// home team for games outside the area, including the Winter Showcase.

/**
 * Season label for the G League's schedule endpoint. Their season spans two
 * calendar years and tips off in November, so before then the current label
 * still points at the season that just ended.
 */
function gLeagueSeasons(now = new Date()) {
  const year = Number(isoDate(now).slice(0, 4));
  const month = Number(isoDate(now).slice(5, 7));
  const startYear = month >= 8 ? year : year - 1;
  // Try the upcoming season first; in the offseason it is published as an empty
  // shell, so fall back to the one that is still live.
  return [`${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`,
          `${startYear - 1}-${String(startYear % 100).padStart(2, "0")}`];
}

async function fetchSantaCruzWarriorsSchedule() {
  console.log("  ⏳ SC Warriors (G League schedule)...");
  try {
    // ESPN's site.api host started returning 403 for every path in Aug 2026
    // (robots.txt included), so this reads the league's own published schedule
    // instead. stats.gleague.nba.com/robots.txt carries no Disallow rules.
    let games = [];
    for (const season of gLeagueSeasons()) {
      const res = await fetch(
        `https://stats.gleague.nba.com/stats/scheduleleaguev2?LeagueID=20&Season=${season}`,
        {
          headers: { "User-Agent": UA, Referer: "https://stats.gleague.nba.com/", Accept: "application/json" },
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data?.leagueSchedule?.gameDates)) {
        throw new Error("G League schedule response has no gameDates array");
      }
      games = (data?.leagueSchedule?.gameDates || []).flatMap((d) => d.games || []);
      if (games.length) break;
    }

    const today = todayPT();
    const events = games.map((g) => {
      const homeName = `${g.homeTeam?.teamCity || ""} ${g.homeTeam?.teamName || ""}`.trim();
      if (!/santa cruz/i.test(homeName)) return null;
      // Both Orlando (2022600012) and San Francisco (2022600393) have
      // isNeutral=false. Require the actual arena before using its address.
      if (g.arenaName?.trim() !== "Kaiser Permanente Arena"
          || (g.arenaCity && g.arenaCity.trim() !== "Santa Cruz")
          || (g.arenaState && g.arenaState.trim() !== "CA")) return null;
      // gameDateTimeEst is the authoritative kickoff; gameDateTimeUTC when present.
      const start = new Date(g.gameDateTimeUTC || g.gameDateTimeEst || g.gameDateEst);
      const dateStr = isoDate(start);
      if (!dateStr || dateStr < today) return null;
      const opponent = `${g.awayTeam?.teamCity || ""} ${g.awayTeam?.teamName || ""}`.trim() || "Opponent";
      return {
        id: h("sc-warriors", String(g.gameId)),
        title: `Santa Cruz Warriors vs. ${opponent}`,
        date: dateStr,
        displayDate: displayDate(start),
        time: displayTime(start),
        // The league publishes tipoff, not a guaranteed final-buzzer time.
        endTime: null,
        venue: "Kaiser Permanente Arena",
        address: "140 Front St, Santa Cruz, CA 95060",
        city: "santa-cruz",
        category: "sports",
        cost: "paid",
        // A league schedule supplies no ticket-price evidence.
        description: `Santa Cruz Warriors home game vs. ${opponent} at Kaiser Permanente Arena.`,
        url: "https://santacruz.gleague.nba.com/schedule/",
        source: "G League",
        kidFriendly: true,
      };
    }).filter(Boolean);
    console.log(`  ✅ SC Warriors: ${events.length} home games`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SC Warriors: ${err.message}`);
    // An unavailable schedule must reach the existing retention policy in
    // non-strict runs too; only a successful empty season replaces old games.
    throw err;
  }
}

// Both leagues give a local game date separately. A missing, date-only or
// conflicting timestamp does not establish a start on that Pacific day.
function leagueStartTime(timestamp, date) {
  if (typeof timestamp !== "string" || !/T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/i.test(timestamp)) return null;
  const start = parseDate(timestamp);
  return start && isoDate(start) === date ? displayTime(start) : null;
}

async function fetchSharksSchedule() {
  console.log("  ⏳ Sharks (NHL API)...");
  try {
    const res = await fetch("https://api-web.nhle.com/v1/club-schedule-season/SJS/now", {
      headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    const today = todayPT();
    const events = (data.games || [])
      .filter((g) => g.gameType === 2) // regular season only
      .map((g) => {
        const dateStr = g.gameDate; // YYYY-MM-DD in local time
        if (!dateStr || dateStr < today) return null;
        const isHome = g.homeTeam?.abbrev === "SJS";
        if (!isHome) return null; // away games excluded
        const opponent = g.awayTeam?.commonName?.default || g.awayTeam?.abbrev || "Opponent";
        return {
          id: h("sharks", String(g.id)),
          title: `Sharks vs. ${opponent}`,
          date: dateStr,
          displayDate: displayDate(parseDatePT(dateStr)),
          time: leagueStartTime(g.startTimeUTC, dateStr),
          // The schedule has no published finish; overtime also varies by game.
          endTime: null,
          venue: "SAP Center",
          address: "525 W Santa Clara St, San Jose",
          city: "san-jose",
          category: "sports",
          cost: "paid",
          // A league schedule supplies no ticket-price evidence.
          description: `San Jose Sharks home game vs. ${opponent} at SAP Center.`,
          url: `https://www.nhl.com/sharks/schedule`,
          source: "NHL",
          kidFriendly: true,
        };
      }).filter(Boolean);
    console.log(`  ✅ Sharks: ${events.length} home games`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Sharks: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── MLS: San Jose Earthquakes ──

async function fetchEarthquakesSchedule() {
  console.log("  ⏳ Earthquakes (ESPN scoreboard)...");
  try {
    const season = new Date().getFullYear();
    const endYear = season + 1;
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/usa.1/scoreboard?dates=${season}0101-${endYear}0101&limit=300`,
      { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) },
    );
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    const today = todayPT();
    const events = (data.events || []).map((e) => {
      const comp = e.competitions?.[0];
      if (!comp) return null;
      const start = new Date(e.date);
      const dateStr = isoDate(start);
      if (!dateStr || dateStr < today) return null;
      const homeTeam = comp.competitors?.find((c) => c.homeAway === "home");
      if (!homeTeam?.team?.displayName?.toLowerCase().includes("san jose")) return null;
      const awayTeam = comp.competitors?.find((c) => c.homeAway === "away");
      const opponent = awayTeam?.team?.displayName || "Opponent";
      return {
        id: h("earthquakes", String(e.id)),
        title: `San Jose Earthquakes vs. ${opponent}`,
        date: dateStr,
        displayDate: displayDate(start),
        time: displayTime(start),
        endTime: null,
        venue: "PayPal Park",
        address: "1123 Coleman Ave, San Jose",
        city: "san-jose",
        category: "sports",
        cost: "paid",
        // A scoreboard supplies no ticket-price evidence.
        description: `San Jose Earthquakes home game vs. ${opponent} at PayPal Park.`,
        url: "https://www.sjearthquakes.com/schedule",
        source: "MLS",
        kidFriendly: true,
      };
    }).filter(Boolean);
    console.log(`  ✅ Earthquakes: ${events.length} home games`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Earthquakes: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── MiLB: San Jose Giants ──

// Last day of the window the schedule request covers each year (see below).
const SJ_GIANTS_SEASON_END_MMDD = "10-05";

// Visiting clubs on the Giants' 2027 schedule. Ontario replaced Modesto in
// 2026. Checking the old city list silently discarded the June 22–27 series.
// https://img.mlbstatic.com/milb-images/image/upload/milb/w38wsaunqfxqiimvxb4t.pdf
// https://www.milb.com/san-jose/news/series-preview-ontario-tower-buzzers-san-jose-giants
const CAL_LEAGUE_VISITORS = new Map([
  ["Fresno Grizzlies", 259],
  ["Inland Empire 66ers", 401],
  ["Lake Elsinore Storm", 103],
  ["Ontario Tower Buzzers", 6482],
  ["Rancho Cucamonga Quakes", 526],
  ["Stockton Ports", 524],
  ["Visalia Rawhide", 516],
]);

async function fetchSJGiantsSchedule({ today = todayPT() } = {}) {
  console.log("  ⏳ SJ Giants (MiLB Stats API)...");
  try {
    const season = today.slice(0, 4);
    const seasonEnd = `${season}-${SJ_GIANTS_SEASON_END_MMDD}`;
    // Offseason (2026-10-07): from Oct 6 to Dec 31, startDate=today lands after
    // endDate=Oct 5 and StatsAPI answers HTTP 400, which reported the source as
    // down on every refresh and tripped the degraded-refresh alert. There are
    // no home games left to find, so skip the request and report healthy-empty.
    // On Jan 1 the season rolls over and the window covers the coming year.
    if (today > seasonEnd) {
      console.log(`  ✅ SJ Giants: offseason (window closed ${seasonEnd}), 0 home games`);
      return [];
    }
    // `gameType=R` hid the postseason, which is the best baseball of the year at
    // Excite Ballpark. Postseason uses F/D/L/W on StatsAPI; the window runs to
    // Oct 5 so a championship round stays visible instead of falling off a Sep
    // 30 cliff. In 2026 the league awarded Sep 10 and Sep 11 as home Division
    // Series dates, then dropped Sep 11 once Stockton was eliminated in two —
    // a startDate of todayPT() ages unplayed slots out automatically; skip
    // Final/Cancelled/Postponed rows so a same-day refresh never republishes
    // a game that already finished. F/D/L/W are the StatsAPI
    // postseason codes; the window runs to Oct 5 so a run through the
    // championship round stays visible instead of falling off a Sep 30 cliff.
    const res = await fetch(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=14&teamId=476&startDate=${today}&endDate=${seasonEnd}&gameType=R,F,D,L,W`,
      { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) },
    );
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    const events = [];
    for (const dateRec of data.dates || []) {
      for (const game of dateRec.games || []) {
        const homeTeam = game.teams?.home?.team?.name || "";
        if (!homeTeam.toLowerCase().includes("san jose")) continue; // home games only
        const abstractState = game.status?.abstractGameState || "";
        const codedState = game.status?.codedGameState || "";
        const detailedState = game.status?.detailedState || "";
        if (abstractState === "Final" || codedState === "F") continue;
        if (/\bcancel/i.test(detailedState) || /\bpostpon/i.test(detailedState)) continue;
        const away = game.teams?.away?.team;
        const awayName = (away?.name || "").trim();
        const isPostseason = game.gameType !== "R";
        // Until the bracket resolves, StatsAPI fills the other side with the
        // placeholder franchise "To Be Determined" (id 41). That name matches no
        // California League market, so the guard below would drop a real home
        // playoff date the same way it drops a Copa promo identity. Postseason
        // games keep their slot with no opponent named; regular-season games
        // with a placeholder opponent are bad data and still go.
        const opponentIsUndecided = /^to be determined$/i.test(awayName);
        let awayTeam = null;
        if (opponentIsUndecided) {
          if (!isPostseason) continue;
        } else {
          // Prefer the canonical fields on theme nights. The normal schedule
          // returns only id, name and link. Check the club in either shape.
          awayTeam = away?.locationName && away.teamName
            ? `${away.locationName} ${away.teamName}`
            : awayName;
          const clubId = CAL_LEAGUE_VISITORS.get(awayTeam);
          if (!clubId || (away?.id != null && Number(away.id) !== clubId)) continue;
        }
        // "CAL Division Series" is how the API writes it; spell the league out
        // rather than making a reader decode the abbreviation.
        const seriesLabel = (game.seriesDescription || "").replace(/^CAL\b/, "California League").trim();
        const gameDate = dateRec.date;
        // A postseason slot the league hasn't scheduled yet carries a filler
        // timestamp (the Sep 8 road game reads 3:33 a.m. PT) flagged by
        // startTimeTBD. Publishing that is a fabricated clock time — leave the
        // time off the card until the league sets one.
        const timeIsUndecided = game.status?.startTimeTBD === true;
        const opponentPhrase = awayTeam ? ` vs. ${awayTeam}` : "";
        events.push({
          id: h("sjgiants", String(game.gamePk)),
          title: isPostseason && seriesLabel
            ? `San Jose Giants${opponentPhrase} — ${seriesLabel}`
            : `San Jose Giants vs. ${awayTeam}`,
          date: gameDate,
          displayDate: displayDate(parseDatePT(gameDate)),
          time: timeIsUndecided ? null : leagueStartTime(game.gameDate, gameDate),
          endTime: null,
          venue: "Excite Ballpark",
          address: "588 E Alma Ave, San Jose",
          city: "san-jose",
          category: "sports",
          cost: "paid",
          // The schedule supplies neither a gate price nor a final out time.
          costNote: null,
          description: isPostseason
            ? `San Jose Giants home playoff game at Excite Ballpark${seriesLabel ? ` — ${seriesLabel}` : ""}.${awayTeam ? ` Opponent: ${awayTeam}.` : " The opponent is set when the bracket fills in."}`
            : `San Jose Giants home game vs. ${awayTeam} at Excite Ballpark.`,
          url: "https://www.milb.com/san-jose",
          source: "MiLB",
          kidFriendly: true,
          image: "https://upload.wikimedia.org/wikipedia/commons/4/40/SanJoseGiantsCap.png",
        });
      }
    }
    console.log(`  ✅ SJ Giants: ${events.length} home games`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SJ Giants: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── NWSL: Bay FC ──

async function fetchBayFCSchedule() {
  console.log("  ⏳ Bay FC (ESPN scoreboard)...");
  try {
    const season = new Date().getFullYear();
    const endYear = season + 1;
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/usa.nwsl/scoreboard?dates=${season}0101-${endYear}0101&limit=300`,
      { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) },
    );
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    const today = todayPT();
    const events = (data.events || []).map((e) => {
      const comp = e.competitions?.[0];
      if (!comp) return null;
      const start = new Date(e.date);
      const dateStr = isoDate(start);
      if (!dateStr || dateStr < today) return null;
      const homeTeam = comp.competitors?.find((c) => c.homeAway === "home");
      if (!homeTeam?.team?.displayName?.toLowerCase().includes("bay")) return null;
      const awayTeam = comp.competitors?.find((c) => c.homeAway === "away");
      const opponent = awayTeam?.team?.displayName || "Opponent";
      return {
        id: h("bayfc", String(e.id)),
        title: `Bay FC vs. ${opponent}`,
        date: dateStr,
        displayDate: displayDate(start),
        time: displayTime(start),
        endTime: null,
        venue: "PayPal Park",
        address: "1123 Coleman Ave, San Jose",
        city: "san-jose",
        category: "sports",
        cost: "paid",
        // A scoreboard supplies no ticket-price evidence.
        description: `Bay FC home game vs. ${opponent} at PayPal Park.`,
        url: `https://www.bayfc.com/schedule`,
        source: "NWSL",
        kidFriendly: true,
      };
    }).filter(Boolean);
    console.log(`  ✅ Bay FC: ${events.length} home games`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Bay FC: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── City-specific BiblioCommons libraries ──
// Mountain View, Sunnyvale, and Palo Alto each have independent city library systems
// (not part of SCCL) that are likely on the BiblioCommons platform.

async function fetchMvplEvents() {
  // Mountain View Public Library uses LibCal, not BiblioCommons.
  // The "librarypoint" site is Central Rappahannock Regional Library in Virginia
  // — NOT Mountain View. Previous mapping was wrong. Its LibCal collection
  // was also retired on 2026-10-24 after robots review; keep this a no-op.
  return [];
}

async function fetchSunnyvaleLibraryEvents() {
  // Sunnyvale library site ID is correct ("sunnyvale") but their BiblioCommons
  // instance has the Events feature disabled (returns 403). Will return [].
  //
  // Sunnyvale is the county's second-largest city and our thinnest coverage, so
  // the other doors get retried often. Checked again 2026-09-08, all still shut:
  // sunnyvale.libcal.com is a real Sunnyvale LibCal but licenses only
  // /appointments and /spaces — no events module, so /calendar 404s and the list
  // endpoint reports 0 results. sunnyvale.bibliocommons.com/events 404s, and
  // library.sunnyvale.ca.gov answers 403 to curl and to a real headless browser
  // alike. There is no automatable Sunnyvale library feed today.
  //
  // The city's own calendar is shut the same way, and it is a deliberate block,
  // not a misconfiguration: www.sunnyvale.ca.gov returns an edge "Access Denied"
  // page for the iCalendar feed, for /calendar/month, and — the tell — for
  // /robots.txt itself. A site that will not serve its own robots.txt is opting
  // out of automated access entirely, so this is left alone rather than worked
  // around. Sunnyvale's 24 events over the next two weeks come from Meetup, the
  // City Newsletter intake, and our own listings; closing the gap needs either a
  // published feed or a human-scale arrangement with the city, not a scraper.
  // Sunnyvale Community Players (VBO collection retired 2026-10-24)
  // is the one first-party Sunnyvale calendar that is open and structured.
  return fetchBiblioEvents("sunnyvale", "Sunnyvale Public Library", () => "sunnyvale");
}

async function fetchPaloAltoLibraryEvents(options) {
  return fetchBiblioEvents("paloalto", "Palo Alto City Library", () => "palo-alto", options);
}

// NOTE: LibCal (Springshare) API v1/v2 still require OAuth tokens. The calendar
// page's own list endpoint does not, and returns the same public listing as
// JSON, but Mountain View and Los Gatos collection is retired after the
// 2026-10-24 robots review. Retain only offline parser fixtures. Milpitas has no LibCal
// instance (milpitas.libcal.com 404s); its branch programming comes from SCCL
// BiblioCommons. Don't add a second LibCal path here — it would double-count.

// ── Happy Hollow Park & Zoo ──

async function fetchHappyHollowEvents({ wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  console.log("  ⏳ Happy Hollow Park & Zoo...");
  try {
    // The old /events/feed/ endpoint is an empty RSS channel. Happy Hollow's
    // actual first-party dates live on its current program and benefit pages.
    const seniorUrl = "https://happyhollow.org/seniorsafari/";
    const hoorayUrl = "https://happyhollow.org/hh-foundation/hooray/";
    // The park's robots.txt requests a ten-second delay between requests.
    const crawlDelayMs = 10_000;
    const requestOptions = { baseDelayMs: crawlDelayMs, sleep: wait };
    const seniorHtml = await fetchText(seniorUrl, requestOptions);
    await wait(crawlDelayMs);
    const hoorayHtml = await fetchText(hoorayUrl, requestOptions);
    const schedule = parseHappyHollowSchedules({ seniorHtml, hoorayHtml });
    if (schedule.length === 0) throw new Error("official program pages returned no dated events");
    const today = todayPT();
    const events = schedule
      .filter((entry) => entry.date >= today)
      .map((entry) => {
        const senior = entry.kind === "senior-safari";
        const url = senior ? seniorUrl : hoorayUrl;
        return {
          id: h("happyhollow", entry.kind, entry.date),
          title: entry.title,
          date: entry.date,
          displayDate: displayDate(parseDatePT(`${entry.date}T12:00:00`)),
          time: entry.time,
          endTime: entry.endTime,
          venue: "Happy Hollow Park & Zoo",
          address: "748 Story Rd, San Jose, CA 95112",
          city: "san-jose",
          category: "community",
          cost: senior ? "free" : "paid",
          description: senior
            ? "Adults 50 and over get early park entry, animal meet-and-greets, zookeeper chats, and activities."
            : "Happy Hollow Foundation's annual 21+ benefit supports animal care, conservation, access, and park improvements.",
          url,
          source: "Happy Hollow Park & Zoo",
          kidFriendly: false,
        };
      });
    console.log(`  ✅ Happy Hollow: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Happy Hollow Park & Zoo: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── MACLA (Movimiento de Arte y Cultura Latino Americana) ──
// San Jose arts center — uses MEC WordPress plugin with mec:startDate in RSS

const MACLA_THREADS_OF_IDENTITY = {
  url: "https://maclaarte.org/events/threadsofidentity2026/",
  startDate: "2026-12-04",
  endDate: "2027-03-06",
  dates: /^December 4, 2026\s*[–—-]\s*March 6, 2027\b/i,
  withdrawn: /\b(?:cancell?ed|postponed|closed early|rescheduled)\b/i,
};

async function confirmMaclaExhibition(options) {
  const exhibit = MACLA_THREADS_OF_IDENTITY;
  const response = await fetchWithRetry(exhibit.url, { ...options, headers: { "User-Agent": UA } });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error("MACLA exhibition HTTP " + response.status);
  const page = assertOfficialSourceResponse(await response.text(), "MACLA exhibition");
  // The page's single-day calendar widget is not the exhibition window.
  const title = stripHtml(page.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const description = page.match(/<div\b[^>]*class="mec-single-event-description\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const content = stripHtml(description?.[1]);
  if (title !== "Threads of Identity" || !exhibit.dates.test(content)
      || !/>\s*MACLA Gallery\s*<\//i.test(page) || exhibit.withdrawn.test(stripHtml(page))) return null;
  return { title, link: exhibit.url, content };
}

async function fetchMaclaEvents({ forSnapshot = false, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  console.log("  ⏳ MACLA...");
  try {
    const crawlDelayMs = 10_000; // https://maclaarte.org/robots.txt
    const options = { baseDelayMs: crawlDelayMs, sleep: wait };
    const xml = assertOfficialSourceResponse(await fetchText("https://maclaarte.org/events/feed/", options), "MACLA");
    if (!/<rss\b[^>]*>[\s\S]*<channel\b[^>]*>[\s\S]*<\/channel>\s*<\/rss>/i.test(xml)) {
      throw new Error("MACLA calendar response has no complete RSS channel");
    }
    const items = parseRssItems(xml);
    const now = new Date();
    const today = isoDate(now);
    const exhibit = MACLA_THREADS_OF_IDENTITY;
    // The Dec 16 refresh returned no events mid-exhibition. Recheck the
    // gallery's own page only during this run and only on an empty feed.
    if (!items.length && today >= exhibit.startDate && today <= exhibit.endDate) {
      await wait(crawlDelayMs);
      const confirmed = await confirmMaclaExhibition(options);
      if (confirmed) items.push(confirmed);
    }
    let listedThreads = false;
    const events = items
      .map((item) => {
        // mec:startDate / mec:endDate are date-only calendar dates ("2026-09-04").
        // parseDate hands those to `new Date()`, which reads them as midnight
        // UTC — the prior Pacific afternoon — so every MACLA listing rendered a
        // day early: the Diana Gameros concert MACLA dates Friday Oct 23 was
        // published here as Oct 22. parseDatePT anchors calendar dates at
        // Pacific midnight, which is exactly what it exists for.
        const description = stripHtml(item.description || item.content || "");
        // RSS excerpts can cut off the ticket tiers; use the complete item
        // body already in this feed. Gallery admission does not establish a
        // concert's price. Unknown admission stays null, never assumed free.
        const fullText = stripHtml(item.content || item.description || "");
        // MEC repeats the same exhibition on consecutive days, including
        // Monday and Tuesday when the gallery is closed. The exhibition body
        // gives the run and MACLA's gallery hours govern visiting.
        if (item.link === exhibit.url && exhibit.withdrawn.test([item.title, description, fullText].join(" "))) return null;
        if (item.link === exhibit.url && exhibit.dates.test(fullText)) {
          const { startDate, endDate } = exhibit;
          if (listedThreads || today > endDate) return null;
          listedThreads = true;
          const date = today < startDate ? startDate : today;
          return {
            id: h("macla", item.link, startDate),
            title: item.title,
            date,
            displayDate: displayDate(parseDatePT(date)),
            startDate,
            endDate,
            time: null,
            endTime: null,
            ongoing: true,
            venue: "MACLA Gallery",
            address: "510 S 1st St, San Jose, CA 95113",
            city: "san-jose",
            category: "arts",
            cost: "free",
            description: "A group exhibition of textile works by five California artists exploring history, migration and activism.",
            url: item.link,
            source: "MACLA",
            kidFriendly: false,
          };
        }
        const generalAdmission = fullText.match(/\$(\d+(?:\.\d{1,2})?)\s+General Admission\b/i);
        const admissionPrice = generalAdmission ? Number(generalAdmission[1]) : null;
        const cost = admissionPrice !== null
          ? (admissionPrice === 0 ? "free" : admissionPrice < 15 ? "low" : "paid")
          : (/\b(?:free admission|admission is free)\s*(?=[.!]|$)/i.test(fullText) ? "free" : null);
        // MEC's clock can be doors. A labeled show clock in the same source
        // body is the performance start, without an extra detail-page fetch.
        const showTime = fullText.match(/\bshow\s*:\s*((?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*[ap]m)\b/i)?.[1];
        // Prefer mec:startHour ("7:30 pm") over mec:startTime ("19:30:00").
        const startTime = showTime ? formatHourClock(showTime) : item.mecStartHour
          ? formatHourClock(item.mecStartHour)
          : (item.mecStartTime ? displayTime(parseDatePT(`${item.mecStartDate}T${item.mecStartTime}`)) : null);
        const endTime = item.mecEndHour
          ? formatHourClock(item.mecEndHour)
          : ((item.mecEndTime && item.mecEndDate) ? displayTime(parseDatePT(`${item.mecEndDate}T${item.mecEndTime}`)) : null);
        // resolveRunWindow compares instants. A date-only midnight would drop
        // tonight's concert on its morning and an exhibit on its closing day.
        // Use each source clock, including the labeled show time, before that
        // comparison; parseDatePT resolves the offset for each calendar date.
        const start = pacificClockInstant(item.mecStartDate, startTime)
          || parseDatePT(item.mecStartDate) || parseDate(item.startDate || item.pubDate);
        const end = pacificClockInstant(item.mecEndDate, endTime)
          || (item.mecEndDate ? parseDatePT(item.mecEndDate) : null);
        // MACLA's gallery shows run for months. Keep them while they're open.
        const details = { title: item.title, description, venue: "MACLA" };
        const run = resolveRunWindow(start, end, now, details);
        if (!run) return null;
        return {
          id: h("macla", item.link || item.title, item.mecStartDate || item.pubDate),
          // A later publisher needs the exact clocks even when today's
          // display row already has its exhibition hours removed.
          ...(forSnapshot ? { snapshotWindow: {
            start: start.toISOString(),
            exhibitEnd: exhibitionEnd(start, end, details)?.toISOString() ?? null,
          } } : {}),
          title: item.title,
          date: isoDate(run.date),
          displayDate: displayDate(run.date),
          time: run.ongoing ? null : startTime,
          endTime: run.ongoing ? null : endTime,
          ...(run.ongoing ? { ongoing: true } : {}),
          venue: "MACLA",
          address: "510 S 1st St, San Jose, CA 95113",
          city: "san-jose",
          category: inferCategory(item.title, item.description || "", ""),
          cost,
          ...(generalAdmission ? { costNote: `General admission $${generalAdmission[1]}.` } : {}),
          description: truncate(stripHtml(item.description || item.content || "")),
          url: item.link,
          source: "MACLA",
          kidFriendly: false,
        };
      })
      .filter(Boolean);
    console.log(`  ✅ MACLA: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  MACLA: ${err.message}`);
    throw err;
  }
}

// The refresh in bef1d0139 recorded ten December 4–13 copies of this
// exhibition. The editorial correction in 1e0076f1 kept its opening-day ID.
// Normalize only that stored baseline, after the same run is confirmed live.
export function reconcileMaclaRegressionBaseline(previous, nextEvents = []) {
  const health = previous?.sourceHealth;
  if (previous?.generatedAt !== "2026-12-04T00:43:52.948Z" || !Array.isArray(health)) return health;

  const { url, startDate, endDate } = MACLA_THREADS_OF_IDENTITY;
  const id = h("macla", url, startDate);
  const published = (previous.events ?? []).filter((event) => event.source === "MACLA");
  if (!published.some((event) => event.id === id) || published.some((event) => event.url !== url)) return health;
  if (!nextEvents.some((event) => (
    event.id === id && event.url === url && event.ongoing && event.startDate === startDate && event.endDate === endDate
  ))) return health;

  return health.map((source) => {
    if (source?.id !== fetchMaclaEvents.name || source.status !== "ok" || source.carriedForward || source.count !== 10) {
      return source;
    }
    const buckets = Object.entries(source.dateCounts ?? {});
    if (buckets.length !== 10 || buckets.some(([date, count]) => !/^2026-12-(0[4-9]|1[0-3])$/.test(date) || count !== 1)) {
      return source;
    }
    return { ...source, count: 1, dateCounts: { [startDate]: 1 } };
  });
}

// ── Heritage Theatre Campbell (the theatre's own calendar) ──
//
// This adapter used to read Ticketmaster's Discovery feed for venue
// KovZpZAAnItA — the only "Heritage Theatre" venue Ticketmaster lists in
// California, so the id was never the problem. Verified live 2026-09-01: that
// feed returns `totalElements: 0` with no date filter at all, while the
// theatre's own calendar carried eight shows inside the same 180-day window,
// Neil Diamond Superstar among them, three days out. A Campbell venue's entire
// season was invisible because a reseller had stopped carrying it.
//
// The theatre runs on Wix and publishes schema.org Event JSON-LD on every
// event page, with a Pacific offset on `startDate` and the venue address
// inline. Its robots.txt allows everything but `*?lightbox=` and advertises
// `event-pages-sitemap.xml`, which is the route used here. That is a primary
// first-party source rather than a sidestep: no browser User-Agent, no header
// spoofing, one polite pass over pages the site asks crawlers to read.

const HERITAGE_THEATRE_SITEMAP =
  "https://www.heritagetheatre.org/event-pages-sitemap.xml";
const HERITAGE_THEATRE_ADDRESS = "1 W Campbell Ave, Campbell, CA 95008";

/**
 * Event-page URLs from the theatre's sitemap, `/form` suffixes folded away.
 *
 * A "/form" entry is the registration form for an event page Wix sometimes
 * leaves out of the sitemap on its own. The live Oct 3 2026 AIM for Seva
 * concert is only reachable that way: the sitemap's bare slug for that show
 * points at a cancelled duplicate, and the scheduled one appears only as
 * `…-1/form`. Stripping the suffix recovers it, and the cancelled twin is
 * dropped downstream by its own eventStatus.
 */
function heritageTheatreEventUrls(xml) {
  const seen = new Set();
  const urls = [];
  for (const match of String(xml || "").matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const raw = match[1].trim();
    if (!/\/events\//.test(raw)) continue;
    const url = raw.replace(/\/form\/?$/, "");
    if (seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls;
}

/** First schema.org Event node in a page's JSON-LD blocks, or null. */
function parseHeritageTheatreEvent(html) {
  for (const block of String(html || "").matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi,
  )) {
    let data;
    try {
      data = JSON.parse(block[1]);
    } catch {
      continue;
    }
    for (const node of Array.isArray(data) ? data : [data]) {
      if (node && node["@type"] === "Event") return node;
    }
  }
  return null;
}

/**
 * Ticket price from a schema.org offer, when the page publishes one.
 *
 * Most Heritage listings carry no `offers` at all — the theatre sells through
 * the presenter — so the common case is no price claim rather than a guessed
 * one. When an AggregateOffer is present its lowPrice is a real published
 * floor and is worth showing.
 */
function heritageTheatreCost(offers) {
  const low = Number(offers?.lowPrice ?? offers?.price);
  if (!Number.isFinite(low)) return { cost: null };
  if (low === 0) return { cost: "free" };
  const rounded = Number.isInteger(low) ? String(low) : low.toFixed(2);
  return { cost: low < 25 ? "low" : "paid", costNote: `From $${rounded}` };
}

async function fetchHeritageTheatreEvents() {
  console.log("  ⏳ Heritage Theatre Campbell...");
  try {
    const sitemap = await fetchText(HERITAGE_THEATRE_SITEMAP, { timeout: 20_000 });
    const urls = heritageTheatreEventUrls(sitemap);
    if (!urls.length) throw new Error("sitemap listed no event pages");

    const today = todayPT();
    const horizon = isoDate(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000));
    const events = [];
    let failures = 0;

    for (const url of urls) {
      let node;
      try {
        node = parseHeritageTheatreEvent(await fetchText(url, { timeout: 20_000 }));
      } catch (err) {
        failures += 1;
        console.log(`  ↳ Heritage Theatre page failed (${url}): ${err.message}`);
        continue;
      } finally {
        await new Promise((r) => setTimeout(r, 200));
      }
      if (!node?.startDate) continue;

      // Wix marks both cancelled shows and retired duplicates EventCancelled,
      // and a postponed date is a date we can't stand behind. Only publish what
      // the theatre still calls scheduled.
      if (node.eventStatus && !/EventScheduled$/.test(node.eventStatus)) continue;

      const start = new Date(node.startDate);
      if (isNaN(start.getTime())) continue;
      const date = isoDate(start);
      if (date < today || date > horizon) continue;

      const title = cleanTitle(decodeHtmlAttr(node.name || ""));
      if (!title) continue;
      const description = truncate(
        cleanDisplayCopy(decodeHtmlAttr(node.description || "")).trim(),
      );
      const end = node.endDate ? new Date(node.endDate) : null;
      const image = typeof node.image === "string" ? node.image : node.image?.url || "";
      // Split title/description the way the inbound-email path does rather than
      // running the prefix rule over both. The prefix rule is deliberately loose
      // so "Storytime" and "Babies" match, which means a band bio matches too:
      // Journey USA's blurb names "The Babys" and the concert came back
      // kidFriendly, eligible for a kids day-plan at 8 PM. Titles keep the loose
      // rule; descriptions get the narrow word-boundary one.
      const kidFriendly =
        /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(
          title,
        ) || /\b(kid|family|children|story\s?time)\b/i.test(description);

      events.push({
        id: h("heritage", url),
        title,
        date,
        displayDate: displayDate(start),
        time: displayTime(start),
        endTime: displayEndTime(start, end && !isNaN(end.getTime()) ? end : null),
        venue: "Heritage Theatre",
        address: HERITAGE_THEATRE_ADDRESS,
        city: "campbell",
        category: inferCategory(title, description, "", "Heritage Theatre"),
        ...heritageTheatreCost(node.offers),
        description,
        url,
        source: "Heritage Theatre",
        occurrenceEvidence: {
          kind: "first-party-occurrence-page",
          sourceUrl: url,
          date,
          checkedAt: new Date().toISOString(),
        },
        ...(image ? { image } : {}),
        kidFriendly,
      });
    }

    // One flaky page shouldn't fail a refresh, but a site-wide change that
    // breaks most of them must not read as a quiet off-season.
    if (failures > urls.length / 5) {
      throw new Error(`${failures}/${urls.length} event pages failed`);
    }

    events.sort((a, b) => a.date.localeCompare(b.date));
    console.log(`  ✅ Heritage Theatre: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Heritage Theatre: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── Santa Clara County Fire Department (Eventbrite organizer page) ──
//
// This was a hardcoded list carrying the note "Update annually or when the
// organizer posts new events," and nobody did: every date in it ran Apr–Aug
// 2026, so by 2026-09-01 the source had aged out to zero while the department
// had four live dated classes on the books, the nearest a $15 hands-only
// CPR/AED session in Campbell.
//
// Eventbrite's `/v3/events/search/` API is gone — that part of the old comment
// still holds — but the organizer page itself needs no API. It ships its event
// list as JSON inside `__NEXT_DATA__`, with `start_date`, `start_time`,
// `timezone`, `is_online_event`, `is_cancelled`, the venue address, and the
// minimum ticket price all present. eventbrite.com/robots.txt allows `/o/` for
// `User-agent: *`; one page read per refresh replaces the annual hand-edit.

const SCCFD_ORGANIZER_URL =
  "https://www.eventbrite.com/o/santa-clara-county-fire-department-11074830922";

/** The `upcomingEvents` array an Eventbrite organizer page embeds, or null. */
function parseEventbriteOrganizerEvents(html) {
  const match = String(html || "").match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return null;
  let data;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return null;
  }
  const list = data?.props?.pageProps?.upcomingEvents;
  return Array.isArray(list) ? list : null;
}

/**
 * Covered-city slug for a venue's city name, or null when we don't cover it.
 *
 * Reuses the canonical token map rather than a private list, which is also what
 * folds Monte Sereno into Los Gatos — the department runs classes at Monte
 * Sereno City Hall, and `City` has no slug of its own for a town that sits
 * between Los Gatos and Saratoga. The venue and address still name Monte
 * Sereno on the card, so nothing about the location is misstated.
 */
function coveredCitySlug(cityName) {
  const token = String(cityName || "").trim().toLowerCase();
  if (!token) return null;
  for (const [slug, tokens] of Object.entries(SLUG_TO_CITY_TOKENS)) {
    if (tokens.includes(token)) return slug;
  }
  return null;
}

/**
 * Trim the listing metadata this organizer packs into its own titles.
 *
 * The raw names read "Hands Only CPR and AED Class | $15 | Campbell | 1.5 hrs
 * - 2026" and "ONLINE: Fall Prevention & Wellness Resources | Sept 2026". Every
 * one of those trailing segments is already a field on the card — price badge,
 * city tab, date — and the price in particular *contradicts* it: $15 is the
 * class fee, while checkout starts at $17.85 once Eventbrite's fee is added.
 * Only segments that are recognizably metadata are dropped, so a title with a
 * genuine pipe in it keeps its words.
 */
function tidyScccfdTitle(name) {
  const METADATA_SEGMENT = [
    /^\$?\d+(?:\.\d+)?$/, // "$15"
    /^\d+(?:\.\d+)?\s*(?:hr|hrs|hour|hours|min|mins|minutes)$/i, // "1.5 hrs"
    /^(?:19|20)\d{2}$/, // a bare year
    /^[a-z]{3,9}\.?\s+(?:19|20)\d{2}$/i, // "Sept 2026"
  ];
  // Peel the trailing season stamp off first ("… 1.5 hrs  - 2026"): it rides on
  // the last segment rather than getting a pipe of its own, and leaving it
  // attached is what stops that segment from reading as a duration.
  const withoutSeason = String(name || "").replace(
    /\s*[-–—]\s*(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d{2}\s*$/i,
    "",
  );
  return withoutSeason
    .split("|")
    .map((segment) => segment.trim())
    .filter((segment, index) => {
      if (index === 0) return true;
      if (!segment) return false;
      if (METADATA_SEGMENT.some((p) => p.test(segment))) return false;
      // The city is the tab the card already sits on.
      return !coveredCitySlug(segment);
    })
    .join(" | ")
    .trim();
}

/** Ticket price from the organizer feed's `ticket_availability` block. */
function eventbriteTicketCost(availability) {
  if (availability?.is_free === true) return { cost: "free" };
  const min = Number(availability?.minimum_ticket_price?.value);
  // `value` is in minor units (1785 = $17.85).
  if (!Number.isFinite(min) || min <= 0) return { cost: null };
  const dollars = min / 100;
  const rounded = Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
  return { cost: dollars < 25 ? "low" : "paid", costNote: `From $${rounded}` };
}

async function fetchScccfdEvents() {
  console.log("  ⏳ SC County Fire Dept events...");
  try {
    const listed = parseEventbriteOrganizerEvents(
      await fetchText(SCCFD_ORGANIZER_URL, { timeout: 20_000 }),
    );
    if (!listed) throw new Error("organizer page carried no __NEXT_DATA__ event list");

    const today = todayPT();
    const events = [];
    let skippedOffMap = 0;

    for (const raw of listed) {
      if (raw?.is_cancelled) continue;
      // Strip the organizer's own "ONLINE:" / "ONLINE " prefix — the venue
      // field says Online, so the marker is the same visual noise cleanTitle
      // already strips for BiblioCommons's "*Virtual*".
      const title = cleanTitle(
        tidyScccfdTitle(String(raw?.name || "").replace(/^\s*online\b:?\s*/i, "")),
      );
      if (!title) continue;
      // "ON DEMAND" listings are evergreen recordings — a fire-safety video for
      // kids, a wildfire webinar — published with whatever date they went up
      // (one reads 2025-05-07). They are not things happening on a day, so they
      // don't belong on a calendar. The date filter below would drop today's
      // three anyway; this keeps that true if the organizer re-dates one.
      if (/^on[\s-]?demand\b/i.test(title)) continue;

      const date = String(raw?.start_date || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) continue;

      const online = raw?.is_online_event === true;
      const address = raw?.primary_venue?.address ?? {};
      // An online class serves the whole county and has no venue to drive to.
      // The department is headquartered in the South Bay's largest city and
      // that is where these listings have always been filed; `virtual: true`
      // is what keeps them out of place-based recommendations, and the venue
      // reads "Online" so no reader is sent anywhere.
      const city = online ? "san-jose" : coveredCitySlug(address.city);
      if (!city) {
        skippedOffMap += 1;
        continue;
      }

      // start_time is local to the event's own timezone, which the feed names.
      // Everything this department runs is Pacific; anything that isn't would
      // be shifted by parseDatePT into a clock time the listing never claimed.
      const tz = String(raw?.timezone || "America/Los_Angeles");
      if (tz !== "America/Los_Angeles") continue;
      const start = parseDatePT(`${date}T${raw?.start_time || "12:00:00"}`);
      events.push({
        id: h("scccfd", String(raw?.eventbrite_event_id || raw?.id || raw?.url || title)),
        title,
        date,
        displayDate: displayDate(start),
        time: raw?.start_time ? displayTime(start) : null,
        endTime: null,
        venue: online ? "Online" : raw?.primary_venue?.name || "",
        address: online ? "" : address.localized_address_display || "",
        city,
        category: "community",
        ...eventbriteTicketCost(raw?.ticket_availability),
        description:
          "Santa Clara County Fire Department community safety program. Registration required.",
        url: String(raw?.url || SCCFD_ORGANIZER_URL),
        source: "SC County Fire Dept",
        ...(online ? { virtual: true } : {}),
        kidFriendly: false,
      });
    }

    events.sort((a, b) => a.date.localeCompare(b.date));
    const note = skippedOffMap ? ` (${skippedOffMap} outside coverage)` : "";
    console.log(`  ✅ SC County Fire Dept: ${events.length} events${note}`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SC County Fire Dept: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── Environmental Volunteers (Eventbrite organizer page) ──
//
// Environmental Volunteers runs free family nature programs from the EcoCenter
// at the Palo Alto Baylands and at Foothills Nature Preserve. On 2026-12-01 a
// family outing search turned up its December 5 "Holiday Hikes & Hands-on Fun",
// which SBT did not have. The parser was fine; the organizer was never in
// scope. fetchEventbriteEvents has been unregistered since Eventbrite removed
// /v3/events/search/, so the only Eventbrite organizer SBT read was SC County
// Fire. This adapter reads Environmental Volunteers' organizer page the same way.
//
// The organizer list gives each listing's next occurrence, venue, timezone,
// price and cancellation flag. It has no summary, and its `end_time` repeats
// the start, so each event page is read for its summary, age rule and end
// time. A series (the Saturday walks) describes the whole run on its event
// page: the start is the first walk and the end is the last. For a series only
// the summary and age rule are used. The occurrence's date and clock always
// come from the organizer list. eventbrite.com/robots.txt allows /o/ and /e/
// for every user agent and names no AI crawlers.

const ENVIRONMENTAL_VOLUNTEERS_ORGANIZER_URL =
  "https://www.eventbrite.com/o/environmental-volunteers-7939686465";
const ENVIRONMENTAL_VOLUNTEERS_HOME_CITY = "palo-alto";

/**
 * The fields SBT uses from an Eventbrite event page's `__NEXT_DATA__`, or null
 * when the page doesn't carry them.
 */
function parseEventbriteEventPage(html) {
  const match = String(html || "").match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return null;
  let data;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return null;
  }
  const context = data?.props?.pageProps?.context;
  const basicInfo = context?.basicInfo;
  if (!basicInfo || typeof basicInfo !== "object") return null;
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  return {
    summary: text(basicInfo.summary),
    status: text(basicInfo.status).toLowerCase(),
    isSeries: basicInfo.isSeries === true,
    startLocal: text(basicInfo.startDate?.local),
    endLocal: text(basicInfo.endDate?.local),
    timezone: text(basicInfo.startDate?.timezone),
    ageRestriction: text(context?.goodToKnow?.highlights?.ageRestriction).toLowerCase(),
  };
}

/**
 * Who an Eventbrite age rule lets in. `under_14_with_guardian` means children
 * under 14 come with a parent or guardian, so a family can go. A minimum-age
 * rule ("18+", "over_21") means they can't.
 */
function eventbriteAgeRule(ageRestriction) {
  const rule = String(ageRestriction || "").toLowerCase();
  if (!rule) return { kidFriendly: null, attendanceNote: null };
  if (/^all[_\s-]?ages$/.test(rule)) return { kidFriendly: true, attendanceNote: null };
  const guardian = rule.match(/^under[_\s-]?(\d{1,2})[_\s-]?with[_\s-]?(?:a[_\s-]?)?(?:parent|guardian)/);
  if (guardian) {
    return {
      kidFriendly: true,
      attendanceNote: `Children under ${guardian[1]} must come with a parent or guardian.`,
    };
  }
  const minimum = rule.match(/(?:^|[_\s-])(?:over[_\s-]?)?(\d{2})(?:[_\s-]?(?:plus|and[_\s-]?(?:up|over))|\+)?$/);
  if (minimum && Number(minimum[1]) >= 16) {
    return { kidFriendly: false, attendanceNote: `Ages ${minimum[1]} and up.` };
  }
  return { kidFriendly: null, attendanceNote: null };
}

/**
 * Drop the season stamps this organizer puts in its own listing names: a
 * leading "2027 " or a trailing "(2026/2027)". The card already shows the date.
 */
function tidyEnvironmentalVolunteersTitle(name) {
  return String(name || "")
    .replace(/^\s*(?:19|20)\d{2}\s+(?=\S)/, "")
    .replace(/\s*\((?:19|20)\d{2}(?:\s*[/–-]\s*(?:(?:19|20)\d{2}|\d{2}))?\)\s*$/, "")
    .trim();
}

const ENVIRONMENTAL_VOLUNTEERS_KID_WORDS =
  /\b(kids?|child(?:ren)?|famil(?:y|ies)|youth|teens?|toddlers?|preschool|all ages|ages?\s*\d)/i;

/**
 * A venue's street address. This organizer puts its own name on the first
 * address line ("The Environmental Volunteers", then "2560 Embarcadero Road"),
 * so start at the first line that opens with a house number.
 */
function eventbriteStreetAddress(address) {
  const lines = Array.isArray(address?.localized_multi_line_address_display)
    ? address.localized_multi_line_address_display.map((line) => String(line || "").trim()).filter(Boolean)
    : [];
  const street = lines.findIndex((line) => /^\d/.test(line));
  if (street > 0) return lines.slice(street).join(", ");
  return String(address?.localized_address_display || "").trim();
}

async function fetchEnvironmentalVolunteersEvents({
  today = todayPT(),
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  console.log("  ⏳ Environmental Volunteers events...");
  try {
    const listed = parseEventbriteOrganizerEvents(
      await fetchText(ENVIRONMENTAL_VOLUNTEERS_ORGANIZER_URL, { timeout: 20_000 }),
    );
    if (!listed) throw new Error("organizer page carried no __NEXT_DATA__ event list");

    const events = [];
    let skippedOffMap = 0;
    let detailRequests = 0;
    let detailFailures = 0;

    for (const raw of listed) {
      if (raw?.is_cancelled) continue;
      const title = cleanTitle(tidyEnvironmentalVolunteersTitle(raw?.name));
      if (!title) continue;

      const date = String(raw?.start_date || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) continue;
      // start_time is local to the listing's own timezone. A listing outside
      // Pacific time would be shifted into a clock it never published.
      const tz = String(raw?.timezone || "America/Los_Angeles");
      if (tz !== "America/Los_Angeles") continue;
      const startTime = /^\d{2}:\d{2}(?::\d{2})?$/.test(String(raw?.start_time || ""))
        ? String(raw.start_time)
        : null;

      const online = raw?.is_online_event === true;
      const address = raw?.primary_venue?.address ?? {};
      const city = online ? ENVIRONMENTAL_VOLUNTEERS_HOME_CITY : coveredCitySlug(address.city);
      if (!city) {
        skippedOffMap += 1;
        continue;
      }

      const url = normalizeAbsoluteHttpUrl(raw?.url) || ENVIRONMENTAL_VOLUNTEERS_ORGANIZER_URL;
      let detail = null;
      if (url !== ENVIRONMENTAL_VOLUNTEERS_ORGANIZER_URL) {
        // One event page at a time, a moment apart.
        if (detailRequests > 0) await wait(300);
        detailRequests += 1;
        try {
          detail = parseEventbriteEventPage(await fetchText(url, { timeout: 20_000 }));
          if (!detail) throw new Error("event page carried no __NEXT_DATA__ context");
        } catch (err) {
          // The organizer list still establishes the date, clock, venue and
          // price. Publish those without the page's summary or end time.
          detailFailures += 1;
          detail = null;
          console.log(`  ↳ Environmental Volunteers detail failed (${url}): ${err.message}`);
        }
      }
      if (/^cancel+ed$/.test(detail?.status || "")) continue;

      const startLocal = startTime ? `${date}T${startTime.length === 5 ? `${startTime}:00` : startTime}` : null;
      const start = parseDatePT(startLocal || `${date}T12:00:00`);
      // A single event's page gives its own end. A series page's end is the
      // last walk of the run, so it says nothing about this occurrence.
      let endTime = null;
      if (detail && !detail.isSeries && startLocal && detail.startLocal === startLocal
          && detail.endLocal.startsWith(`${date}T`) && detail.endLocal > startLocal
          && (!detail.timezone || detail.timezone === "America/Los_Angeles")) {
        endTime = displayTime(parseDatePT(detail.endLocal));
      }

      const age = eventbriteAgeRule(detail?.ageRestriction);
      const summary = detail?.summary || "";
      const kidFriendly = age.kidFriendly ?? ENVIRONMENTAL_VOLUNTEERS_KID_WORDS.test(`${title} ${summary}`);

      events.push({
        id: h("envvolunteers", String(raw?.eventbrite_event_id || raw?.id || url), date),
        title,
        date,
        displayDate: displayDate(start),
        time: startTime ? displayTime(start) : null,
        endTime,
        venue: online ? "Online" : raw?.primary_venue?.name || "",
        address: online ? "" : eventbriteStreetAddress(address),
        city,
        // Board game sessions take place at the EcoCenter. Any trail walk
        // mentioned in their description is a separate activity.
        category: /\bboard games?\b/i.test(title) ? "community" : "outdoor",
        ...eventbriteTicketCost(raw?.ticket_availability),
        ...(age.attendanceNote ? { attendanceNote: age.attendanceNote } : {}),
        description: summary
          || "Environmental Volunteers nature program. Sign up on the organizer's Eventbrite page.",
        url,
        source: "Environmental Volunteers",
        ...(online ? { virtual: true } : {}),
        kidFriendly,
      });
    }

    events.sort((a, b) => a.date.localeCompare(b.date) || String(a.time).localeCompare(String(b.time)));
    const notes = [
      skippedOffMap ? `${skippedOffMap} outside coverage` : "",
      detailFailures ? `${detailFailures} event page(s) unavailable` : "",
    ].filter(Boolean).join(", ");
    console.log(`  ✅ Environmental Volunteers: ${events.length} events${notes ? ` (${notes})` : ""}`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Environmental Volunteers: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// Recurring markets whose schedule is projected forward rather than scraped
// per-occurrence. Module scope so the config invariants (relocation dates land
// on the market's own weekday, every market carries the three evidence patterns
// verifyMarketScheduleSource requires) can be unit-tested without a network.
const FARMERS_MARKETS = [
  // The CAFMA page states this market's weekday in its own "Time" field
  // ("Sundays, 9:00am- 1:00 pm"), never as "Every Sunday" — the phrasing the
  // Los Gatos and Saratoga pages use. Requiring that literal suppressed the
  // largest market in the coverage area outright. The replacement pattern is
  // tighter than the one it replaces, not looser: it pins the weekday and the
  // hours together, off the page's own schedule line.
  //
  // `relocations` carries the market's published alternate-location Sundays.
  // On those dates the market moves from the Caltrain lot to the Hope St. lots.
  {
    title: "Mountain View Farmers Market", day: 0, time: "9:00 AM", endTime: "1:00 PM",
    venue: "Caltrain Station", address: "600 W Evelyn Ave, Mountain View", city: "mountain-view",
    url: "https://www.cafarmersmkts.com/mountain-view-farmers-market/", season: [1, 12],
    relocations: MOUNTAIN_VIEW_MARKET_RELOCATIONS,
    evidencePatterns: [/Mountain View Farmers[’']? Market/i, /Sundays?,\s*9:00\s*am\s*[-–]\s*1:00\s*pm/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
  {
    title: "Los Gatos Farmers Market", day: 0, time: "9:00 AM", endTime: "1:00 PM",
    // The town's market operations RFP gives the park name and intersection.
    // https://www.losgatosca.gov/DocumentCenter/View/40158/Farmers-Market-RFP-Final
    venue: "Town Plaza Park", address: "W Main St & S Santa Cruz Ave, Los Gatos", city: "los-gatos",
    url: "https://www.cafarmersmkts.com/losgatos-farmers-market/", season: [1, 12],
    excludedDates: LOS_GATOS_MARKET_EXCLUDED_DATES,
    evidencePatterns: [/Los Gatos Farmers[’']? Market/i, /Every Sunday/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
  {
    title: "Saratoga Farmers Market", day: 6, time: "9:00 AM", endTime: "1:00 PM",
    // Use CAFMA's Lot 3 directions for the published map destination.
    venue: "West Valley College, Lot 3", address: "Fruitvale Ave & Career Way, Saratoga", city: "saratoga",
    url: "https://www.cafarmersmkts.com/saratoga-farmers-market", season: [1, 12],
    excludedDates: SARATOGA_MARKET_EXCLUDED_DATES,
    evidencePatterns: [/Saratoga Farmers[’']? Market/i, /Every Saturday/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
  {
    title: "Santana Row Farmers Market", day: 3, time: "4:00 PM", endTime: "8:00 PM",
    venue: "Santana Row", address: "377 Santana Row, San Jose", city: "san-jose",
    url: "https://santanarow.com/event/farmers-market/", season: [6, 9],
    startDate: "2026-07-22", endDate: "2026-09-30",
    // Santana Row's page used to print the literal run ("July 22, 2026 –
    // September 30, 2026") and now writes the season as "through September".
    // The market itself did not change — the fourth pattern had pinned a
    // string the venue stopped publishing, so the whole market went dark.
    // Match the season statement the page actually carries; the endDate above
    // still bounds the run.
    evidencePatterns: [/Santana Row Farmers[’']? Market/i, /every Wednesday/i, /4(?::00)?\s*(?:pm|p\.m\.)\s*(?:to|[-–])\s*8(?::00)?\s*(?:pm|p\.m\.)/i, /through September/i],
  },
  // Urban Village Farmers' Market publishes the current Campbell schedule and
  // date-specific street-closure exceptions on its first-party market pages.
  {
    title: "Campbell Farmers Market", day: 0, time: "9:00 AM", endTime: "1:00 PM",
    venue: "Downtown Campbell", address: "Campbell Ave, Campbell", city: "campbell",
    url: "https://uvfm.org/campbell-sundays", season: [1, 12],
    excludedDates: UVFM_EXCLUDED_DATES.campbell,
    evidencePatterns: [/Campbell Farmers[’']? Market/i, /every Sunday/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
  {
    title: "Sunnyvale Farmers Market", day: 6, time: "9:00 AM", endTime: "1:00 PM",
    ...SUNNYVALE_FARMERS_MARKET_LOCATION, city: "sunnyvale",
    url: "https://uvfm.org/sunnyvale-saturday", season: [1, 12],
    excludedDates: UVFM_EXCLUDED_DATES.sunnyvale,
    evidencePatterns: [/Sunnyvale Farmers[’']? Market/i, /Saturdays/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
  // Santa Clara is the eighth UVFM market and the only one in the coverage
  // area that had never been configured, so the city's one weekly market was
  // missing from the calendar entirely. Its page states the weekday and hours
  // on one line ("Santa Clara Farmers Market Saturday 9am-1pm"), so the
  // weekday is pinned together with the hours rather than as a bare /Saturday/
  // — every UVFM page's nav lists "Santa Clara - SAT" and would match that.
  {
    title: "Santa Clara Farmers Market", day: 6, time: "9:00 AM", endTime: "1:00 PM",
    venue: "Jackson Street & Homestead Road", address: "Jackson St & Homestead Rd, Santa Clara",
    city: "santa-clara",
    url: "https://uvfm.org/santa-clara-saturdays", season: [1, 12],
    excludedDates: UVFM_EXCLUDED_DATES.santaClara,
    evidencePatterns: [/Santa Clara Farmers[’']? Market/i, /Saturday\s*9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i, /Jackson Street and Homestead Road/i],
  },
  {
    title: "California Ave Farmers Market", day: 0, time: "9:00 AM", endTime: "1:00 PM",
    venue: "California Avenue Farmers' Market", address: "California Ave & El Camino Real, Palo Alto", city: "palo-alto",
    url: "https://uvfm.org/palo-alto-sundays", season: [1, 12],
    evidencePatterns: [/California Ave(?:nue)? Farmers[’']? Market/i, /Sundays/i, /9(?::00)?\s*(?:am|a\.m\.)\s*(?:to|[-–])\s*1(?::00)?\s*(?:pm|p\.m\.)/i],
  },
];

async function fetchFarmersMarketEvents({
  today = todayPT(),
  markets = FARMERS_MARKETS,
  fetchImpl = globalThis.fetch,
  notify = catSignal,
} = {}) {
  console.log("  ⏳ Farmers markets...");

  const verifiedMarkets = [];
  const suppressed = [];
  for (const market of markets) {
    // Only verify schedules that can produce an occurrence in the publication
    // window. An expired season's broken page cannot suppress an event, and
    // must not page as though an upcoming market were missing. Keep the same
    // eligible dates for publication so the two gates cannot drift apart.
    const dates = recurringWeekdayDates(today, market.day, 90).filter((date) => {
      const { month } = isoDateParts(date);
      return month >= market.season[0] && month <= market.season[1]
        && (!market.startDate || date >= market.startDate)
        && (!market.endDate || date <= market.endDate)
        && !market.excludedDates?.includes(date);
    });
    if (dates.length === 0) continue;

    const verificationOptions = { userAgent: UA, fetchImpl };
    let verification = await verifyMarketScheduleSource(market, verificationOptions);
    // A slow organizer page can drop the market's entire run. Retry a
    // timeout once before suppressing it, with the same source checks.
    if (verification.reason === "timeout") {
      verification = await verifyMarketScheduleSource(market, verificationOptions);
    }
    if (!verification.confirmed) {
      console.log(`  ⚠️  Farmers markets: suppressed ${market.title} (${verification.reason})`);
      suppressed.push(`${market.title} (${verification.reason})`);
      continue;
    }
    verifiedMarkets.push({ market, verification, dates });
  }

  const events = [];
  // Generate instances for the next 90 Pacific calendar days. Deriving the
  // weekday from the host-local Date while formatting in PT made the UTC
  // GitHub watchdog publish Saturday markets on Fridays after 5 PM Pacific.
  for (const { market: m, verification, dates } of verifiedMarkets) {
    for (const dateStr of dates) {
      const dateObj = new Date(`${dateStr}T12:00:00-07:00`);
      // A market that publishes an alternate location for a specific date is
      // not at its usual address that day. Sending a reader to the regular lot
      // is worse than not listing the market at all.
      const relocation = m.relocations?.[dateStr];
      events.push({
        id: h("farmersmarket", m.title, dateStr),
        title: m.title,
        date: dateStr,
        displayDate: displayDate(dateObj),
        time: m.time,
        endTime: m.endTime,
        venue: relocation?.venue || m.venue,
        address: relocation?.address || m.address,
        city: m.city,
        category: "market",
        cost: "free",
        description: relocation
          ? `Weekly open-air farmers market featuring local produce, artisan goods, and prepared foods. This date only, the market runs at ${relocation.venue} instead of its usual location.`
          : "Weekly open-air farmers market featuring local produce, artisan goods, and prepared foods.",
        url: m.url,
        source: "South Bay Signal",
        kidFriendly: true,
        projectedRecurrence: true,
        occurrenceEvidence: marketOccurrenceEvidence(verification, dateStr),
      });
    }
  }
  // sourceHealth reports this whole fetcher as one row, so a market that fails
  // verification leaves the source looking "ok" while a real weekly market is
  // missing from the site. Mountain View's and Santana Row's went dark that way
  // — both pages still published their schedules, but the evidence patterns had
  // drifted off the wording, and the only signal was a console line in a cron
  // log. Raise it where a stale pattern gets noticed.
  if (suppressed.length > 0) {
    await notify({
      key: "farmers-market-suppressed",
      title: `Farmers market schedule unverified (${suppressed.length})`,
      body: `${suppressed.join("; ")}. The market is not being published. Check whether the organizer page changed its wording or the market actually stopped.`,
    });
  }
  console.log(`  ✅ Farmers markets: ${events.length} events${suppressed.length ? ` (${suppressed.length} suppressed)` : ""}`);
  return events;
}

export function fetchMiscHardcodedEvents({ fromDate = todayPT() } = {}) {
  console.log("  ⏳ Misc hardcoded events...");
  const raw = [
    ...CAMPBELL_RECREATION_EVENTS,
    {
      title: "46th Annual Eggstravaganza Easter Egg Hunt",
      date: "2026-04-04", time: "9:00 AM",
      venue: "Downtown Campbell", address: "Campbell Ave, Campbell", city: "campbell",
      cost: "free", costNote: null,
      category: "community",
      url: "https://www.downtowncampbell.com",
      description: "Annual community Easter egg hunt in Downtown Campbell. Families and kids search for eggs throughout the downtown area.",
      kidFriendly: true,
    },
    {
      title: "Bunnies & Bonnets Easter Parade",
      date: "2026-04-04", time: "12:00 PM",
      venue: "Downtown Campbell", address: "Campbell Ave, Campbell", city: "campbell",
      cost: "free", costNote: null,
      category: "community",
      url: "https://www.downtowncampbell.com",
      description: "Annual Easter parade through Downtown Campbell featuring marching bands, dancers, animals, and community groups. Starts at the east end of Downtown by the VTA Light Rail tracks and runs along Campbell Avenue to Third Street.",
      kidFriendly: true,
    },
    {
      title: "Spring Wine Walk in Downtown Campbell",
      date: "2026-04-23", time: "6:00 PM",
      venue: "Downtown Campbell", address: "Campbell Ave, Campbell", city: "campbell",
      cost: "paid", costNote: null,
      category: "community",
      url: "https://www.downtowncampbell.com",
      description: "Seasonal wine walk through Downtown Campbell. Participants visit participating merchants and restaurants for wine tastings.",
      kidFriendly: false,
    },
    {
      title: "Stanford Water Polo Senior Day vs Cal",
      date: "2026-04-04", time: "1:00 PM",
      venue: "Avery Aquatic Center", address: "Stanford University, Stanford", city: "palo-alto",
      cost: "free", costNote: null,
      category: "sports",
      url: "https://gostanford.com",
      description: "#2 Stanford hosts rival #4 Cal in the Big Splash. Senior Day — free admission.",
    },
    {
      title: "Sunnyvale Art & Wine Festival",
      date: "2026-06-06", time: "11:00 AM",
      venue: "Downtown Sunnyvale", address: "W Washington Ave & S Murphy Ave, Sunnyvale", city: "sunnyvale",
      cost: "free", costNote: null,
      category: "arts",
      url: "https://www.sunnyvaleartandwine.com",
      description: "The 50th annual Sunnyvale Art & Wine Festival returns to downtown Sunnyvale with 200+ artists, live music, local food, and wine. Saturday hours 11 AM–7 PM.",
      kidFriendly: true,
    },
    {
      title: "Sunnyvale Art & Wine Festival",
      date: "2026-06-07", time: "10:00 AM",
      venue: "Downtown Sunnyvale", address: "W Washington Ave & S Murphy Ave, Sunnyvale", city: "sunnyvale",
      cost: "free", costNote: null,
      category: "arts",
      url: "https://www.sunnyvaleartandwine.com",
      description: "The 50th annual Sunnyvale Art & Wine Festival continues in downtown Sunnyvale with 200+ artists, live music, local food, and wine. Sunday hours 10 AM–5 PM.",
      kidFriendly: true,
    },
    // The city's dated listing confirms this single Friday program.
    {
      title: "Holiday Tree Lighting at Lytton Plaza",
      date: "2026-12-04", time: "5:30 PM", endTime: "7:00 PM",
      venue: "Lytton Plaza", address: "200 University Ave, Palo Alto, CA 94301",
      city: "palo-alto", category: "community", cost: "free",
      url: "https://www.paloalto.gov/Events-Directory/Community-Services/Holiday-Tree-Lighting",
      source: "City of Palo Alto",
      description: "See the downtown tree light up and hear School of Rock and the Palo Alto Chamber Orchestra. The city also lists dance performances and winter treats.",
      checkedAt: "2026-12-01T09:27:37Z",
      kidFriendly: true,
    },
    // SJSU's calendar carries Saturday only. The team's flyer confirms that
    // the first of Sunday's three games starts at 9 AM.
    {
      title: "Duncan Memorial Wheelchair Basketball Tournament",
      date: "2026-12-06", time: "9:00 AM",
      venue: "Spartan Complex Gym", address: "1 Washington Square, San José, CA",
      city: "san-jose", category: "sports", cost: "free",
      url: "https://www.goldenstateroadwarriors.com/events/all-events/duncan-memorial-home-tournament",
      source: "Golden State Road Warriors",
      description: "The Golden State Road Warriors host a free wheelchair basketball tournament at San José State. Sunday's three games start at 9 AM, with the last tip-off at noon.",
      checkedAt: "2026-12-04T22:12:38Z",
      kidFriendly: true,
    },
    // LGS Recreation runs the parade with the Los Gatos Lions Club. Its parade
    // page gives the date and 11 AM start. The 2026 FAQ and street-closure
    // letter give the route and the usual end, and say it is always the first
    // Saturday in December. The Town's own calendar can't be collected (see
    // the retired Town of Los Gatos adapter), so the parade comes in here.
    // https://www.lgsrecreation.org/wp-content/uploads/2026/08/FAQs-2026.pdf
    {
      title: "70th Annual Los Gatos Children's Christmas/Holidays Parade",
      date: "2026-12-05", time: "11:00 AM",
      venue: "Downtown Los Gatos", address: "Almendra Ave & N Santa Cruz Ave, Los Gatos, CA 95030",
      city: "los-gatos", category: "family", cost: "free",
      url: "https://lgsrecreation.org/holidayparade/",
      source: "LGS Recreation",
      description: "The Los Gatos children's holiday parade starts at Almendra Avenue and North Santa Cruz Avenue. It heads south on North Santa Cruz Avenue to Main Street, then east to Church Street. The parade runs rain or shine and usually ends between 1 PM and 1:15 PM. Downtown street closures begin early in the morning, so expect heavy traffic. KCAT Public Media streams it live. The parade lineup includes the combined band and color guard from Los Gatos High School, Fisher Middle School, and C.T. English Middle School.",
      checkedAt: "2026-12-01T23:31:07Z",
      kidFriendly: true,
    },
  ];
  const events = raw
    .filter((e) => e.date >= fromDate)
    .map((e) => {
      const d = new Date(`${e.date}T12:00:00-07:00`);
      return {
        id: h("misc", e.date, e.title, e.venue),
        title: e.title,
        date: e.date,
        displayDate: displayDate(d),
        time: e.time,
        endTime: e.endTime ?? null,
        venue: e.venue,
        address: e.address,
        city: e.city,
        category: e.category ?? "community",
        cost: e.cost,
        ...(e.costNote ? { costNote: e.costNote } : {}),
        ...(e.registration ? { registration: e.registration } : {}),
        ...(e.attendanceNote ? { attendanceNote: e.attendanceNote } : {}),
        description: e.description ?? "",
        url: e.url,
        source: e.source ?? "South Bay Signal",
        ...(e.checkedAt ? {
          occurrenceEvidence: {
            kind: "first-party-occurrence-page",
            date: e.date,
            time: e.time,
            sourceUrl: e.url,
            checkedAt: e.checkedAt,
          },
        } : {}),
        kidFriendly: e.kidFriendly ?? false,
      };
    });
  console.log(`  ✅ Misc hardcoded: ${events.length} events`);
  return events;
}

// The Los Gatos Chamber of Commerce source was a hand-made list of April–October
// 2026 mixers that nobody refreshed, so it reported `empty` on every run from
// October on. A registered stub that can never return rows looks the same in
// sourceHealth as an adapter that broke. It was removed on 2026-12-01. Chamber
// coverage would need an adapter for its ChamberMaster calendar, which its
// robots.txt allows apart from /events/search.

// ── Meetup ──────────────────────────────────────────────────────────────────

const MEETUP_JUNK = [
  /\bsingles?\b/i,
  /\bdating\b/i,
  /\bspeed\s+dat/i,
  /\bsoulmate\b/i,
  /\bnetwork\s+market/i,
  /\bmlm\b/i,
  /\bbusiness\s+opportunity\b/i,
  /\bmake\s+money\b/i,
  /\bincome\s+opportunity\b/i,
  /\bpyramid\b/i,
  /\bforex\b/i,
  /\bcrypto\s+trading\b/i,
  /\bget\s+rich\b/i,
  /\bpaid\s+course\b/i,
  /\bfree\s+trial\b/i,     // usually sales funnels
  /\bbusiness\s+referral\b/i,
  /\breferral\s+group\b/i,
  /\bnetworking\b/i,
  /\byoung\s+professionals?\s+mixer\b/i,
  /\bventure\s+capital\b/i,
  /\bcowork(?:ing)?\b/i,
  /\bco-?work\b/i,
  /\bmembers?\s+meeting\b/i,
  /\bbooth\s+build\s+meeting\b/i,
  /\bspeaker\s+and\s+title\s+tba\b/i,
  /\bsan\s+francisco\b/i,
];

// Map Meetup city name → slug used in this codebase
function meetupCitySlug(city) {
  if (!city) return null;
  const c = city.toLowerCase().trim();
  const MAP = {
    "san jose": "san-jose",
    "mountain view": "mountain-view",
    "sunnyvale": "sunnyvale",
    "campbell": "campbell",
    "los gatos": "los-gatos",
    "saratoga": "saratoga",
    "los altos": "los-altos",
    "milpitas": "milpitas",
    "santa clara": "santa-clara",
    "cupertino": "cupertino",
    "morgan hill": "morgan-hill",
    "gilroy": "gilroy",
    "palo alto": "palo-alto",
    "menlo park": "menlo-park",
    "redwood city": "redwood-city",
    "san mateo": "san-mateo",
    "fremont": "fremont",
    "oakland": "oakland",
    "berkeley": "berkeley",
    "san francisco": "san-francisco",
    "south san francisco": "south-san-francisco",
  };
  return MAP[c] ?? c.replace(/\s+/g, "-");
}

// South Bay / Silicon Valley cities we accept (exclude events too far out)
// Morgan Hill + Gilroy excluded — outside our geo area as of 2026-04-15.
const MEETUP_ACCEPTED_CITIES = new Set([
  "san-jose", "mountain-view", "sunnyvale", "campbell", "los-gatos",
  "saratoga", "los-altos", "milpitas", "santa-clara", "cupertino",
  "palo-alto", "menlo-park",
]);

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeMeetupAddress(address, city) {
  let cleaned = address?.trim();
  if (!cleaned || /^https?:\/\//i.test(cleaned)) return null;
  cleaned = cleaned.replace(/,\s*$/, "");
  if (city && !new RegExp(`\\b${escapeRegExp(city)}\\b`, "i").test(cleaned)) {
    cleaned = `${cleaned}, ${city}`;
  }
  return cleaned;
}

function isIntersectionVenue(value) {
  return /\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ct|court|ln|lane|way|pkwy|parkway|cir|circle|pl|place)\b\.?\s*(?:&|and|\/)\s*.+\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ct|court|ln|lane|way|pkwy|parkway|cir|circle|pl|place)\b/i.test(String(value || ""));
}

// Meetup organizers sometimes type a bare street name into the venue-name field
// ("Civic Center Dr") with no house number, so none of cleanVenue's address
// strippers fire and the street renders as if it were the venue. The whole string
// must BE the street name — a venue that merely contains one ("Los Gatos Civic
// Center Lawn", "Stanford Shopping Center") ends in a place noun, not a street
// suffix, and is left alone. Meetup-only, so the farmers markets that legitimately
// use a street as their venue ("Murphy Avenue") are never routed through here.
function isBareStreetVenue(value) {
  const v = String(value || "").trim();
  if (!v || /\d/.test(v)) return false;
  return /^[A-Z][A-Za-z'’.-]*(?:\s+[A-Za-z'’.-]+){0,2}\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ct|Court|Ln|Lane|Way|Pkwy|Parkway|Cir|Circle|Pl|Place|Ter|Terrace|Hwy|Highway|Expy|Expressway)\.?$/.test(v);
}

// Organizer wayfinding typed into the venue-name field — "Rustic Lands Parking
// Free lot and bathrooms" shipped as the venue of an Alum Rock hike on
// 2026-09-16. A parking lot, trailhead or restroom note is a meeting spot, not
// a venue a reader can look up. Named access points such as Saratoga Gap
// Parking and Hacienda Trailhead are destinations supplied by the source.
function isMeetingSpotNote(value) {
  const namedAccessPoint = String(value || "").trim()
    .match(/^(.+?)\s+(?:parking(?:\s+(?:lot|area))?|trailhead)$/i);
  if (namedAccessPoint
    && /^[A-Z][\p{L}'’.-]*(?:\s+[\p{L}'’.-]+){0,5}$/u.test(namedAccessPoint[1])
    && !/\b(?:free|street|bathrooms?|restrooms?|meet|meeting)\b/i.test(namedAccessPoint[1])) return false;
  return /\b(?:parking|bathrooms?|restrooms?|trailhead|meet(?:ing)?\s+(?:point|spot)|free\s+lot)\b/i
    .test(String(value || ""));
}

// Does this Meetup group name describe an organization rather than a place?
// Only ever asked about the group-name fallback, never about a venue the
// organizer actually filled in, so a real venue name is never routed here —
// "Alberto's Night Club" and "Roosters Comedy Club" arrive as venue names and
// are untouched. "Club" is deliberately absent from the pattern anyway, since
// it names as many rooms as it does groups.
function isOrganizationName(value) {
  return /\b(?:meetup|group|professionals?|networking|enthusiasts?|society|organization|collective|toastmasters|conversation\s+and\s+culture|event\s+series)\b/i
    .test(String(value || ""));
}

function meetupVenueFromTitle(title) {
  const match = String(title || "").match(
    /\b(?:at|in)\s+(?:the\s+)?([A-Z][A-Za-z0-9'&.-]*(?:\s+[A-Z][A-Za-z0-9'&.-]*){0,5}\s+(?:Park|Garden|Preserve|Trail|Library|Center|Museum|Theater|Theatre|Winery))\b/,
  );
  return match ? cleanVenue(match[1]) : "";
}

// Meetup caps event names at 80 characters (79 once trimmed), so an organizer
// who types a sentence-long name gets it cut mid-word ("…fly for fun! All
// levels welcome. Bayland"). When a title sits at the cap and ends without
// terminal punctuation, drop the dangling fragment back to the last complete
// sentence.
function trimMeetupCapTruncation(title) {
  if (!title || title.length < 78 || /[.!?)"'”]$/.test(title)) return title;
  // A period inside a place/person abbreviation is not a sentence boundary:
  // "Hike St. Joseph's Hill Preserve" must retain the destination, even when
  // the raw title reaches the cap because its emojis use surrogate pairs.
  const m = title.match(/^(.{20,}(?:[!?]|(?<!\b(?:St|Mt|Dr|Mr|Mrs|Ms|Prof|Jr|Sr)|\b[A-Z])\.))\s+\S[^.!?]*$/);
  return m ? m[1] : title;
}

// Registration state for one raw Meetup node, plus its published RSVP
// deadline. Same shape and same discipline as deriveBiblioRegistration above:
// a deadline already behind us flips `required` to `closed` at ingest, so the
// feed the 3:50 AM newsletter reads never advertises a dead signup.
//
// The classification itself lives in eventFilters.mjs (registrationFromMeetup)
// so the ingest and the runtime plan-day safety net cannot drift apart.
function deriveMeetupRegistration(node, now) {
  let registration = registrationFromMeetup(node);
  const closeTime = node?.rsvpSettings?.rsvpCloseTime;
  const parsed = closeTime ? new Date(closeTime) : null;
  const closesBy = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  if (
    requiresAdvanceRegistration(registration)
    && registration !== REGISTRATION_CLOSED
    && closesBy
    && closesBy.getTime() < now.getTime()
  ) {
    registration = REGISTRATION_CLOSED;
  }
  return {
    registration,
    ...(closesBy ? { registrationClosesBy: closesBy.toISOString() } : {}),
  };
}

async function fetchMeetupEvents({ now = new Date() } = {}) {
  const CLIENT_ID = process.env.MEETUP_CLIENT_ID?.trim();
  const MEMBER_ID = process.env.MEETUP_MEMBER_ID?.replace(/\\n/g, "").trim();
  const KID = process.env.MEETUP_KID?.trim();
  const PRIVATE_KEY = process.env.MEETUP_PRIVATE_KEY?.trim().replace(/\\n/g, "\n");

  if (!CLIENT_ID || !MEMBER_ID || !KID || !PRIVATE_KEY) {
    console.log("  ⚠️  Meetup: credentials not set, skipping");
    if (STRICT_EVENT_REFRESH) throw new Error("Meetup credentials are incomplete");
    return [];
  }

  // JWT bearer token
  function base64url(str) {
    return Buffer.from(str).toString("base64")
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }
  const issuedAt = Math.floor(now.getTime() / 1000);
  const jwtHeader = base64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: KID }));
  const jwtPayload = base64url(JSON.stringify({
    iss: CLIENT_ID, sub: MEMBER_ID, aud: "api.meetup.com",
    iat: issuedAt, exp: issuedAt + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${jwtHeader}.${jwtPayload}`);
  const sig = signer.sign(PRIVATE_KEY, "base64")
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  const jwt = `${jwtHeader}.${jwtPayload}.${sig}`;

  const tokenRes = await fetch("https://secure.meetup.com/oauth2/access", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    console.log("  ⚠️  Meetup: auth failed", JSON.stringify(tokenData));
    if (STRICT_EVENT_REFRESH) throw new Error("Meetup authentication returned no access token");
    return [];
  }
  const token = tokenData.access_token;

  async function meetupGql(query) {
    const res = await fetch("https://api.meetup.com/gql-ext", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Meetup GraphQL returned ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      throw new Error(`Meetup GraphQL error: ${data.errors[0]?.message || "unknown error"}`);
    }
    return data;
  }

  const endDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  // toISOString already describes a UTC instant. Relabeling its clock as
  // Pacific advances the cutoff by seven hours and drops imminent events;
  // retaining Z also keeps both bounds correct through daylight saving changes.
  const startStr = now.toISOString();
  const endStr = endDate.toISOString();

  // Run multiple keyword queries to get broad coverage; deduplicate by event ID
  const QUERIES = ["tech", "community", "startup", "arts", "music", "food", "outdoor", "networking"];
  const seenIds = new Set();
  const rawEvents = [];

  for (const kw of QUERIES) {
    try {
      const data = await meetupGql(`{
        eventSearch(
          filter: {
            query: "${kw}",
            lat: 37.3382, lon: -121.8863, radius: 25,
            startDateRange: "${startStr}",
            endDateRange: "${endStr}",
            eventType: PHYSICAL
          }
          first: 50
        ) {
          edges {
            node {
              id title description dateTime endTime eventUrl eventType status
              venue { name address city lat lon }
              group { name urlname isPrivate joinMode stats { memberCounts { all } } }
              rsvps { totalCount yesCount }
              rsvpState maxTickets
              rsvpSettings { rsvpsClosed rsvpCloseTime }
            }
          }
        }
      }`);
      const edges = data?.data?.eventSearch?.edges ?? [];
      for (const { node } of edges) {
        if (!seenIds.has(node.id)) {
          seenIds.add(node.id);
          rawEvents.push(node);
        }
      }
    } catch (err) {
      console.log(`  ⚠️  Meetup query "${kw}" failed:`, err.message);
      if (STRICT_EVENT_REFRESH) throw err;
    }
  }

  // Apply quality filters
  const MIN_MEMBERS = 50;
  const MIN_RSVP = 3;

  // Blocked Meetup group urlnames — add when a group consistently produces off-brand content
  const BLOCKED_MEETUP_GROUPS = new Set([
    "bay-area-childfree-connections", // childfree social group — not a fit for SBS audience
    "bay-area-how-to-build-a-business-training-networking-group",
    "bay-area-jewish-singles-havurah",
    "bay-area-social-networking-group",
    "los-gatos-business-referral-networking-meetup-group",
    "silicon-valley-startup-idea-to-ipo",
    "svtech_ai_venture_capital",
  ]);

  const events = [];
  for (const node of rawEvents) {
    if (node.status !== "ACTIVE") continue;
    if (node.eventType !== "PHYSICAL") continue;
    // PHYSICAL is organizer-entered. Sketch Hour advertises park meetups but
    // its linked product is a prerecorded broadcast joined via a web dashboard.
    // Verified October 23, 2026:
    // https://www.meetup.com/the-sunday-morning-sketch-and-social/events/317093772/
    // https://sketchhour.vercel.app/product/SketchStillLife
    // Exclude these product links, preserving genuine local drawing events.
    if (/https?:\/\/sketchhour\.vercel\.app\/product\//i.test(node.description || "")) continue;
    // The linked ClaudeVibeCode product explicitly runs live on Zoom, despite
    // this Meetup's PHYSICAL flag and San Jose street-intersection venue.
    // https://www.meetup.com/francophones-and-friends-social-club-gatherings/events/317111365/
    // Evidence: docs/qa/2026-10-24-1007-fact-check.md. Keep real local workshops.
    if (/https?:\/\/(?:[a-z0-9-]+\.)?aiventurelab\.org\/product\/ClaudeVibeCode(?:[/?#]|$)/i.test(node.description || "")) continue;

    const groupUrlname = node.group?.urlname ?? "";
    if (BLOCKED_MEETUP_GROUPS.has(groupUrlname)) continue;

    const memberCount = node.group?.stats?.memberCounts?.all ?? 0;
    if (memberCount < MIN_MEMBERS) continue;

    const rsvpCount = node.rsvps?.yesCount ?? node.rsvps?.totalCount ?? 0;
    if (rsvpCount < MIN_RSVP) continue;

    const title = trimMeetupCapTruncation(node.title?.trim());
    if (!title) continue;
    const qualityText = [
      title,
      node.group?.name,
      node.group?.urlname,
    ].filter(Boolean).join(" ");
    if (MEETUP_JUNK.some((p) => p.test(qualityText))) continue;

    const city = node.venue?.city;
    const sourceCitySlug = meetupCitySlug(city);
    // Resolve the source address before normalization appends venue.city.
    // Otherwise a wrong metadata city makes an unambiguous address ambiguous
    // (November 9 Guadalupe Trail walk: San Jose address, Santa Clara metadata).
    const citySlug = resolveEventCity(sourceCitySlug, node.venue?.address || "", title);
    if (!citySlug || !MEETUP_ACCEPTED_CITIES.has(citySlug)) continue;

    const start = parseDate(node.dateTime);
    if (!start) continue;

    // Run through cleanVenue so Meetup organizers who type a raw street address
    // into the venue-name field ("22500 Cristo Rey Dr") fall back to the group
    // name rather than rendering a bare address as the venue.
    const address = normalizeMeetupAddress(node.venue?.address, citySlug === sourceCitySlug ? city : null);
    let venue = cleanVenue(node.venue?.name?.trim() || "");
    if (isIntersectionVenue(venue) || isBareStreetVenue(venue) || isMeetingSpotNote(venue)) {
      venue = meetupVenueFromTitle(title) || "";
    }
    // Last resort is the Meetup group's own name, but a group name that
    // announces itself as an organization ("South Bay Indoor / Outdoor
    // Activities Group (SBIO)", "Santa Clara Bombay Jam Dance Fitness Meetup
    // Group") is not a place, and the venue slot renders as one. Nine events
    // shipped on 2026-08-27 naming a club where the venue should be. The group
    // is already credited in `description`, and EventsView/CityPage only render
    // `venue` when it's non-empty, so dropping it degrades to the city line
    // instead of asserting a venue that doesn't exist.
    if (!venue) {
      const groupName = node.group?.name?.trim() || "";
      venue = isOrganizationName(groupName) ? "" : groupName || "TBD";
    }
    const locationText = [venue, address].filter(Boolean).join(" ");
    if (/\b(?:somewhere|secret(?:\s+\w+){0,3}\s+location|released\s+on\s+day|private\s+home|home\s+near)\b/i.test(locationText)) continue;

    events.push(applyVerifiedMeetupEventOverride({
      id: h("meetup", node.id),
      title,
      date: isoDate(start),
      displayDate: displayDate(start),
      time: displayTime(start),
      // Meetup end times are organizer-entered and occasionally land on the
      // next day; displayEndTime drops the ones that can't be reconciled with
      // the start instead of printing an event that finishes before it begins.
      endTime: displayEndTime(start, parseDate(node.endTime)),
      venue,
      address,
      city: citySlug,
      category: "community",
      cost: null,
      description: `Meetup event by ${node.group?.name ?? "local group"}.`,
      url: node.eventUrl,
      source: "Meetup",
      kidFriendly: false,
      ...deriveMeetupRegistration(node, now),
    }, { groupUrlname, sourceDescription: node.description || "" }));
  }

  console.log(`  ✅ Meetup: ${events.length} events (from ${rawEvents.length} raw across ${QUERIES.length} queries)`);
  return events;
}

// ── Bookstores ──

const KEPLERS_SOURCE = "Kepler's Books";

const SQUARESPACE_FAMILY_INVITATIONS = [
  /\bfamil(?:y|ies)[-\s]+(?:friendly|fun|activities)\b/i,
  /\b(?:whole|entire)\s+family\b/i,
  /\b(?:kids?|children|families)\s+(?:are\s+)?(?:welcome|invited|admitted|enter\b|under\s+\d+)\b/i,
  /\bthis\s+(?:free\s+)?(?:community\s+)?event\s+invites\s+families\b/i,
  /\b(?:for|bring\s+your|designed\s+for)\s+(?:kids?|children|families|toddlers?|preschoolers?|teens?|tweens?|youth)\b/i,
  /\b(?:for|open\s+to)\s+all\s+ages\b|\ball\s+ages\s+welcome\b/i,
  /\bsupport\s+your\s+family\b/i,
  /\brelatives[,\s]+and\s+friends\s+are\s+(?:warmly\s+)?invited\b/i,
  /\bgrades?\s+[K0-9]\b/i,
  /\bages?\s+(?:\d|1[0-2])\s*(?:[-–]|to\s+)\s*(?:\d|1[0-7])\b/i,
];

function squarespaceKidFriendly(title, copy) {
  const text = `${title} ${copy}`;
  // A minimum age is an admission restriction, not a family invitation.
  // Full bodies also contain novels' plots and speakers' biographies: a
  // "family story", "childhood", or "storytelling" does not identify an audience.
  if (/\b(?:ages?\s*)?(?:1[3-9]|[2-9]\d)\s*(?:\+|(?:and|&)\s+(?:older|over|up))|\badults?\s+only\b/i.test(text)) return false;
  return /\b(?:story\s*time|baby\s+lapsit|toddler|preschool|puppet\s+show|picture\s+book|family|all[-\s]ages|kids?|children|youth|teens?|tweens?)\b/i.test(title)
    || SQUARESPACE_FAMILY_INVITATIONS.some((pattern) => pattern.test(text));
}

function squarespaceCost(title, copy, source) {
  const text = `${title} ${copy}`;
  // A complimentary perk or a children's discount does not waive admission.
  if (/\b(?:admission(?:\s+fee)?|tickets?|entry(?:\s+fee)?|registration(?:\s+fee)?)\s*(?:(?:is|are|costs?|from|at|starts? at)\s*)?[:–-]?\s*\$\s*[1-9]\d*/i.test(text)) return "paid";
  if (/^free\b/i.test(title.trim())
    || /\bfree\s+(?:admission|(?:community\s+)?event|(?:live\s+)?concert|workshop|family\s+fun|community\s+crafting|food\s+distribution|with\s+(?:RSVP|registration))\b/i.test(text)
    || /\badmission\s+is\s+free\b/i.test(text)) return "free";
  // Kepler's offers help paying for tickets on the dated event page.
  // https://www.keplers.org/upcoming-events-internal/duran-borsook
  if (source === KEPLERS_SOURCE && /\battend this event but cannot afford a ticket\b/i.test(copy)) return "paid";
  // A ticket/RSVP link or complimentary refreshments does not establish a fee.
  return null;
}

// Shared Squarespace mapping; MHP reads its permitted public HTML pages.
async function fetchSquarespaceEvents(pageUrl, source, defaultCity, defaultVenue, defaultAddress, { now = new Date(), fetchImpl, wait } = {}) {
  console.log(`  ⏳ ${source}...`);
  try {
    let items;
    if (pageUrl === MHP_CALENDAR_URL) {
      items = await fetchMhpItems({ now, headers: { "User-Agent": UA }, fetchImpl });
    } else if (PUBLIC_SQUARESPACE_CALENDARS.has(pageUrl)) {
      // These sites' robots policies exclude ?format=json; their ordinary
      // public calendars link dated HTML pages with exact Event schemas.
      items = await fetchSquarespacePublicItems(pageUrl, { headers: { "User-Agent": UA }, fetchImpl, wait });
    } else {
      const res = await fetch(`${pageUrl}?format=json`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      items = data.upcoming || data.items || [];
    }

    const events = items
      .flatMap((item) => {
        if (!item.startDate || !item.title) return [];
        const start = new Date(item.startDate);
        const end = item.endDate ? new Date(item.endDate) : null;
        const loc = item.location || {};
        const venue = loc.addressTitle || defaultVenue;
        const addr = loc.addressLine1
          ? `${loc.addressLine1}, ${loc.addressLine2 || ""}`.replace(/,\s*$/, "").trim()
          : defaultAddress;
        const city = inferCity(venue, addr) || defaultCity;
        const locality = extractAddressLocality(loc.addressLine2 || addr);
        const desc = item.excerpt
          ? stripHtml(item.excerpt)
          : (item.body ? truncate(stripHtml(item.body)) : "");
        // Excerpts can omit both audience and admission terms. MOAH's Halloween
        // and Collage Capsules previews omit the full bodies' explicit FREE.
        // Use the already-fetched body without lengthening the display copy.
        const eventText = `${desc} ${stripHtml(item.body || "")}`;
        const fullUrl = item.fullUrl
          ? (item.fullUrl.startsWith("http") ? item.fullUrl : pageUrl.replace(/\/[^/]*$/, "") + item.fullUrl)
          : pageUrl;
        const idPrefix = source.toLowerCase().replace(/[^a-z]/g, "");
        const weekendVisits = pageUrl === MOAH_CALENDAR_URL ? moahBayLugOccurrences(item, isoDate(now)) : null;
        // Museums on Squarespace file an exhibition as one item whose start
        // date is opening day. Retain the existing handling for those runs.
        const run = weekendVisits ? null : resolveRunWindow(start, end, now, { title: item.title, description: eventText, venue });
        if (!weekendVisits && !run) return [];
        const slots = weekendVisits ?? [{
          date: isoDate(run.date),
          displayDate: displayDate(run.date),
          time: run.ongoing ? null : displayTime(start),
          endTime: run.ongoing ? null : (end && end.getTime() !== start.getTime() ? displayTime(end) : null),
          ...(run.ongoing ? { ongoing: true } : {}),
        }];
        const category = weekendVisits ? "family"
          : (pageUrl === MHP_CALENDAR_URL ? item.category : undefined) ?? inferCategory(item.title, desc, "", venue);
        const cost = squarespaceCost(item.title, eventText, source);
        const kidFriendly = weekendVisits !== null || squarespaceKidFriendly(item.title, eventText);
        return slots.map(({ description, cost: slotCost = cost, ...slot }) => ({
          id: h(idPrefix, fullUrl, weekendVisits ? slot.date : isoDate(start)),
          title: item.title.trim(),
          ...slot,
          venue,
          address: addr,
          city,
          ...(locality ? { locality } : {}),
          category,
          cost: slotCost,
          description: description ?? desc,
          url: fullUrl,
          source,
          kidFriendly,
        }));
      });

    console.log(`  ✅ ${source}: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  ${source}: ${err.message}`);
    // Manual refreshes publish too. An empty result would bypass Kepler's
    // transient fallback and retire every listing on a single failed detail.
    if (STRICT_EVENT_REFRESH || source === KEPLERS_SOURCE || pageUrl === MOAH_CALENDAR_URL || pageUrl === MHP_CALENDAR_URL) throw err;
    return [];
  }
}

async function fetchEastWestBookshopEvents() {
  return fetchSquarespaceEvents(
    "https://www.eastwestbooks.org/events",
    "East West Bookshop",
    "mountain-view",
    "East West Bookshop",
    "324 Castro St, Mountain View, CA 94041",
  );
}

async function fetchKeplersEvents(options) {
  return fetchSquarespaceEvents(
    "https://www.keplers.org/upcoming-events-internal",
    KEPLERS_SOURCE,
    "palo-alto",
    "Kepler's Books",
    "1010 El Camino Real, Menlo Park, CA 94025",
    options,
  );
}

async function fetchMexicanHeritagePlazaEvents(options) {
  return fetchSquarespaceEvents(
    "https://mhplaza.org/allevents",
    "Mexican Heritage Plaza",
    "san-jose",
    "Mexican Heritage Plaza",
    "1700 Alum Rock Ave, San Jose, CA 95116",
    options,
  );
}

async function fetchMuseumOfAmericanHeritageEvents(options) {
  return fetchSquarespaceEvents(
    MOAH_CALENDAR_URL,
    "Museum of American Heritage",
    "palo-alto",
    "Museum of American Heritage",
    "351 Homer Avenue, Palo Alto, CA 94301",
    options,
  );
}

async function fetchChristmasCrecheEvents({ today = todayPT(), fetchImpl = fetch } = {}) {
  const html = await fetchText(CHRISTMAS_CRECHE_VISIT_URL, { fetchImpl });
  return parseChristmasCrecheVisit(html, today).map((occurrence) => ({
    ...occurrence,
    id: h("christmascreche", occurrence.date),
    title: "Christmas Crèche Exhibit",
    displayDate: displayDate(parseDatePT(occurrence.date)),
    city: "palo-alto",
    category: "family",
    cost: "free",
    kidFriendly: true,
    url: CHRISTMAS_CRECHE_VISIT_URL,
    source: "Christmas Crèche Exhibit",
  }));
}

// Hicklebee's live adapter retired 2026-10-22. Its current robots policy
// excludes named AI crawlers and no approved feed or source permission is
// configured. Keep the pure parser offline; restore live ingestion only with
// an approved source channel. See docs/event-source-refresh.md.

// ── Time backfill ──────────────────────────────────────────────────────────
// For events with no `time` but a `url`, fetch the canonical page and try to
// recover a clock time. Cache results (successes AND failures) so repeat runs
// don't re-fetch the same URLs.

function loadTimeBackfillCache() {
  try {
    if (!existsSync(TIME_BACKFILL_CACHE_PATH)) return {};
    return JSON.parse(readFileSync(TIME_BACKFILL_CACHE_PATH, "utf8"));
  } catch { return {}; }
}

function saveTimeBackfillCache(cache) {
  try {
    writeFileAtomic(TIME_BACKFILL_CACHE_PATH, JSON.stringify(cache, null, 2) + "\n");
  } catch { /* non-fatal */ }
}

// Civic sites and venues print their office hours in the chrome of every page,
// and "Open 9 am-12 pm; Closed for lunch" satisfies the "opens?" label below as
// readily as "Doors open at 7 PM" does. backfillEventTimes() already refuses
// domain-root URLs because of this (Montalvo's homepage gallery hours leaked
// onto every event pointing at the bare domain), but that guard can't help a
// deep page: Monte Sereno's City Hall footer hours became the start time of an
// eight-week police academy on a CivicPlus news item. Reject a candidate whose
// immediate surroundings read as an hours-of-operation block and keep scanning.
// Dropping a time we can't trust is the right failure — a blank beats a wrong
// one on the card.
const BUSINESS_HOURS_CONTEXT =
  /\b(?:hours?|closed|by\s+appointment|lunch|front\s+counter|walk-?ins?|holidays?)\b/i;
// Asymmetric on purpose. An hours label sits right on top of its times
// ("Front counter hours: 10 am-12 pm"), so looking far back only catches
// sentences that merely follow one — "Gallery hours: 10 am-5 pm daily. The
// lecture begins at 6:30 pm" is a real event time and has to survive. The
// trailing side needs more room, because what marks the footer block is the
// rest of the schedule after the first time ("Open 9 am-12 pm; Closed for
// lunch").
const BUSINESS_HOURS_LOOKBEHIND = 30;
const BUSINESS_HOURS_LOOKAHEAD = 70;

/** First capture of `re` whose surroundings don't read as opening hours. */
function matchOutsideBusinessHours(text, re) {
  for (const m of text.matchAll(re)) {
    const matchEnd = m.index + m[0].length;
    const before = text.slice(Math.max(0, m.index - BUSINESS_HOURS_LOOKBEHIND), m.index);
    const after = text.slice(matchEnd, matchEnd + BUSINESS_HOURS_LOOKAHEAD);
    if (BUSINESS_HOURS_CONTEXT.test(before) || BUSINESS_HOURS_CONTEXT.test(after)) continue;
    return m[1];
  }
  return null;
}

function isStanfordTicketEventUrl(url) {
  return /^https:\/\/tickets\.gostanford\.com\/events\/[^/?#]+/i.test(url || "");
}

/** Try to extract a clock time string from arbitrary HTML.
 *  Strategies (in order):
 *   1. JSON-LD Event with startDate that includes a time component
 *   2. <time datetime="..."> tags
 *   3. Meta tags
 *   4. Visible text patterns near event-related labels ("Doors at 7 PM", "7:30 PM")
 *  Returns "H:MM AM/PM" or null.
 */
function extractTimeFromHtml(html, eventDate, sourceUrl) {
  if (!html) return null;

  if (isStanfordTicketEventUrl(sourceUrl)) {
    // Stanford Athletics keeps provisional clocks in JSON-LD and datetime
    // even when the ticket page displays only the date. Require its visible
    // start time to agree with the exact occurrence's Pacific clock.
    const dateAndTime = /<span\b[^>]*>\s*Date\s*&(?:amp;)?\s*time\s*<\/span>\s*<time\b[^>]*\bdatetime=["']([^"']+)["'][^>]*>([\s\S]*?)<\/time>/i.exec(html);
    const displayedTime = dateAndTime?.[2].match(/<span\b[^>]*>\s*((?:1[0-2]|[1-9])(?::[0-5]\d)?\s*[AP]M)\s*<\/span>/i)?.[1];
    const time = isoTimeToClockPT(dateAndTime?.[1], eventDate);
    return time && formatHourClock(displayedTime) === time ? time : null;
  }

  // 1. JSON-LD Event blocks
  const ldMatches = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of ldMatches) {
    const inner = block.replace(/<script[^>]*>|<\/script>/gi, "").trim();
    try {
      const data = JSON.parse(inner);
      const items = Array.isArray(data) ? data : (data["@graph"] ? data["@graph"] : [data]);
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const t = item["@type"];
        const isEvent = t === "Event" || (Array.isArray(t) && t.includes("Event"));
        if (!isEvent) continue;
        const start = item.startDate;
        if (typeof start !== "string") continue;
        const time = isoTimeToClockPT(start, eventDate);
        if (time) return time;
      }
    } catch { /* ignore */ }
  }

  // 2. <time datetime="..."> elements
  const timeTags = html.match(/<time[^>]+datetime=["']([^"']+)["'][^>]*>/gi) || [];
  for (const tag of timeTags) {
    const m = tag.match(/datetime=["']([^"']+)["']/i);
    if (!m) continue;
    const dt = m[1];
    const time = isoTimeToClockPT(dt, eventDate);
    if (time) return time;
  }

  // 3. Meta tags
  const metaPatterns = [
    /<meta[^>]+property=["']event:start_time["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+name=["']event_start_time["'][^>]+content=["']([^"']+)["']/i,
  ];
  for (const re of metaPatterns) {
    const m = html.match(re);
    if (m) {
      const time = isoTimeToClockPT(m[1], eventDate);
      if (time) return time;
    }
  }

  // 4. Visible text patterns. Strip tags first, look at the start of the body.
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    // San Jose Jazz writes "7pm Doors, 8pm showtime". Keep the performance
    // clock next to its date so the dated schedule check still applies.
    .replace(/\b\d{1,2}(?::[0-5]\d)?\s*[ap]m\s+doors\s*,\s*(\d{1,2}(?::[0-5]\d)?\s*[ap]m)\s+showtime\b/gi, "$1 showtime")
    // Arrival logistics are not performance times. Remove the whole labelled
    // time so neither the label matcher nor the generic fallback can use it.
    .replace(/\b(?:parking(?:\s+(?:lot|garage))?|box\s+office)\s+(?:opens?|starts?|begins?)\s*(?:at|:)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, " ");
  // A full dated schedule is stronger than an incidental "show at" phrase.
  // Montalvo's Sarod page puts its 7:30 PM concert above a 5:30 PM art
  // exhibition "before the show". Require the requested date; a different
  // occurrence's schedule cannot fall through to the undated clock guesses.
  const datedSchedules = [...text.matchAll(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\s*(?:[•·|:–—-]|at|@)?\s*(\d{1,2}(?::\d{2})?)\s*(am|pm)\b/gi)];
  if (eventDate && datedSchedules.length) {
    const clocks = new Set();
    for (const match of datedSchedules) {
      const schedule = parseNaturalDateTime(...match.slice(1));
      if (schedule?.date === eventDate) clocks.add(formatHourClock(schedule.time));
    }
    return clocks.size === 1 ? [...clocks][0] : null;
  }
  // Prefer an explicit show/start time over earlier doors or gates times.
  const startMatch = matchOutsideBusinessHours(text, /\b(?:starts?|begins?|show(?:time)?|curtain)\s*(?:at|:)?\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi);
  if (startMatch) return formatHourClock(startMatch);
  const showtime = matchOutsideBusinessHours(text, /\b(\d{1,2}(?::[0-5]\d)?\s*[ap]m)\s+showtime\b/gi);
  if (showtime) return formatHourClock(showtime);
  // Time patterns prefixed by labels like "doors at", "opens", "@".
  // Two regexes — `@` doesn't sit at a word boundary so it needs its own pattern.
  const labelMatch = matchOutsideBusinessHours(text, /\b(?:doors|opens?)\s*(?:at|:)?\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi);
  if (labelMatch) return formatHourClock(labelMatch);
  const atSignMatch = matchOutsideBusinessHours(text, /@\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm))/gi);
  if (atSignMatch) return formatHourClock(atSignMatch);
  // Fallback: first time mention in the first 2KB of body text
  const head = text.slice(0, 2000).replace(
    /\b(\d{1,2}(?::\d{2})?)\s*[-–—]\s*(\d{1,2}(?::\d{2})?)\s*(am|pm)\b/gi,
    (range, start, end, period) => {
      // "2–10 PM" shares its meridiem. Never let the trailing 10 PM become
      // the start. A wrap such as "10–2 PM" is ambiguous; leave it unknown.
      const minutes = (clock) => {
        const [hour, minute = 0] = clock.split(":").map(Number);
        return hour >= 1 && hour <= 12 && minute < 60 ? (hour % 12) * 60 + minute : NaN;
      };
      return minutes(start) <= minutes(end) ? `${start} ${period} – ${end} ${period}` : " ";
    },
  );
  const generalMatch =
    matchOutsideBusinessHours(head, /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/gi);
  if (generalMatch) return formatHourClock(generalMatch);

  return null;
}

export function isEventTimeBackfillCandidate(event) {
  if (event.time || event.ongoing || !event.url || isNonEventOffer(event)) return false;
  // A reviewed source conflict needs confirmation from the organizer. Reading
  // one of those same pages (or its old cache) cannot resolve the conflict.
  if (event.attendanceStatus === "needs-confirmation" || hasUnconfirmedStartTime(event)) return false;
  // A production page lists a run, weekday schedules and special performances.
  // Its first clock (including an old cached clock) cannot date a performance.
  if (event.source === "Palo Alto Players") return false;
  try {
    const url = new URL(event.url);
    if (!/^https?:$/.test(url.protocol)) return false;
    const path = url.pathname.replace(/\/+$/, "");
    // A team homepage or season schedule can show another game's first pitch
    // or puck drop. Exclude these before reading any cached page time.
    if ((url.hostname === "www.milb.com" && path === "/san-jose")
        || (url.hostname === "www.nhl.com" && path === "/sharks/schedule")) return false;
    // Stanford's ticket promotion pages list unrelated games with their own
    // clocks. Even a cached clock from one of these pages is not event evidence.
    if (url.hostname === "tickets.gostanford.com" && /^\/p\//i.test(path)) return false;
    // Homepages, calendars, and venue overviews describe many occurrences.
    // Their first clock time cannot establish this particular event's start.
    // Check before cache lookup: Frost's overview cached 4 PM for three dates.
    return path !== "" && !/\/events$|\/venues?\/[^/]+$/i.test(path);
  } catch { return false; }
}

async function backfillEventTimes(events) {
  const cache = loadTimeBackfillCache();
  const candidates = events.filter(isEventTimeBackfillCandidate);
  if (candidates.length === 0) {
    saveTimeBackfillCache(cache);
    return;
  }

  console.log(`\n🕒 Time backfill: ${candidates.length} events with no time + URL`);
  let cacheHits = 0, fetched = 0, recovered = 0, failed = 0;

  const concurrency = 6;
  for (let i = 0; i < candidates.length; i += concurrency) {
    const batch = candidates.slice(i, i + concurrency);
    await Promise.all(batch.map(async (e) => {
      const cacheKey = `${e.url}|${e.date}`;
      const stanfordTicket = isStanfordTicketEventUrl(e.url);
      // Ignore legacy placeholders and let the next refresh recover a game
      // whose organizer has now published an official start.
      if (!stanfordTicket && Object.prototype.hasOwnProperty.call(cache, cacheKey)) {
        cacheHits++;
        if (cache[cacheKey]) { e.time = cache[cacheKey]; recovered++; }
        return;
      }
      try {
        const res = await fetch(e.url, {
          headers: { "User-Agent": UA },
          signal: AbortSignal.timeout(10_000),
          redirect: "follow",
        });
        if (!res.ok || !isEventTimeBackfillCandidate({ url: res.url })
            || (stanfordTicket && !isStanfordTicketEventUrl(res.url))) {
          if (!stanfordTicket) cache[cacheKey] = null;
          failed++;
          return;
        }
        const html = await res.text();
        fetched++;
        const time = extractTimeFromHtml(html, e.date, res.url);
        if (!stanfordTicket) cache[cacheKey] = time || null;
        if (time) { e.time = time; recovered++; }
        else { failed++; }
      } catch {
        if (!stanfordTicket) cache[cacheKey] = null;
        failed++;
      }
    }));
  }

  saveTimeBackfillCache(cache);
  console.log(`   cache hits:    ${cacheHits}`);
  console.log(`   fetched:       ${fetched}`);
  console.log(`   times found:   ${recovered}`);
  console.log(`   no time:       ${failed}`);
}

export async function backfillVerifiedEventTimes(events, { backfill = backfillEventTimes } = {}) {
  await backfill(events);
  // A recovered clock can make a dated source correction match for the first
  // time. Canonicalize its URL and venue before publication and deduplication.
  for (const event of events) Object.assign(event, applyVerifiedEventFacts(event, { preserveTicketSlotTime: true }));
}

/** Normalize a time string like "7:30 pm" / "7 PM" / "19:30" to "H:MM AM/PM". */
function formatHourClock(s) {
  if (!s || typeof s !== "string") return null;
  const trimmed = s.trim();
  // Already 12-hour with am/pm
  let m = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (m) {
    const h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const ampm = m[3].toUpperCase();
    return min === 0 ? `${h}:00 ${ampm}` : `${h}:${String(min).padStart(2, "0")} ${ampm}`;
  }
  // 24-hour "HH:MM"
  m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const h24 = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h24 === 0 && min === 0) return null;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 === 0 ? 12 : (h24 > 12 ? h24 - 12 : h24);
    return min === 0 ? `${h12}:00 ${ampm}` : `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
  }
  return null;
}

/** Offset-bearing datetimes are instants; only naive clocks are Pacific wall time. */
function isoTimeToClockPT(iso, eventDate) {
  if (typeof iso !== "string" || !/T\d{2}:\d{2}/.test(iso)) return null;
  const instant = parseDatePT(iso);
  // Match the Pacific occurrence date after conversion. A Thursday evening
  // game can have a Friday UTC date; a same-UTC-date game can be Wednesday.
  if (!instant || (eventDate && isoDate(instant) !== eventDate)) return null;
  return displayTime(instant);
}

// Linden Tree Books (Los Altos) — handled by playwright-scrapers.mjs
// (`scrapeLindenTree`). The old HTTP-fetch path was kept here for redundancy
// but always won dedup with a stale 170 State St address (correct is 265) and
// junk date-string descriptions like "Sunday, June 14 at 10:30am", so it
// was dropped in favor of the playwright path's clean output.

// ── San Jose Downtown Association (Tribe Events REST API) ──
// Covers City Lights Theater, San Jose Museum of Art events, SoFA district, First Fridays, etc.

// RETIRED 2026-08-24 — no longer in the source list; see the retirement note at
// its former `source(...)` registration. Kept, like fetchSjMuseumOfArtEvents,
// so the normalization it taught us stays readable. Do not re-register it
// without a sanctioned feed from SJDA.
async function fetchSjdaEvents() {
  console.log("  ⏳ SJDA (Downtown San Jose)...");
  try {
    const events = [];
    const now = new Date();
    const perPage = 50;
    // Paginate — API has 1000+ events, but we only need the next 180 days
    const maxDate = new Date(now.getTime() + 180 * 86400000);
    const startStr = todayPT();
    const endStr = maxDate.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

    for (let page = 1; page <= 10; page++) {
      const url = `https://sjdowntown.com/wp-json/tribe/events/v1/events?per_page=${perPage}&page=${page}&start_date=${startStr}&end_date=${endStr}`;
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) {
        // `break` was this loop's end-of-pagination signal, so a refusal on the
        // very first page returned an empty array that looked exactly like
        // "downtown has nothing on" — and the per-source regression guard then
        // blocked the whole refresh because SJDA "lost 332 still-upcoming
        // records". sjdowntown.com began answering 403 on 2026-08-24; report
        // that honestly as a source error (which sourceRegressionProblems skips
        // and the failure tolerance absorbs) and stop requesting further pages
        // from a host that just told us no.
        if (page === 1) {
          throw new Error(`sjdowntown.com refused the events API: HTTP ${res.status}`);
        }
        console.log(`  ⚠️  SJDA: page ${page} returned HTTP ${res.status}; keeping ${events.length} events from earlier pages`);
        break;
      }
      const data = await res.json();
      const pageEvents = data.events || [];
      if (pageEvents.length === 0) break;

      for (const e of pageEvents) {
        if (e.hide_from_listings || e.is_virtual) continue;
        const title = (typeof e.title === "string" ? e.title : e.title?.rendered || "").replace(/<[^>]+>/g, "").trim();
        if (!title) continue;

        const start = parseDatePT(e.start_date);
        if (!start || start < now) continue;
        const end = e.end_date ? parseDatePT(e.end_date) : null;
        // All-day / multi-day exhibits: skip the synthetic 00:00–23:59
        // window — there is no real start time to surface.
        const isAllDay = e.all_day === true || e.all_day === "true";

        const rawVenue = typeof e.venue === "object" && e.venue
          ? (e.venue.venue || "").trim()
          : "";
        // SJDA's WP API sometimes returns a raw street address as the venue
        // string. cleanVenue strips out address blobs and returns "" so the
        // fallback ("Downtown San Jose") kicks in.
        const venue = cleanVenue(rawVenue);
        // Only build a joined address when SJDA actually supplies a street.
        // When e.venue.address is empty the old join produced a bare
        // ", San Jose" tail (the `city` field already carries san-jose), which
        // surfaced as a stray leading-comma address on cards.
        const addr = (() => {
          if (typeof e.venue !== "object" || !e.venue) return "";
          const street = (e.venue.address || "").replace(/[\s,]+$/, "").trim();
          return street ? `${street}, ${e.venue.city || "San Jose"}` : "";
        })();
        const desc = e.excerpt
          ? truncate(stripHtml(typeof e.excerpt === "string" ? e.excerpt : e.excerpt?.rendered || ""))
          : "";
        const cats = (e.categories || []).map((c) => c.name || "").join(" ");
        const cost = e.cost
          ? (/free/i.test(e.cost) ? "free" : "paid")
          : "paid";

        events.push({
          id: h("sjda", e.url || title, isoDate(start)),
          title,
          date: isoDate(start),
          displayDate: displayDate(start),
          time: isAllDay ? null : displayTime(start),
          endTime: isAllDay ? null : (end && end.getTime() !== start.getTime() ? displayTime(end) : null),
          venue: venue || "Downtown San Jose",
          address: addr,
          city: "san-jose",
          category: inferCategory(title, desc, cats, venue),
          cost,
          description: desc,
          url: e.url || "https://sjdowntown.com/dtsj-events/",
          source: "SJDA",
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(title + " " + desc + " " + cats),
        });
      }

      if (page >= (data.total_pages || 1)) break;
      await new Promise((r) => setTimeout(r, 300)); // polite delay
    }

    console.log(`  ✅ SJDA (Downtown San Jose): ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  SJDA: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── San Jose Museum of Art (Drupal Views with <time> tags) ──

const SJMA_BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

// SJMA's listing page only ever stores UTC-noon timestamps for "all-day"
// records, so the calendar widget can't tell us when an event actually
// starts. The detail page, however, embeds the real time inside Drupal
// `field__item` divs (e.g. <div class="field__item">3:30pm</div> or
// "6–9pm" inside the body copy). Fetch the detail page and parse it.
async function fetchSjmaDetailTime(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": SJMA_BROWSER_UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { time: null, endTime: null };
    const html = await res.text();
    return extractSjmaTimeFromHtml(html);
  } catch {
    return { time: null, endTime: null };
  }
}

// Pulled out so it's testable without network. Looks for a structured
// `field__item` time value first, then falls back to the first time-range
// in the body.
function extractSjmaTimeFromHtml(html) {
  // Strip tags inside structured field items so we can pattern-match cleanly.
  const fieldItems = [...html.matchAll(/<div class="field__item">([\s\S]*?)<\/div>/g)]
    .map((m) => m[1].replace(/<[^>]+>/g, "").trim())
    .filter(Boolean);

  // Prefer a time-range like "6–9pm", "1-4pm", "10:30am-noon"
  const rangeRe = /\b(\d{1,2}(?::\d{2})?)\s*[-–—]\s*(\d{1,2}(?::\d{2})?)\s*([ap]\.?m\.?)\b/i;
  // Single time like "3:30pm" or "6 PM"
  const singleRe = /\b(\d{1,2}(?::\d{2})?)\s*([ap]\.?m\.?)\b/i;

  for (const item of fieldItems) {
    const r = item.match(rangeRe);
    if (r) return { time: normalizeTimeStr(r[1], r[3]), endTime: normalizeTimeStr(r[2], r[3]) };
    const s = item.match(singleRe);
    // Skip obviously-not-event-time field items (e.g. dates with no time).
    if (s && !/\bday|date|monday|tuesday|wednesday|thursday|friday|saturday|sunday\b/i.test(item)) {
      return { time: normalizeTimeStr(s[1], s[2]), endTime: null };
    }
  }

  // Fallback: scan plain body text for a range, then a single time.
  const bodyText = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
  const r = bodyText.match(rangeRe);
  if (r) return { time: normalizeTimeStr(r[1], r[3]), endTime: normalizeTimeStr(r[2], r[3]) };
  return { time: null, endTime: null };
}

function normalizeTimeStr(num, ampm) {
  const period = ampm.toLowerCase().replace(/\./g, "").toUpperCase(); // "AM" | "PM"
  const hasMinutes = num.includes(":");
  const hourPart = hasMinutes ? num.split(":")[0] : num;
  const minPart = hasMinutes ? num.split(":")[1] : "00";
  return `${parseInt(hourPart, 10)}:${minPart.padStart(2, "0")} ${period}`;
}

// SJMA's calendar occasionally lists cross-promotions for other venues (e.g.
// a San Jose Giants game) that the Drupal Views scrape stamps with SJMA's own
// venue/address regardless. We can't resolve the real off-site venue from the
// listing alone, so drop rather than publish a wrong "Directions" address —
// conservative: only titles matching an obvious sports-team-vs pattern.
const SJMA_CROSS_PROMO_TITLE_RE = /\bvs\.?\s|\bversus\b/i;

async function fetchSjMuseumOfArtEvents() {
  console.log("  ⏳ San Jose Museum of Art...");
  try {
    const res = await fetch("https://sjmusart.org/calendar", {
      headers: { "User-Agent": SJMA_BROWSER_UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const html = await res.text();

    const events = [];
    const now = new Date();
    const detailFetches = [];

    // Also grab links near each pair
    const rows = html.split(/views-row/).slice(1);
    for (const row of rows) {
      const timeMatch = row.match(/<time[^>]*datetime="([^"]*)"/);
      const titleMatch = row.match(/<h[23][^>]*>(.*?)<\/h[23]>/s);
      const linkMatch = row.match(/href="(\/[^"]*(?:event|program|exhibition)[^"]*)"/);
      if (!timeMatch || !titleMatch) continue;

      const dateStr = timeMatch[1]; // "2026-04-11T12:00:00Z"
      const start = new Date(dateStr);
      if (isNaN(start.getTime()) || start < now) continue;

      const rawTitle = titleMatch[1].replace(/<[^>]+>/g, "").trim();
      // Normalize "Sjma" → "SJMA" (Drupal sometimes lowercases the acronym)
      const title = rawTitle.replace(/\bSjma\b/g, "SJMA");
      if (!title || /registration|camp/i.test(title)) continue;
      if (SJMA_CROSS_PROMO_TITLE_RE.test(title)) continue; // off-site cross-promotion, wrong venue data

      const url = linkMatch
        ? `https://sjmusart.org${linkMatch[1]}`
        : "https://sjmusart.org/calendar";

      // SJMA Drupal stores all-day events as UTC noon (2026-04-19T12:00:00Z = 5am PDT).
      // Treat any SJMA event before 7am local as "no specific time" rather than 5am.
      const ptHour = parseInt(start.toLocaleTimeString("en-US", { hour: "2-digit", hour12: false, timeZone: "America/Los_Angeles" }));
      const sjmaTime = ptHour < 7 ? null : displayTime(start);
      const evt = {
        id: h("sjma", url, isoDate(start)),
        title,
        date: isoDate(start),
        displayDate: displayDate(start),
        time: sjmaTime,
        endTime: null,
        venue: "San Jose Museum of Art",
        address: "110 S Market St, San Jose, CA 95113",
        city: "san-jose",
        category: "arts",
        cost: "paid",
        description: "",
        url,
        source: "San Jose Museum of Art",
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(title),
      };
      events.push(evt);

      // Queue a detail-page fetch when the listing tells us nothing useful
      // about the time and we have a real event URL to look it up on.
      if (!evt.time && /\/event\//.test(url)) {
        detailFetches.push(async () => {
          const { time, endTime } = await fetchSjmaDetailTime(url);
          if (time) {
            evt.time = time;
            evt.endTime = endTime;
          }
        });
      }
    }

    if (detailFetches.length > 0) {
      // Concurrency cap of 4 so we stay polite to sjmusart.org.
      const queue = [...detailFetches];
      const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
        while (queue.length > 0) {
          const job = queue.shift();
          if (job) await job();
        }
      });
      const before = events.filter((e) => !e.time).length;
      await Promise.all(workers);
      const resolved = before - events.filter((e) => !e.time).length;
      console.log(`  ↳ SJMA detail-page time backfill: resolved ${resolved}/${detailFetches.length} no-time entries`);
    }

    console.log(`  ✅ San Jose Museum of Art: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  San Jose Museum of Art: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// JAMsj live collection retired 2026-10-23: its robots policy explicitly
// excludes GPTBot and ClaudeBot. Keep request code and source registration
// absent; another host, header, export, or browser is not source permission.

// ── Historical VBO parsers (offline fixtures only) ──

function decodePearText(value = "") {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&rsquo;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPearHtml(value = "") {
  return decodePearText(stripHtml(value));
}

function parsePearDateRange(rangeText) {
  const match = decodePearText(rangeText).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4}))?/);
  if (!match) return null;

  const startMonth = parseInt(match[1], 10);
  const startDay = parseInt(match[2], 10);
  const startYear = parseInt(match[3], 10);
  const endMonth = match[4] ? parseInt(match[4], 10) : startMonth;
  const endDay = match[5] ? parseInt(match[5], 10) : startDay;
  const endYear = match[6] ? parseInt(match[6], 10) : startYear;

  return {
    startMonth,
    startDay,
    startYear,
    endMonth,
    endDay,
    endYear,
    startDate: `${startYear}-${String(startMonth).padStart(2, "0")}-${String(startDay).padStart(2, "0")}`,
    endDate: `${endYear}-${String(endMonth).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`,
  };
}

function parsePearOccurrences(sliderHtml, rangeText) {
  const months = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  const range = parsePearDateRange(rangeText);
  const currentYear = new Date().getFullYear();
  const occurrences = [];
  const seen = new Set();
  const re = /DateMonth[^>]*>\s*([A-Za-z]{3,9})[\s\S]*?DateDay[^>]*>\s*(\d{1,2})[\s\S]*?WeekDayTime[^>]*>\s*-\s*([^<]+)/gi;

  let match;
  while ((match = re.exec(sliderHtml)) !== null) {
    const month = months[match[1].slice(0, 3).toLowerCase()];
    const day = parseInt(match[2], 10);
    if (!month || !day) continue;

    let year = range?.startYear ?? currentYear;
    let date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (range && date < range.startDate && range.endYear > range.startYear) {
      year = range.endYear;
      date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    if (range && (date < range.startDate || date > range.endDate)) continue;

    const time = match[3]
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\s*(am|pm)$/i, (_, suffix) => ` ${suffix.toUpperCase()}`);
    const key = `${date}|${time}`;
    if (seen.has(key)) continue;
    seen.add(key);
    occurrences.push({ date, time });
  }

  return occurrences;
}

// Live VBO occurrence collection retired 2026-10-24; its /v*/ paths are
// excluded by robots.txt. See docs/event-source-refresh.md. Parsers stay offline.

// ── Sunnyvale Community Players historical parser fixtures ──
// Live collection is retired with the other VBO occurrence adapters above.

const SCP_SITE_URL = "https://www.sunnyvaleplayers.org/";
const SCP_CALENDAR_URL = "https://www.sunnyvaleplayers.org/season-calendar/";

const scpKey = (value = "") => String(value).toLowerCase().replace(/&[a-z]+;|&#\d+;/g, "").replace(/[^a-z0-9]/g, "");

/** Map a VBO show title to its sunnyvaleplayers.org show page, if the site links one. */
function scpShowPageUrl(title, siteHtml) {
  const titleKey = scpKey(title);
  if (!titleKey) return null;
  let best = null;
  let bestLength = 0;
  for (const [, path] of String(siteHtml || "").matchAll(/href="https:\/\/www\.sunnyvaleplayers\.org\/([a-z0-9-]+)\/?"/gi)) {
    const pathKey = scpKey(path);
    // Exact ("rent" → /rent/) or a long tail ("Disney's Descendants: The
    // Musical" → /descendantsthemusical/). Short tails are too loose.
    const ok = pathKey === titleKey || (pathKey.length >= 8 && titleKey.endsWith(pathKey));
    if (ok && pathKey.length > bestLength) {
      best = path.toLowerCase();
      bestLength = pathKey.length;
    }
  }
  return best ? `${SCP_SITE_URL}${best}/` : null;
}

const SCP_PRODUCTION_RE = /^((?:[\w.]+\s+){0,2}Production)\s*[-–—:]\s*/i;
const SCP_RUNTIME_RE = /Approximate Running Time:\s*([^()]*?\(including intermission\)|[^.]*?minutes)\s*/i;
const SCP_RATING_RE = /\bRating:\s*(G|PG-13|PG|R)\b\s*/;

/**
 * VBO intro text reads "Main Stage Production- <title> Approximate Running
 * Time: 2 hour and 30 minutes (including intermission) Rating: PG-13 <synopsis>".
 * Lead with the synopsis. The rating only feeds the kid flag: VBO and the show
 * page disagree on Rent (PG-13 vs R), so it isn't printed as fact.
 */
function parseScpIntro(text, title) {
  let rest = String(text || "").trim();
  const production = rest.match(SCP_PRODUCTION_RE)?.[1] ?? "";
  rest = rest.replace(SCP_PRODUCTION_RE, "");
  const escapedTitle = String(title || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (escapedTitle) rest = rest.replace(new RegExp(`^${escapedTitle}\\s*`, "i"), "");
  const runtime = rest.match(SCP_RUNTIME_RE)?.[1]?.trim() ?? "";
  const rating = rest.match(SCP_RATING_RE)?.[1] ?? "";
  const synopsis = rest.replace(SCP_RUNTIME_RE, "").replace(SCP_RATING_RE, "").trim();
  const runLine = runtime
    ? ` Running time: about ${runtime.replace(/\b(\d+) hour\b/, (m, n) => (n === "1" ? m : `${n} hours`))}.`
    : "";
  return { description: `${synopsis}${runLine}`.trim(), rating, production };
}

// Live VBO occurrence collection retired 2026-10-24; its /v*/ paths are
// excluded by robots.txt. See docs/event-source-refresh.md. Parsers stay offline.

// ── Performing arts calendars ──

function cleanEscapedCalendarText(value = "") {
  return stripHtml(String(value)
    .replace(/\\n/g, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\"))
    .replace(/\s+/g, " ")
    .trim();
}

const BAD_EXTRACTED_IMAGE_URL = /(?:^|[/_\-.])(?:logo|icon|favicon|default(?:[-_]image)?|placeholder|empty|blank|spacer|sprite|og[-_]default|share[-_]image|social[-_]share)(?:[/_\-.]|$)/i;
const BAD_EXTRACTED_IMAGE_ATTR = /\b(?:icon|favicon|header|footer|sticky|newsletter|bloom|social|share|avatar)\b/i;

function decodeHtmlAttr(value = "") {
  return String(value || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function attrValue(attrs, name) {
  const m = String(attrs || "").match(new RegExp(`\\b${name}\\s*=\\s*(['"])([\\s\\S]*?)\\1`, "i"));
  return m ? decodeHtmlAttr(m[2]) : "";
}

function absolutizeImageUrl(url, baseUrl = "") {
  const raw = decodeHtmlAttr(url).trim();
  if (!raw || /^(?:data|javascript):/i.test(raw)) return "";
  try {
    return baseUrl ? new URL(raw, baseUrl).toString() : raw;
  } catch {
    return raw;
  }
}

function bestSrcsetUrl(srcset, baseUrl = "") {
  const candidates = decodeHtmlAttr(srcset)
    .split(",")
    .map((part) => {
      const bits = part.trim().split(/\s+/);
      const url = absolutizeImageUrl(bits[0], baseUrl);
      const descriptor = bits[1] || "";
      const width = descriptor.endsWith("w") ? parseInt(descriptor, 10) : 0;
      const density = descriptor.endsWith("x") ? parseFloat(descriptor) * 1000 : 0;
      return { url, score: width || density || 1 };
    })
    .filter((c) => c.url);
  return candidates.sort((a, b) => b.score - a.score)[0]?.url || "";
}

function imageScore({ url, attrs = "", source = "img", index = 0 }) {
  if (!url || BAD_EXTRACTED_IMAGE_URL.test(url)) return -Infinity;
  if (BAD_EXTRACTED_IMAGE_ATTR.test(attrs)) return -Infinity;

  const width = Number(attrValue(attrs, "width")) || 0;
  const height = Number(attrValue(attrs, "height")) || 0;
  if ((width && width <= 40) || (height && height <= 40)) return -Infinity;

  let score = source === "meta" ? 30 : 20;
  if (/\/wp-content\/uploads\//i.test(url)) score += 12;
  if (/\.(?:jpe?g|png|webp)(?:[?#]|$)/i.test(url)) score += 4;
  if (width >= 100 && height >= 100) score += 20;
  if (Math.max(width, height) >= 600) score += 6;
  if (/\b(?:wp-image|size-|alignleft|alignright|featured|poster)\b/i.test(attrs)) score += 10;
  if (/\b(?:loading|lazy|decode|fetchpriority)\b/i.test(attrs)) score += 2;
  score -= index * 0.01;
  return score;
}

function extractFirstImageUrl(html = "", baseUrl = "") {
  const candidates = [];
  let index = 0;

  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=['"](?:og:image(?::secure_url)?|twitter:image)['"][^>]+content=['"]([^'"]+)['"][^>]*>/gi)) {
    candidates.push({ url: absolutizeImageUrl(m[1], baseUrl), source: "meta", attrs: m[0], index: index++ });
  }
  for (const m of html.matchAll(/<meta[^>]+content=['"]([^'"]+)['"][^>]+(?:property|name)=['"](?:og:image(?::secure_url)?|twitter:image)['"][^>]*>/gi)) {
    candidates.push({ url: absolutizeImageUrl(m[1], baseUrl), source: "meta", attrs: m[0], index: index++ });
  }
  for (const m of html.matchAll(/<link[^>]+rel=['"]image_src['"][^>]+href=['"]([^'"]+)['"][^>]*>/gi)) {
    candidates.push({ url: absolutizeImageUrl(m[1], baseUrl), source: "meta", attrs: m[0], index: index++ });
  }
  for (const m of html.matchAll(/<img\b([^>]+)>/gi)) {
    const attrs = m[1];
    const url = bestSrcsetUrl(attrValue(attrs, "srcset"), baseUrl)
      || absolutizeImageUrl(attrValue(attrs, "src"), baseUrl);
    candidates.push({ url, source: "img", attrs, index: index++ });
  }

  return candidates
    .map((candidate) => ({ ...candidate, score: imageScore(candidate) }))
    .filter((candidate) => Number.isFinite(candidate.score))
    .sort((a, b) => b.score - a.score)[0]?.url || "";
}

function contentImageHtml(html = "") {
  const start = String(html).search(/<div[^>]+class=['"][^'"]*(?:post-content|entry-content)[^'"]*['"][^>]*>/i);
  if (start < 0) return html;
  const body = html.slice(start);
  const end = body.search(/<(?:footer|script)\b|<div[^>]+class=['"][^'"]*(?:fusion-footer|footer-widget|et_bloom|et_social)[^'"]*['"][^>]*>/i);
  return end > 0 ? body.slice(0, end) : body;
}

function normalizeLinkText(value = "") {
  return stripHtml(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findInternalContentPageByTitle(html = "", title = "", baseUrl = "") {
  const wanted = normalizeLinkText(title);
  if (!wanted) return "";
  const base = baseUrl ? new URL(baseUrl) : null;
  for (const m of html.matchAll(/<a\b([^>]+)>([\s\S]*?)<\/a>/gi)) {
    const label = normalizeLinkText(m[2]);
    if (label !== wanted) continue;
    const href = attrValue(m[1], "href");
    if (!href) continue;
    try {
      const url = base ? new URL(href, base).toString() : href;
      if (base && new URL(url).host !== base.host) continue;
      if (/\/events\//i.test(new URL(url).pathname)) continue;
      return url;
    } catch {
      continue;
    }
  }
  return "";
}

function parseNaturalDateTime(monthName, day, year, time, ampm) {
  const months = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  };
  const month = months[monthName.toLowerCase().replace(/\.$/, "").slice(0, monthName.toLowerCase().startsWith("sept") ? 4 : 3)];
  if (!month) return null;
  const date = `${year}-${String(month).padStart(2, "0")}-${String(parseInt(day, 10)).padStart(2, "0")}`;
  const clock = `${time} ${ampm.toUpperCase()}`.replace(/^(\d{1,2}):(\d{2})\s+/, (_, h, m) => `${parseInt(h, 10)}:${m} `);
  return { date, time: clock };
}

// sanjosetheaters.org folded into sanjose.org (Visit San Jose) in September
// 2026 and its old iCal export began answering 200 with an HTML page — read
// the header of scripts/lib/san-jose-theaters-events.mjs before touching this.
// Every failure below throws, strict mode or not: an empty array here is what
// the per-source regression guard reads as "59 shows vanished" and blocks the
// whole refresh on, while a thrown error is skipped by that guard, absorbed by
// the source-failure tolerance, and reported as one degraded source.
async function fetchSanJoseTheatersEvents({ previousEvents = readJsonFile(OUT_PATH)?.events ?? [] } = {}) {
  console.log("  ⏳ San Jose Theaters...");
  const today = todayPT();
  const horizon = isoDate(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000));
  try {
    const listings = parseTheaterListings(
      await fetchText(SAN_JOSE_THEATERS_LISTINGS_URL, {
        timeout: 30_000,
        headers: { Accept: "application/json" },
      }),
    ).filter((item) => listingOverlapsWindow(item, { today, horizon }));
    if (!listings.length) throw new Error("no theater listings inside the 180-day window");

    const checkedAt = new Date().toISOString();
    const events = [];
    const skipped = {};
    let attempted = 0;
    let failures = 0;
    let next = 0;
    // ~90 detail pages of ~150 KB each; four at a time keeps this adapter from
    // crowding the shared adapter pool.
    await Promise.all(Array.from({ length: Math.min(4, listings.length) }, async () => {
      while (next < listings.length) {
        const item = listings[next++];
        const early = listingSkipReason(item);
        if (early) {
          skipped[early] = (skipped[early] || 0) + 1;
          continue;
        }
        const url = listingUrl(item);
        let detail;
        attempted += 1;
        try {
          if (!url) throw new Error("listing has no link");
          detail = parseTheaterEventPage(await fetchText(url, { timeout: 20_000 }));
        } catch (err) {
          failures += 1;
          console.log(`  ↳ San Jose Theaters page failed (${url || item.title}): ${err.message}`);
          if (url && isTransientSourceError(err) && !isEventExplicitlyInactive({
            title: item.title, description: item.field_event_description,
          })) {
            // The current index still lists the date and venue. Keep only
            // exact occurrences whose clocks were verified on this detail page.
            const { start, end, dates } = listingDateRange(item);
            const listedDates = dates.length ? dates : start === end ? [start] : [];
            const matchesListing = theaterListingMatcher(item);
            const retained = previousEvents.filter((event) => {
              const evidence = event.occurrenceEvidence;
              return event.source === "San Jose Theaters" && matchesListing(event) && listedDates.includes(event.date)
                && event.date >= today && event.date <= horizon
                && event.time && !isEventExplicitlyInactive(event)
                && evidence?.kind === "first-party-occurrence-page" && evidence.sourceUrl === event.url
                && evidence.date === event.date && evidence.time === event.time
                && Number.isFinite(Date.parse(evidence.checkedAt));
            });
            events.push(...retained);
            if (retained.length) {
              console.log(`  ↳ San Jose Theaters retained ${retained.length} previously verified performance(s) for ${url}`);
            }
          }
          continue;
        }

        const title = stripHtml(item.title).replace(/\s+/g, " ").trim();
        if (!title || isBlockedEvent(title)) continue;
        const copy = stripHtml(detail.descriptionHtml).replace(/\s+/g, " ").trim();
        const listedVenue = resolveTheaterVenue({
          whereVenue: detail.whereVenue,
          whereAddress: detail.whereAddress,
          listingVenue: item.venue,
          description: copy,
        });
        const { performances, skip, verifiedSource } = listedVenue
          ? theaterPerformances(item, detail)
          : { performances: [], skip: "venue is not one of the four theaters" };
        if (skip) {
          skipped[skip] = (skipped[skip] || 0) + 1;
          continue;
        }

        // A leading ticket notice can leave the excerpt with no program
        // details after truncation. Keep the notice in attendanceNote below.
        const programCopy = copy.replace(/^(?:Please note:\s*)?A ticket(?:ing)? link is coming soon[!.]\s+(?=\S)/i, "");
        const description = truncate(stripBareUrls(programCopy));
        const categories = stripHtml(item.categories || "");
        // The venue lists admission restrictions after the short description.
        const ageRestriction = copy.match(/\bstrictly for audiences aged (\d{1,2}) and (?:above|older|up)\b/i)
          ?? copy.match(/\bages?\s+(\d{1,2})\s*\+\s+only\b/i);
        const minimumAge = Number(ageRestriction?.[1] ?? 0);
        const ticketLinkPending = !detail.hasBookingLink && /\bticket(?:ing)? link is coming soon\b/i.test(copy);
        const attendanceNote = [
          minimumAge ? `Admission is limited to ages ${minimumAge} and up.` : null,
          ticketLinkPending ? "The venue says a ticket link is coming soon." : null,
        ].filter(Boolean).join(" ");
        // "The Simon & Garfunkel Story" is a biography. Only storytime
        // or an independent family signal should put it in the Kids filter.
        const kidFriendly = minimumAge < 13 && (/\bKids\s*&\s*Family\b/i.test(categories)
          || /\b(kid|child|family|story[ -]?time|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|cmt|bluey|disney)\b/i.test(title));
        for (const { date, time } of performances) {
          if (date < today || date > horizon) continue;
          const program = verifiedNewHopePerformance(item, listedVenue, date, time);
          const venue = program?.venue ?? listedVenue;
          const eventUrl = program?.url ?? verifiedSource?.url ?? url;
          events.push({
            id: h("sanjosetheaters", program?.listingUrl ?? url, date, time),
            title,
            date,
            displayDate: displayDate(parseDatePT(date)),
            time,
            endTime: null,
            venue,
            address: SAN_JOSE_THEATER_ADDRESSES[venue],
            city: "san-jose",
            category: theaterCategoryFromSource({
              title, categories, description: copy, fallback: inferCategory(title, description, "", venue),
            }),
            cost: ticketLinkPending ? null : "paid",
            ...(attendanceNote ? { attendanceNote } : {}),
            ...(minimumAge >= 18 ? { sourceAudiences: [`Adults, ages ${minimumAge}+`] } : {}),
            description,
            url: eventUrl,
            source: "San Jose Theaters",
            ...(detail.image ? { image: detail.image } : {}),
            occurrenceEvidence: {
              kind: "first-party-occurrence-page",
              sourceUrl: eventUrl,
              date,
              // One production page can list a matinee and an evening show.
              // Deduplication needs the sourced clock to keep both sessions.
              time,
              checkedAt: program?.checkedAt ?? verifiedSource?.checkedAt ?? checkedAt,
            },
            kidFriendly,
          });
        }
      }
    }));

    // One flaky page shouldn't fail a refresh, but a site change that breaks
    // most of them must not read as a quiet season.
    if (failures > attempted / 5) {
      throw new Error(`${failures}/${attempted} sanjose.org theater pages failed`);
    }
    if (!events.length) throw new Error("no upcoming performances parsed from sanjose.org");

    events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
    const skipNote = Object.entries(skipped).map(([why, n]) => `${n} ${why}`).join(", ");
    console.log(
      `  ✅ San Jose Theaters: ${events.length} events from ${listings.length} listings`
        + (skipNote ? ` (skipped: ${skipNote})` : ""),
    );
    return events;
  } catch (err) {
    console.log(`  ⚠️  San Jose Theaters: ${err.message}`);
    throw err;
  }
}

async function fetchSouthBayMusicalTheatreEvents() {
  console.log("  ⏳ South Bay Musical Theatre...");
  // The season separates its concert series from staged musicals, even
  // when the title omits "concert". https://southbaymt.com/shows/2026-27/
  const shows = [
    ["in-the-heights", "arts"],
    ["ouam", "arts"],
    ["holiday-sunshine", "music"],
    ["come-from-away", "arts"],
    ["musicomedy", "music"],
    ["southpacific2027", "arts"],
    ["candide", "music"],
  ];
  const today = todayPT();
  const events = [];

  for (const [slug, category] of shows) {
    const pageUrl = `https://southbaymt.com/shows/ticket-sales/${slug}/`;
    try {
      const html = await fetchText(pageUrl, { timeout: 20_000 });
      const title = cleanEscapedCalendarText(html.match(/<title[^>]*>([^<]+)/i)?.[1] || "")
        .replace(/\s+(?:[-–]\s+)?South Bay Musical Theatre\s*$/i, "");
      if (!title) continue;
      const bodyText = cleanEscapedCalendarText(html)
        .replace(/\s+/g, " ")
        .trim();
      const sectionStart = bodyText.search(/SHOW DATES\s*(?:&|AND)?\s*TIMES|DATES\s*(?:&|AND)?\s*TIMES/i);
      let dateText = sectionStart >= 0 ? bodyText.slice(sectionStart, sectionStart + 2500) : bodyText;
      if (slug === "come-from-away") {
        // The season brochure confirms the closing matinee's year.
        // https://southbaymt.com/wp-content/uploads/2026/02/season-64-brochure-final-spreads.pdf
        dateText = dateText.replace(
          /\bSaturday, February 13, 2026 at 2:30 pm\b/i,
          "Saturday, February 13, 2027 at 2:30 pm",
        );
      }
      const description = truncate(stripBareUrls(bodyText
        .replace(/^.*?Loading\.\.\.\s*/i, "")
        .replace(/SHOW DATES[\s\S]*$/i, "")
        // Strip the page header meta block that prefixes every SBMT synopsis:
        // "<Show Title> <byline> <ISO-8601 timestamp> [EspaÑOL] <Show Title>
        // <run-date range>." — e.g. "Once Upon a Mattress Doug Hughes
        // 2026-04-30T14:37:43-07:00 Once Upon a Mattress Sep. 25 – Oct. 17, 2026
        // Music by…". The byline + published timestamp are dev metadata, the
        // repeated title + dates duplicate the card's own title/date, and the
        // mojibake "EspaÑOL" is a corrupted language-toggle link. Drop through
        // the timestamp first, then through the trailing "<Month D … YYYY>"
        // caption (anchored to a month name so a synopsis without the caption,
        // on other show pages, is left intact).
        .replace(/^[\s\S]*?\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[-+]\d{2}:\d{2}\s*/, "")
        .replace(/^Espa[\wñÑ]*\s*/i, "")
        .replace(
          /^[\s\S]{0,80}?\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z.]*\s+\d{1,2}\b[\s\S]*?\b20\d{2}[.,]?\s+/i,
          "",
        )
        .trim()));
      const image = extractFirstImageUrl(contentImageHtml(html), pageUrl);
      const re = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t\.?|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),\s+(20\d{2})\s+at\s+(\d{1,2}:\d{2})\s*(am|pm)\b/gi;
      let match;
      while ((match = re.exec(dateText)) !== null) {
        const parsed = parseNaturalDateTime(match[1], match[2], match[3], match[4], match[5]);
        if (!parsed || parsed.date < today) continue;
        const start = parseDatePT(`${parsed.date}T12:00:00`);
        events.push({
          id: h("southbaymt", pageUrl, parsed.date, parsed.time),
          title,
          date: parsed.date,
          displayDate: displayDate(start),
          time: parsed.time,
          endTime: null,
          venue: "Saratoga Civic Theater",
          address: "13777 Fruitvale Avenue, Saratoga, CA 95070",
          city: "saratoga",
          category,
          cost: "paid",
          // Ticket tables vary by production, performance, and eligibility.
          // Omit a numeric floor until those source prices are actually parsed.
          description,
          url: pageUrl,
          source: "South Bay Musical Theatre",
          ...(image ? { image } : {}),
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|disney)\b/i.test(title + " " + description),
        });
      }
      await new Promise((r) => setTimeout(r, 150));
    } catch (err) {
      console.log(`  ↳ South Bay Musical Theatre page failed: ${err.message}`);
      if (STRICT_EVENT_REFRESH) throw err;
    }
  }

  console.log(`  ✅ South Bay Musical Theatre: ${events.length} events`);
  return events;
}

function parseLosAltosStageOccurrences(ical, identifiesShow) {
  const show = parseIcalEvents(assertIcalCalendar(ical, "Los Altos Stage Company"))
    .find(identifiesShow);
  if (!show) throw new Error("The iCal feed does not identify this production");
  if (isEventExplicitlyInactive({ status: show.status })) return { pageUrl: show.url, times: [] };

  // Calendarize It lists repeat performances as explicit RDATE periods. Its
  // period ends often equal the start or show midnight, so use the starts only.
  const startTimes = [show.dtstart, ...show.rdates.map((period) => period.split("/", 1)[0])];
  const excluded = new Set(show.exdates.map(parseIcalDate).map((date) => date?.getTime()));
  const starts = new Set(
    startTimes.filter((stamp) => /^\d{8}T\d{6}Z?$/i.test(stamp))
      .map(parseIcalDate).filter(Boolean).map((date) => date.getTime()),
  );
  if (!starts.size) throw new Error("The iCal feed has no valid performance start");
  const times = [...starts].filter((time) => !excluded.has(time)).sort((a, b) => a - b).map((time) => {
    const start = new Date(time);
    return { date: isoDate(start), time: displayTime(start) };
  });
  return { pageUrl: show.url, times };
}

async function fetchLosAltosStageEvents({
  today = todayPT(), fetchImpl = fetch, previousEvents = readJsonFile(OUT_PATH)?.events ?? [],
} = {}) {
  console.log("  ⏳ Los Altos Stage Company...");
  try {
    const request = { timeout: 20_000, fetchImpl };
    const items = await fetchJson("https://losaltosstage.org/wp-json/wp/v2/events?per_page=50", request);
    const events = [];

    for (const item of items || []) {
      const pageUrl = item.link;
      const title = cleanEscapedCalendarText(item.title?.rendered || "");
      if (!pageUrl || !title || isBlockedEvent(title)) continue;
      try {
        const html = await fetchText(pageUrl, request);
        const feedUrl = decodeHtmlAttr(html.match(/<textarea\b[^>]*\bclass=["'][^"']*\bical-url\b[^"']*["'][^>]*>([^<]*)<\/textarea>/i)?.[1]).trim();
        let showtimes;
        if (feedUrl) {
          if (!isLosAltosStageCalendarUrl(feedUrl)) {
            throw new Error("Unexpected Los Altos Stage Company iCal URL");
          }
          showtimes = parseLosAltosStageOccurrences(
            await fetchText(feedUrl, request), (show) => show.url === pageUrl,
          ).times;
        } else {
          const match = cleanEscapedCalendarText(html).match(/\bStart date\s+([A-Za-z]+)\s+(\d{1,2}),\s+(20\d{2})\s+(\d{1,2}:\d{2})\s*(am|pm)\b/i);
          showtimes = match ? [parseNaturalDateTime(...match.slice(1))] : [];
        }
        const upcoming = showtimes.filter((slot) => slot?.time && slot.date >= today);
        if (!upcoming.length) continue;

        let image = extractFirstImageUrl(contentImageHtml(html), pageUrl);
        if (!image) {
          const showPageUrl = findInternalContentPageByTitle(html, title, pageUrl);
          if (showPageUrl) {
            try {
              const showHtml = await fetchText(showPageUrl, request);
              image = extractFirstImageUrl(contentImageHtml(showHtml), showPageUrl);
            } catch {
              // Keep the event; image resolver will try Places/OG/cache later.
            }
          }
        }

        events.push(...upcoming.map(({ date, time }) => ({
          id: h("losaltosstage", pageUrl, date, time),
          title,
          date,
          displayDate: displayDate(parseDatePT(`${date}T12:00:00`)),
          time,
          endTime: null,
          // The company lists the playhouse at this address as Bus Barn Theater.
          // https://losaltosstage.org/single-tickets/
          venue: "Bus Barn Theater",
          address: "97 Hillview Ave, Los Altos, CA 94022",
          city: "los-altos",
          category: "arts",
          cost: "paid",
          description: "",
          url: pageUrl,
          source: "Los Altos Stage Company",
          ...(feedUrl ? {
            occurrenceEvidence: {
              kind: "first-party-occurrence-page", sourceUrl: feedUrl, date, time,
            },
          } : {}),
          ...(image ? { image } : {}),
          kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|youth)\b/i.test(title),
        })));
        await new Promise((r) => setTimeout(r, 150));
      } catch (err) {
        console.log(`  ↳ Los Altos Stage detail failed for ${title}: ${err.message}`);
        if (STRICT_EVENT_REFRESH) throw err;
      }
    }

    // The REST index and detail pages can briefly omit a production whose
    // public iCal still lists performances. Recheck only the affected feeds,
    // and keep a previous row only when the same showtime is still listed.
    const currentIds = new Set(events.map((event) => event.id));
    const missing = previousEvents.filter((event) => {
      const evidence = event.occurrenceEvidence;
      return event.source === "Los Altos Stage Company" && event.date >= today
        && !currentIds.has(event.id) && evidence?.kind === "first-party-occurrence-page"
        && isLosAltosStageCalendarUrl(evidence.sourceUrl)
        && evidence.date === event.date && evidence.time === event.time;
    });
    for (const [feedUrl, rows] of Map.groupBy(missing, (event) => event.occurrenceEvidence.sourceUrl)) {
      try {
        const ical = await fetchText(feedUrl, { ...request, headers: { "Cache-Control": "no-cache" } });
        const { pageUrl, times } = parseLosAltosStageOccurrences(ical, (show) =>
          rows.some((event) => event.id === h("losaltosstage", show.url, event.date, event.time)));
        const verifiedIds = new Set(times.map(({ date, time }) => h("losaltosstage", pageUrl, date, time)));
        const restored = rows.filter((event) => verifiedIds.has(event.id));
        events.push(...restored);
        console.log(`  ↳ Los Altos Stage rechecked ${rows.length} missing showtime(s): ${restored.length} still listed`);
      } catch (err) {
        console.log(`  ↳ Los Altos Stage showtime recheck failed: ${err.message}`);
        if (STRICT_EVENT_REFRESH) throw err;
      }
    }

    console.log(`  ✅ Los Altos Stage Company: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Los Altos Stage Company: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

async function fetchPaloAltoPlayersEvents({ today = todayPT(), fetchImpl = fetch } = {}) {
  console.log("  ⏳ Palo Alto Players...");
  try {
    // PAP rebuilt on GenerateBlocks in 2026 and dropped the Venture Event
    // Manager plugin, so `vem_get_events` now 400s and /calendar/ renders its
    // orphaned [vemcalendar] shortcode as literal text. Production pages now
    // link to Spektrix's public booking calendar. Keep one nearest published
    // occurrence per production; never move a run's opening onto today's date.
    const res = await fetchImpl(
      "https://paplayers.org/wp-json/wp/v2/show?per_page=50&_fields=id,link,title",
      { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(20_000) },
    );
    if (!res.ok) throw new Error(`${res.status}`);
    const productions = (await res.json()).filter((p) => p?.link && p?.title?.rendered);

    // One detail fetch per production (a handful per season) for the synopsis,
    // pretty permalink, and venue. PAP's resident home is the Lucie Stern
    // Theater; the page's JSON-LD location overrides if a show plays elsewhere.
    const detailCache = new Map();
    async function productionDetail(rawUrl) {
      const pageUrl = String(rawUrl || "").replace(/&#0*38;/g, "&").replace(/&amp;/g, "&");
      if (detailCache.has(pageUrl)) return detailCache.get(pageUrl);
      const detail = {
        url: pageUrl || "https://paplayers.org/calendar/",
        description: "",
        venue: "Lucie Stern Theatre",
        address: "1305 Middlefield Rd, Palo Alto, CA 94301",
        runStart: null,
        runEnd: null,
        ticketSourceUrl: null,
      };
      if (pageUrl) {
        try {
          const response = await fetchImpl(pageUrl, {
            headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000),
          });
          if (!response.ok) throw new Error(`Palo Alto Players production HTTP ${response.status}`);
          const html = await response.text();
          detail.ticketSourceUrl = paloAltoPlayersTicketSource(html);
          detail.url = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || detail.url;
          const og = html.match(/<meta property="og:description" content="([^"]*)"/)?.[1];
          if (og) detail.description = truncate(cleanEscapedCalendarText(og));
          const venueName = html.match(/"@type":\s*"Place",\s*"name":\s*"([^"]+)"/)?.[1];
          const street = html.match(/"streetAddress":\s*"([^"]+)"/)?.[1];
          const locality = html.match(/"addressLocality":\s*"([^"]+)"/)?.[1];
          const zip = html.match(/"postalCode":\s*"([^"]+)"/)?.[1];
          // Keep the default "Lucie Stern Theatre" spelling (matches the
          // TheatreWorks scraper) — only override for a different venue.
          if (venueName && street && locality && !/lucie stern/i.test(venueName)) {
            detail.venue = cleanEscapedCalendarText(venueName);
            detail.address = `${street}, ${locality}, CA${zip ? ` ${zip}` : ""}`;
          }
          // The run range sits in a calendar-icon block as two short-form dates
          // ("Jun 11, 2027" – "Jun 27, 2027"). Longer "Friday, June 11, 2027"
          // strings elsewhere on the page are one-off gala/preview nights, so
          // match the short form only and take the first pair.
          const runDates = [...html.matchAll(/\b([A-Z][a-z]{2}) (\d{1,2}), (20\d\d)\b/g)]
            .map((m) => isoDate(new Date(`${m[1]} ${m[2]}, ${m[3]} 12:00:00`)))
            .filter(Boolean);
          if (runDates.length) {
            detail.runStart = runDates[0];
            detail.runEnd = runDates.slice(1).find((d) => d >= runDates[0]) || null;
          }
          await new Promise((r) => setTimeout(r, 150));
        } catch {
          // Keep Lucie Stern defaults — every PAP production runs there.
        }
      }
      detailCache.set(pageUrl, detail);
      return detail;
    }

    const events = [];

    for (const production of productions) {
      const title = cleanEscapedCalendarText(production.title.rendered);
      if (!title || isBlockedEvent(title)) continue;
      const detail = await productionDetail(production.link);
      // No run dates means the show page hasn't been filled in yet — skip
      // rather than guess a date for it.
      if (!detail.runStart || !detail.ticketSourceUrl || (detail.runEnd && detail.runEnd < today)) continue;
      const tickets = await fetchImpl(detail.ticketSourceUrl, {
        headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(20_000),
      });
      if (!tickets.ok) throw new Error(`Palo Alto Players occurrences HTTP ${tickets.status}`);
      const occurrence = paloAltoPlayersOccurrence(await tickets.json(), {
        sourceUrl: detail.ticketSourceUrl, title, venue: detail.venue, today,
        checkedAt: new Date().toISOString(),
      });
      if (!occurrence) continue;
      const { date } = occurrence;

      const runNote = detail.runEnd && detail.runEnd !== detail.runStart
        ? `Runs ${displayDate(parseDatePT(`${detail.runStart}T12:00:00`))} – ${displayDate(parseDatePT(`${detail.runEnd}T12:00:00`))}. `
        : "";

      events.push({
        id: h("paplayers", title, detail.runStart),
        title,
        ...occurrence,
        displayDate: displayDate(parseDatePT(`${date}T12:00:00`)),
        endTime: null,
        venue: detail.venue,
        address: detail.address,
        city: "palo-alto",
        category: "arts",
        cost: "paid",
        description: `${runNote}${detail.description}`.trim(),
        url: detail.url,
        source: "Palo Alto Players",
        kidFriendly: /\b(kid|child|family|story|youth|teen|junior|disney)\b/i.test(title + " " + detail.description),
      });
    }

    console.log(`  ✅ Palo Alto Players: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Palo Alto Players: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// Live VBO occurrence collection retired 2026-10-24; its /v*/ paths are
// excluded by robots.txt. See docs/event-source-refresh.md. Parsers stay offline.

function cleanHammerTitle(title) {
  return String(title || "")
    .replace(/&#183;|&middot;/gi, "·")
    .replace(/\bLeo Presents presents\b/i, "Leo Presents")
    .replace(/\s*\(APAPA[^)]*\)/i, "")
    .replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu, "")
    .replace(/\bpresents\s*·\s*/gi, "presents ")
    .replace(/\s*·\s*\|\s*/g, " ")
    .replace(/\s+\|\s+/g, " ")
    .replace(/\s+·\s+/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
}

function gambleGardenProgramDescription(html) {
  let program = String(html || "");
  for (const heading of program.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)) {
    if (/^(?:Instructor Bio(?:graphy)?|About (?:the )?Instructor|Terms\s*(?:and|&)\s*Conditions)$/i.test(stripHtml(heading[1]).trim())) {
      program = program.slice(0, heading.index);
      break;
    }
  }
  // An instructor's childhood or family describes the presenter, not who
  // may attend. Keep program ages and family invitations before that section.
  return stripHtml(program.replace(/<\/li\s*>/gi, "; "));
}

// The displayed excerpt ends before the organizer's admission rules. Read
// both tiers together so a member waiver never implies free public entry.
// https://www.gamblegarden.org/event/itajime/
// https://www.gamblegarden.org/event/januarytour-2/
function gambleGardenTerms(program) {
  const workshop = program.match(/\bNon-Member Cost:\s*(\$[1-9]\d*(?:\.\d{2})?)\s*\|\s*Member Cost:\s*(\$[1-9]\d*(?:\.\d{2})?)(?=\s|[.](?!\d)|$)/i);
  const tour = program.match(/\bMembers\s*:\s*FREE\s+Non-members\s*:\s*(\$\d+) adults,\s*(\$\d+) under 18\b/i);
  const costNote = workshop ? workshop[1] + " general admission. " + workshop[2] + " for Gamble Garden members."
    : tour ? tour[1] + " for nonmember adults and " + tour[2] + " for nonmembers under 18. Free for Gamble Garden members."
    : null;
  const minimumAge = program.match(/\bAudience:\s*Ages?\s*(\d{1,2})\+(?=[.\s]|$)/i)?.[1];
  const recommendedAge = program.match(/\bappropriate for adults and children age (\d{1,2}) and up\b/i)?.[1];
  const ageNote = minimumAge ? `Ages ${minimumAge} and up.`
    : recommendedAge ? `Recommended for ages ${recommendedAge} and up.` : null;
  const audienceAge = minimumAge ?? recommendedAge;
  return { costNote, ageNote, audienceAge: audienceAge ? Number(audienceAge) : null };
}

function gambleGardenPageDescription(html) {
  // The Events Calendar API omits Gamble Garden's descriptions. Read only
  // the event's own body, never the family/education links in site navigation.
  const opening = /<div\b[^>]*\bclass=["'][^"']*\btribe-events-single-event-description\b[^"']*["'][^>]*>/i.exec(html);
  if (!opening) throw new Error("Gamble Garden detail page has no event description body");
  const body = html.slice(opening.index + opening[0].length);
  let depth = 1;
  for (const tag of body.matchAll(/<\/?div\b[^>]*>/gi)) {
    depth += /^<\//.test(tag[0]) ? -1 : 1;
    if (depth === 0) return gambleGardenProgramDescription(body.slice(0, tag.index));
  }
  throw new Error("Gamble Garden event description body is incomplete");
}

async function fetchGambleGardenEvents({ wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  console.log("  ⏳ Gamble Garden...");
  try {
    const today = todayPT();
    const events = [];
    const descriptions = new Map();
    let requested = false;
    const beforeRequest = async () => {
      // https://www.gamblegarden.org/robots.txt specifies Crawl-delay: 10.
      if (requested) await wait(10_000);
      requested = true;
    };
    for (let page = 1; page <= 5; page++) {
      const url = `https://www.gamblegarden.org/wp-json/tribe/events/v1/events?per_page=50&page=${page}`;
      await beforeRequest();
      const data = await fetchJson(url, { timeout: 20_000 });
      const rawEvents = data.events || [];
      for (const ev of rawEvents) {
        const start = parseDatePT(ev.start_date);
        if (!start) continue;
        const date = isoDate(start);
        if (date < today) continue;
        const title = stripHtml(ev.title || "").trim();
        if (!title || isBlockedEvent(title)) continue;
        const end = parseDatePT(ev.end_date);
        const venue = ev.venue?.venue || "Gamble Garden";
        const addressParts = [
          ev.venue?.address,
          ev.venue?.city,
          ev.venue?.stateprovince,
          ev.venue?.zip,
        ].filter(Boolean);
        const address = addressParts.length ? addressParts.join(", ") : "1431 Waverley Street, Palo Alto, CA 94301";
        const apiDescription = gambleGardenProgramDescription(ev.description || ev.excerpt || "");
        const apiExcerpt = truncate(stripBareUrls(apiDescription));
        let sourceDescription = apiDescription;
        // Second Saturday's API body can be only the monthly theme. Its
        // linked program page carries the free admission and timed-entry
        // instructions even when that excerpt is nonempty.
        const secondSaturday = /^Second Saturday\b/i.test(title);
        if ((!sourceDescription || secondSaturday) && ev.url) {
          const detailUrl = new URL(ev.url, "https://www.gamblegarden.org");
          if (detailUrl.protocol === "https:" && /^(?:www\.)?gamblegarden\.org$/.test(detailUrl.hostname) && detailUrl.pathname.startsWith("/event/")) {
            const key = detailUrl.href;
            if (!descriptions.has(key)) {
              await beforeRequest();
              const response = await fetchWithRetry(key, {
                timeout: 20_000,
                headers: { "User-Agent": UA },
              });
              if (!response.ok) throw new Error(String(response.status));
              // The public calendar can retain a row whose detail redirects
              // to the garden homepage. Withhold that occurrence until its
              // detail returns, while keeping the rest of the calendar usable.
              const finalUrl = response.redirected ? new URL(response.url) : detailUrl;
              const redirectedHome = /^(?:www\.)?gamblegarden\.org$/.test(finalUrl.hostname)
                && finalUrl.pathname === "/";
              descriptions.set(key, redirectedHome ? null : gambleGardenPageDescription(await response.text()));
            }
            sourceDescription = descriptions.get(key);
            if (sourceDescription === null) {
              console.warn(`  ⚠️  Gamble Garden: skipping ${title} on ${date} (event link redirects to homepage)`);
              continue;
            }
          }
        }
        // Display a complete opening sentence from recovered page copy;
        // retain the full source body below for audience classification.
        // API excerpts keep their existing display length.
        const description = apiDescription
          ? apiExcerpt
          : (stripBareUrls(sourceDescription).match(/^.*?[.!?](?=\s|$)/)?.[0]
            || truncate(stripBareUrls(sourceDescription)));
        // Read attendance terms before truncation. Only an affirmative current
        // requirement establishes a booking gate; optional RSVP links and
        // "no reservations are required" do not. Closures take precedence.
        const timedEntry = secondSaturday
          ? sourceDescription.match(/\bRegister for timed entry at [^.!?]+[.!?]?/i)?.[0]?.trim()
            || sourceDescription.match(/(?:^|[.!?]\s+)(Register for one of \w+ timed entry slots:\s*\d[^.!?]+[.!?]?)/i)?.[1]?.trim()
          : null;
        const checkIn = timedEntry
          ? sourceDescription.match(/\b(?:All Second Saturday guests,|When you arrive, stop by one of our two Welcome Tables\b)[^.!?]+[.!?]?/i)?.[0]?.trim()
          : null;
        const freeAdmission = (secondSaturday
          && /\bSecond Saturday is free(?=[.!?]|$|\s+and (?:appropriate for all ages|includes)\b)/i.test(sourceDescription))
          || /\bfree for everyone\s*[—–-]\s*no membership required\b/i.test(sourceDescription);
        const registration = declaredRegistrationAvailability(sourceDescription)
          || ((timedEntry || /(?:^|[.!?:]\s+)(?:advance\s+)?(?:reservations?|registration|rsvps?)\s+(?:(?:is|are)\s+)?required\b/i.test(sourceDescription))
            ? REGISTRATION_REQUIRED : null);
        const image = ev.image?.url || "";
        const terms = gambleGardenTerms(sourceDescription);
        const costNote = !ev.cost && !freeAdmission ? terms.costNote : null;
        const advertisedFree = /\bfree\b/i.test([ev.cost, title, apiExcerpt].join(" ")) || (!ev.cost && freeAdmission);
        const registrationOpensSoon = registration === REGISTRATION_REQUIRED
          && timedEntry && /\bregistration (?:is )?opening soon\b/i.test(sourceDescription);
        const attendanceNote = [registrationOpensSoon && "Registration opens soon.", timedEntry, checkIn, costNote,
          terms.ageNote].filter(Boolean).join(" ");
        // Instructor names and garden vocabulary in the first sentence can
        // hide a class. Keep the category of tours and other outdoor events.
        const category = inferCategory(title, description, "", venue);
        const isClass = /\b(?:this|hands-on) class\b/i.test(sourceDescription);

        events.push({
          id: h("gamblegarden", ev.id || ev.url, date, displayTime(start) || ""),
          title,
          date,
          displayDate: displayDate(start),
          time: ev.all_day ? null : displayTime(start),
          // A multi-day entry's closing clock belongs to its last day.
          endTime: end && isoDate(end) === date && end > start ? displayTime(end) : null,
          venue,
          address,
          city: "palo-alto",
          category: category === "outdoor" && isClass ? "education" : category,
          // Supplement a missing API price with explicit public admission.
          ...(costNote ? { costNote } : {}),
          cost: costNote ? "paid" : advertisedFree ? "free" : ev.cost ? "paid" : null,
          description,
          url: ev.url || "https://www.gamblegarden.org/events/",
          source: "Gamble Garden",
          ...(registration ? { registration } : {}),
          ...(attendanceNote ? { attendanceNote } : {}),
          ...(image ? { image } : {}),
          // Use the complete first-party audience text before truncation.
          // A renamed title can drop "Family Night" while its body still
          // welcomes children. Crafting alone says nothing about the audience.
          kidFriendly: terms.audienceAge != null ? terms.audienceAge <= 12
            : /\b(kids?|child(?:ren)?|famil(?:y|ies)|stor(?:y|ies)|youth|teens?|toddlers?|bab(?:y|ies)|preschool|infants?|lap[-\s]?sit|ages?\s*(?:\d|1[0-7])|grades?\s+[K0-9]|second saturday|scavenger)\b/i.test(title + " " + sourceDescription),
        });
      }
      if (page >= (data.total_pages || 1)) break;
    }

    console.log(`  ✅ Gamble Garden: ${events.length} events`);
    return events;
  } catch (err) {
    console.log(`  ⚠️  Gamble Garden: ${err.message}`);
    // Every caller publishes to the same feed. Let the shared source policy
    // retain rows on a transient failure, including outside strict mode.
    throw err;
  }
}

// ── Midpeninsula Regional Open Space District ──────────────────────────────
// Docent-led hikes and volunteer projects across the district's Santa Clara
// County preserves. Added 2026-09-04 to fix two measured corpus gaps: `outdoor`
// was the smallest category in the entire feed (27 of 1853), and holiday
// coverage collapsed because five library systems supplied 43% of all events
// and libraries close on public holidays.
//
// Listing markup, the preserve→city map and the reasons the district's San
// Mateo County preserves are excluded all live in scripts/lib/midpen-events.mjs.
async function fetchMidpenEvents() {
  console.log("  ⏳ Midpen Open Space...");
  try {
    const today = todayPT();
    const origin = "https://www.openspace.org";
    const rows = new Map();
    const previous = new Map((readJsonFile(OUT_PATH)?.events || []).map((event) => [event.id, event]));

    // The pager runs ~7 pages at 15 rows each. Walk until a page yields no rows
    // or repeats what we already hold — Drupal serves the last page's content
    // for out-of-range `?page=` values rather than 404ing.
    for (let page = 0; page < 12; page++) {
      const html = await fetchText(
        `${origin}/get-involved/events-activities?page=${page}`,
        { timeout: 30_000 },
      );
      const parsed = parseMidpenListPage(html);
      if (!parsed.length) break;
      const before = rows.size;
      for (const row of parsed) rows.set(row.path, row);
      if (rows.size === before) break;
      await new Promise((r) => setTimeout(r, 200));
    }

    const covered = [...rows.values()].filter(
      (row) => row.date >= today && midpenPreserveCity(row.preserve),
    );

    const events = [];
    const listedIds = new Set();
    for (const row of covered) {
      const city = midpenPreserveCity(row.preserve);
      // Shared with the retired Playwright scraper's tests: rejects the generic
      // calendar landing page and strips tracking params, so a row whose link
      // regressed to /where-to-go/events-activities is dropped rather than
      // published as 30 events all pointing at the same page.
      const url = normalizeMidpenOccurrenceUrl(`${origin}${row.path}`);
      if (!url) continue;

      // Detail pages carry the write-up, the end time and the trailhead the
      // group actually meets at, which is the only address a reader can drive
      // to — a preserve spans thousands of acres.
      let detail = { description: null, meetingPlace: null, startTime: null, endTime: null };
      let detailFailed = false;
      try {
        detail = parseMidpenDetail(await fetchText(url, { timeout: 25_000 }));
      } catch {
        detailFailed = true;
        // A single unreachable detail page shouldn't drop the event; the
        // listing row already has title, date, time, preserve and miles.
      }
      await new Promise((r) => setTimeout(r, 150));

      // `time` is already in the repo's display format ("9:30 AM"), so the
      // date only needs a noon anchor for displayDate — same shape as the
      // other date-plus-display-time adapters.
      const time = row.time || detail.startTime;
      const start = parseDatePT(`${row.date}T12:00:00`);
      if (!start) continue;

      const title = row.title;
      const id = h("midpen", row.path, row.date, time || "");
      listedIds.add(id);
      // The volunteer portal can cancel an occurrence while the overview
      // table still lists its former title, date and time.
      if (detail.inactive || isBlockedEvent(title)) continue;

      const isVolunteer = row.type === "Volunteer Project";
      // A failed detail fetch cannot erase previously verified access terms.
      const prior = previous.get(id);
      let access = detailFailed ? prior : detail;
      if (detail.registrationClosesBy && detail.date !== row.date) access = null;
      const registration = isVolunteer ? midpenVolunteerRegistration(detail, prior) : access?.registration;
      const { attendanceNote, registrationClosesBy, sourceAudiences } = access ?? {};
      const descriptionParts = [detail.description];
      if (row.miles) descriptionParts.push(`Approximately ${row.miles} miles.`);
      const description = truncate(
        stripBareUrls(descriptionParts.filter(Boolean).join(" ")),
      );

      events.push({
        id,
        title,
        date: row.date,
        displayDate: displayDate(start),
        time: time || null,
        endTime: detail.endTime || null,
        venue: row.preserve,
        // Prefer the organizer's actual meeting point, including a volunteer
        // portal's published Plus Code. A preserve can have several entrances.
        address: midpenTrailhead(detail.meetingPlace) || (detailFailed ? prior?.address : null) || row.preserve,
        city,
        // Not inferred. Every row this adapter emits is a docent-led outing or
        // a habitat/trail work party inside an open space preserve — the
        // district's Board meetings, its only indoor listings, are dropped in
        // the parser. inferCategory got "Happy Hour Qigong Hike" and "Hiking &
        // Mindfulness" wrong on the first live run, filing both as community
        // (which also handed them a stock "community gathering" stock photo),
        // because the wellness vocabulary outweighs the venue signal. The
        // source semantics are certain here, so don't guess at them.
        category: "outdoor",
        cost: "free",
        description,
        url,
        source: "Midpen Open Space",
        // The district's volunteer portal reports remaining spots separately
        // from its generic signup instructions. Missing capacity still keeps
        // the required-registration gate; it never turns a project into a walk-up.
        ...(registration ? { registration } : {}),
        ...(attendanceNote ? { attendanceNote } : {}),
        ...(registrationClosesBy ? { registrationClosesBy } : {}),
        ...(sourceAudiences ? { sourceAudiences } : {}),
        kidFriendly: /\b(kid|child|family|families|youth|teen|all ages|junior)\b/i.test(
          `${title} ${description}`,
        ),
      });
    }

    // CDN pages can be from different snapshots. A row at a page boundary
    // disappeared on Oct 26 even though its detail page still confirmed the
    // Dec 13 activity. Recheck only a small set of omitted prior occurrences;
    // a missing, changed or unreachable detail page never retains stale data.
    const omitted = [...previous.values()].filter((event) =>
      event.source === "Midpen Open Space"
      && event.date >= today
      && !listedIds.has(event.id)
      && normalizeMidpenOccurrenceUrl(event.url),
    );
    if (omitted.length <= 10) {
      for (const event of omitted) {
        try {
          const detailHtml = await fetchText(normalizeMidpenOccurrenceUrl(event.url), { timeout: 25_000 });
          const confirmed = recheckMidpenEvent(detailHtml, event, today);
          if (confirmed) {
            events.push(confirmed);
            console.log(`  ↩️  Midpen: retained confirmed omitted occurrence ${event.id}`);
          }
        } catch {
          // The page must answer for itself; a failed recheck is not proof.
        }
        await new Promise((r) => setTimeout(r, 200));
      }
    } else {
      console.log(`  ⚠️  Midpen: ${omitted.length} prior occurrences omitted; skipping bounded detail recheck`);
    }

    console.log(
      `  ✅ Midpen Open Space: ${events.length} events from ${rows.size} listed rows`,
    );
    return events;
  } catch (err) {
    console.log(`  ⚠️  Midpen Open Space: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── Playwright-scraped events (pre-scraped by playwright-scrapers.mjs on Mini) ──
// Covers: permitted CivicPlus cities, The Tech, bookstores,
// and robust replacements for fragile HTML scrapers (SJ Jazz, SJMA, etc.)

function fetchPlaywrightEvents({ events: suppliedEvents, today = todayPT() } = {}) {
  console.log("  ⏳ Playwright-scraped events...");
  try {
    if (!suppliedEvents && !existsSync(PLAYWRIGHT_EVENTS_PATH)) {
      console.log("  ⚠️  Playwright events: no data file (run playwright-scrapers.mjs on Mini)");
      return [];
    }
    const events = suppliedEvents ?? JSON.parse(readFileSync(PLAYWRIGHT_EVENTS_PATH, "utf8")).events;
    // The retired Timely mirror supplied nine November shows one hour early
    // on October 29. The direct Team San Jose adapter already reads dated
    // occurrence pages. Old snapshots must not reintroduce the mirror while
    // waiting for the next browser collection; keep their raw evidence intact.
    let retiredCount = 0;
    const filtered = (events || [])
      .flatMap((e) => {
        if (isMontalvoPrivacyNotice(e)) return [];
        // A recent browser snapshot can cross midnight while an exhibit is
        // still active. Keep its source window and roll its display day.
        if (e.ongoing && e.startDate && e.endDate) {
          if (e.endDate < today) return [];
          if (e.date < today && e.startDate <= today) {
            return [{ ...e, date: today, displayDate: displayDate(parseDatePT(today)) }];
          }
        }
        return e.date >= today ? [e] : [];
      })
      .filter((e) => {
        const retired = e.source === "San Jose Theaters"
          && String(e.url || "").replace(/\/+$/, "") === "https://www.sanjose.org/theaters";
        if (retired) retiredCount++;
        return !retired;
      })
      .map((e) => e.time ? { ...e, time: e.time.toUpperCase() } : e);
    if (retiredCount) console.log(`  🗑️  Retired Timely theater snapshot: excluded ${retiredCount} rows; using direct occurrence pages`);
    console.log(`  ✅ Playwright events: ${filtered.length} events`);
    return filtered;
  } catch (err) {
    console.log(`  ⚠️  Playwright events: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// ── Inbound-email events (extracted from city newsletters by /api/admin/events/intake) ──
// The webhook on Vercel writes to Vercel Blob; pull-inbound-events.mjs on the Mini
// mirrors Blob → inbound-events.json, which this function then merges in.

// Cities we cover. Inbound events outside this set are dropped — second line
// of defense after the extractor's allow-list, in case Claude tags an event
// with a city we don't cover.
const INBOUND_ACCEPTED_CITIES = new Set([
  "san-jose", "mountain-view", "sunnyvale", "campbell", "los-gatos",
  "saratoga", "los-altos", "milpitas", "santa-clara", "cupertino",
  "palo-alto", "monte-sereno",
]);

// Third line of defense — the cityKey check above only catches an extractor
// that names a city we don't cover. It can't catch one that names a covered
// city for an event that isn't there: a Books Inc. Opera Plaza author talk in
// San Francisco came through tagged "san-jose" and published on the San Jose
// tab. So also read the location string: if it names a Bay Area city we don't
// cover and names none that we do, drop it regardless of cityKey.
//
// The two regexes and the day-trip exemption now live in eventFilters.mjs so
// plan-day reads the same geography rules this ingest pass does — see the
// header there on the caught-at-one-stage-not-the-other divergence bug.

function fetchInboundEvents({ events: suppliedEvents, today = todayPT() } = {}) {
  console.log("  ⏳ Inbound-email events...");
  try {
    if (!suppliedEvents && !existsSync(INBOUND_EVENTS_PATH)) {
      console.log("  ⚠️  Inbound events: no data file (run pull-inbound-events.mjs on Mini)");
      return [];
    }
    const events = suppliedEvents ?? JSON.parse(readFileSync(INBOUND_EVENTS_PATH, "utf8")).events;

    const out = [];
    const inboundImageForEvent = (event) => {
      const sourceUrl = String(event.sourceUrl || "");
      if (/mountainview\.gov\/our-city\/departments\/community-services\/music-on-castro/i.test(sourceUrl)) {
        return "https://www.mountainview.gov/home/showpublishedimage/8655/639045040316800000";
      }
      return "";
    };
    let skipBlocked = 0, skipCity = 0, skipPast = 0;
    for (const e of events || []) {
      if (!e.startsAt || !e.title) continue;
      if (e.status === "rejected") continue;

      // Defense in depth — block list applies to extracted events too
      if (isBlockedEvent(e.title)) { skipBlocked++; continue; }

      // A verified correction must run before the past-date gate; otherwise
      // a stale newsletter can keep yesterday's garage sale listed for today.
      const presentation = normalizeInboundEventPresentation(e);
      const sourceDate = presentation.date || e.startsAt.slice(0, 10);
      const ongoing = presentation.ongoing && presentation.endDate >= today;
      const eventStart = ongoing && presentation.startDate ? presentation.startDate : sourceDate;
      const dateKey = ongoing && eventStart < today ? today : eventStart;
      // The extractor occasionally omits cityKey even for senders it normally
      // identifies correctly. Recover only from exact official sender addresses;
      // unknown publishers still fail closed instead of guessing from prose.
      const publisherCity = inboundPublisherCity(e);
      if (!publisherCity) { skipCity++; continue; }
      if (!INBOUND_ACCEPTED_CITIES.has(publisherCity)) { skipCity++; continue; }
      const inboundLocation = e.location ?? "";
      if (
        OUT_OF_AREA_LOCATION.test(inboundLocation) &&
        !COVERED_LOCATION.test(inboundLocation) &&
        !LOCAL_DEPARTURE_TRIP.test(e.title)
      ) { skipCity++; continue; }

      // The extractor tags cityKey from the sending organization, not the
      // venue. When the address names exactly one covered city, that city
      // wins — see resolveEventCity for the ambiguity rules and the
      // Campbell Chamber golf tournament that motivated it.
      const inboundCity = resolveEventCity(publisherCity, inboundLocation, e.title);

      // dateKey is the source's calendar date, including verified corrections.
      // Extracted midnight sentinels can retain a summer offset in winter:
      // November 19 at 00:00-07:00 would label the card November 18 in Pacific
      // time. Format the same calendar date used for filtering and identity.
      const startDate = parseDatePT(`${dateKey}T12:00:00`);
      if (!startDate) continue;

      // Normalize extractor timestamps before they become visitor-facing
      // clock times. Inbound feeds use midnight and 23:59:59 as unknown/all-day
      // sentinels; source-specific first-party overrides can then supply real
      // published visitor hours and canonical URLs.
      const { time, endTime } = presentation;

      // Real category inference instead of hardcoded "community" — this is
      // what makes newsletter events show up on the right tabs (Tech, Sports,
      // Arts, Food, etc) instead of just being lumped into Events.
      // Pass location as venue so school-fundraiser detection works for events
      // like "Leigh Longhorn 5K" hosted at "Leigh High School".
      const category = inferCategory(e.title, e.description ?? "", "", e.location ?? "");
      const titleLower = e.title.toLowerCase();
      const descLower = (e.description ?? "").toLowerCase();
      // Prefix-only boundary on title — match compounds like "Storytime",
      // "Babies", "Grades K-6". Mirrors the canonical regex in
      // playwright-scrapers.mjs; description check stays narrow to avoid
      // false positives from "family-friendly food trucks", etc.
      // A mixed teen/adult workshop can exclude children. Ignore that
      // audience suffix alone, preserving teen-only and family programs.
      const audienceTitle = titleLower.replace(/\(\s*teens?\s*(?:&|and|\/)\s*adults?\s*\)\s*$/, "");
      const looksKidFriendly = /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9]|easter\s?egg|egg\s?hunt)/i.test(audienceTitle)
        || /\b(kid|family|children|story\s?time)\b/i.test(descLower)
        // Santa Clara's library gives the concert audience in a separate
        // sentence. "Adults of all ages" and negative recommendations differ.
        || (/\blibrary\b/i.test(inboundLocation)
          && /(?:^|[.!?]\s+)recommended for all ages[.!]?\s*$/.test(descLower))
        // Family newsletters sometimes name the audience only in the body.
        // A mention of kids in unrelated adult programming is insufficient.
        || (category === "family" && (/\b(?:party|activities|program|event) for kids\b/i.test(descLower)
          // A program description can also say "not a show for kids".
          || /^a (?:hands-on )?science show for kids\b/i.test(descLower)
          || (/\blibrary\b/i.test(e.location ?? "") && /\bpuppet show\b/i.test(descLower))));
      // A newsletter's explicit "Ages 55+" title is an adult eligibility gate.
      const kidFriendly = presentation.kidFriendly ?? (looksKidFriendly && !titleHasAdultMinimum(e.title));

      // Extract venue name from location (first part before the comma).
      // If the leading segment is just a street address ("1680 Foley Avenue",
      // "315-367 S First St"), drop the leading number/range so we display the
      // street name instead of a raw address. The full address still rides
      // along in the address field.
      const location = e.location ?? "";
      // Leading street number, including multi-number ranges joined by a dash,
      // ampersand, slash, or "and" ("315-367 S First St", "21 & 23 Post Street").
      // Without consuming the whole range, "21 & 23 Post Street" strips only "21 "
      // and leaves "& 23 Post Street" — which then dodges the bare-address empty-out
      // below (it requires a leading letter) and surfaces a broken venue.
      const LEADING_STREET_NUMBER = /^\d+(?:\s*[-–&/]\s*\d+|\s+and\s+\d+)*\s+/i;
      const hadLeadingNumber = LEADING_STREET_NUMBER.test(location);
      // A parenthetical list of stops is context, not part of a display
      // venue. Splitting it on the first comma leaves a dangling "(" (the
      // downtown Palo Alto gallery walk shipped as "Downtown Palo Alto (Node Foundation").
      const venueLocation = location.replace(/\s+\([^)]*,[^)]*\)\s*$/, "");
      let venueName = venueLocation.includes(",") ? venueLocation.split(",")[0].trim() : venueLocation;
      // A leading sub-room ("Fiction Room, Sunnyvale Public Library") is not a
      // display venue on its own — "Fiction Room" shipped as the Sunnyvale
      // briefing venue on 2026-10-08. Prefer the facility named after it.
      const venueParts = venueLocation.split(",").map((s) => s.trim());
      if (
        venueParts.length > 1 &&
        /^(?:[\w'’.&-]+\s+){0,3}(?:Room|Rm)(?:\s+\w+)?$|^(?:Room|Rm)\s+\w+$|^(?:Lobby|Social Hall)$/i.test(venueParts[0]) &&
        /\b(Library|Center|Centre|Hall|Museum|Park|Church|Theatre|Theater|School|College|Building)\b/i.test(venueParts[1])
      ) {
        venueName = venueParts[1];
      }
      // Strip leading street number and optional "block of" phrasing — newsletter
      // sources sometimes write "200 block of Castro Street (near Dana Street)"
      // which yields a useless "block of Castro Street …" venue otherwise.
      const LEADING_STREET_NUMBER_BLOCK = /^\d+(?:\s*[-–&/]\s*\d+|\s+and\s+\d+)*\s+(block\s+of\s+)?/i;
      if (LEADING_STREET_NUMBER_BLOCK.test(venueName)) {
        venueName = venueName.replace(LEADING_STREET_NUMBER_BLOCK, "").trim();
      }
      // If the original location was a bare street address (e.g.
      // "123 Los Gatos Blvd, Los Gatos, CA") with no venue name, the strip
      // above leaves only a street name — which is not a venue. Drop it so
      // the UI falls back to the address. Parenthetical context like
      // "Castro Street (near Dana Street)" survives because the source
      // intentionally meant a street-level event.
      if (
        hadLeadingNumber &&
        /^[A-Z][\w'.]*(\s+[A-Z][\w'.]*){0,3}\s+(Blvd|Boulevard|Ave|Avenue|St|Street|Rd|Road|Way|Dr|Drive|Ln|Lane|Ct|Court|Pl|Place|Pkwy|Parkway|Cir|Circle|Hwy|Highway|Ter|Terrace)\.?$/i.test(
          venueName,
        )
      ) {
        venueName = "";
      }
      // Drop bare city/state stubs like "Campbell" or "San Jose, CA" — those aren't venues.
      venueName = presentation.venue || cleanVenue(venueName) || null;
      const image = inboundImageForEvent(e);

      const listing = {
        id: h("inbound", e.id, sourceDate, e.title),
        title: e.title,
        date: dateKey,
        displayDate: displayDate(startDate),
        ...(ongoing ? { ongoing: true, startDate: eventStart, endDate: presentation.endDate } : {}),
        time,
        endTime,
        venue: venueName,
        address: location,
        city: inboundCity,
        category,
        cost: null,
        description: e.description ?? "",
        url: presentation.url,
        source: "City Newsletter",
        ...(presentation.virtual === true ? { virtual: true } : {}),
        ...(image ? { image } : {}),
        kidFriendly,
      };
      // Some date corrections require the resolved city and source. Check
      // those before expiring the row, keeping its original newsletter ID.
      const occurrence = dateKey < today ? applyVerifiedEventFacts(listing) : listing;
      if (occurrence.date < today) { skipPast++; continue; }
      out.push(occurrence);
    }
    console.log(`  ✅ Inbound events: ${out.length} events (skipped ${skipBlocked} blocked, ${skipCity} out-of-area, ${skipPast} past)`);
    return out;
  } catch (err) {
    console.log(`  ⚠️  Inbound events: ${err.message}`);
    if (STRICT_EVENT_REFRESH) throw err;
    return [];
  }
}

// Source-venue affinity: how many venue tokens appear in the source name.
// Higher score means the source is the venue itself (e.g. SJMA listing
// for an SJMA event), which we prefer to keep over an aggregator listing.
function sourceVenueAffinity(e) {
  const s = (e.source || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ");
  const v = (e.venue || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ");
  if (!s || !v) return 0;
  const sTokens = new Set(s.split(/\s+/).filter((t) => t.length >= 3));
  const vTokens = v.split(/\s+/).filter((t) => t.length >= 3);
  let overlap = 0;
  for (const t of vTokens) if (sTokens.has(t)) overlap++;
  return overlap;
}

function compareSlotCandidates(a, b) {
  const aff = sourceVenueAffinity(b) - sourceVenueAffinity(a);
  if (aff !== 0) return aff;
  const richness = (e) => {
    let score = 0;
    if (e.url) score += 20;
    if (e.time) score += 2;
    if (e.endTime) score += 1;
    if (e.description) score += Math.min(e.description.length / 100, 5);
    return score;
  };
  return richness(b) - richness(a);
}

function hasVerifiedEventShowtime(event) {
  const evidence = event.occurrenceEvidence;
  return Boolean(event.time) && evidence?.kind === "first-party-occurrence-page" && evidence.sourceUrl === event.url
    && evidence.date === event.date && evidence.time === event.time;
}

export function deduplicateSameDaySports(events) {
  const slots = new Map();
  return events.filter((event) => {
    if (event.category !== "sports" || !event.venue || !event.date) return true;
    const venue = event.venue.toLowerCase().replace(/\s+(at|in)\s+\w[\w\s]*$/, "")
      .replace(/[^a-z0-9]/g, "").substring(0, 20);
    const key = `${event.date}|${venue}`;
    const time = hasVerifiedEventShowtime(event) ? normalizeClockTime(event.time) : null;
    const seen = slots.get(key);
    if (!seen) {
      slots.set(key, new Set([time]));
      return true;
    }
    // Keep the normal one-game-per-venue rule unless both occurrences have
    // separately verified start times, such as a noon match and a 5 PM dual.
    if (!time || seen.has(null) || seen.has(time)) return false;
    seen.add(time);
    return true;
  });
}

// Recheck retained rows at publication. Library waitlists and other
// providers have their own rules for closing a registration window.
export function registrationAtPublication(event, nowMs) {
  const listing = applyRegistrationCutoffs(event, nowMs);
  // Grouping an arrival limit with its waiver can move a repeated signup
  // sentence. Reapply reviewed copy to that case and to changed closures.
  const repeatedWalkUpCopy = listing.description?.includes("No registration required.")
    && listing.description.includes("No registration is available or required.");
  if (listing.source === "San Jose Public Library"
      && (listing.registration === REGISTRATION_CLOSED || repeatedWalkUpCopy)
      && (listing.attendanceStatus !== event.attendanceStatus || listing.description !== event.description)) {
    return polishReviewedEventCopy(listing);
  }
  return listing;
}

function applyRegistrationCutoffs(event, nowMs) {
  if (event.source === "San Jose Public Library" && event.date === "2026-12-19"
      && !event.virtual
      && (event.registration === REGISTRATION_REQUIRED || event.registration === REGISTRATION_CLOSED)
      && !/\b(?:deadline|waitlist|walk-ins?|registration (?:closes|ends|has reopened))\b/i.test(event.description || "")) {
    // The public booking panels give the resolved Pacific deadlines. Match
    // only the observed feed values or a retained, already corrected row.
    const alvisoFeedCutoff = "2026-12-19T01:00:00.000Z";
    const withDeadline = (deadline, note, suffix = "") => {
      let listing = event;
      const closed = nowMs >= Date.parse(deadline);
      // After the relative feed cutoff, the unavailable waitlist check adds
      // a generic warning. Only Alviso's verified closure supersedes it.
      if (event.attendanceStatus) {
        const message = event.attendanceNote?.replace("’", "'");
        const warning = SJPL_WAITLIST_WARNING.replace("’", "'");
        if (event.registrationClosesBy !== alvisoFeedCutoff || nowMs < Date.parse(alvisoFeedCutoff)
            || !closed || event.registration !== REGISTRATION_REQUIRED
            || event.attendanceStatus !== "needs-confirmation"
            || (message !== warning && message !== warning + suffix)) return event;
        listing = { ...event, attendanceNote: note + suffix };
        delete listing.attendanceStatus;
      }
      // Copy editing can leave the waiver only in the note. Keep it there
      // and only update a closed row if it still carries our old deadline.
      const instructions = listing.attendanceNote || note;
      if (instructions !== note && instructions !== note + suffix) return event;
      if (listing.registration === REGISTRATION_CLOSED
          && (!closed || !listing.attendanceNote || listing.registrationClosesBy !== deadline)) return event;
      return libraryDetailsAtPublication({
        ...listing, registrationClosesBy: deadline,
        registration: closed ? REGISTRATION_CLOSED : REGISTRATION_REQUIRED,
        attendanceNote: closed ? instructions.replace(/^Registration closes /, "Registration closed ") : instructions,
      }, nowMs);
    };
    // Alviso's relative rule has a leftover 5 PM clock. The signup panel
    // and its resolved window both give 2026-12-18T00:00:00 local time.
    // https://sjpl.bibliocommons.com/v2/events/6b0f0c3e2c76170041d02b2b
    const alvisoDeadline = "2026-12-18T08:00:00.000Z";
    if (event.id === "sjpl-6b0f0c3e2c76170041d02b2b" && event.venue === "Alviso Library"
        && event.title === "Robotics Workshop: Presented by Power Beans Foundation" && event.time === "10:00 AM"
        && (event.registrationClosesBy === alvisoFeedCutoff || event.registrationClosesBy === alvisoDeadline)
        && /\bRegistration is required\./i.test(event.description || "")) {
      return withDeadline(alvisoDeadline, "Registration closes at midnight between December 17 and 18.",
        " Participants need a signed waiver before taking part.");
    }
    // https://sjpl.bibliocommons.com/v2/events/6b219c51c3c08a00336c43fd
    const mazeDeadline = "2026-12-19T22:00:00.000Z";
    if (event.id === "sjpl-6b219c51c3c08a00336c43fd" && event.venue === "Joyce Ellington Library"
        && event.title === "Everyone Can Code: Sphero Robot Maze" && event.time === "3:00 PM"
        && (!event.registrationClosesBy || event.registrationClosesBy === mazeDeadline)
        && /(?:^|[.!?]\s+)Registration (?:is )?required\.\s*$/i.test(event.description || "")) {
      return withDeadline(mazeDeadline, "Registration closes at 2 PM on December 19.");
    }
  }
  if ((event.source === "City Newsletter" || event.source === "Gamble Garden")
      && event.registration === REGISTRATION_REQUIRED
      && Date.parse(event.registrationClosesBy) <= nowMs) {
    return { ...event, registration: REGISTRATION_CLOSED };
  }
  return libraryDetailsAtPublication(closeExpiredMidpenRegistration(event, nowMs), nowMs);
}

export function capUpcomingEventSources(events, today = todayPT()) {
  events = deduplicateSaratogaTravelFinale(events);
  // Count the same Ticketmaster copies the final feed will keep. Timed-entry
  // listings can share one date, title and booking URL across dozens of API
  // rows. Counting those copies before dedup erased later shows and games.
  const newsletters = events.filter((event) => event.source === "City Newsletter");
  const tickets = events.filter((event) => event.source === "Ticketmaster");
  const uniqueCopies = new Set([
    ...deduplicateEventUrls(newsletters.sort(compareSlotCandidates)),
    ...fuzzyDedupEvents(deduplicateEventSlots(tickets.sort(compareSlotCandidates))).kept,
  ]);

  const caps = { "Santa Clara University": 25, "SJSU Events": 30, "Stanford Events": 30 };
  const sourceCounts = new Map();
  return events.filter((event) => {
    const source = event.source;
    if ((source === "City Newsletter" || source === "Ticketmaster") && !uniqueCopies.has(event)) return false;
    // Exact showtimes verified with both the venue and its official ticket
    // seller supplement the ordinary Discovery feed's chronological slots.
    if (source === "Ticketmaster" && hasVerifiedEventShowtime(event)) return true;
    const count = (sourceCounts.get(source) ?? 0) + 1;
    sourceCounts.set(source, count);
    if (count <= (caps[source] ?? 200)) return true;
    // Keep explicitly verified occurrences when a busy source reaches its cap.
    if (event.date >= today && isVerifiedDecemberOccurrence(event)) return true;
    // A campus closure can push an ongoing exhibit past the usual source cap.
    return (source === "Stanford Events" || source === "SJSU Events") && isVerifiedExhibitReopening(event, today);
  });
}

// ── History San Jose (WordPress HTML scrape) ──

const HISTORY_SJ_CALENDAR_URL = "https://historysanjose.org/programs-events/";
const HISTORY_SJ_USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

function parseHistorySjPage(html, today) {
  const events = [];
  let latestDate = "";
  // The same class name appears in the page's CSS even on empty pages.
  const blocks = html.split(/<div\b[^>]*\bclass=["'][^"']*\bevent_all_box\b[^"']*["'][^>]*>/i).slice(1);
  for (const listing of blocks) {
    // The last card runs into pagination and sponsor links in the page
    // footer. Read URLs and prices only before the listing grid ends.
    const [block] = listing.split(/<div class="pagination"|<\/main>/i, 1);
    const titleMatch = block.match(/<h[23][^>]*>(.*?)<\/h[23]>/s);
    if (!titleMatch) continue;

    const title = titleMatch[1].replace(/<[^>]+>/g, "").replace(/\*/g, "").trim();
    if (!title || title.length < 5) continue;

    // The image URL can contain /2024/10/2025, which an unscoped date
    // regex reads as month 24 and rolls into December 10, 2026. Only the
    // visible paragraph establishes an occurrence; reject invalid dates.
    const dateRange = parseHistorySjDateRange(block);
    if (!dateRange) continue;
    // Location from <span class="eventlocation">
    // The source puts newlines and <br> inside this span, including for
    // downtown events at Gonzales/Peralta Adobe. A single-line match
    // silently sent those events to the former History Park fallback.
    const locMatch = block.match(/<span class="eventlocation">\s*(.*?)\s*<\/span>/is);
    const locationText = (locMatch?.[1] || "").replace(/<br\s*\/?\s*>/gi, "\n")
      .split(/\r?\n/).map(stripHtml).join("\n");
    const location = parseHistorySjLocation(locationText);
    const venue = cleanVenue(location.venue);
    if (!venue) continue; // The publisher operates more than one site.

    const through = dateRange.endDate || dateRange.startDate;
    if (through > latestDate) latestDate = through;

    // These are Pacific calendar dates, not noon/midnight in the host's
    // timezone. UTC refreshes must not lose today's organizer record and
    // replace it with a differently keyed cached scrape marked JUST ADDED.
    if (through < today) continue;
    const dates = historySjVisitDates(title, dateRange, today) ?? [dateRange.startDate];

    // Extract time from <span class="eventtime">
    const timeMatch = block.match(/<span class="eventtime">\s*([\d:]+\s*[ap]m)\s*<\/span>/i);
    const endTimeMatch = block.match(/<span class="eventtime">[\s\S]*?<span class="eventtime">\s*([\d:]+\s*[ap]m)\s*<\/span>/i);
    const time = timeMatch ? timeMatch[1].trim().replace(/\s*(am|pm)$/i, (m) => m.trim().toUpperCase()) : null;
    const endTime = endTimeMatch ? endTimeMatch[1].trim().replace(/\s*(am|pm)$/i, (m) => m.trim().toUpperCase()) : null;

    // Link: prefer backend-button href, fall back to any link
    const linkMatch = block.match(/<a[^>]*class="[^"]*backend-button[^"]*"[^>]*href="([^"]+)"/i)
      || block.match(/href="(https?:\/\/[^"]+)"/i);
    const eventUrl = canonicalHistorySjUrl(
      title,
      linkMatch?.[1] || HISTORY_SJ_CALENDAR_URL,
    );
    const eventCopy = stripHtml(block).replace(/\s+/g, " ").trim();

    for (const date of dates) {
      events.push({
        id: h("historysj", title, date),
        title,
        date,
        displayDate: displayDate(parseDatePT(`${date}T12:00:00`)),
        time,
        endTime: historySjEndTime(eventUrl, endTime),
        venue,
        address: location.address,
        city: "san-jose",
        category: inferCategory(title, "", ""),
        cost: inferHistorySjCost(eventCopy, eventUrl),
        description: "",
        url: eventUrl,
        source: "History San Jose",
        kidFriendly: /\b(kid|child|family|story|youth|teen|toddler|baby|preschool|infant|lap[-\s]?sit|ages?\s*\d|grades?\s+[K0-9])/i.test(title),
      });
    }
  }
  return { events, latestDate };
}

async function readHistorySjPage(page, today, { revalidate = false } = {}) {
  const url = page === 1 ? HISTORY_SJ_CALENDAR_URL : `${HISTORY_SJ_CALENDAR_URL}page/${page}`;
  const context = `History San Jose page ${page} (${url})`;
  const headers = { "User-Agent": HISTORY_SJ_USER_AGENT };
  if (revalidate) headers["Cache-Control"] = "no-cache";
  try {
    const response = await fetchWithRetry(url, {
      headers,
      timeout: 15_000,
      attempts: revalidate ? 1 : 2,
      onRetry: ({ attempt, attempts, delayMs, reason }) => {
        const detail = typeof reason === "number" ? `HTTP ${reason}` : reason;
        console.warn(`  ⚠️  ${context}: ${detail}; retrying ${attempt + 1}/${attempts} in ${delayMs}ms`);
      },
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      if (page > 1 && response.status === 404) return null;
      throw new Error(`HTTP ${response.status}`);
    }
    const html = await response.text();
    return {
      ...parseHistorySjPage(html, today),
      responseSummary: `HTTP ${response.status}, ${Buffer.byteLength(html)} bytes`,
    };
  } catch (error) {
    throw new Error(`${context}: ${error.message}`, { cause: error });
  }
}

async function fetchHistorySanJoseEvents() {
  console.log("  ⏳ History San Jose...");
  const events = [];
  const today = todayPT();

  for (let page = 1; page <= 4; page++) {
    let result = await readHistorySjPage(page, today);
    if (!result) break;
    // A stale response can be valid HTML with dated cards from an older
    // calendar. Ask for revalidation before relying on an empty first page.
    if (page === 1 && result.events.length === 0) {
      const context = `History San Jose page 1 (${HISTORY_SJ_CALENDAR_URL})`;
      const reason = result.latestDate
        ? `no upcoming event cards, latest listing ends ${result.latestDate}`
        : "no recognizable dated event cards";
      console.warn(`  ⚠️  ${context}: ${result.responseSummary}, ${reason}; retrying once`);
      await new Promise((resolve) => setTimeout(resolve, 500));
      result = await readHistorySjPage(page, today, { revalidate: true });
      if (!result.latestDate) {
        throw new Error(`${context}: ${result.responseSummary}, no recognizable dated event cards after retry`);
      }
    }
    events.push(...result.events);
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  console.log(`  History San Jose: ${events.length} upcoming events`);
  return events;
}

// ── Main ──

export function eventSourceDefinitions({ onBiblioCancellation } = {}) {
  const source = (fn, { id = fn.name, label = fn.name, critical = false, preserveOnTransientFailure = false, preserveOnFailure = false } = {}) => ({
    id,
    label,
    critical,
    preserveOnTransientFailure,
    preserveOnFailure,
    fn,
  });
  const librarySource = (fn, label) => source(
    () => fn({ onCancelledEvent: onBiblioCancellation }),
    { id: fn.name, label, preserveOnFailure: true },
  );

  return [
    source(fetchStanfordEvents, { label: "Stanford Events", preserveOnFailure: true }),
    source(fetchSjsuEvents, { label: "SJSU Events", preserveOnFailure: true }),
    source(fetchScuEvents, { label: "Santa Clara University", preserveOnFailure: true }),
    source(fetchChmEvents),
    source(fetchCampbellEvents),
    source(fetchMilpitasEvents),
    // The Town of Los Gatos calendar is excluded by its robots policy. The
    // adapter was retired on 2026-12-01. Don't rely on iCalendar path casing or
    // another export to get around that. Town events still reach us through
    // the City Newsletter intake.
    source(fetchMusicInParkEvents, { label: "Los Gatos Music in the Park" }),
    source(fetchJazzOnThePlazzEvents, { label: "Jazz on the Plazz" }),
    // Saratoga's calendar collection is excluded by its robots policy.
    // Retired 2026-10-23; do not rely on iCalendar path casing or another export.
    source(fetchLosAltosVillageEvents, { label: "Los Altos Village Association", preserveOnFailure: true }),
    // A failed production page does not cancel previously published performances.
    source(fetchOperaSanJoseEvents, { label: "Opera San José", preserveOnFailure: true }),
    // fetchMountainViewEvents,  — 403 blocked since 2026-03
    // fetchSunnyvaleEvents,     — 403 blocked since 2026-03
    // fetchCupertinoEvents,     — 404/timeout since 2026-03; covered by SCCL BiblioCommons
    // fetchSanJoseCityEvents,   — 403 blocked since 2026-03
    // fetchTheTechEvents,       — no /feed/ endpoint as of 2026-03
    // A library outage is not a cancellation. Retain dated prior listings,
    // with the original verification age and the failed live status intact.
    librarySource(fetchSjplEvents, "San Jose Public Library"),
    librarySource(fetchScclEvents, "Santa Clara County Library"),
    source(fetchSvlgEvents, { label: "SVLG", preserveOnFailure: true }),
    source(fetchMontalvoEvents),
    // fetchEventbriteEvents, — deprecated: /v3/events/search/ removed by Eventbrite
    // fetchEarthquakesSchedule, — site.api.espn.com 403s every path since 2026-08;
    // Ticketmaster carries the PayPal Park home slate, so coverage is unchanged.
    // fetchBayFCSchedule,       — same ESPN block; Ticketmaster covers Bay FC too.
    source(fetchSJGiantsSchedule, { label: "San Jose Giants" }),
    source(fetchTicketmasterEvents, { label: "Ticketmaster", critical: true }),
    source(fetchSharksSchedule),
    source(fetchSantaCruzWarriorsSchedule, { label: "G League", preserveOnFailure: true }),
    source(fetchSantaCruzPicks),
    // fetchMvplEvents, — hardcoded `return []`; Mountain View's LibCal
    //   collection is also retired after the 2026-10-24 robots review.
    //   Registering the stub made it report `status: "empty"` on every single
    //   refresh, which is indistinguishable in sourceHealth from an adapter that
    //   broke. The function stays put as a tombstone so the wrong BiblioCommons
    //   site ID can't be reintroduced — it just isn't a source any more.
    // fetchSunnyvaleLibraryEvents, — 403 (Events feature disabled on their BiblioCommons); covered by SCCL
    librarySource(fetchPaloAltoLibraryEvents, "Palo Alto City Library"),
    source(fetchHappyHollowEvents, { label: "Happy Hollow Park & Zoo" }),
    source(fetchMaclaEvents, { label: "MACLA", preserveOnFailure: true }),
    source(fetchHeritageTheatreEvents, { label: "Heritage Theatre" }),
    source(fetchShorelineEvents),
    source(fetchScccfdEvents, { label: "SC County Fire Dept" }),
    source(fetchEnvironmentalVolunteersEvents, { label: "Environmental Volunteers" }),
    // fetchLgChamberEvents was a stale hand-made list and was removed on
    // 2026-12-01. See the note where the function used to be.
    source(fetchFarmersMarketEvents),
    source(fetchMiscHardcodedEvents),
    // Meetup live ingestion retired 2026-10-28; no paid API requests.
    // Keep the adapter export only for historical normalization fixtures.
    source(fetchEastWestBookshopEvents),
    source(fetchKeplersEvents, { label: KEPLERS_SOURCE, preserveOnTransientFailure: true }),
    // Hicklebee's — live ingestion retired; current access restrictions and
    // lack of an approved feed are recorded in docs/event-source-refresh.md.
    // fetchSjdaEvents — retired 2026-08-24. sjdowntown.com began answering 403
    // on its Tribe Events REST API that day, and its robots.txt is now
    // Cloudflare-managed with ai-train=no plus explicit Disallow rules for
    // ClaudeBot, GPTBot, CCBot, Bytespider, and friends. The host is refusing
    // automated access on purpose, so we take it at its word rather than
    // working around the block. Stephen's call, 2026-08-24.
    //
    // Coverage cost is real: this was ~332 upcoming downtown San Jose records
    // and nothing else on the source list covers that beat. SJDA does still
    // reach us through the sanctioned channel — sjda@sjdowntown.com mails
    // events to the inbound address — but at 2 events, not 332. If downtown
    // coverage needs restoring, ask SJDA for a feed rather than re-scraping.
    //
    // Note before reaching for the SJMA fix below: robots.txt also disallows
    // CloudflareBrowserRenderingCrawler, and /events/feed/, ?ical=1 and the
    // sitemap robots.txt itself advertises all 403 with the same interstitial.
    // A headless browser is refused as explicitly as an HTTP client here, so
    // the Playwright route that kept SJMA alive is closed for this host.
    // fetchSjMuseumOfArtEvents — retired 2026-08-13 after Cloudflare began
    // challenging every direct HTTP request. SJMA remains covered by the
    // Playwright snapshot, which carries its last healthy rows on browser errors.
    // JAMsj — live collection retired; see docs/event-source-refresh.md.
    source(fetchHistorySanJoseEvents),
    // VBO theater adapters retired: excluded occurrence-calendar controls.
    source(fetchSanJoseTheatersEvents, { label: "San Jose Theaters", preserveOnFailure: true }),
    source(fetchSouthBayMusicalTheatreEvents),
    source(fetchLosAltosStageEvents),
    source(fetchPaloAltoPlayersEvents),
    // An interrupted response is not an empty calendar. Retain its previously
    // verified rows and disclose the failed fetch in carry-forward metadata.
    source(fetchGambleGardenEvents, { label: "Gamble Garden", preserveOnTransientFailure: true }),
    source(fetchMidpenEvents, { label: "Midpen Open Space" }),
    source(fetchMexicanHeritagePlazaEvents),
    source(fetchMuseumOfAmericanHeritageEvents, { label: "Museum of American Heritage" }),
    source(fetchChristmasCrecheEvents, { label: "Christmas Crèche Exhibit" }),
    source(fetchPlaywrightEvents, { label: "Playwright source snapshot", critical: true }),
    source(fetchInboundEvents, { label: "Inbound newsletter snapshot", critical: true }),
  ];
}

async function main() {
  console.log("Scraping upcoming South Bay events...\n");

  // Source-level baselines have to be captured before any output write. They
  // catch one official adapter collapsing even when large feeds keep the
  // aggregate event count looking healthy.
  let prevRun = null;
  try { prevRun = JSON.parse(readFileSync(OUT_PATH, "utf8")); } catch { /* first run */ }

  // Measure the inputs on EVERY run; strict mode only decides whether bad
  // inputs abort before the overwrite. Gating the measurement itself on
  // SBT_STRICT_EVENT_REFRESH meant any ad-hoc `npm run generate-events` wrote
  // an output with no `inputSnapshots` key at all — which the refresh watchdog
  // (correctly) pages on. That is exactly what a93dbdba did on 2026-08-24:
  // a non-strict refresh landed, two agent commits carried the field-less file
  // forward, and the 05:08 UTC watchdog pass woke Stephen up.
  const inputHealth = strictRefreshInputHealth({
    playwright: readJsonFile(PLAYWRIGHT_EVENTS_PATH),
    inbound: readJsonFile(INBOUND_EVENTS_PATH),
    maxAgeHours: strictSnapshotMaxAgeHours(),
  });
  // Every publisher consumes and records the verified official snapshot. The
  // general data-refresh caller has no opt-in flag; letting it fetch live and
  // omit this row repeatedly stripped required metadata after healthy runs.
  // Invalid snapshots fail before any output write, including non-strict runs.
  const { data: official, health } = readOfficialEventSnapshot({ maxAgeHours: strictSnapshotMaxAgeHours() });
  inputHealth.snapshots.push(health);
  if (STRICT_EVENT_REFRESH) {
    if (!inputHealth.ok) {
      const detail = inputHealth.problems.join("; ");
      await catSignal({
        key: "events-refresh-input-health",
        title: "Event refresh blocked before overwrite",
        body: detail,
      });
      throw new Error(`strict refresh inputs failed: ${detail}`);
    }
    console.log(
      `🔒 Strict inputs: ${inputHealth.snapshots.map((item) => `${item.name}=${item.count} (${item.ageHours}h old)`).join(", ")}\n`,
    );
  } else {
    // Non-strict runs record the same snapshots and keep going. A stale or
    // missing input now shows up in the output as a `stale`/`missing` snapshot
    // the watchdog can name, instead of an absent array it can only call absent.
    const summary = inputHealth.snapshots
      .map((item) => `${item.name}=${item.count} (${item.status})`)
      .join(", ");
    console.log(`📎 Inputs: ${summary}\n`);
  }

  const cancelledLibraryIds = new Set();
  const sources = eventSourceDefinitions({ onBiblioCancellation: (id) => cancelledLibraryIds.add(id) });

  // All 51 adapters used to fire at once. Each one fans out further on its own
  // (day pages, detail pages, per-event enrichment), so one refresh opened
  // hundreds of concurrent sockets from a single Mac Mini and the adapters timed
  // each other out. On 2026-08-24 that surfaced as "26 critical event sources
  // failed" in one run — not 26 dead upstreams, one saturated uplink; the
  // playwright half of the pipeline has always run 35 scrapers 4-at-a-time and
  // does not show this. A bounded pool lets each adapter spend its full timeout
  // budget on the upstream instead of on contention.
  //
  // Results stay index-aligned with `sources`: carryForwardTransientCriticalSources
  // and buildSourceHealth both pair the two arrays positionally.
  const SOURCE_CONCURRENCY = 8;
  const settled = new Array(sources.length);
  let nextSource = 0;
  await Promise.all(
    Array.from({ length: Math.min(SOURCE_CONCURRENCY, sources.length) }, async () => {
      while (nextSource < sources.length) {
        const index = nextSource++;
        settled[index] = await settleEventSource(sources[index], official);
      }
    }),
  );
  const today = todayPT();
  const withFallback = carryForwardTransientCriticalSources(sources, settled, prevRun, { today });
  const results = retainFailedOptionalSources(sources, withFallback, prevRun, { today });
  const sourceHealth = buildSourceHealth(sources, results);
  for (const source of sourceHealth) {
    if (source.status === "fallback") {
      console.warn(`⚠️  ${source.label}: using ${source.retainedCount} cached future events from ${source.retainedFrom} after transient failure (${source.error})`);
    } else if (source.retainedCount) {
      console.warn(`⚠️  ${source.label}: retained ${source.retainedCount} future events from ${source.retainedFrom}; live source is still failed`);
    }
  }
  const { blocking, tolerated, toleranceExceeded } = sourceProblems(sourceHealth);

  // Degraded-but-publishable: selected adapters may retain prior future rows,
  // but the live failures still count toward tolerance. Page when something looks
  // permanently broken — transient rate limits are retried on the next slot.
  if (tolerated.length > 0) {
    console.warn(`⚠️  events: continuing with ${tolerated.length} failed non-critical source(s)`);
    for (const problem of tolerated) console.warn(`   • ${problem}`);
    const transientOnly = tolerated.every((problem) => isTransientSourceError(problem));
    if (!transientOnly) {
      await catSignal({
        key: "events-refresh-degraded-source",
        title: `Event refresh degraded — ${tolerated.length} source(s) down`,
        body:
          `${tolerated.join("\n")}\n\n` +
          `The refresh continued. Previously verified future listings are retained where source policy allows; retained rows do not establish a successful live fetch. Investigate these adapters if it persists.`,
      });
    } else {
      console.warn("   (transient upstream errors only — not paging)");
    }
  }

  // Every invocation publishes to the same database. The general data-refresh
  // job omits strict mode, so output safety must not depend on that input flag.
  if (blocking.length > 0) {
    const detail = blocking.join("; ");
    await catSignal({
      key: "events-refresh-critical-source",
      title: "Event refresh blocked before overwrite",
      body: toleranceExceeded
        ? `${blocking.length} sources failed at once — systemic, not a dead feed.\n\n${detail}`
        : detail,
    });
    throw new Error(`critical event sources failed: ${detail}`);
  }

  const maclaResult = results[sources.findIndex(({ fn }) => fn === fetchMaclaEvents)];
  const sourceRegressions = sourceRegressionProblems({
    previousSourceHealth: reconcileMaclaRegressionBaseline(prevRun, maclaResult?.value),
    previousEvents: prevRun?.events,
    nextSourceHealth: sourceHealth,
    today,
    // A failed History San José read used to look empty. Keep the same
    // overwrite protection when the reader reports the actual error.
    guardFailedSourceIds: [fetchHistorySanJoseEvents.name],
  });
  if (sourceRegressions.length > 0) {
    const detail = sourceRegressions.join("; ");
    await catSignal({
      key: "events-single-source-regression",
      title: "Event refresh blocked before overwrite",
      body: detail,
    });
    throw new Error(`individual event sources regressed: ${detail}`);
  }

  const allEvents = [];
  const sourceNames = [];
  for (const result of results) {
    const events = eventsForSourceResult(result);
    if (events.length > 0) {
      allEvents.push(...events);
      for (const event of events) {
        if (event.source && !sourceNames.includes(event.source)) sourceNames.push(event.source);
      }
    }
  }

  const { dropStaleTicketmasterSJGiants } = await import("./lib/sj-giants-ticketmaster.mjs");
  const tmGiantsCleanup = dropStaleTicketmasterSJGiants(allEvents);
  if (tmGiantsCleanup.dropped > 0) {
    allEvents.length = 0;
    allEvents.push(...tmGiantsCleanup.events);
    console.log(
      `  🧹 Dropped ${tmGiantsCleanup.dropped} stale Ticketmaster SJ Giants listing(s) `
        + "with no matching MiLB home date",
    );
  }

  // The Town's CivicPlus feed carries generic series titles and currently
  // omits the August 26 Jazz on the Plazz finale. Newsletter extraction also
  // produced a duplicate July 19 Music in the Park row with the wrong time.
  // Replace every row for these two verified 2026 schedules with the complete,
  // performer-specific first-party records before global cleanup and dedup.
  const losGatosSummer = mergeLosGatosSummerConcerts(allEvents, {
    fromDate: todayPT(),
  });
  allEvents.length = 0;
  allEvents.push(...losGatosSummer.events);
  for (const event of losGatosSummer.canonicalEvents) {
    if (!sourceNames.includes(event.source)) sourceNames.push(event.source);
  }
  console.log(
    `  ✅ Los Gatos summer concerts: ${losGatosSummer.canonicalEvents.length} canonical `
      + `(${losGatosSummer.replacedCount} source row(s) replaced, ${losGatosSummer.addedCount} added)`,
  );

  // PrimeGov files the Mayor's address as a City Council Special Meeting at
  // 5:30 in Council Chamber. The city's public event page is first-party:
  // Paly PAC, doors 5:30, program 6:00. TITLE_BLOCKLIST would also drop any
  // "city council" / "special meeting" scrape of the same sitting.
  const paloAltoStateOfTheCity = mergePaloAltoStateOfTheCity(allEvents, {
    fromDate: todayPT(),
  });
  allEvents.length = 0;
  allEvents.push(...paloAltoStateOfTheCity.events);
  if (paloAltoStateOfTheCity.addedCount > 0) {
    if (!sourceNames.includes("City of Palo Alto")) sourceNames.push("City of Palo Alto");
    console.log(
      `  ✅ Palo Alto State of the City: official Paly PAC record `
        + `(${paloAltoStateOfTheCity.replacedCount} source row(s) replaced)`,
    );
  }

  // The organizer gives Saturday and Sunday different closing times. Restore
  // both verified dates even when newsletter intake retains only the first.
  const oktoberfest = mergeCampbellOktoberfest(allEvents, { fromDate: todayPT() });
  allEvents.length = 0;
  allEvents.push(...oktoberfest.events);
  for (const event of oktoberfest.canonicalEvents) {
    if (!sourceNames.includes(event.source)) sourceNames.push(event.source);
  }

  for (const event of missingVerifiedDecemberEvents(allEvents, today)) {
    allEvents.push(event);
    if (!sourceNames.includes(event.source)) sourceNames.push(event.source);
  }

  const theaterSourceFailed = sourceHealth.some((row) =>
    row.id === "fetchSanJoseTheatersEvents" && row.status === "error");
  const eventsWithWayv = restoreWayvConcert(allEvents, today, {
    previousEvents: theaterSourceFailed ? prevRun?.events : undefined,
  });
  if (eventsWithWayv !== allEvents) {
    allEvents.length = 0;
    allEvents.push(...eventsWithWayv);
    if (!sourceNames.includes("WayV") && eventsWithWayv.some((event) => event.source === "WayV")) {
      sourceNames.push("WayV");
    }
  }

  // Clean titles: strip calendar-artifact date prefixes, apply to all events
  allEvents.forEach((e) => { e.title = cleanTitle(e.title); });
  // PROPER_NOUN_FIXES promises to correct blurbs too, so a card's heading and
  // description agree. That used to be wired per-adapter (SCCL only) and was
  // lost in a refactor; run it once here over every source's description.
  allEvents.forEach((e) => { if (e.description) e.description = fixProperNouns(e.description); });

  // Strip redundant venue suffix: SJSU's RSS feed appends " at <Venue>" to
  // many event titles, where <Venue> is also in the venue field. The card
  // shows venue separately, so the trailing suffix is pure duplication
  // ("Brass Ensemble at Music Building" + venue=Music Building → "Brass
  // Ensemble"). Also strips SJSU sports' " at San Jose, Calif." location
  // tail. Conservative — base title must remain ≥6 chars after strip.
  //
  // Runs before the venue field is entity-decoded and cleanVenue()'d further
  // down, so the comparison in venue-suffix.mjs decodes both sides itself.
  allEvents.forEach((e) => { e.title = stripRedundantVenueSuffix(e.title, e.venue); });

  // Re-clean after the suffix strip. cleanTitle's end-anchored rules only see
  // what is last in the string, so a CMS marker sitting behind the venue tail
  // survives the first pass and is only exposed once the tail is gone:
  // "Levitt San Jose concert series (Copy) at <Venue>" cleaned to
  // "… concert series (Copy)" and shipped that way. Same for the case-balancing
  // rules, which read the trailing token ("LIL Kayla Live in San Jose").
  // cleanTitle is idempotent on already-clean input, so a second pass costs
  // nothing and closes the ordering gap for good.
  allEvents.forEach((e) => { e.title = cleanTitle(e.title); });

  // Drop administrative non-events (front-desk check-in kiosks, holiday
  // facility-hours notices). Previously this guard ran only inside the SJSU
  // adapter, so the same class of row entered from other Localist feeds
  // unchecked — Stanford's "Labor Day Facility Hours" shipped as a Palo Alto
  // event and was promoted into that city's weekly briefing highlights. Runs
  // after the title cleanup above so the patterns see display-form titles.
  const adminDropped = allEvents.filter((e) => isAdminNonEvent(e.title, e.description || ""));
  if (adminDropped.length > 0) {
    const dropIds = new Set(adminDropped.map((e) => e.id));
    const kept = allEvents.filter((e) => !dropIds.has(e.id));
    allEvents.length = 0;
    allEvents.push(...kept);
    console.log(`  🧹 Dropped ${adminDropped.length} administrative non-event row(s): `
      + adminDropped.map((e) => `"${e.title}"`).join(", "));
  }

  // Polish descriptions: drop boilerplate sentences, downcase ALL CAPS, capitalize sentence starts
  allEvents.forEach((e) => {
    if (e.description) e.description = polishDescription(e.description);
    if (e.attendanceNote) e.attendanceNote = polishAttendanceNote(e.attendanceNote);
  });

  // Drop descriptions that are actually a ticketing widget's embed snippet
  // rather than event copy. Runs after polishDescription so it also catches
  // code that only becomes recognizable once the earlier passes have finished
  // reflowing it.
  allEvents.forEach((e) => {
    if (e.description && looksLikeEmbedCode(e.description)) e.description = "";
  });

  // Drop descriptions that just repeat the title — SJSU's Localist RSS feeds
  // sports events with description == title, which adds noise to plan-day blurbs
  // and event cards. Use the same complete-field comparison as the final copy
  // pass, including accent differences introduced by title normalization.
  allEvents.forEach((e) => {
    if (isTitleOnlyDescription(e.title, e.description)) e.description = "";
  });

  // Apply verified facts before time backfill, publication filtering and date
  // sorting. Late corrections dropped SJMA Community Day, cached noon for
  // evening First Fridays, and left FOPAL's corrected November 15 sale in the
  // November 8 position. Date corrections must use the verified occurrence.
  // Keep a timed-entry ticket's clock through validation and deduplication.
  // The publication pass omits the clock when it only identifies a booking slot.
  allEvents.forEach((event) => {
    Object.assign(event, applyVerifiedEventFacts(event, { preserveTicketSlotTime: true }));
    // A detail timeout can carry a previously published row into this pass.
    Object.assign(event, applyValleyChristianChristmasProgram(event));
  });

  // Sanitize time field: clear values that aren't a clock time (e.g. "SATURDAY, APRIL 25, 2026"
  // ended up in the time field on a few SJMA / inbound listings). For comma-separated session
  // lists ("12pm, 1pm, 2pm") only the last token needs to parse.
  // isClockTime / normalizeClockTime live in ./lib/clock-time.mjs so the
  // hour/minute range checks are unit-tested — see clock-time.test.mjs.
  allEvents.forEach((e) => {
    if (e.time && !isClockTime(e.time)) e.time = null;
    if (e.endTime && !isClockTime(e.endTime)) e.endTime = null;
    if (e.time) e.time = normalizeClockTime(e.time);
    if (e.endTime) e.endTime = normalizeClockTime(e.endTime);
  });

  // Time backfill: for events that lost their time at the source, fetch the
  // canonical event URL and try to recover it. Covers SJDA all_day theater
  // shows (Les Mis etc.), inbound newsletter events where the LLM extractor
  // couldn't parse a time, and similar "URL has the time but the feed didn't"
  // cases. Caches both successful times and "no time available" results.
  await backfillVerifiedEventTimes(allEvents);

  // Filter: must have date and city and title, must be today or future, must be public, not cancelled
  // Also skip zero-duration university calendar markers (e.g. "5:00 PM – 5:00 PM")
  const uniSources = new Set(["Stanford Events", "Santa Clara University", "SJSU Events"]);
  // Cap non-sports events to 180 days out; sports schedules can go further
  const maxFuture = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const valid = allEvents.filter(
    (e) =>
      e.date &&
      e.date >= today &&
      (e.category === "sports" || e.date <= maxFuture) &&
      e.city &&
      e.title &&
      // Non-ongoing events must have a real start time. All-day announcements
      // ("Independent Bookstore Day", vague day-long fundraisers) and dup
      // listings of timed events that lost their time get dropped here.
      (e.ongoing || e.time) &&
      !(uniSources.has(e.source) && e.time && e.endTime && e.time === e.endTime) &&
      isEventPublishable(e) &&
      isPublicEvent(e.title, e.source, e.description, e.venue),
  );

  // Sort by date ascending
  valid.sort((a, b) => a.date.localeCompare(b.date));

  // Per-source cap — university feeds are high-volume; cap them so community events aren't buried
  //
  // KNOWN LIMITATION (measured 2026-08-07): the cap counts down a list already
  // sorted by date, so it truncates a source in TIME rather than thinning it.
  // A sparse feed just loses its tail; a dense one gets a hard coverage cliff.
  // San Jose Public Library publishes 39-79 events/day, so the 200 cap leaves
  // it with nothing past ~5 days out, while sparser library feeds reach weeks
  // further (Palo Alto -> Oct 2, SCCL -> Sep 1 on the same run). Raising SJPL
  // alone just moves the cliff; capping per-source-per-day would thin density
  // instead. Left as-is pending Stephen's call — the fix changes the Events
  // tab's editorial mix (full 14-day SJPL coverage is ~745 events, ~38% of
  // the corpus), which is not an autonomous decision.
  const capped = capUpcomingEventSources(valid, today);

  // Deduplicate by normalized title + date
  // Sports events: deduplicate same-day venue aliases with a verified-time exception.
  // Same date+venue+time across sources: catches "SJDA listing of SJMA gala" vs
  // "SJMA's own gala listing" by collapsing to one card.

  // Pre-sort capped events so that within any (date, venue, time) trio, the
  // source-venue match comes first — that's the listing dedup will keep.
  // Tiebreak by richer data, especially a real URL. Newsletter duplicates can
  // differ only by sourceUrl; keep the sourceable row over a slightly longer
  // unsourced blurb.
  capped.sort(compareSlotCandidates);

  // Detail-page identities also catch venue-less newsletter copies. Collection
  // URLs need a venue too: a store calendar can list simultaneous local events.
  const deduped = deduplicateEventTitles(deduplicateSameDaySports(deduplicateEventSlots(capped)));

  // Detect true exhibits and collapse to first occurrence as ongoing.
  // Single rule: same title + same URL + no clock time + 2+ dates → gallery
  // or exhibit. Earlier rules also flagged "same title + 3+ dates" or
  // "same title + venue + 2 dates within 5 days" as ongoing — those exiled
  // weekly recurring events (storytimes, ESL classes, multi-night theater
  // runs) to the Ongoing section even when each occurrence had a clock time.
  // Stephen 2026-04-25: those should appear in the day's normal feed on the
  // date they actually run.
  const normTitle = (e) =>
    e.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim().substring(0, 50);

  const urlDates = {};
  deduped.forEach((e) => {
    if (e.url && !e.time) {
      const uk = `url:${e.url}`;
      if (!urlDates[uk]) urlDates[uk] = { dates: new Set(), key: normTitle(e) };
      urlDates[uk].dates.add(e.date);
    }
  });

  const exhibitKeys = new Set(
    Object.values(urlDates)
      .filter((v) => v.dates.size >= 2)
      .map((v) => v.key),
  );

  const seenExhibit = new Set();
  const finalEvents = deduped.filter((e) => {
    const key = normTitle(e);
    if (exhibitKeys.has(key) && isOngoingExhibitLike(e.title, e.description, e.venue)) {
      if (seenExhibit.has(key)) return false;
      seenExhibit.add(key);
      e.ongoing = true; // flag for UI — show in "Exhibits" section, not day-by-day feed
    }
    return true;
  });

  // Label a gallery opening reception so it doesn't read as a duplicate of the
  // run. Galleries publish two rows for one show: the opening night (a real
  // event, with a clock time) and the exhibition run (flagged ongoing above).
  // Both carry the identical title, so the Events tab shows the same line
  // twice with no way to tell which is which — only the description says
  // "Exhibition Opening:". Retitle the timed one.
  //
  // Deliberately narrow: the description signal alone is not enough, because a
  // run's blurb often mentions its own reception ("join us at the opening").
  // Requiring a same-source, same-title sibling already marked ongoing is what
  // proves this row is the reception and the run is listed separately.
  const ongoingSiblings = new Set(
    finalEvents.filter((e) => e.ongoing).map((e) => `${e.source}|${normTitle(e)}`),
  );
  let receptionsLabeled = 0;
  for (const e of finalEvents) {
    if (e.ongoing || !e.title || !e.description) continue;
    if (/\b(opening|reception|preview|closing)\b/i.test(e.title)) continue;
    if (!/\b(exhibition opening|opening reception|opening celebration)\b/i.test(e.description)) continue;
    if (!ongoingSiblings.has(`${e.source}|${normTitle(e)}`)) continue;
    e.title = `${e.title} — Opening Reception`;
    receptionsLabeled++;
  }
  if (receptionsLabeled > 0) {
    console.log(`  ✅ Labeled ${receptionsLabeled} gallery opening reception(s) distinct from the exhibition run`);
  }

  // Collapse multi-branch library closures: when the same source posts 2+ "closed" events
  // on the same date, collapse into one "All [Source] Locations Closed" entry.
  const closureKey = (e) => {
    const isClosureTitle = /\bclosed\b/i.test(e.title);
    return isClosureTitle ? `${e.source}|${e.date}` : null;
  };
  const closureGroups = {};
  for (const e of finalEvents) {
    const k = closureKey(e);
    if (!k) continue;
    if (!closureGroups[k]) closureGroups[k] = [];
    closureGroups[k].push(e);
  }
  const idsToRemove = new Set();
  const extraEntries = [];
  for (const [key, evs] of Object.entries(closureGroups)) {
    if (evs.length < 2) continue; // single-branch closure: keep as-is
    // Extract holiday/reason from title, e.g. "Cupertino Library Closed for Easter" → "Easter"
    const reasonMatch = evs[0].title.match(/closed\s+(?:for\s+)?(.+)/i);
    const reason = reasonMatch ? reasonMatch[1].trim() : "";
    const collapsed = {
      ...evs[0],
      id: `${evs[0].source.toLowerCase().replace(/[^a-z0-9]/g, "-")}-closed-${evs[0].date}`,
      title: reason ? `All ${evs[0].source} Locations Closed for ${reason}` : `All ${evs[0].source} Locations Closed`,
      city: evs[0].city, // use first branch city as representative
      venue: evs[0].source,
      description: `All ${evs[0].source} branch locations are closed${reason ? ` for ${reason}` : ""}.`,
    };
    for (const e of evs) idsToRemove.add(e.id);
    extraEntries.push(collapsed);
    console.log(`  📚 Collapsed ${evs.length} closures → "${collapsed.title}"`);
  }
  const collapsedEvents = [
    ...finalEvents.filter((e) => !idsToRemove.has(e.id)),
    ...extraEntries,
  ];

  // Normalize whitespace and decode HTML entities in all string fields — sources often
  // have double spaces, leading/trailing whitespace, or HTML-encoded characters in
  // titles and venue names (e.g. Kepler&#39;s Books, O&#8217;Flaherty&#8217;s)
  for (const e of collapsedEvents) {
    if (e.title) e.title = e.title.replace(/\s+/g, " ").trim();
    if (e.venue) {
      e.venue = e.venue
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ")
        .replace(/<[^>]+>/g, "")   // strip any residual HTML tags
        .replace(/[\u00a0]/g, " ") // non-breaking space → regular space
        .replace(/\s+/g, " ").trim();
      e.venue = cleanVenue(e.venue) || null;
    }
    // Address gets the same entity/whitespace treatment as venue, plus a strip
    // of CivicPlus "View Map" link text and normalized comma spacing. Sources
    // like City of Cupertino emit "Venue, Street, Zip, View Map" with
    // non-breaking-space separators; Palo Alto emits double-spaced streets.
    if (e.address) {
      e.address = e.address
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/[ ]/g, " ")          // non-breaking space → regular space
        .replace(/,?\s*View Map\s*$/i, "")  // strip CivicPlus map-link CTA
        .replace(/\s+/g, " ")
        .replace(/\s*,\s*/g, ", ")          // normalize comma spacing
        .replace(/(?:\s*,)+\s*$/, "")       // strip trailing comma(s)
        .replace(/^\s*,\s*/, "")            // strip leading comma
        .trim();
    }
    // WordPress sources emit &#038; (and &amp;) inside href attrs; the scraper
    // grabs the raw attr text, so the entity survives into the URL. Decode the
    // ampersand variants so query-string separators round-trip as `&` when the
    // URL is copied directly (calendar links, share buttons, raw paste).
    if (e.url) {
      e.url = e.url.replace(/&#0*38;/g, "&").replace(/&amp;/g, "&");
    }
  }

  // Re-home events whose own listing names a different covered city than the
  // scraper's hardcoded one. Every adapter sets `city` to the publisher, which
  // is right until the publisher books somewhere else: the Hammer Theatre's box
  // office sells SJSU choir concerts staged at Campbell United Methodist and
  // Mission Santa Clara, and Mountain View Public Library runs storytime at
  // Deer Hollow Farm in Cupertino. All three shipped under the publisher's city
  // and were missing from the city tab a reader would filter to.
  //
  // Runs here, after venue/address are decoded and cleanVenue()'d and before
  // cross-source dedup, so the matcher sees the same strings a reader does and
  // two sources for one event can't disagree about the city afterwards.
  // resolveEventCity only moves an event when the location names exactly one
  // covered city; see event-city.mjs for the ambiguity and landmark rules.
  let rehomedCount = 0;
  for (let i = 0; i < collapsedEvents.length; i++) {
    const rehomed = rehomeScrapedEvent(collapsedEvents[i]);
    if (rehomed !== collapsedEvents[i]) {
      console.log(`  ↳ city: "${rehomed.title}" ${collapsedEvents[i].city} → ${rehomed.city} (${rehomed.venue || rehomed.address})`);
      collapsedEvents[i] = rehomed;
      rehomedCount++;
    }
  }
  if (rehomedCount > 0) console.log(`  ✅ Re-homed ${rehomedCount} event(s) to the city their listing names`);

  // Cross-source dedup — two sources occasionally surface the same event
  // (library event + newsletter item; Stanford + SVLG co-listings). Key by
  // normalizeName(title) + date + normalizeName(venue), keep the richest
  // entry (longest description, has time, has image/photoRef, has url).
  {
    const normKey = (s) => {
      let v = String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      // Strip "Venue/org presents: " prefixes so "MACLA Presents: X" == "X" same venue+date
      v = v.replace(/^[a-z\s]{2,30}\s+presents?\s+/i, "");
      return v.trim();
    };
    const scoreRichness = (e) => {
      let s = 0;
      if (e.description) s += Math.min(e.description.length / 100, 5);
      if (e.time) s += 2;
      if (e.endTime) s += 1;
      if (e.image || e.photoRef) s += 2;
      if (e.url) s += 1;
      if (e.cost) s += 0.5;
      if (e.kidFriendly !== null && e.kidFriendly !== undefined) s += 0.5;
      return s;
    };
    const byKey = new Map();
    const kept = [];
    let dupeCount = 0;
    for (const e of collapsedEvents) {
      // Only dedup events with a title + date — closures and ambient entries
      // without those fields don't collide meaningfully.
      if (!e.title || !e.date) { kept.push(e); continue; }
      const k = `${normKey(e.title)}|${e.date}|${normKey(e.venue)}|${eventClockKey(e.time)}`;
      const existing = byKey.get(k);
      if (!existing) {
        byKey.set(k, { event: e, idx: kept.length });
        kept.push(e);
        continue;
      }
      dupeCount++;
      const existingScore = scoreRichness(existing.event);
      const newScore = scoreRichness(e);
      if (newScore > existingScore) {
        kept[existing.idx] = e;
        byKey.set(k, { event: e, idx: existing.idx });
      }
      // Loser is dropped silently (keeping stdout clean).
    }
    if (dupeCount > 0) console.log(`   🔀 dedup: dropped ${dupeCount} cross-source duplicate(s)`);
    collapsedEvents.length = 0;
    collapsedEvents.push(...kept);
  }

  // Fuzzy fallback dedup — catches near-duplicates the exact-key pass above
  // misses (organizer prefixes like "LGPNS X" vs "X", venue strings differing
  // between sources, tour-vs-tours casing, etc.). Requires same date+city,
  // strong title overlap (subset or jaccard ≥ 0.85), AND either same start
  // time within 30 min OR overlapping venue tokens (jaccard ≥ 0.4).
  {
    const before = collapsedEvents.length;
    const { kept, droppedCount } = fuzzyDedupEvents(collapsedEvents);
    if (droppedCount > 0) {
      console.log(`   🔀 fuzzy-dedup: dropped ${droppedCount} additional near-duplicate(s) (${before} → ${kept.length})`);
      collapsedEvents.length = 0;
      collapsedEvents.push(...kept);
    }
  }

  // Out-of-area venue filter — the same rule the inbound branch already
  // applies, extended to scraped sources, which never had it. A scraper
  // inherits its city slug from the feed it came from, so an event whose own
  // venue names a city we don't cover still shipped under an in-area slug:
  // SCU's calendar publishes its Jesuit School of Theology programming, and
  // that campus is in Berkeley, so "JST-SCU, Berkeley Campus, Loyola Room"
  // was reaching the Santa Clara events list. audit-events.mjs has been
  // flagging these as hard findings all along; nothing was acting on them.
  //
  // LOCAL_DEPARTURE_TRIP stays exempt here for the reason documented on the
  // constant: a city senior center's chartered day trip is real local
  // programming and belongs on the Events tab under its departure city.
  {
    const kept = [];
    const dropped = [];
    for (const e of collapsedEvents) {
      if (
        hasOutOfAreaDestination(e) &&
        !LOCAL_DEPARTURE_TRIP.test(e.title || "")
      ) {
        dropped.push(e);
        continue;
      }
      kept.push(e);
    }
    if (dropped.length > 0) {
      console.log(`   🗺️  out-of-area: dropped ${dropped.length} event(s) whose venue sits outside coverage`);
      for (const e of dropped) {
        console.log(`      - ${e.date} "${e.title}" @ ${e.venue || e.address || "?"} (${e.source})`);
      }
      collapsedEvents.length = 0;
      collapsedEvents.push(...kept);
    }
  }

  // BiblioCommons can repeat programs through holiday closures. Check
  // the resolved venue so each branch follows its own published hours.
  {
    const { filterClosedLibraryEvents } = await import(
      "../src/lib/south-bay/libraryClosures.mjs"
    );
    const { kept, dropped } = filterClosedLibraryEvents(collapsedEvents);
    if (dropped.length > 0) {
      console.log(`   🔒 library-closure: dropped ${dropped.length} event(s) on holiday closure dates`);
      for (const e of dropped) {
        console.log(`      - ${e.date} "${e.title}" @ ${e.venue || "?"} (${e.source})`);
      }
      collapsedEvents.length = 0;
      collapsedEvents.push(...kept);
    }
  }

  // Shared rules — keep in sync with scripts/social/lib/content-rules.mjs.
  const { ACRONYM_FIXES, VIRTUAL_TITLE_SIGNALS, VIRTUAL_ADDRESS_SIGNALS } =
    await import("./social/lib/content-rules.mjs");

  // Title-casing fixes for common acronyms — library/museum scrapers write
  // them as "Aids", "Hiv", "Covid", etc. Plan blurbs shouldn't propagate the
  // mistake. Two generate-events-local extras (TED, STEM) that are too
  // context-dependent for the shared list live inline below.
  const LOCAL_ACRONYM_FIXES = [
    ...ACRONYM_FIXES,
    ["TED", /\bTed\b(?= talk| talks)/gi],
    ["STEM", /\b(Stem)\b(?= (?:night|lab|workshop|event|program|education|kids))/g],
  ];
  for (const e of collapsedEvents) {
    for (const field of ["title", "venue", "description"]) {
      if (!e[field]) continue;
      for (const [up, re] of LOCAL_ACRONYM_FIXES) e[field] = e[field].replace(re, up);
    }
  }

  // Virtual-flag normalization — if the title, address, or venue has a strong
  // virtual signal, mark the event virtual:true so downstream consumers
  // (plan-day, tonight-pick) can filter it out. This prevents "Online Author
  // Talk: …" from appearing as a place to "stop by" in a day-plan.
  //
  // Venue is scanned because some feeds put the only virtual signal there:
  // Mountain View Public Library ships "Art Across Asia: Masterpieces of the
  // Asian Art Museum" with venue "Online" and a title/description that never
  // say so. Those fell through every check — plan-day filters on the flag
  // alone, and the Events tab built a Google Maps link for "Online, Mountain
  // View, CA". VIRTUAL_ADDRESS_SIGNALS is the right list here: it's anchored
  // to the start of the field, so a real venue that merely mentions a
  // livestream elsewhere in its name isn't swept up.
  let virtualFlagged = 0;
  for (const e of collapsedEvents) {
    if (e.virtual === true) continue;
    const title = e.title || "";
    const addr = e.address || e.location || "";
    const venue = e.venue || "";
    if (
      VIRTUAL_TITLE_SIGNALS.some(r => r.test(title)) ||
      VIRTUAL_ADDRESS_SIGNALS.some(r => r.test(addr)) ||
      VIRTUAL_ADDRESS_SIGNALS.some(r => r.test(venue))
    ) {
      e.virtual = true;
      virtualFlagged++;
    }
  }
  if (virtualFlagged) console.log(`   🛰  auto-flagged ${virtualFlagged} virtual event(s)`);

  // Audience-age classification — tag every event "kids" | "adult" | "all"
  // based on title + description. Plan-day uses this to exclude kids-only
  // events from adult plans (e.g. "Kids Knitting") and 21+/drag/tasting
  // events from kids plans. Bias is conservative — default is "all" unless
  // the signal is strong.
  const audienceCounts = { kids: 0, adult: 0, all: 0 };
  for (const e of collapsedEvents) {
    Object.assign(e, applyVerifiedEventFacts(e));
    e.audienceAge = classifyAudienceAge(e);
    // Use the organizer's audience labels when no verified correction applies.
    const labelsInviteKids = audienceLabelsInviteKids(e.sourceAudiences);
    if (labelsInviteKids !== null) e.kidFriendly = labelsInviteKids;
    // A dated description can be more specific than the library's broad tags.
    Object.assign(e, applyVerifiedEventFacts(e));
    audienceCounts[e.audienceAge]++;
  }
  console.log(`   👥 audience: kids=${audienceCounts.kids} adult=${audienceCounts.adult} all=${audienceCounts.all}`);

  // Blurb resolution — one Sonnet pass per ingest so every event ships with a
  // stable "what to do here" sentence. Cache is persistent (keyed by URL), so
  // reruns only spend tokens on new/changed events. Behind RESOLVE_EVENT_BLURBS=1
  // so local dev doesn't pay unless explicitly asked.
  const { resolveEventBlurbs, sweepPublishedEventBlurbCache } = await import("../src/lib/south-bay/eventBlurbs.mjs");
  console.log("\n📝 Resolving event blurbs (cache → Sonnet batch)...");
  const blurbStats = await resolveEventBlurbs(collapsedEvents);
  console.log(`   preexisting:   ${blurbStats.preexisting}`);
  console.log(`   cache hits:    ${blurbStats.cache_hits}`);
  console.log(`   generated:     ${blurbStats.generated}`);
  console.log(`   failed:        ${blurbStats.failed}`);
  console.log(`   skipped:       ${blurbStats.skipped}`);
  const blurbed = blurbStats.preexisting + blurbStats.cache_hits + blurbStats.generated;
  console.log(`   Total blurbed: ${blurbed} / ${collapsedEvents.length} (${((blurbed / collapsedEvents.length) * 100).toFixed(0)}%)`);

  // Reviewed phrase repairs belong after source normalization and blurb
  // selection: raw casing can hide them earlier, and a cache hit can restore
  // old grammar later. Keep the cache fingerprint tied to the source wording
  // so punctuation alone never triggers a wholesale blurb regeneration.
  for (const event of collapsedEvents) {
    const reviewed = polishReviewedEventCopy(event);
    Object.assign(event, correctSccLibraryAccessibilityContact(reviewed));
  }

  // Final guard: remap any non-canonical categories that slipped through from
  // upstream scrapers (e.g. stale playwright-events.json from before a fix).
  // EventCategory in src/data/south-bay/events-data.ts is the source of truth.
  const VALID_EVENT_CATEGORIES = new Set([
    "market", "family", "music", "arts", "sports",
    "community", "outdoor", "education", "food",
  ]);
  const CATEGORY_REMAP = {
    nature: "outdoor",
    volunteer: "community",
    technology: "education",
  };
  let remapped = 0;
  for (const e of collapsedEvents) {
    if (!VALID_EVENT_CATEGORIES.has(e.category)) {
      const next = CATEGORY_REMAP[e.category] ?? "community";
      e.category = next;
      remapped++;
    }
  }
  if (remapped > 0) console.log(`\n🛠  Remapped ${remapped} invalid event categories`);

  // Match stock to the final published title, description and blurb. Venue
  // photos, organizer images and cached event-specific art take precedence.
  // Generating new artwork remains opt-in via RESOLVE_EVENT_IMAGES_RECRAFT.
  const { resolveEventImages } = await import("../src/lib/south-bay/eventImages.mjs");
  console.log("\n🖼  Resolving event images (venue → organizer → topical stock → generated art)...");
  const imgStats = await resolveEventImages(collapsedEvents);
  if (imgStats.prevalidated_decoded || imgStats.prevalidated_dropped) {
    console.log(`   Pre-pass: decoded=${imgStats.prevalidated_decoded} dropped=${imgStats.prevalidated_dropped} (broken pre-existing URLs)`);
  }
  console.log(`   Tier 1 venue-match:    ${imgStats.tier1}`);
  console.log(`   Tier 2 OG cached:      ${imgStats.tier2_cached}`);
  console.log(`   Tier 2 OG fetched:     ${imgStats.tier2_fetched}`);
  console.log(`   Tier 2 OG missed:      ${imgStats.tier2_missed}`);
  console.log(`   Tier 2 OG rejected:    ${imgStats.tier2_rejected || 0}`);
  console.log("   Tier 3 subject-matched stock:", imgStats.tier3_stock);
  console.log("   Tier 3 without a matching subject:", imgStats.tier3_unmatched);
  console.log(`   Tier 4 recraft cached: ${imgStats.tier4_recraft_cached}`);
  console.log(`   Tier 4 recraft new:    ${imgStats.tier4_recraft_generated}`);
  console.log(`   Tier 4 recraft skip:   ${imgStats.tier4_recraft_skipped}`);
  const resolved = collapsedEvents.length - imgStats.final_missing;
  console.log(`   Total images resolved: ${resolved} / ${collapsedEvents.length} (${((resolved / collapsedEvents.length) * 100).toFixed(0)}%)`);
  if (imgStats.final_missing > 0) {
    const missingSamples = collapsedEvents.filter(e => !e.image && !e.photoRef).slice(0, 5);
    console.warn(`   ⚠️  ${imgStats.final_missing} event(s) shipped without a photo. Samples:`);
    for (const e of missingSamples) {
      console.warn(`      - "${e.title}" (${e.venue || e.city}) [${e.category}]`);
    }
  }

  // Freshness stamp — tag each event with `firstSeenAt` so the UI can show a
  // "JUST ADDED" pill on items that appeared in the last few days. Keeps a
  // persistent id → ISO timestamp cache; cold start backdates by 7 days so
  // the feature doesn't flag every event the first time it ships.
  const { stampFirstSeen } = await import("../src/lib/south-bay/eventFreshness.mjs");
  const archivePath = join(__dirname, "..", "src", "data", "south-bay", "events-archive.json");
  const archiveEvents = readJsonFile(archivePath)?.events ?? [];
  const freshStats = stampFirstSeen(collapsedEvents, (prevRun?.events ?? []).concat(archiveEvents));
  console.log(`\n🆕 Freshness: stamped=${freshStats.stamped} fresh=${freshStats.fresh} pruned=${freshStats.pruned}${freshStats.coldStart ? " (cold start — backdated by 7d)" : ""}`);

  const ongoingCount = collapsedEvents.filter((e) => e.ongoing).length;

  // Apply the cutoffs to fresh, recovered and retained listings after
  // the source checks have resolved any sold-out notices.
  const generatedAt = new Date();
  const output = {
    generatedAt: generatedAt.toISOString(),
    eventCount: collapsedEvents.length,
    sources: sourceNames,
    sourceHealth,
    // Unconditional: the watchdog treats a missing array as a page-worthy
    // defect, so this key must never depend on how the run was invoked.
    inputSnapshots: inputHealth.snapshots,
    events: collapsedEvents.map(event => registrationAtPublication(event, generatedAt.getTime())),
  };

  // Rolling archive of events that age out of the upcoming file. The static
  // /event/<slug> and /events/<date> pages build from upcoming ∪ archive so a
  // page keeps resolving (with a "passed" banner) instead of 404ing the
  // morning after — preserves earned links and avoids index churn. Google
  // kept crawling and serving expired event URLs for six to nine weeks after
  // they left the original 30-day window (Search Console 2026-09-14: 1,305
  // dead URLs, /404 the most-viewed page on the site), so the window is 90
  // days; it deepens one day at a time from the 30 held before 2026-09-14.
  // Never let archive maintenance break the main pipeline.
  const ARCHIVE_DAYS = 90;
  let archiveUpdate;
  try {
    archiveUpdate = maintainEventArchive({
      archiveEvents, previousEvents: prevRun?.events ?? [],
      currentEvents: output.events, retainDays: ARCHIVE_DAYS, now: generatedAt,
    });
  } catch (err) {
    console.warn(`⚠️  events-archive maintenance failed (non-fatal): ${err.message}`);
  }

  const regression = eventRegressionProblem({
    previous: prevRun,
    nextSourceCount: sourceNames.length,
    nextEventCount: archiveUpdate?.currentEvents.length ?? output.eventCount,
  });
  if (regression) {
    await catSignal({
      key: "events-source-regression",
      title: "Event refresh blocked before overwrite",
      body: regression,
    });
    throw new Error(regression);
  }

  if (archiveUpdate) {
    try {
      const { events, agingCount, currentEvents } = archiveUpdate;
      writeFileAtomic(archivePath, JSON.stringify({ updatedAt: generatedAt.toISOString(), eventCount: events.length, events }, null, 2) + "\n");
      // Only remove duplicate listings once the ticket records are safely on disk.
      output.events = currentEvents;
      output.eventCount = currentEvents.length;
      console.log(`🗄️  Archive: +${agingCount} aged-out, ${events.length} kept (${ARCHIVE_DAYS}-day window)`);
    } catch (err) {
      console.warn(`⚠️  events-archive write failed (non-fatal): ${err.message}`);
    }
  }

  // Retired-slug ledger: any /event/<slug> the previous file published for a
  // future date that this run no longer does (deduped away, re-titled, dropped
  // by a windowed scraper, pulled by the organizer) is recorded so the build
  // can 301 it to its successor or keep it resolving as a "no longer listed"
  // leaf. The archive above only covers events that age out on schedule; this
  // covers the ones that leave early. See src/lib/south-bay/eventSlugLedger.mjs.
  try {
    const { added, removed, ledger } = advanceLedger({
      previousEvents: prevRun?.events ?? [],
      currentEvents: output.events,
    });
    console.log(`🔗 Retired slugs: +${added} retired, -${removed} back or expired, ${ledger.count} held`);
  } catch (err) {
    console.warn(`⚠️  retired-slug ledger failed (non-fatal): ${err.message}`);
  }

  const invalidCachedBlurbs = sweepPublishedEventBlurbCache(output.events);
  if (invalidCachedBlurbs) {
    console.log(`Removed ${invalidCachedBlurbs} cached blurbs with timing claims contradicted by the event feed`);
  }
  writeFileAtomic(OUT_PATH, JSON.stringify(output, null, 2) + "\n");
  const removedHighlights = refreshBriefingAvailability(
    join(__dirname, "..", "src", "data", "south-bay", "city-briefings.json"),
    output.events,
    generatedAt.getTime(),
    { previousEvents: prevRun?.events, cancelledIds: cancelledLibraryIds },
  );
  if (removedHighlights) console.log(`Removed ${removedHighlights} unavailable event highlight(s) from city briefings`);
  const removedPicks = removeCancelledWeekendPicks(ARTIFACTS.weekendPicks, output.events, cancelledLibraryIds);
  if (removedPicks) console.log(`Removed ${removedPicks} canceled event(s) from weekend picks`);
  console.log(`\n✅ Done — ${output.eventCount} events (${ongoingCount} ongoing) from ${sourceNames.length} sources → ${OUT_PATH}`);

  // Summary by city
  const byCity = {};
  output.events.forEach((e) => { byCity[e.city] = (byCity[e.city] || 0) + 1; });
  console.log("\nBy city:", byCity);
}

// When invoked directly, run the full event-generation pipeline. When imported
// (e.g. by repolish-event-descriptions.mjs to re-use polishDescription on
// existing data), skip the auto-run so the importer can call individual helpers.
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("Fatal:", err);
    process.exit(1);
  });
}

export {
  assertIcalCalendar,
  cleanTitle,
  trimMeetupCapTruncation,
  cleanVenue,
  extractTimeFromHtml,
  inferCategory,
  isPublicEvent,
  isAdminNonEvent,
  isOffRegionUniversityEvent,
  isBiblioEventCancelled,
  isOrganizationName,
  isStudentOnlyEvent,
  isCampusOnlyLocalistAudience,
  looksCancelled,
  parseChmEventDateTime,
  looksLikeEmbedCode,
  mapTicketmasterEvent,
  fetchTicketmasterEvents,
  resolveBiblioLocationFields,
  fetchCampbellEvents,
  fetchCivicPlusIcal,
  fetchBiblioEvents,
  fetchScclEvents,
  fetchFarmersMarketEvents,
  FARMERS_MARKETS,
  fetchHappyHollowEvents,
  fetchGambleGardenEvents,
  fetchInboundEvents,
  fetchPlaywrightEvents,
  fetchHeritageTheatreEvents,
  heritageTheatreEventUrls,
  parseHeritageTheatreEvent,
  fetchOperaSanJoseEvents,
  operaSanJoseSeasonProductionUrls,
  parseOperaSanJosePerformances,
  parseOperaSanJoseDate,
  squarespaceKidFriendly,
  fetchSquarespaceEvents,
  fetchScccfdEvents,
  parseEventbriteOrganizerEvents,
  fetchEnvironmentalVolunteersEvents,
  parseEventbriteEventPage,
  eventbriteAgeRule,
  fetchSantaCruzPicks,
  fetchJazzOnThePlazzEvents,
  fetchLosAltosVillageEvents,
  fetchMaclaEvents,
  fetchMeetupEvents,
  fetchHistorySanJoseEvents,
  fetchMexicanHeritagePlazaEvents,
  fetchStanfordEvents,
  fetchSjsuEvents,
  fetchScuEvents,
  fetchMontalvoEvents,
  fetchMusicInParkEvents,
  fetchPaloAltoPlayersEvents,
  parseScpIntro,
  scpShowPageUrl,
  fetchSanJoseTheatersEvents,
  fetchSouthBayMusicalTheatreEvents,
  fetchLosAltosStageEvents,
  fetchSantaCruzWarriorsSchedule,
  fetchSharksSchedule,
  fetchEarthquakesSchedule,
  fetchBayFCSchedule,
  fetchSvlgEvents,
  fetchSJGiantsSchedule,
  polishDescription,
  polishAttendanceNote,
  parseIcalDate,
  resolveRunWindow,
  stripRedundantVenueSuffix,
};
