import { isEventEditoriallySuppressed } from "./eventAvailability.mjs";
import { isPlaceTemporarilyUnavailable } from "./placeAvailability.mjs";

export const TECH_INTERACTIVE_CALENDAR_URL = "https://www.thetech.org/explore/upcoming-events/";
export const TECH_INTERACTIVE_SCHEDULE_URL = "https://www.thetech.org/visit/daily-schedule/";

export function isTechInteractiveTicketUrl(url) {
  return /^https:\/\/tickets\.thetech\.org\/events\/[0-9a-f-]+\/?$/i.test(url || "");
}

export function isLosAltosStageCalendarUrl(url) {
  return /^https:\/\/(?:www\.)?losaltosstage\.org\/\?rhc_action=get_icalendar_events&ID=\d+$/i.test(url);
}

// These ticket pages link to calendar entries whose feeds date each show.
const LOS_ALTOS_STAGE_PRODUCTION_FEEDS = new Map([
  ["https://losaltosstage.org/joseph/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11179"],
  ["https://losaltosstage.org/mr-burns/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11181"],
  ["https://losaltosstage.org/the-hobbit/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11196"],
  ["https://losaltosstage.org/inherit-the-wind/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11183"],
  ["https://losaltosstage.org/floyd-collins/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11185"],
  ["https://losaltosstage.org/james-lanman-concert/", "https://losaltosstage.org/?rhc_action=get_icalendar_events&ID=11420"],
]);

export function showtimeEvidenceMatchesUrl(event) {
  const sourceUrl = event.occurrenceEvidence?.sourceUrl;
  if (!event.url) return false;
  if (sourceUrl === event.url) return true;
  // The Tech's dated schedule and individually dated calendar cards can
  // establish showtimes that share one official booking page.
  if (event.source === "The Tech Interactive") {
    return (sourceUrl === TECH_INTERACTIVE_SCHEDULE_URL || sourceUrl === TECH_INTERACTIVE_CALENDAR_URL)
      && isTechInteractiveTicketUrl(event.url);
  }
  if (event.source !== "Los Altos Stage Company") return false;
  const productionFeed = LOS_ALTOS_STAGE_PRODUCTION_FEEDS.get(event.url);
  if (productionFeed) return sourceUrl === productionFeed;
  return /^https:\/\/(?:www\.)?losaltosstage\.org\/events\/[^/?#]+\/?$/i.test(event.url)
    && isLosAltosStageCalendarUrl(sourceUrl);
}

// Most event sources already provide exact dated rows. GRPG previously had a
// local recurrence expander, so require proof that each GRPG date was actually
// observed on the organizer's occurrence page before it can be published.
const EVIDENCE_REQUIRED_SOURCES = new Map([
  ["Guadalupe River Park Conservancy", new Set(["grpg.org", "www.grpg.org"])],
  ["Linden Tree Books", new Set(["lindentreebooks.com", "www.lindentreebooks.com"])],
]);

function isProjectedFarmersMarket(event) {
  return event?.projectedRecurrence === true
    || (
      event?.source === "South Bay Signal"
      && /\bfarmers?[’']?\s+markets?\b/i.test(String(event?.title || event?.name || ""))
    );
}

function sameSourceHost(left, right) {
  try {
    const normalize = (value) => new URL(String(value)).hostname.toLowerCase().replace(/^www\./, "");
    return normalize(left) === normalize(right);
  } catch {
    return false;
  }
}

const INACTIVE_STATUS_TOKENS = new Set([
  "eventcancelled",
  "eventcanceled",
  "eventpostponed",
  "eventrescheduled",
  "eventmovedonline",
  "cancelled",
  "canceled",
  "postponed",
  "rescheduled",
]);

function statusToken(value) {
  return String(value || "").toLowerCase().replace(/[^a-z]/g, "");
}

export function isEventExplicitlyInactive(event) {
  if (!event || typeof event !== "object") return false;

  const statuses = [event.eventStatus, event.sourceStatus, event.status];
  if (statuses.some((value) => {
    const token = statusToken(value);
    return [...INACTIVE_STATUS_TOKENS].some((inactive) => token.endsWith(inactive));
  })) return true;

  // Keep this title rule narrow. Generic page boilerplate often explains what
  // happens "if an event is canceled" without saying this occurrence is off.
  if (/\b(?:cancell?ed|postponed)\b/i.test(String(event.title || event.name || ""))) return true;

  // Visit San Jose kept the old date beneath "THIS EVENT HAS BEEN
  // POSTPOINED." Require an affirmative, complete notice; conditional policy
  // copy and a move to an explicitly named replacement date are not holds.
  const postponementNotice = /(?:^|[.!?])\s*this\s+(?:event|show|performance|concert)\s+(?:has\s+been|is|was)\s+(?:postponed|postpoined)\s*(?:[.!?]|$)/i;
  // Visit San Jose can add a cancellation heading while leaving the original
  // title, showtime and ticket link on the page.
  const cancellationHeading = /^\s*(?:show|concert|performance)\s+cancell?ed\s*(?:[.!:–—-]|due to\b|$)/i;
  return [event.description, event.blurb].some((value) => {
    const text = String(value || "").replace(/<[^>]*>/g, " ");
    return postponementNotice.test(text) || cancellationHeading.test(text);
  });
}

export function hasRequiredOccurrenceEvidence(event) {
  if (!event || typeof event !== "object") return false;

  // PAP production pages cover a whole run. Require the exact dated ticket
  // instance and clock so a stale generic backfill cannot republish a false day.
  if (event.source === "Palo Alto Players") {
    const evidence = event.occurrenceEvidence;
    if (evidence?.kind !== "first-party-occurrence-page" || evidence.date !== event.date
        || evidence.time !== event.time || !evidence.sourceOccurrenceId) return false;
    try {
      const url = new URL(evidence.sourceUrl);
      return url.protocol === "https:" && url.hostname === "app.spektrix-link.com"
        && /^\/clients\/paloaltoplayers\/events\/\d+\.json$/.test(url.pathname);
    } catch { return false; }
  }

  if (isProjectedFarmersMarket(event)) {
    const evidence = event.occurrenceEvidence;
    if (!evidence || evidence.kind !== "first-party-market-schedule") return false;
    if (String(evidence.date || "") !== String(event.date || "").slice(0, 10)) return false;
    if (!/^\d{4}-\d{2}-\d{2}T/.test(String(evidence.checkedAt || ""))) return false;
    if (!sameSourceHost(evidence.sourceUrl, event.url)) return false;
    try {
      return new URL(String(evidence.sourceUrl)).protocol === "https:";
    } catch {
      return false;
    }
  }

  const allowedHosts = EVIDENCE_REQUIRED_SOURCES.get(String(event.source || ""));
  if (!allowedHosts) return true;

  const evidence = event.occurrenceEvidence;
  if (!evidence || evidence.kind !== "first-party-occurrence-page") return false;
  if (String(evidence.date || "") !== String(event.date || "").slice(0, 10)) return false;

  try {
    const sourceUrl = new URL(String(evidence.sourceUrl || ""));
    return sourceUrl.protocol === "https:" && allowedHosts.has(sourceUrl.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function hasUnconfirmedStartTime(event) {
  // Newsletter extraction can invent a valid clock beside an explicit TBA
  // notice. A syntactically valid time cannot override the source's notice.
  // Match the start/kickoff itself, not undecided parking or other details.
  const pendingStart = /\b(?:kick[-\s]?off(?:\s+time)?|start\s+time)\s*(?:(?:is|remains?)\s+)?(?:still\s+)?(?:TBA|TBD|to\s+be\s+(?:announced|determined|confirmed))\b/i;
  return [event?.title, event?.description].some((text) => pendingStart.test(String(text || "")));
}

export function hasUnconfirmedOccurrenceDate(event) {
  // A valid calendar timestamp cannot resolve an explicit pending move. The
  // January 31 writing-workshop row still says its replacement day is TBD.
  // Confirmed moves and conditional rescheduling policies remain publishable.
  const text = String(event?.description || "").replace(/<[^>]*>/g, " ");
  return /(?:^|[.!?])\s*this\s+(?:event|workshop|program|session)\s+(?:will\s+be|is\s+being)\s+rescheduled\s+to\s+(?:another|a\s+different)\s+(?:day|date)\b/i.test(text)
    && /\b(?:TBD|TBA|to\s+be\s+(?:announced|determined|confirmed))\b/i.test(text);
}

export function nonEventOfferNotice(event) {
  // Only the conference's top two teams qualify. San José State finished
  // 3–5 in league play, but its calendar still published the placeholder.
  // https://themw.com/standings.aspx?path=football&year=2026
  if (event?.source === "SJSU Events" && event.date === "2026-12-04"
      && /^https:\/\/events\.sjsu\.edu\/event\/football-san-jose-state-vs-mountain-west\/?(?:[?#].*)?$/.test(event.url || "")) {
    return "This listing was a schedule placeholder. San José State finished outside the top two teams that qualified.";
  }
  // The Globetrotters' Court/Fan Passes are pregame add-ons requiring a
  // separate game ticket, even when Ticketmaster supplies an event clock.
  // Keep the main game eligible and reject sparse cached copies of the offer.
  // https://www.harlemglobetrotters.com/world-tour/schedule/tech-cu-arena/
  if (event?.source === "Ticketmaster"
      && /^\s*(?:MVP Court|Ultimate Fan) Pass\b/i.test(String(event?.title || ""))) {
    return "This optional pregame upgrade requires a separate Harlem Globetrotters game ticket. It is not admission to the main event.";
  }
  // The Tech's event index also carries membership-sales promotions. This
  // offer grants vouchers for a separate December activity; its October
  // timestamp is not a public cookie-cutter session. Keep the actual activity.
  if (event?.source === "The Tech Interactive"
      && /^Buy or Renew In-Person\b/i.test(String(event?.title || ""))) {
    return "This is a membership promotion offering vouchers for a separate activity, not a scheduled event.";
  }
  // The museum reserves its first Sunday early-access hour for members.
  // https://www.thetech.org/support/membership-options/memberevents/
  if (event?.source === "The Tech Interactive"
      && /^Member[- ]Only Hour$/i.test(String(event.title || "").trim())) {
    return "The Tech Interactive reserves this early-access hour for museum members.";
  }
  // Santana Row lists separate Thanksgiving meals with different hours.
  // The scraper picked up Suspiro's hours as the schedule for the whole page.
  if (event?.source === "Santana Row" && event.date === "2026-11-26"
      && /^https:\/\/(?:www\.)?santanarow\.com\/event\/thanksgiving-on-the-row\/?$/i.test(event.url || "")) {
    return "Santana Row’s Thanksgiving guide lists separate dining specials. Hours and reservations vary by restaurant.";
  }
  // The Black Friday guide lists several stores' offers. Only Hoka advertises
  // the 7 AM–10 PM hours that the scraper used for the whole listing.
  if (event?.source === "Santana Row" && event.date === "2026-11-27"
      && /^https:\/\/(?:www\.)?santanarow\.com\/event\/on-your-mark-get-set-shop-black-friday\/?$/i.test(event.url || "")) {
    return "Santana Row’s Black Friday guide lists offers from individual shops. Hours and terms vary by store.";
  }
  // https://santanarow.com/event/new-years-eve-on-the-row/
  // The December 31 guide lists individual restaurant dinners and parties.
  if (event?.source === "Santana Row" && event.date === "2026-12-31"
      && /^https:\/\/(?:www\.)?santanarow\.com\/event\/new-years-eve-on-the-row\/?$/i.test(event.url || "")) {
    return "Santana Row’s New Year’s Eve guide lists separate dinners and parties. Check each venue’s hours and reservation details.";
  }
  // The museum's November 26 newsletter lists a season of activities.
  // The backfill picked up the museum's opening hours as an event start.
  if (event?.source === "City Newsletter" && event.date === "2026-12-12"
      && /^["“]?Discover the Holidays["”]? at the Purple Museum$/i.test(event.title || "")
      && event.url === "https://www.cdm.org/recurring-event/discover-the-holidays-at-the-purple-museum/") {
    return "The museum announced holiday programming from December 12 through January 10. Check the museum’s schedule for individual activities.";
  }
  return null;
}

export function isNonEventOffer(event) {
  return nonEventOfferNotice(event) !== null;
}

export function isEventPublishable(event) {
  return !isPlaceTemporarilyUnavailable(event)
    && !isEventEditoriallySuppressed(event)
    && !isEventExplicitlyInactive(event)
    && !hasUnconfirmedStartTime(event)
    && !hasUnconfirmedOccurrenceDate(event)
    && !isNonEventOffer(event)
    && hasRequiredOccurrenceEvidence(event);
}
