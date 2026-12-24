import {
  legistarMeetingUrl,
  fetchEscribePastMeeting,
  fetchCivicEngagePastMeeting,
  verifyLegistarBodyOnDate,
  verifyPrimeGovBodyOnDate,
} from "./civic-meetings.mjs";
import { addIsoDays } from "./dates.mjs";
import { agendaTextForMeeting, recoverUnattributedMeetingAgenda } from "./digest-source.mjs";

// ── Boilerplate detection (shared with generate-digests.mjs) ──

const PLACEHOLDER_EXCERPTS = ["meeting agenda available", "search for specific items", "no items", "translation:"];
const BOILERPLATE_PHRASES = [
  "how to observe the meeting",
  "cable channel",
  "live translations in over",
  "wordly.ai",
  "americans with disabilities act",
  "scroll to the end for information about",
  "rules of conduct of the meeting",
  "anyone wishing to address",
  "this meeting is being conducted",
  "this portion of the meeting is reserved",
];

function hasRealContent(r) {
  const ex = agendaTextForMeeting(r).toLowerCase().trim();
  if (ex.length < 60) return false;
  if (PLACEHOLDER_EXCERPTS.some((p) => ex.startsWith(p))) return false;
  const boilerplateHits = BOILERPLATE_PHRASES.filter((p) => ex.includes(p)).length;
  if (boilerplateHits >= 2) return false;
  return true;
}

// Query the complete Pacific lookback (including its first day) up to
// Stoa's response ceiling. Future sittings and placeholders used to consume
// the ten-row response before the generator could check them.
export function aroundTownMeetingUrl(city, type, today) {
  const query = new URLSearchParams({ city, type, after: addIsoDays(today, -14), limit: "200" });
  return `https://www.stoa.works/api/council-meetings?${query}`;
}

const SKIP_TYPES = new Set(["closed session", "special meeting"]);

export function aroundTownMeetingCandidates(records, city, today) {
  const start = addIsoDays(today, -14);
  return records.filter(r => r.city === city && r.id != null &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date >= start && r.date <= today &&
    !SKIP_TYPES.has((r.title || "").trim().toLowerCase()) && hasRealContent(r))
    .sort((a, b) => b.date.localeCompare(a.date) || String(a.id).localeCompare(String(b.id)));
}

// Both portals can be unavailable to an aggregator. Stoa validates the
// archive's municipal document, printed date and council before indexing.
// A committee record with only an ingest label cannot inherit that link.
function archivedSource(config, meeting) {
  const { city, source, sourceUrl, date, meetingType } = meeting;
  if (city !== config.stoaCity || !["City Council", "Planning Commission"].includes(meetingType)) return null;
  const text = agendaTextForMeeting(meeting);
  if (city === "Palo Alto" && date === "2026-12-03" && String(meeting.id) === "55"
      && source === "ingest" && !sourceUrl && /3981 El Camino Real \[26PLN-00310\]/i.test(text)
      && /Keys School Campus Expansion/i.test(text) && /3945 El Camino Real/i.test(text)
      && /Architectural Review Board/i.test(text)) {
    // Published agenda, item 3. The reviewed parcel table takes precedence
    // over its heading in polishAroundTownItem.
    return { body: "Architectural Review Board",
      sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22117" };
  }
  const slug = city === "Palo Alto" ? "palo_alto" : city === "Los Gatos" ? "los_gatos" : null;
  if (!slug || meetingType !== "City Council" || source !== "cities-index" || !meeting.fullAgendaText?.trim()
      || sourceUrl !== `https://cities-index.com/${slug}/${date}-city-council/agenda.html`) return null;
  // Match reviewed originals to the verified archive on substance, too.
  // The weekly import once moved a Palo Alto id to a different day.
  if (city === "Los Gatos" && date === "2026-12-08" && String(meeting.id) === "12"
      && /Certification of the November 3, 2026/i.test(text) && /Elect a Mayor and Vice Mayor/i.test(text)) {
    return { body: "Town Council", sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf" };
  }
  if (city === "Los Gatos" && date === "2026-12-15" && String(meeting.id) === "13"
      && /Kennedy Road Sidewalk and Class II Bike Lanes/i.test(text)
      && /Urban Lot Splits and Two-Unit Housing Developments/i.test(text)) {
    return { body: "Town Council", sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-814039c2cbdd45139f06948b0723b843.pdf" };
  }
  if (city === "Palo Alto" && date === "2026-11-30"
      && /3525 Park Boulevard[^\n]*\$2,200,000[^\n]*3543 Park Boulevard[^\n]*\$2,498,000/i.test(text)) {
    return { body: "City Council", sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165" };
  }
  if (city === "Palo Alto" && date === "2026-12-14" && String(meeting.id) === "7569"
      && /670 Guinda Street and 754 Homer Avenue/i.test(text)
      && /Community Center Caf[eé] at Mitchell Park/i.test(text)) {
    return { body: "City Council", sourceUrl: "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22333" };
  }
  return { body: config.councilBody || "City Council", sourceUrl };
}

/** Verify unattributed council text before it reaches either AI or provenance. */
export async function recoverAroundTownMeetingAgendas(config, meetings, {
  fetchEscribe = fetchEscribePastMeeting,
  fetchPlanningAgenda = fetchCivicEngagePastMeeting,
} = {}) {
  if (!config.escribe && !config.planningAgenda) return meetings;
  const byDate = new Map();
  const recovered = [];
  for (const meeting of meetings) {
    // Campbell's Planning Commission still uses CivicEngage, separately from
    // Council's eScribe archive. Unattributed captions cannot borrow its URL.
    const planning = config.planningAgenda && /^planning commission$/i.test(meeting.meetingType || "");
    const council = config.escribe && /^(?:city|town) council$/i.test(meeting.meetingType || "");
    if (!planning && !council) {
      recovered.push(meeting);
      continue;
    }
    try {
      const verified = await recoverUnattributedMeetingAgenda(meeting, {
        fetchAgenda: (date) => {
          const key = `${planning ? "planning" : "council"}|${date}`;
          if (!byDate.has(key)) byDate.set(key, planning
            ? fetchPlanningAgenda({ ...config.planningAgenda, today: date }).then((agenda) =>
              agenda ? { ...agenda, meetingType: "Planning Commission", title: `Planning Commission — ${agenda.date}` } : null)
            : fetchEscribe({ ...config.escribe, today: date }));
          return byDate.get(key);
        },
      });
      if (verified && !recovered.some((record) => String(record.id) === String(verified.id))) recovered.push(verified);
    } catch {
      // Missing official evidence cannot license the unverified ingest text.
    }
  }
  return recovered;
}

/** Keep provenance per upstream record: several bodies can meet on one date. */
export async function resolveAroundTownMeetingSources(config, meetings, {
  verifyLegistar = verifyLegistarBodyOnDate,
  verifyPrimeGov = verifyPrimeGovBodyOnDate,
  fallbackBody, limit = 6, onUnavailable,
} = {}) {
  const sources = new Map();
  let lastDate;
  for (const meeting of meetings) {
    // Newest first. Count only confirmed records, finishing the boundary
    // date so two different bodies on the same day are never split.
    if (sources.size >= limit && meeting.date !== lastDate) break;
    if (meeting.id == null) continue;
    const fallbackUrl = meeting.sourceUrl
      ?? (config.legistar ? legistarMeetingUrl(config.legistar, meeting.date) : config.agendaUrl);
    const verifiedPlanningBody = config.planningAgenda && meeting.source === "civicengage-direct"
      && meeting.meetingType === "Planning Commission" ? meeting.meetingType : null;
    let source = { body: verifiedPlanningBody || fallbackBody || config.councilBody || meeting.meetingType || "City Council", sourceUrl: fallbackUrl };
    if (config.planningAgenda && config.stoaCity === "Campbell" && meeting.city === config.stoaCity
        && meeting.date === "2026-12-08" && String(meeting.id) === "7500"
        && meeting.meetingType === "Planning Commission" && meeting.source === "ingest") {
      // The eScribe fallback covers Council only. The API omits the local
      // archive's recording URL, but preserves it in the transcript header.
      const recording = "https://www.youtube.com/watch?v=2VDZJkRYBhs";
      if ((meeting.sourceUrl && meeting.sourceUrl !== recording)
          || meeting.fullAgendaText?.split(/\r?\n/, 1)[0] !== "YouTube auto-captions: " + recording
          || !/chair of the Campbell Planning Commission\. Welcome to tonight's meeting on December 8th\b/i.test(meeting.fullAgendaText.slice(0, 500))) continue;
      source = { body: "Planning Commission", sourceUrl: recording };
    } else if (config.escribe && config.stoaCity === "Campbell" && meeting.city === config.stoaCity
        && meeting.date === "2026-12-15" && String(meeting.id) === "7561"
        && meeting.meetingType === "City Council" && meeting.source === "ingest") {
      // The dated city recording establishes the reorganization votes. The
      // eScribe agenda lists the item without recording its outcome.
      const recording = "https://www.youtube.com/watch?v=j6B4xqjgRCI";
      if ((meeting.sourceUrl && meeting.sourceUrl !== recording)
          || meeting.fullAgendaText?.split(/\r?\n/, 1)[0] !== "YouTube auto-captions: " + recording
          || !/regular meeting of the Campbell City Council for December 15/i.test(meeting.fullAgendaText.slice(0, 500))) continue;
      source = { body: "City Council", sourceUrl: recording };
    } else if (config.archivedCouncil) {
      source = archivedSource(config, meeting);
      if (!source) continue;
    } else if (config.legistarApi || config.primegov) {
      const text = `${meeting.title || ""} ${agendaTextForMeeting(meeting)}`;
      let actual;
      let blocked = false;
      try {
        actual = config.legistarApi
          ? await verifyLegistar(config.legistarApi, meeting.date, text, {
            onUnavailable: reason => {
              blocked = /^HTTP (?:403|429)\b/.test(reason);
              onUnavailable?.(reason);
            },
          })
          : await verifyPrimeGov(config.primegov, meeting.date, text);
      } catch {
        continue;
      }
      if (blocked) break;
      // A failed or ambiguous check cannot license an unchecked body label.
      if (!actual?.body && actual?.councilMet !== true) continue;
      source = {
        body: actual.body || "City Council",
        sourceUrl: actual.sourceUrl || fallbackUrl,
      };
    }
    sources.set(String(meeting.id), { ...source, date: meeting.date });
    lastDate = meeting.date;
  }
  return sources;
}

/** An AI highlight must identify one supplied record on the same date. */
export function aroundTownSourceForItem(item, sources) {
  if (item?.sourceRecordId == null) return null;
  const source = sources.get(String(item.sourceRecordId));
  return source && item.date === source.date ? source : null;
}

const NONDISCLOSURE_CLAIM = /\bno\s+(?:reportable\s+)?(?:action|outcome|decision|vote|details?)\b[^.!?]{0,100}\b(?:disclosed|reported|announced)\b|\bnothing\s+(?:to\s+report|was\s+(?:disclosed|reported|announced))\b|\bno\s+reportable\s+action\b|\b(?:action|outcome|decision|vote|details?)\b[^.!?]{0,100}\bnot\s+(?:disclosed|reported|announced)\b/i;

/** A closed-session agenda or report slot does not establish what was reported. */
export function hasUnsupportedNonDisclosureClaim(item, meeting) {
  const claim = `${item?.headline || ""} ${item?.summary || ""}`;
  if (!NONDISCLOSURE_CLAIM.test(claim)) return false;
  const evidence = `${meeting?.title || ""} ${meeting?.excerpt || ""} ${meeting?.fullAgendaText || ""}`;
  return !NONDISCLOSURE_CLAIM.test(evidence);
}

const RETAIL_SPACE_CLAIM = /\b(?:retail|shop)\s+space\b/i;
const RETAIL_SPACE_EVIDENCE = /\b(?:retail|shop)\s+(?:space|use)\b|\bcommercial\s*\/\s*retail\b/i;

/** A proposed commercial space does not establish a shop or retail use. */
export function hasUnsupportedRetailSpaceClaim(item, meeting) {
  const claim = `${item?.headline || ""} ${item?.summary || ""}`;
  if (!RETAIL_SPACE_CLAIM.test(claim)) return false;
  const evidence = `${meeting?.title || ""} ${agendaTextForMeeting(meeting)}`;
  return /\bcommercial\s+space\b/i.test(evidence) && !RETAIL_SPACE_EVIDENCE.test(evidence);
}

// Task forces and planners need the same agenda/outcome guard as councils.
const CIVIC_BODY = String.raw`(?:council|commission|committee|board|panel|planners?|task\s+force|hearing|city|zoning\s+administrator)`;
const COMPLETED_BODY_ACTION = new RegExp(String.raw`\b${CIVIC_BODY}\s+(?:also\s+)?(held|met|heard|covered|discussed|considered|reviewed|weighed|approved|adopted|voted|decided|denied|rejected)\b`, "gi");
const COMPLETED_SESSION_ACTION = /\b(?:study|scoping)\s+session(?:\s+on\s+(?:[A-Za-z]+\s+\d{1,2}(?:,\s+\d{4})?|\d{4}-\d{2}-\d{2}))?\s+(held|met|heard|covered|discussed|considered|reviewed|weighed|approved|adopted|voted|decided|denied|rejected)\b/gi;
// "Council members were interviewing" also asserts an actual activity; an
// agenda's "Applicant Interviews" heading establishes only the planned item.
const PROGRESSIVE_BODY_ACTION = new RegExp(String.raw`\b${CIVIC_BODY}(?:\s+members?)?\s+(?:was|were)\s+(interviewing|hearing|discussing|considering|reviewing|weighing|approving|adopting|voting|deciding|denying|rejecting)\b`, "gi");
// A planned agenda role does not confirm that the meeting took place.
const COMPLETED_MEETING_ROLE = /\b(?:meeting|session)\s+(?:also\s+)?served\s+as\s+(?:a\s+)?(study|scoping)\s+(?:meeting|session)\b/gi;
const RECEIVED_PUBLIC_COMMENTS = /\bpublic comments?(?:\s+(?:were|was|also))*\s+(?:heard|received)\b/i;
const ONGOING_BODY_TALKS = /\b(?:city|council|commission|committee|board)\s+(?:(?:is|are)\s+)?in\s+(?:closed\s+)?talks\b/i;
const DECISION_LIST = /\b(?:notable|major|key|significant)\s+decisions\s*:/i;
const AGENDA_PLAN_CONTEXT = /\bagenda\s+(?:listed|included|scheduled)\b[^.!?;]*$/i;
const COMMISSION_REPORT_ACTION = /\bcommissioners?\s+(?:also\s+)?report(?:ed)?\s+on\b/gi;
// A requested continuance proposes a change; it does not establish that a
// hearing, ordinance or rules rewrite was actually postponed or delayed.
const COMPLETED_CONTINUANCE = /\b(?:project|proposal|application|item|hearing|review|ordinance|rules|rewrite)\s+(?:(?:was|were|is|has\s+been|had\s+been)\s+)?(pushed(?:\s+back)?|postponed|continued|rescheduled|delayed|deferred)\s+(?:to|until|for)\b/gi;

/** A past agenda date does not establish that the body heard or acted on an item. */
export function hasUnsupportedMeetingAction(item, meeting) {
  const claim = `${item?.headline || ""} ${item?.summary || ""}`;
  // A city name can stand in for its commission in a headline. "Sunnyvale
  // studied..." reports an actual discussion; a study-session agenda alone
  // establishes only the plan. Bind the name to this meeting's own city.
  const city = String(meeting?.city || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cityStudy = city ? new RegExp(`\\b${city}\\s+(?:also\\s+)?studied\\b`, "i") : null;
  const studiedClaimed = Boolean(cityStudy?.test(claim));
  const bodyActions = [...claim.matchAll(COMPLETED_BODY_ACTION)].map((match) => match[1]);
  const sessionActions = [...claim.matchAll(COMPLETED_SESSION_ACTION)].map((match) => match[1]);
  const progressiveActions = [...claim.matchAll(PROGRESSIVE_BODY_ACTION)].map((match) => match[1]);
  const meetingRoles = [...claim.matchAll(COMPLETED_MEETING_ROLE)].map((match) => match[1].toLowerCase());
  const actions = [...bodyActions, ...sessionActions];
  const commentsClaimed = RECEIVED_PUBLIC_COMMENTS.test(claim);
  const talksClaimed = ONGOING_BODY_TALKS.test(claim);
  const decisionsClaimed = DECISION_LIST.test(claim);
  const reportClaimed = [item?.headline, item?.summary].some((value) => {
    const text = String(value || "");
    return [...text.matchAll(COMMISSION_REPORT_ACTION)].some((match) => !AGENDA_PLAN_CONTEXT.test(text.slice(0, match.index)));
  });
  // Check each field separately: a qualified summary cannot excuse an
  // unqualified headline, while "the agenda listed a hearing continued to..."
  // remains an attributed description of the agenda.
  const continuanceActions = [item?.headline, item?.summary].flatMap((value) => {
    const text = String(value || "");
    return [...text.matchAll(COMPLETED_CONTINUANCE)]
      .filter((match) => !AGENDA_PLAN_CONTEXT.test(text.slice(0, match.index)))
      .map((match) => match[1].toLowerCase());
  });
  if (!actions.length && !progressiveActions.length && !meetingRoles.length && !commentsClaimed && !talksClaimed && !decisionsClaimed && !continuanceActions.length && !studiedClaimed && !reportClaimed) return false;
  if (meeting?.source === "youtube-transcript") return false;
  const evidence = `${meeting?.title || ""} ${agendaTextForMeeting(meeting)}`;
  if (reportClaimed && ![...evidence.matchAll(COMMISSION_REPORT_ACTION)].length) return true;
  if (studiedClaimed && !cityStudy.test(evidence)) return true;
  const sourcedContinuances = new Set([...evidence.matchAll(COMPLETED_CONTINUANCE)].map((match) => match[1].toLowerCase()));
  if (continuanceActions.some((action) => !sourcedContinuances.has(action))) return true;
  const sourcedProgressiveActions = new Set([...evidence.matchAll(PROGRESSIVE_BODY_ACTION)].map((match) => match[1].toLowerCase()));
  if (progressiveActions.some((action) => !sourcedProgressiveActions.has(action.toLowerCase()))) return true;
  const sourcedMeetingRoles = new Set([...evidence.matchAll(COMPLETED_MEETING_ROLE)].map((match) => match[1].toLowerCase()));
  if (meetingRoles.some((role) => !sourcedMeetingRoles.has(role))) return true;
  if (commentsClaimed && !RECEIVED_PUBLIC_COMMENTS.test(evidence)) return true;
  if (talksClaimed && !ONGOING_BODY_TALKS.test(evidence)) return true;
  // A list of proposed resolutions is not a list of decisions already made.
  if (decisionsClaimed && !DECISION_LIST.test(evidence)) return true;
  if (sessionActions.some((action) => ![...evidence.matchAll(COMPLETED_SESSION_ACTION)].some((match) => match[1].toLowerCase() === action.toLowerCase()))) return true;
  return bodyActions.some((action) => !new RegExp(
    `\\b${CIVIC_BODY}\\s+(?:also\\s+)?${action}\\b`, "i",
  ).test(evidence));
}

// Headline shorthand can omit "is": "commission slated to hear" still
// asserts a pending hearing, which an old agenda cannot establish.
const CURRENT_BODY_ACTION = new RegExp(String.raw`\b${CIVIC_BODY}\s+(?:(?:(?:(?:is|are)\s+)?(?:scheduled|set|expected|slated)\s+to|will|to)\s+(?:hear|consider|review|weigh|discuss|vote|decide|approve|adopt|appoint|reject|deny|address|hold|interview|elect|certify|pick)\b|(?:hears|elects|certifies|picks|weighs|considers|holds|meets|reviews|addresses|interviews)\b)`, "gi");
const CURRENT_PERMIT_REQUEST = /\bseeks?\s+(?:an?\s+)?(?:use\s+)?permit\b/gi;
const CURRENT_SESSION_PLAN = /\b(?:study|scoping)\s+session\s+(?:is\s+)?(?:scheduled|set|expected|slated)\s+(?:for|to)\b/gi;
const CURRENT_EXTENSION_REQUEST = /\b(?:asks?|seeks?)\s+to\s+extend\b/gi;
const CURRENT_PENDING_REVIEW = /\b(?:is\s+)?up\s+for\s+(?:a\s+)?(?:permit\s+)?(?:compliance\s+)?review\b/gi;

/** A canceled regular meeting must not obscure a separate special meeting. */
export function hasUnscopedMeetingCancellation(item, meeting) {
  const evidence = `${meeting?.title || ""} ${agendaTextForMeeting(meeting)}`.replace(/\s+/g, " ");
  const canceled = /\bcancell?ed\b/i;
  if (!canceled.test(evidence) || !/\b(?:special|joint)\b[^.!?\n]{0,100}\bmeeting\b/i.test(evidence)) return false;
  const claims = [item?.headline, item?.summary, ...(item?.keyTopics || [])].filter(Boolean);
  return claims.some((claim) => String(claim).split(/(?<=[.!?])\s+/).some((sentence) =>
    canceled.test(sentence) && /\bmeeting\b/i.test(sentence)
      && !/\b(?:regular|special|joint|committee|commission|agenda\s+review)\b/i.test(sentence)
  ));
}

/** An old agenda supports dated agenda language, not a new pending hearing. */
export function hasPastAgendaFutureFraming(item, meeting, asOfDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item?.date || "")
      || !/^\d{4}-\d{2}-\d{2}$/.test(asOfDate || "")
      || item.date >= asOfDate || meeting?.source === "youtube-transcript") return false;
  // "The agenda listed a session for council to interview candidates" reports
  // the old plan accurately. Check each field and clause so that qualification
  // cannot excuse a separate present-tense headline or a later sentence.
  return [item?.headline, item?.summary].some((value) => {
    const claim = String(value || "");
    // A named city ("Palo Alto weighs...") asserts current business just as
    // "Council weighs..." does. Bind the name to this source record's city.
    const city = String(meeting?.city || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (city) {
      const cityAction = new RegExp(`\\b${city}\\s+(?:weighs|considers|reviews|will\\s+(?:consider|review|weigh))\\b`, "gi");
      if ([...claim.matchAll(cityAction)].some((match) => !AGENDA_PLAN_CONTEXT.test(claim.slice(0, match.index)))) return true;
    }
    return [CURRENT_BODY_ACTION, CURRENT_PERMIT_REQUEST, CURRENT_SESSION_PLAN, CURRENT_EXTENSION_REQUEST, CURRENT_PENDING_REVIEW].some((pattern) =>
      [...claim.matchAll(pattern)].some((match) => !AGENDA_PLAN_CONTEXT.test(claim.slice(0, match.index))),
    );
  });
}
