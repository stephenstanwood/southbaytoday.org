// ---------------------------------------------------------------------------
// Shared event filters
// ---------------------------------------------------------------------------
// Single source of truth for "this event should never appear in a day plan."
// Imported by:
//   - scripts/generate-events.mjs — filters at scrape time so bad events
//     never land in upcoming-events.json
//   - src/pages/api/plan-day.ts — runtime safety net in case generation
//     missed something or the data is stale
//
// Any pattern added here applies in BOTH places. Keep them in sync or you
// get the "caught at one stage, not the other" divergence bug that let
// tUrn events leak into plans even after generation patterns were added.
//
// Text patterns are a FALLBACK, not the primary signal. Most calendar
// platforms publish their own location-type field (Localist `experience`,
// LiveWhale `online_type`, BiblioCommons `isVirtual`) and the ingest reads it
// via virtualFromSourceSignal() below. Regex alone shipped a factual error on
// 2026-08-05: SJSU's "Collegiate Recovery Community (CRC) All Recovery
// Meeting" is VIRTUAL on events.sjsu.edu, but neither its title nor its
// description says so, so it went out as an in-person newsletter destination
// paired with a lunch recommendation.
// ---------------------------------------------------------------------------

// This campus showcase presents archaeology fieldwork.
export const ARCHAEOLOGY_STUDENT_SHOWCASE = /^archaeology\s+student\s+showcase\b/i;

// A poetry reading is an arts performance. Match the raw and edited titles
// before the calendar's more general "reading" and "workshop" rules.
// https://sjpl.bibliocommons.com/events/693c82bd8b29ea2800c3f735
// https://sccl.bibliocommons.com/events/693068e2293fe2540028e203
export function isLibraryPoetryReading(title, venue) {
  return (venue === "Willow Glen Library" && /^Third Thursdays with Poetry Center San Jos[eé]$/i.test(title?.trim()))
    || (/^Los Altos Library$/i.test(venue) && /^Poetry Open Mic$/i.test(title?.trim()));
}

// Virtual Riot is a performer's name. Standalone online-format cues still apply.
export const VIRTUAL_TITLE_PREFIX = /^virtual(?!\s+riot\b)[:\s-]/i;
export const VIRTUAL_WORD = /\bvirtual\b(?!\s+riot\b)/i;

/**
 * Patterns that match virtual/online/livestream events by title or
 * description. Matched case-insensitively. A positive match means the event
 * is NOT a valid physical stop and should be dropped from both pools.
 */
export const VIRTUAL_EVENT_PATTERNS = [
  // Title prefixes
  /^online[:\s-]/i,
  VIRTUAL_TITLE_PREFIX,
  /^\[online\]/i,
  /^\[virtual\]/i,
  /\((?:online|virtual)\)/i,
  /^(virtual|online):\s+/i,

  // Preserve the exact SCU program-name filter. Case-insensitive matching
  // mistakes ordinary "turn" wording for the brand and invents online venues.
  /\btUrn\b/,

  // Online-prefixed activity types
  /\bonline\s+(author\s+talk|book\s+club|discussion|talk|lecture|q&a|class|workshop|group|conversation)\b/i,
  /\bonline\s+conversation\s+group\b/i,

  // Generic virtual/online/livestream markers
  /\b(webinar|livestream|live[-\s]?stream|virtual\s+(event|talk|class|meeting|tour|gathering|reading))\b/i,
  /\bzoom\s+(meeting|call|session|event|webinar|link|presentation)\b/i,
];

/**
 * Returns true if the event is virtual. An explicit `virtual: true` flag —
 * set at ingest from the source's own location-type field — wins; otherwise
 * falls back to matching title + description text.
 * Accepts either a string or an event-like object with .title/.description.
 */
export function isVirtualEvent(eventOrText) {
  if (!eventOrText) return false;
  if (typeof eventOrText === "string") {
    return VIRTUAL_EVENT_PATTERNS.some((re) => re.test(eventOrText));
  }
  if (eventOrText.virtual === true) return true;
  const hay = [eventOrText.title, eventOrText.description]
    .filter(Boolean)
    .join(" ");
  if (!hay) return false;
  return VIRTUAL_EVENT_PATTERNS.some((re) => re.test(hay));
}

/**
 * Source-published location type → true (online-only) | false (physically
 * attendable) | null (source said nothing usable).
 *
 * Understands the shapes the feeds actually emit:
 *   - Localist (SJSU, Stanford):  experience = "virtual" | "inperson" | "hybrid"
 *   - LiveWhale (SCU):            online_type = "Online only" | "Hybrid", is_online = 1
 *   - BiblioCommons (libraries):  isVirtual = true | false
 *
 * HYBRID RETURNS false ON PURPOSE. A hybrid event has a real room someone can
 * walk into, so it stays eligible as a destination; only online-only events
 * are disqualified. `null` means "unknown" — the caller keeps the text
 * fallback rather than treating silence as an in-person guarantee.
 */
export function virtualFromSourceSignal(signal) {
  if (signal === true) return true;
  if (signal === false) return false;
  if (signal === null || signal === undefined) return null;
  if (typeof signal === "number") return signal === 1 ? true : signal === 0 ? false : null;
  if (typeof signal !== "string") return null;
  const s = signal.trim().toLowerCase();
  if (!s) return null;
  // Check hybrid/in-person first — "online only" and "hybrid" both contain
  // location words, and a hybrid event must not be read as online-only.
  if (/\b(hybrid|mixed|in[-\s]?person|inperson|offline|onsite|on[-\s]site)\b/.test(s)) return false;
  if (/\b(virtual|online|remote|webinar|livestream|live[-\s]?stream|zoom|webex|teams)\b/.test(s)) return true;
  return null;
}

/**
 * The canonical ingest-time decision. Either the source or the text saying
 * "virtual" is enough: a false positive costs one skipped recommendation out
 * of ~1,800 events, while a false negative ships a factual error to readers.
 */
export function resolveVirtualFlag(event, sourceSignal) {
  return virtualFromSourceSignal(sourceSignal) === true || isVirtualEvent(event);
}

// ---------------------------------------------------------------------------
// Advance registration
// ---------------------------------------------------------------------------
// Single source of truth for "can a reader who saw this in the newsletter just
// show up?" Same split as the virtual flag above: the source's own structured
// field is the primary signal and free text is only a fallback.
//
// Shipped 2026-08-12 after the Aug 12 issue ran Palo Alto's "Vintage Media
// Lab" as its afternoon field-guide pick — "spend the afternoon digitizing
// family cassettes and photos", 1:00 PM, Mitchell Park Library, Free. The
// program is appointment-only (one two-hour booking per person per week), so
// a reader who followed the newsletter and walked up at 1:00 PM could not get
// in. The BiblioCommons ingest was reading definition.title/start/end and
// dropping definition.registrationInfo entirely, so every registration-gated
// library event across SJPL, SCCL, Palo Alto and Mountain View reached the
// planner indistinguishable from a drop-in storytime.
// ---------------------------------------------------------------------------

/** No advance action needed — walk up at the listed time. */
export const REGISTRATION_NONE = "none";
/** Must register/reserve ahead, but seats are open. */
export const REGISTRATION_REQUIRED = "required";
/** Must book an individual appointment slot; there is no general admission. */
export const REGISTRATION_APPOINTMENT = "appointment-only";
/** Registration is tracked and the event is out of seats. */
export const REGISTRATION_FULL = "full";
/**
 * Registration was required and the window has ended — there is nothing a
 * reader can do anymore, not even join a waitlist. Distinct from `full`
 * (waitlist may still be open) because it removes the event from every
 * recommendation slot instead of merely demoting it.
 *
 * Shipped 2026-09-01 after that morning's issue listed SJPL's "Intro to
 * Ukulele for Adults" with a "Reserve ahead" tag. The event was session 3 of
 * a 3-part series whose registration closed the day before the FIRST session
 * (Aug 17) — the newsletter pointed readers at a dead signup for a mid-series
 * class.
 */
export const REGISTRATION_CLOSED = "closed";

/** Instructions describing an individually booked slot rather than a seat. */
const APPOINTMENT_PATTERNS = [
  /\bappointments?\b/i,
  /\bpor\s+cita(?:s)?\s+(?:únicamente|unicamente|previa|previas)\b/i,
  /\bagendar\s+(?:su|una)\s+cita\b/i,
  /\bbook\s*@/i,
  /\bbook\s+(an?|your)\s+(appointment|slot|time|session|visit)\b/i,
  /\bschedule\s+(an?|your)\s+(appointment|slot|time|session|visit|consultation)\b/i,
  /\bone[-\s]?on[-\s]?one\b/i,
  /\b1\s*[-:]\s*1\b/,
];

/** Instructions describing advance registration for a seat. */
const REGISTER_PATTERNS = [
  /\bregist(er|ration|ering)\b/i,
  /\breserv(e|ation|ations)\b/i,
  /\bsign[-\s]?up\b/i,
  /\bsign\s+up\b/i,
  /\brsvp\b/i,
  /\benroll(ment)?\b/i,
];

/**
 * Text that explicitly promises walk-up access. Only consulted when the source
 * published no registration provider. A provider remains authoritative except
 * for an explicit reminder-only signup, handled separately below.
 *
 * Earns its keep on SJPL's "Indoor Family Storytime with Stay and Play", whose
 * instructions read "Seating ... is available on a first-come, first-served
 * basis. A limited number of tickets will be distributed at the Information
 * Desk 30 minutes prior." That is a drop-in with a door ticket, not a booking,
 * and a bare "limited"/"tickets" heuristic would have wrongly gated it.
 */
const DROP_IN_PATTERNS = [
  /\bfirst[-\s]come\b/i,
  /\bdrop[-\s]?in\b/i,
  // Plural access promises count too; "no drop-ins" is not a walk-up offer.
  /\bdrop[-\s]?ins\s+(?:(?:are|also)\s+)*(?:welcome|subject\s+to\s+availability)\b/i,
  /\bwalk[-\s]?ins?\b/i,
  /\bno\s+(advance\s+)?(registration|reservation|sign[-\s]?up|rsvp)\b/i,
  /\bregistration\s+(is\s+)?not\s+(required|needed|necessary)\b/i,
];

function stripInstructionMarkup(html) {
  if (typeof html !== "string") return "";
  return html
    // Drop the CONTENT of style/script blocks, not just their tags. LibCal
    // wraps each "Click Here to Register" button in an inline <style> block,
    // and the catch-all tag stripper below would otherwise leave the raw CSS
    // in the text these patterns are matched against.
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Classify free-text registration instructions.
 * Returns an appointment/required state, or null when the text says nothing
 * actionable. Appointment language wins over generic register language: "call
 * to set up a one-on-one counseling appointment" is both, and the appointment
 * reading is the one a reader needs.
 */
export function registrationFromInstructions(instructions) {
  const text = stripInstructionMarkup(instructions);
  if (!text) return null;
  if (APPOINTMENT_PATTERNS.some((re) => re.test(text))) return REGISTRATION_APPOINTMENT;
  if (REGISTER_PATTERNS.some((re) => re.test(text))) return REGISTRATION_REQUIRED;
  return null;
}

// Missing off-platform seat counts cannot contradict an explicit admission
// notice. Campbell's November 4 tween D&D session says "this event is full"
// in its instructions; Saratoga's ESL body says enrollment is closed despite
// having no registrar. Match direct statements, not hypothetical conditions
// or a description of a full session's curriculum.
export function declaredRegistrationAvailability(html) {
  const text = stripInstructionMarkup(String(html || "")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">"));
  // Gamble Garden prefixes its own program with a standalone SOLD OUT
  // heading, followed by "Don't miss...". Flattened HTML loses that boundary.
  // Require a notice, not a biography's "sold-out shows" or a past sellout.
  if (/^sold[-\s]+out(?:\s*[.!:]|$|\s+(?=don['’]t\b))/i.test(text)) {
    return REGISTRATION_FULL;
  }
  for (const sentence of text.split(/[.!?]+[)"'’”]*\s*/)) {
    const statement = sentence.trim();
    if (/^(?:registration|enrollment)\s+is\s+(?:now\s+)?(?:full|at\s+(?:full\s+)?capacity)\b/i.test(statement)) {
      return REGISTRATION_FULL;
    }
    if (/^(?:registration(?:\s+form)?|enrollment)\s+(?:(?:is|has(?:\s+been)?)\s+)?(?:now\s+)?closed\b/i.test(statement)) {
      return REGISTRATION_CLOSED;
    }
    // A current refusal of new RSVPs closes signup without proving the
    // event is canceled. Require a complete statement: future conditions,
    // past reports and restrictions on only one part of a program differ.
    if (/^(?:due to (?:room )?capacity limits,\s*)?we\s+can\s+no\s+longer\s+accept\s+(?:new\s+)?(?:rsvps?|registrations?|reservations?)\s*$/i.test(statement)) {
      return REGISTRATION_CLOSED;
    }
    if (/^(?:(?:we['’]re|we are)\s+sorry\s*[,;:]\s*)?(?:this|the|our)\s+(?:event|class|session|program)\s+is\s+(?:now\s+)?(?:full|sold[-\s]out|at\s+(?:full\s+)?capacity)\b/i.test(statement)) {
      return REGISTRATION_FULL;
    }
  }
  return null;
}

// Direct registration can close while the waitlist is still active. Existing
// entries justify checking the window on individual events and series alike.
export function needsBiblioWaitlistCheck(event) {
  const info = event?.definition?.registrationInfo;
  return event?.registrationClosed === true
    && event.isFull !== true
    && info?.provider === "BIBLIO_EVENTS"
    && info.waitlistEnabled === true
    && Number.isFinite(event.numberWaitlistRegistered)
    && event.numberWaitlistRegistered > 0;
}

// The Seven Trees listing has no online form. The program requires advance
// signup with the branch. Use the same rule at ingest and newsletter recheck.
// https://www.sjpl.org/faq/vayf-faqs/
// https://sjpl.bibliocommons.com/v2/events/694989a66f926136000c337c
export function requiresSevenTreesVolunteerSignup(id, title, text) {
  return id === "694989a66f926136000c337c" && title === "Volunteer Away Your Fines"
    && !DROP_IN_PATTERNS.some(pattern => pattern.test(text))
    && !/\b(?:optional|no need to register|registration (?:is )?(?:recommended|encouraged))\b/i.test(text);
}

/**
 * Normalize one raw BiblioCommons event into a registration state.
 *
 * Reads the shape the gateway actually returns (verified against SJPL, SCCL,
 * Palo Alto and Mountain View, 900 events, 2026-08-12):
 *
 *   ev.definition.registrationInfo = { provider, cap, maxSeats, isFull,
 *                                      instructions, enabledMethods, ... }
 *   ev.isFull / ev.registrationClosed          <- per-instance, top level
 *
 * `provider` is the load-bearing field:
 *   null            no registration (657/900) — the ordinary storytime case
 *   "BIBLIO_EVENTS" signup runs inside BiblioCommons; it can be reminder-only
 *   "EXTERNAL"      registration happens off-platform; instructions say how
 *
 * TWO TRAPS, both of which produced the Vintage Media Lab bug if ignored:
 *
 * 1. `isFull` is NOT a reliable sold-out signal. When provider is "EXTERNAL"
 *    with cap and maxSeats both null, BiblioCommons has no seat accounting at
 *    all, so `isFull` carries no information — 4 of the 40 Vintage Media Lab
 *    instances in the live feed report isFull:true while the library's own
 *    page advertises "August & September Appointments Still Available". So
 *    `full` requires actual seat accounting; without it an EXTERNAL event
 *    stays appointment-only/required and gets labelled rather than suppressed.
 *
 * 2. A non-null `cap` does NOT imply registration. Palo Alto's "Open Sewing
 *    Studio", "Photography Meetup" and "Meditation with Sara" all carry
 *    cap/maxSeats with provider null, no instructions, and numberRegistered
 *    null — room capacity noted on a drop-in, nothing to book. Gating on cap
 *    would have wrongly suppressed ~40 genuine walk-up events.
 *
 * `definition.registrationInfo.isFull` is deliberately ignored in favour of
 * the top-level `ev.isFull`: the definition is shared across every instance of
 * a recurring series, so its copy goes stale (Palo Alto's "STEAM Lab Saturday"
 * reports definition isFull:false on an instance whose own isFull is true).
 */
export function registrationFromBiblioCommons(ev, windowStatus = null) {
  if (!ev) return REGISTRATION_NONE;
  const info = ev.definition?.registrationInfo || {};
  const provider = typeof info.provider === "string" ? info.provider.toUpperCase() : null;
  const cap = Number.isFinite(info.cap) ? info.cap : null;
  const maxSeats = Number.isFinite(info.maxSeats) ? info.maxSeats : null;
  const fromInstructions = registrationFromInstructions(info.instructions);
  const description = stripInstructionMarkup(ev.description || ev.definition?.description);
  const declaredInInstructions = declaredRegistrationAvailability(info.instructions);
  const declaredInBody = DROP_IN_PATTERNS.some((re) => re.test(description))
    ? null : declaredRegistrationAvailability(ev.description || ev.definition?.description);

  // Seats are only really being counted when a cap exists or BiblioCommons is
  // itself the registrar. See trap 1 above.
  const hasSeatAccounting =
    provider === "BIBLIO_EVENTS" || cap !== null || maxSeats !== null;

  if (!provider) {
    // SJPL's Interview & Networking Skills Workshop still has a hidden link
    // to its May 18, 2023 signup. Its current event description allows drop-ins.
    const staleWorkshopSignup = typeof info.instructions === "string"
      && info.instructions.includes("https://www.eventbrite.com/e/in-person-interview-networking-skills-workshop-tickets-616004204157");
    if (staleWorkshopSignup && !declaredInInstructions
        && /\bno registration (?:is )?required(?:[.!?]|$)/i.test(description)) return REGISTRATION_NONE;

    // Tully's January 5 and 7 listings say tutoring is first-come, first-served.
    // The feed can still carry unpublished signup instructions with no registration method.
    // https://sjpl.bibliocommons.com/v2/events/6b05ca77441702002cebb7fa
    // https://sjpl.bibliocommons.com/v2/events/6b05ca77441702002cebb7fb
    const tullyTutoring = ["6b05ca77441702002cebb7fa", "6b05ca77441702002cebb7fb"].includes(ev.id);
    if (tullyTutoring && !info.enabledMethods?.length
        && !info.onlineInstructions && !declaredInInstructions
        && /\bno registration (?:is )?required\b/i.test(description)) return REGISTRATION_NONE;

    // No registrar. Trust explicit walk-up language over a stray "reserve", and
    // treat silence as a drop-in — that is the overwhelming majority case.
    const text = stripInstructionMarkup(info.instructions);
    if (text && DROP_IN_PATTERNS.some((re) => re.test(text))) return REGISTRATION_NONE;
    if (!text && !declaredInBody && requiresSevenTreesVolunteerSignup(ev.id, ev.title || ev.definition?.title, description)) {
      return REGISTRATION_REQUIRED;
    }
    return declaredInInstructions || declaredInBody || fromInstructions || REGISTRATION_NONE;
  }

  // Palo Alto also attaches capped BIBLIO_EVENTS forms solely for optional
  // reminder emails. A full/ended reminder list cannot close walk-up admission.
  // Require the organizer to say BOTH that registration is unnecessary and
  // that it supplies a reminder; a bare drop-in phrase cannot defeat a gate.
  // Booking instructions and explicit requirements still win. Verified source
  // bodies and examples: docs/qa/2026-10-15-0507-fact-check.md and
  // docs/qa/2026-10-17-0007-fact-check.md. "You don't have to register",
  // "recommended but not required", "optional", and "no need to register"
  // also describe reminders (October 21 verified PACL occurrence bodies).
  const reminderOnly = /\b(?:registration\s+(?:(?:is\s+)?not\s+(?:required|necessary|needed)|isn['’]t\s+(?:required|necessary|needed)|(?:is\s+)?(?:recommended|requested|encouraged)\s*,?\s*but\s+not\s+required|(?:is\s+)?optional)|you\s+(?:don['’]t|do\s+not)\s+have\s+to\s+register|no\s+need\s+to\s+register)\b[\s\S]{0,240}\b(?:e-?mail\s+reminder|reminder\s+e-?mail)\b/i.test(description);
  // SJPL also says "Register for reminders. Drop-ins welcome." Require both
  // statements; a reminder form alone does not establish walk-up admission.
  const welcomesDropInsForReminders = /\bregister\s+for\s+(?:e-?mail\s+)?reminders?\b/i.test(description)
    && /\b(?:drop[-\s]?ins?|walk[-\s]?ins?)\s+(?:(?:are|also)\s+)*welcome\b/i.test(description)
    && !/\bno\s+(?:drop[-\s]?ins?|walk[-\s]?ins?)\b/i.test(description);
  // The negative phrase itself contains "need to register"; remove only that
  // phrase before checking for a separate positive booking requirement.
  const requiredCopy = description.replace(/\bno\s+need\s+to\s+register\b/gi, "");
  const requiredInBody = /\bregistration\s+(?:is\s+)?(?:required|mandatory)\b|\b(?:must|need\s+to)\s+(?:register|reserve|enroll|book)\b/i.test(requiredCopy);
  if (provider === "BIBLIO_EVENTS" && !fromInstructions && (reminderOnly || welcomesDropInsForReminders) && !requiredInBody) {
    return REGISTRATION_NONE;
  }

  if (ev.isFull === true && hasSeatAccounting) return REGISTRATION_FULL;

  // The top-level per-instance `registrationClosed` needs the SAME seat-
  // accounting discipline as isFull (trap 1): the Vintage Media Lab instances
  // report registrationClosed:true alongside their spurious isFull:true while
  // the library's page advertises appointments still available. With
  // accounting, a true flag is real user-visible state (SJPL's ESL/EVC course
  // instances render a full/waitlist banner from it). And in the other
  // direction the flag proves NOTHING: the Sept 1 2026 ukulele instance
  // reported false while its own page showed "Registration Closed", because
  // the badge comes from the registration WINDOW, which the flag lags — that
  // is what resolveRegistrationClosesBy below and the newsletter's live
  // window re-check are for.
  if (ev.registrationClosed === true && hasSeatAccounting) {
    // The live window distinguishes a remaining waitlist from a closed one.
    if (windowStatus === "ACTIVE" && needsBiblioWaitlistCheck(ev)) return REGISTRATION_FULL;
    return REGISTRATION_CLOSED;
  }

  if (declaredInInstructions || declaredInBody) return declaredInInstructions || declaredInBody;

  if (provider === "EXTERNAL") {
    // Off-platform registration always needs advance action; the instructions
    // only decide whether it is an appointment or a seat.
    return fromInstructions || REGISTRATION_REQUIRED;
  }

  // BIBLIO_EVENTS: registration runs on the library's own site.
  return fromInstructions || REGISTRATION_REQUIRED;
}

/** Normalize a GraphQL enum value to an upper-case string, or null. */
function enumValue(value) {
  return typeof value === "string" && value.trim() ? value.trim().toUpperCase() : null;
}

/**
 * Normalize one raw Meetup GraphQL event node into a registration state.
 *
 * Reads the shape api.meetup.com/gql-ext actually returns (verified against
 * the live eventSearch feed, 49 South Bay events, 2026-09-07):
 *
 *   node.rsvpState                 <- RsvpState enum, the reader-facing CTA
 *   node.maxTickets                <- Int; 0 means "no limit"
 *   node.rsvpSettings.rsvpsClosed  <- Boolean
 *   node.rsvps.yesCount            <- seats actually taken
 *   node.group.joinMode            <- GroupJoinMode: OPEN | APPROVAL | CLOSED
 *   node.group.isPrivate           <- Boolean
 *
 * `rsvpState` is the load-bearing field, the way `provider` is for
 * BiblioCommons. It is exactly what Meetup renders in the listing's sticky
 * CTA bar, so it is the same string the reader will see:
 *   JOIN_OPEN           "Attend"          -> anyone can RSVP
 *   JOIN_APPROVAL       "Request to join" -> an organizer must approve first
 *   JOIN_DUES_APPROVAL  approval + dues
 *   FULL / WAITLIST     out of seats
 *   CLOSED              RSVPs shut
 *
 * Shipped 2026-09-07 after that morning's issue opened by calling a Hacker
 * Dojo BBQ and PASCA's "Monday Pizza Social in the Garden" "both
 * no-registration walk-ups", and said so again in Tonight's Pick. The pizza
 * social is JOIN_APPROVAL with maxTickets 31 — its CTA reads "Request to
 * join", so a reader who took the newsletter at its word could be turned
 * away at an approval gate. Every Meetup event reached the planner with no
 * `registration` field at all, indistinguishable from a park concert.
 *
 * THREE TRAPS, all observed in that same 49-event sample:
 *
 * 1. `rsvpState` is the CURRENT MEMBER's state, so it can describe our OAuth
 *    identity rather than the reader's. A group we have already joined
 *    reports RSVP/YES/NO instead of a JOIN_* value, which says nothing about
 *    what a stranger faces. Those states therefore fall through to
 *    `group.joinMode`, which is member-independent. (All 49 sampled events
 *    returned JOIN_* — we belong to none of these groups — so this is a
 *    guard against the day someone signs the service account into one.)
 *
 * 2. `isPrivate` does NOT gate admission. It hides a group's content from
 *    non-members; the join mode is a separate setting. South Bay Adventure's
 *    "Willow Glens Goombah's Car Show" is isPrivate:true with joinMode OPEN
 *    and rsvpState JOIN_OPEN — a genuine open RSVP. Gating on isPrivate
 *    would have suppressed 6 of 49 events, several of them walk-ups.
 *
 * 3. `maxTickets` alone does NOT imply registration — the same discipline the
 *    BiblioCommons classifier documents as its trap 2. 16 of 49 events carry
 *    a positive maxTickets, most of them open-RSVP. A cap only matters once
 *    the seats are actually gone, and unlike BiblioCommons' advisory `cap`,
 *    Meetup enforces this one, so an exhausted cap IS real seat accounting.
 *
 * The converse of trap 1 also bites: `joinMode` alone is not enough either.
 * Desi Social & Network Group runs joinMode OPEN with rsvpState
 * JOIN_DUES_APPROVAL — dues plus approval on an "open" group. Both signals
 * are needed, with the CTA state first.
 *
 * An open RSVP is not proof of walk-up admission or a confirmed time/venue.
 * The full organizer description can still require advance signup or payment,
 * or call the screening tentative. Preserve verified occurrence-specific terms
 * in eventSourceFacts.mjs before publication; this classifier reads metadata.
 */
export function registrationFromMeetup(node) {
  if (!node) return REGISTRATION_NONE;

  const state = enumValue(node.rsvpState);
  const joinMode = enumValue(node.group?.joinMode);
  const maxTickets = Number.isFinite(node.maxTickets) && node.maxTickets > 0 ? node.maxTickets : null;
  const yesCount = Number.isFinite(node.rsvps?.yesCount) ? node.rsvps.yesCount : null;

  // Nothing a reader can do anymore.
  if (state === "CLOSED" || node.rsvpSettings?.rsvpsClosed === true) return REGISTRATION_CLOSED;

  // Out of seats. The waitlist may still be open, so this is `full`, not
  // `closed`. Seat arithmetic only runs against an enforced limit (trap 3).
  if (state === "FULL" || state === "WAITLIST") return REGISTRATION_FULL;
  if (maxTickets !== null && yesCount !== null && yesCount >= maxTickets) return REGISTRATION_FULL;

  // An organizer or a payment stands between the reader and the door.
  if (state === "JOIN_APPROVAL" || state === "JOIN_DUES_APPROVAL" || state === "DUES") {
    return REGISTRATION_REQUIRED;
  }
  // REQUESTED means our own account is already waiting on an approval, which
  // still proves the gate exists. NOT_OPEN_YET means RSVPs have not opened,
  // so there is no walk-up to promise either.
  if (state === "REQUESTED" || state === "NOT_OPEN_YET") return REGISTRATION_REQUIRED;

  // Member-independent backstop for trap 1, and the only signal when the
  // feed omits rsvpState entirely.
  if (joinMode === "APPROVAL" || joinMode === "CLOSED") return REGISTRATION_REQUIRED;

  // JOIN_OPEN / RSVP / YES / NO / NONE / absent: the RSVP is open to anyone.
  return REGISTRATION_NONE;
}

/**
 * Text LibCal publishes about how to get in, with newsletter-subscription
 * clauses removed.
 *
 * The other two classifiers read a dedicated instructions field
 * (`registrationInfo.instructions`, `rsvpState`). LibCal has no such field on
 * the list endpoint, so this one reads the whole event description — which
 * means it also reads prose that has nothing to do with attending. Three Los
 * Gatos book clubs invite readers to "sign up for our Cookbook Club
 * newsletter" / "Sign up for our newsletter here", and Monday Morning Book
 * Club adds "new members are welcome at any time". Matching REGISTER_PATTERNS
 * on a mailing-list signup would have gated three genuine drop-in book clubs,
 * which is the same class of error as the hours-notice rule in
 * generate-events.mjs matching "Open Lab Hours" — a false positive here
 * silently removes a good event from the plan.
 *
 * The clause is redacted rather than the whole event skipped: a description
 * may carry both a real registration instruction and a newsletter plug, and
 * only the plug should stop counting.
 */
const NEWSLETTER_SUBSCRIPTION = /\b(?:sign(?:ing)?[-\s]?up|signup|subscribe|register|join)\b[^.!?]{0,80}?\bnewsletters?\b[^.!?]*/gi;

function libcalRegistrationText(ev) {
  // `more_info` is LibCal's own "Additional Information" field — the natural
  // home for an attendance instruction, empty on 464 of the 469 events in the
  // live Mountain View + Los Gatos feeds but read anyway so a library that
  // starts using it is heard.
  const raw = [ev?.description, ev?.more_info].filter(Boolean).join(" ");
  return stripInstructionMarkup(raw).replace(NEWSLETTER_SUBSCRIPTION, " ");
}

/**
 * Normalize one raw LibCal (Springshare) list-endpoint row into a
 * registration state.
 *
 * Reads the shape /ajax/calendar/list actually returns (verified against the
 * live Mountain View and Los Gatos calendars, 469 events, 2026-09-08):
 *
 *   ev.registration_enabled       <- Boolean; a LibCal signup form is attached
 *   ev.online_registration        <- Boolean
 *   ev.in_person_registration     <- Boolean
 *   ev.description / ev.more_info <- HTML the library writes itself
 *   ev.categories / categories_arr <- first-party registration requirements
 *   ev.seats / ev.seatsleft       <- numeric capacity / remaining seats
 *
 * Shipped 2026-09-08 after the September 8 issue made Mountain View's
 * "Community Preservation Lab Scanning Service" its afternoon plan card and
 * told readers to bring a shoebox of family photos and walk in. The service
 * is appointment-only — "Registration is required to use this service...
 * Appointments are limited to one per household per week. Register below for
 * a 90-minute session" — but the LibCal ingest set no `registration` field at
 * all, so requiresAdvanceRegistration() read every LibCal event, across both
 * libraries, as a walk-up. That is the same defect the BiblioCommons
 * classifier above was written for on 2026-08-12, left unfixed on this path.
 *
 * TWO TRAPS, both observed in that 469-event sample:
 *
 * 1. `registration_enabled` is a reliable POSITIVE and a worthless NEGATIVE.
 *    It reports whether this listing row has a LibCal signup form bolted on,
 *    not whether a reader can turn up. All eight upcoming Community
 *    Preservation Lab occurrences report false while their own description
 *    says registration is required and links two separately-booked 90-minute
 *    slots — the booking lives in the body copy, not in LibCal's form. The
 *    same program's own occurrences also disagree with each other: Pages and
 *    Paws is true on its October date and false on November and December,
 *    because the flag tracks whether registration has OPENED yet. So a false
 *    never ends the inquiry; the text is always consulted.
 *
 * 2. Text must be allowed to override the flag DOWNWARD, which is the
 *    opposite of the BiblioCommons rule above. There, `provider` names an
 *    actual registrar and text may not downgrade it. Here, seven Mountain
 *    View events carry the form AND say "Registration is recommended. Seating
 *    is limited. Walk-ins are also welcome." — three Ukulele Jam sessions,
 *    Dogbotic Sound Petting Zoo, two estate-planning talks and a
 *    vegetable-gardening class. Letting the flag win would have gated four
 *    real walk-up programs. LibCal's own form widget prints a stock
 *    "Registration is required. There are 21 seats available." banner on
 *    those pages; the library's sentence is the one that describes the door.
 *
 * So DROP_IN_PATTERNS run first and beat every other signal, including the
 * flag. That also covers Los Gatos' "Drop-In Tech Help" — 17 occurrences
 * whose copy reads "No appointment is needed, we help patrons on a first come
 * first served basis", matching APPOINTMENT_PATTERNS on the very word that
 * says it is not one.
 *
 * October 15, 2026: the same endpoint also publishes seat availability.
 * Deer Hollow Storytime, Sewing with FabMo, and Intro to 3D Printing had zero
 * seats left but were imported as merely required. Only a registered session
 * with a positive finite capacity and exactly zero remaining seats
 * can establish `full`; missing counts or a zero/unlimited capacity cannot.
 * An explicit walk-in promise still wins over an exhausted optional form.
 */
export function registrationFromLibCal(ev) {
  if (!ev) return REGISTRATION_NONE;
  const text = libcalRegistrationText(ev);
  // Trap 2: an explicit walk-up promise outranks the flag and the prose.
  if (text && DROP_IN_PATTERNS.some((re) => re.test(text))) return REGISTRATION_NONE;
  if (
    ev.registration_enabled === true
    && Number.isFinite(ev.seats) && ev.seats > 0
    && ev.seatsleft === 0
  ) return REGISTRATION_FULL;
  // Appointment beats seat-registration, the same precedence
  // registrationFromInstructions applies for BiblioCommons.
  const fromText = registrationFromInstructions(text);
  if (fromText) return fromText;
  // Los Gatos labels future NUMU sessions "Registration Required" before the
  // signup window opens, when registration_enabled is still false and the
  // description says nothing about booking. An exact category is a positive
  // requirement; "No Registration Required" and optional categories are not.
  // Explicit walk-in instructions above still outrank a generic category.
  const categories = [
    ...(typeof ev.categories === "string" ? ev.categories.split(",") : []),
    ...(Array.isArray(ev.categories_arr) ? ev.categories_arr.map((category) => category?.name) : []),
  ];
  if (categories.some((category) => typeof category === "string" && /^registration required$/i.test(category.trim()))) {
    return REGISTRATION_REQUIRED;
  }
  // Trap 1: the flag only speaks when the library's own words did not.
  if (ev.registration_enabled === true) return REGISTRATION_REQUIRED;
  return REGISTRATION_NONE;
}

/**
 * True when a reader cannot simply turn up at the listed time. The gate for
 * every walk-up recommendation slot: day-plan pillars and Tonight's Pick.
 *
 * Events with no `registration` field read as walk-up, preserving existing
 * behaviour. Libraries (registrationFromBiblioCommons) and Meetup
 * (registrationFromMeetup) both populate it at ingest.
 */
export function requiresAdvanceRegistration(event) {
  if (!event) return false;
  const state = typeof event === "string" ? event : event.registration;
  return (
    state === REGISTRATION_REQUIRED ||
    state === REGISTRATION_APPOINTMENT ||
    state === REGISTRATION_FULL ||
    state === REGISTRATION_CLOSED
  );
}

// A conflicting attendance instruction is not a registration requirement.
// Keep the listing and its confirmation note, but do not recommend going.
export function requiresAttendanceConfirmation(event) {
  return event?.attendanceStatus === "needs-confirmation";
}

/**
 * Short reader-facing label, or "" when nothing needs saying. Used by listing
 * surfaces that still show the event (the Events tab, "Also on the calendar")
 * so a gated event is labelled rather than silently dropped.
 */
export function registrationLabel(event) {
  const state = typeof event === "string" ? event : event?.registration;
  if (state === REGISTRATION_APPOINTMENT) return "Appointment required";
  if (state === REGISTRATION_REQUIRED) {
    const sameDaySignup = /\bin-person registration opens\b[^.]*\bminutes before the program\b/i;
    return sameDaySignup.test(event?.attendanceNote || "") ? "Register in person" : "Reserve ahead";
  }
  if (state === REGISTRATION_FULL) return "Registration full";
  if (state === REGISTRATION_CLOSED) return "Registration closed";
  return "";
}

/**
 * Prose that promises a reader they can turn up without booking: "no
 * registration required", "walk-up", "drop in", "just show up", "open to all
 * comers".
 *
 * Written for the 2026-09-07 issue, whose lede called two 6 PM Meetup events
 * "both no-registration walk-ups" and whose Tonight's Pick repeated "no
 * registration required". One of them was approval-gated. The claim reached
 * three separate strings in one email, so the guard belongs on the CLAIM, not
 * on any single blurb.
 *
 * This is deliberately asymmetric with the classifier above. We can prove an
 * event is GATED — a source publishes an approval gate or a closed window —
 * but almost no source affirmatively publishes "you may walk up". A missing
 * registration field is an absence of evidence, and `registration: "none"`
 * only means the source disclosed no gate; on Meetup even an open event still
 * renders an RSVP button. So a walk-up promise needs support from the event's
 * own words (walkUpSupportedByEventText), never from silence.
 */
const WALK_UP_CLAIM_PATTERNS = [
  /\bno\s+(?:advance\s+|prior\s+|pre[-\s]?)?(?:registration|reservations?|sign[-\s]?ups?|rsvps?|tickets?|booking)\b/i,
  /\b(?:registration|reservations?|sign[-\s]?up|rsvp|booking|tickets?)\s+(?:is\s+|are\s+)?not\s+(?:required|needed|necessary)\b/i,
  /\bwithout\s+(?:a\s+)?(?:registration|reservation|sign[-\s]?up|rsvp|booking|ticket)\b/i,
  /\bwalk[-\s]?ups?\b/i,
  /\bwalk\s+right\s+in\b/i,
  /\bdrop[-\s]?in\b/i,
  /\bjust\s+(?:show\s+up|turn\s+up|walk\s+in)\b/i,
  /\bshow\s+up\s+and\b/i,
  /\bopen\s+(?:to\s+)?(?:all\s+comers|the\s+public\s+with\s+no)\b/i,
];

/** True when copy promises walk-up access. */
export function assertsWalkUp(text) {
  const copy = String(text || "");
  if (!copy) return false;
  return WALK_UP_CLAIM_PATTERNS.some((re) => re.test(copy));
}

/**
 * True when the event's OWN source text earns a walk-up promise — the
 * Berryessa balloon-derby case, whose library copy really does say
 * "first-come, first-served". Reuses DROP_IN_PATTERNS so the two directions
 * of this decision cannot drift apart.
 *
 * A booking requirement or conflicting attendance instructions rule out
 * a walk-up promise, even when the source also mentions walk-ins.
 */
export function walkUpSupportedByEventText(event) {
  if (!event) return false;
  if (requiresAdvanceRegistration(event) || requiresAttendanceConfirmation(event)) return false;
  const source = [event.rawTitle, event.title, event.description, event.attendanceNote]
    .filter(Boolean)
    .join(" ");
  if (!source) return false;
  return DROP_IN_PATTERNS.some((re) => re.test(source));
}

// ---------------------------------------------------------------------------
// Registration windows
// ---------------------------------------------------------------------------
// BiblioCommons closes registration on a schedule the feed only publishes as a
// RULE (definition.registrationInfo.registrationEnd), not as a state: the Sept
// 1 2026 ukulele instance kept isFull:false / registrationClosed:false while
// its page rendered "Registration Closed", because the badge comes from the
// resolved window (the per-event registration_windows endpoint returned
// status:"ENDED", window_end Aug 17 — the day before the series began).
// resolveRegistrationClosesBy turns the rule into a comparable deadline so
// ingest and the newsletter can reason about closedness offline; the
// newsletter additionally re-checks the live endpoint for whatever it selects
// (scripts/newsletter/registration-recheck.mjs).
// ---------------------------------------------------------------------------

/** The event's calendar date in Pacific Time, as YYYY-MM-DD. */
function ptCalendarDate(d) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}

const registrationClockPT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Los_Angeles", hourCycle: "h23",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
});

/** Parse "YYYY-MM-DD" (+ optional "T10:00"/"10:00" clock) as a PT instant. */
function parsePtDateTime(isoDate, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return null;
  const hhmm = String(time || "").replace(/^T/, "");
  const clock = /^\d{2}:\d{2}(:\d{2})?$/.test(hhmm) ? hhmm : null;
  const expectedClock = clock ? `${clock}${clock.length === 5 ? ":00" : ""}` : "23:59:00";
  // November deadlines can be PST. A month-based guess closed them an hour
  // early. Validate both offsets against the actual Pacific wall clock;
  // prefer the later instant when fall-back repeats an hour, since this
  // function promises the latest plausible close. Spring's missing hour
  // has no matching instant and yields no inferred deadline.
  for (const offset of ["-08:00", "-07:00"]) {
    const parsed = new Date(`${isoDate}T${expectedClock}${offset}`);
    if (!Number.isNaN(parsed.getTime())
        && ptCalendarDate(parsed) === isoDate
        && registrationClockPT.format(parsed) === expectedClock) return parsed;
  }
  return null;
}

/**
 * Resolve a raw BiblioCommons event's registration deadline to an absolute
 * Date, or null when the source publishes no usable window.
 *
 * Window shapes observed live (SJPL/SCCL, 2026-09-01):
 *   STATIC       absolute { date, time } — used verbatim (no time → end of
 *                that PT day, the latest reading).
 *   EVENT_START  closes `ordinal` × `unit` before the instance starts
 *                (ordinal 0 = at start; units include minutes, hours and days).
 *   EVENT_END    same, anchored to the instance end. Both ignore a leftover
 *                `time` clock; only STATIC and RELATIVE use that field.
 *   RELATIVE     `ordinal` × `unit` before the start, at the `time` clock
 *                (day-based rules without a clock use midnight, not the
 *                event's start time; verified against SCCL's live window) —
 *                BiblioCommons resolves this against the SERIES' first
 *                session, which the instance record doesn't carry, so this
 *                computes against the INSTANCE start instead. That makes the
 *                result an UPPER BOUND: a mid-series instance's true deadline
 *                (first session − ordinal) is never later than this. "Past the
 *                upper bound" therefore proves closed; "before it" proves
 *                nothing, which is what the newsletter's live re-check is for.
 *                (A stray `date` rides along on RELATIVE rules — e.g. the
 *                ukulele's said 2025-07-16 — and is ignored.)
 *
 * BIBLIO_EVENTS ONLY. When registration runs off-platform (provider
 * "EXTERNAL"), the rule fields are vestigial config BiblioCommons itself
 * ignores: SJPL's recurring "(Virtual) Math Club" carries a STATIC end of
 * 2023-09-12 on 2027 instances while the live registration_windows endpoint
 * reports ACTIVE with no window at all (verified 2026-09-01). Deriving a
 * deadline from those would have closed three open programs in the first
 * 800 live events sampled. Same discipline as isFull/registrationClosed:
 * EXTERNAL per-field state is noise.
 *
 * `scope: "ALL_REMAINING"` registers a reader for the remaining series, not
 * just this instance. Its relative/start/end rules cannot establish an
 * instance-based deadline: SJPL's November 14 ESL session was still accepting
 * registrations through December 19 while its rule implied November 14 at
 * 9 AM. Keep absolute STATIC dates, but leave other deadlines unknown and use
 * the provider's state/live registration window instead.
 *
 * Returns the LATEST plausible close. Callers treat `now > result` as closed.
 */
export function resolveRegistrationClosesBy(ev, start, end) {
  const info = ev?.definition?.registrationInfo || {};
  const provider = typeof info.provider === "string" ? info.provider.toUpperCase() : null;
  if (provider !== "BIBLIO_EVENTS") return null;
  const rule = info.registrationEnd;
  if (!rule || typeof rule !== "object") return null;
  const windowType = typeof rule.windowType === "string" ? rule.windowType.toUpperCase() : null;

  if (windowType === "STATIC") return parsePtDateTime(rule.date, rule.time);

  if (String(info.scope || "").toUpperCase() === "ALL_REMAINING") return null;

  const anchor = windowType === "EVENT_END" ? end || start : start;
  if (!(anchor instanceof Date) || Number.isNaN(anchor.getTime())) return null;
  if (windowType !== "EVENT_START" && windowType !== "EVENT_END" && windowType !== "RELATIVE") return null;

  const ordinal = Number.isFinite(rule.ordinal) ? rule.ordinal : 0;
  const unit = String(rule.unit || "days").toLowerCase();
  // Bascom's chess form closes one minute before the session. Treating an
  // unrecognized minute unit as days falsely closed it almost a day early.
  const unitMs = unit.startsWith("minute") ? 60 * 1000
    : unit.startsWith("hour") ? 60 * 60 * 1000
    : 24 * 60 * 60 * 1000;
  const shifted = new Date(anchor.getTime() - ordinal * unitMs);
  const clock = String(rule.time || "").replace(/^T/, "");
  // The provider retains old clock settings after switching window types.
  // SJPL's October 20 art workshop has EVENT_START / ordinal 0 / T09:45,
  // but its actual window closes at the 5 PM start. Applying that old clock
  // falsely closed registration more than seven hours early.
  if (windowType === "RELATIVE") {
    let date = ptCalendarDate(shifted);
    let relativeClock = clock;
    if (unit.startsWith("day") && Number.isInteger(ordinal)) {
      // These are calendar days. Subtracting 24 hours can land on the wrong
      // Pacific date across DST. SCCL's October 24 Teen Burton window ends
      // October 23 at midnight when its RELATIVE/day rule has time:null.
      // Evidence: docs/qa/2026-10-23-0107-fact-check.md.
      const calendarDay = new Date(`${ptCalendarDate(anchor)}T12:00:00Z`);
      calendarDay.setUTCDate(calendarDay.getUTCDate() - ordinal);
      date = calendarDay.toISOString().slice(0, 10);
      relativeClock ||= "00:00";
    }
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(relativeClock)) {
      const atClock = parsePtDateTime(date, relativeClock);
      if (atClock) return atClock;
    }
  }
  return shifted;
}

/**
 * True when a reader opening the newsletter on `isoDate` can no longer
 * register: the state already says closed, or a required/appointment event's
 * published deadline fell at or before Pacific midnight starting that day.
 * Later deadlines, such as a 10 AM cutoff, still give the reader time
 * to register that morning.
 *
 * `full` is deliberately not closed-for-day: a full event stays listed with
 * its "Registration full" label because the waitlist may still be open.
 */
export function isRegistrationClosedForDay(event, isoDate = null) {
  if (!event) return false;
  if (event.registration === REGISTRATION_CLOSED) return true;
  if (
    event.registration !== REGISTRATION_REQUIRED &&
    event.registration !== REGISTRATION_APPOINTMENT
  ) return false;
  const closes = Date.parse(event.registrationClosesBy || "");
  if (!Number.isFinite(closes)) return false;
  const day = isoDate || event.date;
  const dayStart = day ? parsePtDateTime(day, "00:00") : null;
  if (!dayStart) return false;
  return closes <= dayStart.getTime();
}

/**
 * True when the event's own copy says it belongs to a series that began
 * before this date — the "[Rescheduled - Starting August 18]" marker on the
 * Sept 1 ukulele session. Session N>1 of a register-ahead series is never a
 * fresh recommendation: the reader could not join even when the registration
 * data looks open (an EXTERNAL provider publishes no window to check).
 *
 * Text-only and deliberately narrow: it needs an explicit "Starting <Month>
 * <Day>" phrase that resolves EARLIER than the event's own date. A future
 * "Starting …" (announcing session 1) or bare series language ("3-part
 * series") without a date never trips it. Callers should combine it with a
 * registration gate — a drop-in series is fine to join midway.
 */
const SERIES_START_MARKER =
  /\bstart(?:ing|s)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;
const MONTH_INDEX = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

export function seriesStartedBeforeEvent(event) {
  if (!event || !/^\d{4}-\d{2}-\d{2}$/.test(String(event.date || ""))) return false;
  const hay = [event.title, event.description].filter(Boolean).join(" ");
  const m = SERIES_START_MARKER.exec(hay);
  if (!m) return false;
  const month = MONTH_INDEX[m[1].toLowerCase()];
  const day = parseInt(m[2], 10);
  if (!month || !day || day > 31) return false;
  const eventYear = parseInt(event.date.slice(0, 4), 10);
  const pad = (n) => String(n).padStart(2, "0");
  let candidate = `${eventYear}-${pad(month)}-${pad(day)}`;
  // Year is never printed in the marker. A "start" more than ~6 months after
  // the event is a December/January wrap — it belongs to the previous year.
  if (candidate > event.date) {
    const monthsAhead = (month - parseInt(event.date.slice(5, 7), 10) + 12) % 12;
    if (monthsAhead > 6) candidate = `${eventYear - 1}-${pad(month)}-${pad(day)}`;
  }
  return candidate < event.date;
}

// ---------------------------------------------------------------------------
// Geography
// ---------------------------------------------------------------------------

/**
 * Bay Area (and wider California) cities outside the coverage area. A hit on
 * an event's address/venue means the event physically happens somewhere we
 * don't cover, regardless of what its city slug says.
 */
export const OUT_OF_AREA_LOCATION =
  /\b(san francisco|oakland|berkeley|alameda|fremont|hayward|walnut creek|san mateo|redwood city|daly city|san leandro|richmond|concord|vallejo|sacramento|los angeles|san diego|riverside|irvine|davis|pacific grove|san rafael|novato|petaluma|napa|emeryville|burlingame|san bruno|pacifica|half moon bay|morgan hill|gilroy|marin|pleasanton|livermore|danville|san ramon|diablo|tri-valley)\b/i;

/** Cities inside the coverage area, plus the two campus tokens that carry no city name. */
export const COVERED_LOCATION =
  /\b(san jos[eé]|santa clara|sunnyvale|cupertino|campbell|milpitas|saratoga|los gatos|los altos|palo alto|mountain view|monte sereno|stanford|moffett)\b/i;

// A source-published state + ZIP is stronger evidence than an inherited local
// campus name. Read location fields only; a speaker's biography is not a venue.
const NON_CA_POSTAL_LOCATION =
  /\b(?:AK|AL|AR|AZ|CO|CT|DC|DE|FL|GA|HI|IA|ID|IL|IN|KS|KY|LA|MA|MD|ME|MI|MN|MO|MS|MT|NC|ND|NE|NH|NJ|NM|NV|NY|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VA|VT|WA|WI|WV|WY)\.?\s+\d{5}(?:-\d{4})?\b/;

// Athletics calendars often give only "Phoenix, Ariz." with no ZIP or street.
// Read this comma-separated state suffix from an actual location field only.
// Accept USPS codes, full names and the common abbreviated calendar forms.
const NON_CA_CITY_STATE_LOCATION =
  /,\s*(?:AK|AL|AR|AZ|CO|CT|DC|DE|FL|GA|HI|IA|ID|IL|IN|KS|KY|LA|MA|MD|ME|MI|MN|MO|MS|MT|NC|ND|NE|NH|NJ|NM|NV|NY|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VA|VT|WA|WI|WV|WY|Alabama|Alaska|Arizona|Arkansas|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|Ala|Ariz|Ark|Colo|Conn|Fla|Ill|Ind|Kan|Kans|Ky|La|Mass|Mich|Minn|Miss|Mo|Mont|Neb|Nebr|Nev|Okla|Ore|Penn|Pa|Tenn|Tex|Vt|Va|Wash|Wis|Wisc|Wyo)\.?(?:\s+\d{5}(?:-\d{4})?)?(?:,\s*(?:USA|United States))?\s*$/i;

/**
 * True when a location string carries a full "<...City>, CA 9xxxx" postal tail
 * for a place outside the coverage area. Campus feeds list off-site recruiting
 * events with the host's address: SCU's "UC Berkeley Graduate Fair" at
 * "Saint Mary's College of California | 1928 Saint Marys Rd Moraga, CA 94575"
 * shipped on 2026-10-07 tagged Santa Clara. Name-based OUT_OF_AREA_LOCATION
 * can't be used on campus feeds ("The Alameda" borders SCU), so key on the zip:
 * covered cities sit in 943xx / 950xx / 951xx or name themselves.
 */
export function namesUncoveredCaPostalCity(text) {
  const m = String(text || "").match(/^(.*?),?\s+CA\.?\s+(9\d{4})\b/i);
  if (!m) return false;
  if (COVERED_LOCATION.test(m[1])) return false;
  return !/^(943|950|951)/.test(m[2]);
}

/**
 * Organized outings that depart from a covered city even though the
 * destination is elsewhere — "August Day Trip to San Francisco Zoo & Gardens"
 * is a Sunnyvale senior-center trip, not an SF event. These stay in the
 * events feed (see `hasOutOfAreaDestination` for why they still can't be
 * day-plan stops).
 */
export const LOCAL_DEPARTURE_TRIP =
  /\b(day\s+trip|bus\s+trip|field\s+trip|excursion|trip\s+to|tour\s+to|trip\s+for\s+(?:older\s+adults?|seniors?))\b/i;

/**
 * Returns true if the event's own address/venue names an out-of-area city and
 * names no covered city, or publishes an out-of-state city/state or postal address — i.e.
 * the thing physically happens outside coverage. Virtual-only programs have
 * no physical destination.
 *
 * Reads address/venue ONLY, never the description: descriptions name sponsors,
 * beneficiaries and "supports families in <city>" asides that are not the
 * event's location (the Kepler's 4/24 regression).
 *
 * Note the asymmetry with the ingest filter in generate-events.mjs. There, a
 * `LOCAL_DEPARTURE_TRIP` title is an exemption — city-run day trips are real
 * local programming and belong on the Events tab under their departure city.
 * Here there is no exemption, because a day plan is a geography contract: a
 * pillar gets paired with a meal within five miles of its coordinates, and an
 * SF Zoo trip resolves to no known venue and falls back to its departure
 * city's centroid. Left in the pool, it produces a plan that sends a reader to
 * San Francisco for the afternoon and books lunch in Sunnyvale.
 */
export function hasOutOfAreaDestination(event) {
  if (!event || event.virtual === true) return false;
  const hay =
    typeof event === "string"
      ? event
      : [event.address, event.location, event.venue].filter(Boolean).join(" | ");
  if (!hay) return false;
  const address = typeof event === "string" ? event : event.address || event.location || "";
  return NON_CA_POSTAL_LOCATION.test(hay)
    || (typeof event === "string" ? [event] : [event.address, event.location, event.venue])
      .some((value) => NON_CA_CITY_STATE_LOCATION.test(value || ""))
    // Stanford's Hopkins Marine Station is in Pacific Grove. A source's full
    // off-site postal address outranks an inherited "Stanford University" venue.
    // Limit this to named exclusions so approved border venues remain eligible.
    || (OUT_OF_AREA_LOCATION.test(address) && namesUncoveredCaPostalCity(address))
    || (OUT_OF_AREA_LOCATION.test(hay) && !COVERED_LOCATION.test(hay));
}
