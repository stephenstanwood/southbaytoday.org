#!/usr/bin/env node
/**
 * generate-digests.mjs
 *
 * Pulls pre-ingested council meeting data from stoa.works/api/council-meetings,
 * summarizes the most recent meeting per city with Claude Sonnet, and writes
 * results to src/data/south-bay/digests.json.
 *
 * Much faster than re-scraping Legistar/CivicEngage — Stoa already has the data.
 *
 * Usage:
 *   node --env-file=.env.local scripts/generate-digests.mjs [--cities=los-gatos,sunnyvale]
 */

import { readFileSync } from "fs";
import { homedir } from "node:os";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { cachedGeneration } from "./lib/generation-cache.mjs";
import { CLAUDE_SONNET, callClaude } from "./lib/claude.mjs";
import {
  auditDigestFreshness,
  formatFreshnessAlert,
  MAX_DIGEST_AGE_DAYS,
} from "./lib/digest-staleness.mjs";
import { loadEnvLocal } from "./lib/env.mjs";
import { writeFileAtomic } from "./lib/io.mjs";
import { polishCivicCopy, polishCivicTopic } from "./lib/civic-copy.mjs";
import { catSignal } from "./lib/notify.mjs";
import {
  agendaTextForMeeting, recoverCapturedLegistarAgenda, recoverLegistarDigestSource,
  recoverPrimeGovDigestSource, recoverUnattributedMeetingAgenda,
} from "./lib/digest-source.mjs";
import { recoverDocketCityDigest } from "./lib/docket-city-digest.mjs";
import mountainViewDec8Agenda from "./lib/verified-agendas/mountain-view-2026-12-08.json" with { type: "json" };
import { hasUnsupportedMeetingAction, hasUnscopedMeetingCancellation } from "./lib/around-town-meetings.mjs";
import { ptClockString } from "./social/lib/pt-clock.mjs";
import {
  escribeAgendaUrl,
  fetchCivicClerkPastMeeting,
  fetchCivicEngagePastMeeting,
  fetchEscribePastMeeting,
  fetchLegistarPastMeeting,
  fetchPrimeGovPastMeeting,
  isConfirmedMeeting,
  isTestMeetingLabel,
  legistarMeetingUrl,
  normalizeMeetingTime,
  ptDateISO,
  recentLegistarDenial,
  verifyLegistarBodyOnDate,
  verifyPrimeGovBodyOnDate,
} from "./lib/civic-meetings.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "digests.json");
const UPCOMING_MEETINGS_PATH = join(__dirname, "..", "src", "data", "south-bay", "upcoming-meetings.json");

loadEnvLocal();

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
if (!ANTHROPIC_API_KEY) {
  console.error("ERROR: ANTHROPIC_API_KEY not set");
  process.exit(1);
}

// ── City config (SBS city IDs → Stoa city names + schedule) ──

// `legistar` is the public *.legistar.com subdomain (used to build agenda links).
// `legistarApi` is the Web API client name (often the same, but Sunnyvale +
// Palo Alto differ). Both are needed because the public site and the Web API
// don't always agree.
const CITIES = [
  // Campbell has no Legistar client, so when Stoa's ingestion stalls there is
  // nothing behind it. It stalled from 2026-07-09 to at least 2026-08-27 while
  // the council kept meeting (Aug 3, Aug 18), and the digest quietly reran the
  // July 7 record the whole time. `escribe` is the first-party archive.
  { city: "campbell",      stoaCity: "Campbell",      cityName: "Campbell",      schedule: "1st and 3rd Tuesday",   agendaUrl: "https://pub-campbell.escribemeetings.com/",
    // The imported transcript has no source URL. The city's archive ties
    // this agenda to the Nov 2 regular session and includes its recording.
    verifiedAgendas: [{
      recordId: 7378,
      date: "2026-11-02",
      sourceUrl: escribeAgendaUrl("pub-campbell.escribemeetings.com", "dc3aba52-7cf5-4d1a-b3d6-d8a3315e9ee0"),
    }],
    escribe: {
      host: "pub-campbell.escribemeetings.com",
      // Executive sessions are closed to the public; they are not city business
      // a resident can read about, and eScribe files them as their own type.
      meetingTypes: [
        "City Council Regular Session Meeting",
        // Campbell files some regular sessions under this separate archive label.
        "City Council Regular Session Meeting - PD EOC",
        "City Council Special Meeting",
        "City Council Study Session",
      ],
    } },
  // Stoa's newest Saratoga record with real content sat at 2026-06-03 for
  // eleven weeks — the June 17 one is a 17-char stub ("RESOLUTION 26-034")
  // that fails hasRealContent — while the council met on Aug 11 and Aug 19.
  { city: "saratoga",      stoaCity: "Saratoga",      cityName: "Saratoga",      schedule: "1st and 3rd Wednesday", agendaUrl: "https://www.saratoga.ca.us/AgendaCenter/City-Council-13",
    civicengage: { baseUrl: "https://www.saratoga.ca.us", calendarId: "City-Council-13" },
    // Item 3.1 of the published agenda lists six affordable accessory units alongside the 22 single-family homes.
    verifiedAgendaSummary: {
      date: "2026-12-02",
      body: "City Council",
      sourceUrl: "https://www.saratoga.ca.us/AgendaCenter/ViewFile/Agenda/_12022026-1498",
      summary: "The Saratoga City Council's December 2, 2026, agenda lists recognition ceremonies, routine consent items, " +
        "two general business items (license plate reader cameras and animal services), and a public hearing on an appeal " +
        "of the Planning Commission's decision to approve the subdivision at 12991 Pierce Road. The plans call for " +
        "22 single-family homes and six attached affordable accessory dwelling units. The agenda was posted November 25, 2026.",
    } },
  // Los Altos had no digest at all between 2026-04-13 and 2026-08-27: Stoa
  // returns only far-future CivicClerk stubs for it, so there was never a past
  // meeting to summarize and carryForward had nothing left to hold onto.
  { city: "los-altos",     stoaCity: "Los Altos",     cityName: "Los Altos",     schedule: "2nd and 4th Tuesday",   agendaUrl: "https://losaltosca.portal.civicclerk.com/",
    civicclerk: { apiHost: "losaltosca.api.civicclerk.com" } },
  { city: "los-gatos",     stoaCity: "Los Gatos",     cityName: "Los Gatos",     schedule: "1st and 3rd Tuesday",   agendaUrl: "https://losgatos-ca.municodemeetings.com/", councilBody: "Town Council",
    // Imported agenda excerpts omit the source URL. Match the record ID and
    // date because the Town publishes separate same-day agendas.
    verifiedAgendas: [
      {
        // The import clips item 8. The town's full regular agenda supplies
        // items 7, 8, 14 and 20. Record 14 is a separate interview session.
        recordId: 13,
        date: "2026-12-15",
        sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-814039c2cbdd45139f06948b0723b843.pdf",
        requiredText: ["Adopt Council Committee Appointments Effective January 1, 2027", "FY 2026-27 Transportation Fund for Clean"],
        summary: "The Los Gatos Town Council's December 15 agenda listed a public hearing on extending a temporary moratorium on detention and custodial processing facilities. The consent calendar included townwide zoning changes for lot splits and two-unit housing under SB 9, a clean-air transportation grant agreement, and an extension to the Kennedy Road sidewalk and bike lane funding agreement.",
        keyTopics: [
          "A public hearing on extending the temporary moratorium on detention and custodial processing facilities by 10 months and 15 days.",
          "A proposed ordinance to update townwide zoning rules for urban lot splits and two-unit housing under SB 9.",
          "A proposed $907,726 Transportation Fund for Clean Air grant agreement with the Santa Clara Valley Transportation Authority and related budget changes.",
          "A proposed extension to the Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
          "The proposed council committee appointments would take effect January 1, 2027.",
        ],
      },
      {
        recordId: 12,
        date: "2026-12-08",
        sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf",
        // The search record has two clipped headings. The amended packet
        // supplies the recommendations for items 1 and 2 and the vote totals.
        requiredText: ["Accepting the Certification of the November 3, 2026", "Elect a Mayor and Vice Mayor"],
        summary: "The amended agenda for the Los Gatos Town Council's December 8 special meeting called for the council to accept the November 3 election results, recognize outgoing officials, and elect a mayor and vice mayor.",
        keyTopics: [
          "A proposed resolution would accept the county's certification and declare Rob Moore, Jeff Suzuki, and Rob Stump elected to four-year council terms.",
          "As part of the reorganization, the council was scheduled to recognize Mayor Rob Moore and outgoing councilmembers Rob Rennie and Mary Badame.",
          "The agenda listed elections for mayor and vice mayor, followed by their ceremonial oaths of office.",
        ],
      },
      {
        recordId: 7475,
        date: "2026-12-01",
        sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-5e4b4238c05f46f6b7f9b2dfcd776cf3.pdf",
        // The original digest covered only consent items. The Town's complete
        // agenda supplies the two public hearings and other business in items 10–13.
        summary: "The December 1 Los Gatos Town Council agenda listed public hearings on allowing senior living in part of " +
          "North Forty and updating local rules for lot splits and two-unit housing under SB 9. " +
          "It also included proposals to declare a winter storm emergency, pay up to $5.5 million to CalPERS, " +
          "and accept the Adult Recreation Center roof replacement as complete.",
        keyTopics: [
          "A public hearing on whether to allow a senior living facility as a permitted use in the Northern District of the North Forty Specific Plan.",
          "A public hearing on a proposed zoning ordinance for urban lot splits and two-unit housing under SB 9.",
          "A proposed local emergency declaration for the 2026–27 El Niño winter storm conditions.",
          "A proposed one-time payment of up to $5.5 million to CalPERS and a change to future annual pension payments.",
          "A request to accept the Adult Recreation Center roof replacement as complete and approve $1,040 in additional dry rot repairs.",
        ],
      },
      {
        recordId: 7412,
        date: "2026-11-17",
        sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-0a1f648faf904226ba2223be87ebbdb8.pdf",
      },
    ],
  },
  // A Rules Committee agenda can arrive tagged as Council. Keep the
  // latest verified regular Council agenda while it is recent.
  { city: "san-jose",      stoaCity: "San Jose",      cityName: "San José",      schedule: "Tuesdays",                agendaUrl: "https://sanjose.legistar.com/Calendar.aspx",      legistar: "sanjose",      legistarApi: "sanjose", preferRecentCouncilAgenda: true,
    // The final city agenda supersedes the archived schedule for this meeting.
    verifiedAgendaSummary: {
      date: "2026-12-08",
      body: "City Council",
      sourceUrl: "https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8127&GID=317&G=920296E4-80BE-4CA2-A78F-32C5EFCF78AF",
      summary: "San José's final December 8, 2026, City Council agenda lists a 1:30 p.m. regular session in Council Chambers. It marks the closed and evening sessions as canceled. Items for consideration include the city's year-end financial and debt reports, a change to the airport advertising contract, and new citywide rules for large energy projects.",
      keyTopics: [
        "The final agenda lists a 1:30 p.m. regular session and marks the 9:30 a.m. closed session and the 6:00 p.m. evening session as canceled.",
        "The agenda grouped the Annual Comprehensive Financial Report for the fiscal year ended June 30, 2026 (Item 3.3) with the external auditor's report (Item 3.4) and the Successor Agency to the Redevelopment Agency's audited financial statements (Item 9.1).",
        "Comprehensive Annual Debt Report for the fiscal year ended June 30, 2026 (Item 3.5)",
        "Amendment to the Advertising Concession Agreement with Clear Channel Outdoor, LLC (Item 5.1)",
        "The agenda grouped the Large Energy Projects Uniform Development Standards (Item 8.1) with a Zoning Code (Title 20) amendment and the creation of City Council Policy 6-39 for the same standards (Item 10.2).",
      ],
    } },
  { city: "mountain-view", stoaCity: "Mountain View", cityName: "Mountain View", schedule: "2nd and 4th Tuesday",   agendaUrl: "https://mountainview.legistar.com/Calendar.aspx", legistar: "mountainview", legistarApi: "mountainview",
    // The upstream feed tags routine advisory committee agendas as City Council.
    preferRecentCouncilAgenda: true, capturedAgenda: mountainViewDec8Agenda },
  { city: "sunnyvale",     stoaCity: "Sunnyvale",     cityName: "Sunnyvale",     schedule: "Tuesdays",                agendaUrl: "https://sunnyvaleca.legistar.com/Calendar.aspx",  legistar: "sunnyvaleca",  legistarApi: "sunnyvaleca",
    verifiedAgendas: [{
      recordId: "docket-city-sunnyvaleca-4531", date: "2026-12-08",
      requiredText: ["Study Session 6:45 PM", "Regular Meeting - 7 PM", "Selection of Vice Mayor", "771 W. Fremont Ave.",
        "$19,000,000", "1171 Sonora Court and 220 Humboldt Court", "Vargas & Lakewood", "$2,000,000", "$2,400,000", "$20.05"],
      summary: "Sunnyvale's December 8 agenda listed a 6:45 PM study session on selecting the next vice mayor and a 7 PM regular session. The council was scheduled to consider appeals of the Planning Commission's approval of a place of assembly on West Fremont Avenue. Other items included funding for two affordable housing sites and a grant for safer routes to two elementary schools.",
      keyTopics: [
        "Two appeals challenged the Planning Commission's approval of a place of assembly at 771 W. Fremont Ave. The proposal included a use permit, a height variance for the steeple, and a parcel map.",
        "The council was asked to award up to $19 million in conditional funding for affordable housing at 1171 Sonora Court and 220 Humboldt Court.",
        "The consent calendar included a $2 million federal grant for safer walking and biking routes to Vargas and Lakewood elementary schools, along with a $2.4 million budget modification.",
        "A proposed pay resolution included an update to reflect the city's $20.05 hourly minimum wage beginning January 1, 2027.",
      ],
    }] },
  { city: "cupertino",     stoaCity: "Cupertino",     cityName: "Cupertino",     schedule: "1st and 3rd Tuesday",   agendaUrl: "https://cupertino.legistar.com/Calendar.aspx",    legistar: "cupertino",    legistarApi: "cupertino",
    // https://www.docketcity.com/ca/cupertino/meeting/527924
    verifiedAgendas: [{
      recordId: "docket-city-cupertino-5313", date: "2026-12-10",
      requiredText: ["December 10, 2026, commencing at 7:00 p.m.", "10350 Torre Avenue, Community Hall",
        "Certification of the Canvass of Returns", "November 3, 2026, General Municipal Election for City Council and Measure L",
        "outgoing Councilmember Sheila Mohan", "outgoing Councilmember Liang Chao", "outgoing Mayor Kitty Moore",
        "Oath of Office of Recently Elected Councilmembers", "Councilmembers elect Mayor", "Councilmembers elect Vice Mayor",
        "Mayor and Vice Mayor Oath of Office"],
      summary: "The agenda for Cupertino's December 10 special meeting listed the November election results, a swearing-in ceremony, and the selection of a mayor and vice mayor. The meeting was scheduled for 7 p.m. at Community Hall, 10350 Torre Avenue.",
      keyTopics: [
        "The council was asked to certify the November 3 election results for City Council and Measure L.",
        "The agenda called for recognizing outgoing councilmembers Sheila Mohan and Liang Chao, along with outgoing Mayor Kitty Moore.",
        "Newly elected councilmembers were scheduled to take the oath of office.",
        "The council was scheduled to elect a mayor and vice mayor. Both were to take the oath of office.",
      ],
    }, {
      // The city posted the amended regular agenda on its own site while Legistar was offline.
      recordId: "docket-city-cupertino-5305", date: "2026-12-15",
      requiredText: ["The Hanover Company", "McClellan Road Bridge Project"],
      sourceUrl: "https://www.cupertino.gov/files/assets/city/v/2/your-city/documents/agendas-and-packets/cc-12-15-26-agenda_amended.pdf",
    }] },
  { city: "santa-clara",   stoaCity: "Santa Clara",   cityName: "Santa Clara",   schedule: "2nd and 4th Tuesday",   agendaUrl: "https://santaclara.legistar.com/Calendar.aspx",   legistar: "santaclara",   legistarApi: "santaclara",
    legistarBodies: ["City Council and Authorities Concurrent"],
    // Final agenda, items 4–11. The 3 p.m. heading includes a public opening,
    // and the city attorney's reporting obligation is conditional.
    // https://www.docketcity.com/ca/santa-clara/meeting/531314
    verifiedAgendas: [{
      recordId: "docket-city-santaclara-5226", date: "2026-12-11",
      requiredText: ["December 11, 2026, at 3:00 pm", "Call to Order in the Council Chambers", "Public Comment",
        "Conference with Real Property Negotiators", "49ers Training Facility", "104-43-052 Parking Lot", "104-43-051 Parking Lot",
        "Levi’s Stadium", "Jovan D. Grogan", "Glen R. Googins", "Forty Niners Stadium LLC, and/or affiliate entities",
        "Lease of Real Property (price, terms of payment and related provisions)", "Convene to Closed Session (Sparacino Conference Room)",
        "IF ANY REQUIRED, TO BE PRESENTED BY THE CITY ATTORNEY IN PERSON IN COUNCIL CHAMBERS AND AT THE REGULAR MEETING ON DECEMBER 15, 2026"],
      summary: "The Santa Clara City Council and Stadium Authority Board scheduled a special meeting for 3 p.m. on December 11 to consider lease terms for Levi's Stadium and nearby properties. The agenda listed public comment in Council Chambers before a closed session in the Sparacino Conference Room.",
      keyTopics: [
        "The proposed lease covered Levi's Stadium, the 49ers' training facility, and two parking lots. The agenda listed the price, payment terms, and related provisions for discussion.",
        "The agenda named City Manager Jovan D. Grogan and City Attorney Glen R. Googins or their designees as negotiators for the city and Stadium Authority. The other parties were Forty Niners Stadium LLC or its affiliates, or both.",
        "The agenda called for the city attorney to present any required report on closed-session actions in Council Chambers at the December 15 regular meeting.",
      ],
    }],
    // The ingested excerpt starts at the Zoom notice and skips the venue
    // above it on the agenda: https://santaclara.legistar.com/View.ashx?M=AADA&ID=1462004&GUID=FBD5E81A-9346-48DB-A993-408148C523D4
    verifiedAgendaSummary: {
      date: "2026-11-23",
      body: "Stevens Creek Corridor Steering Committee",
      sourceUrl: "https://santaclara.legistar.com/MeetingDetail.aspx?GUID=FBD5E81A-9346-48DB-A993-408148C523D4&ID=1462004&Options=info%7C&Search=",
      summary: "The November 23 agenda listed the Council Chambers at San José City Hall (200 E Santa Clara St.) as the meeting location. " +
        "Remote attendees needed to register in advance to join the Zoom webinar. " +
        "The committee oversees a joint transportation study by San José, Santa Clara, Cupertino, Santa Clara County, and VTA.",
    } },
  // Milpitas + Palo Alto digests stall when Stoa lacks full agenda text: recent
  // Milpitas records are CivicClerk stubs ("Meeting record available on...") that
  // fail hasRealContent, and recent Palo Alto records are commission/item-level
  // rather than City Council.
  // Both now have first-party agenda fallbacks when Stoa stalls or mislabels
  // another body's business. Every recovered source still passes attribution.
  // Palo Alto has no legistarApi: webapi.legistar.com/v1/paloalto is not a
  // provisioned client (500 "connection string not set up") even though the
  // public paloalto.legistar.com calendar exists for source links.
  { city: "milpitas",      stoaCity: "Milpitas",      cityName: "Milpitas",      schedule: "1st and 3rd Tuesday",   agendaUrl: "https://www.milpitas.gov/129/Agendas-Minutes",
    civicclerk: { apiHost: "milpitasca.api.civicclerk.com" } },
  // Palo Alto left Legistar — paloalto.legistar.com answers "Invalid parameters!"
  // for every request, so `legistar:` here only produced dead source links and a
  // body check that silently no-opped. PrimeGov is the live system of record.
  // Regular meetings include the second Monday. Use the published calendar for individual dates.
  // https://www.paloalto.gov/Departments/City-Clerk/City-Council/City-Council-Committee-Meetings
  { city: "palo-alto", stoaCity: "Palo Alto", cityName: "Palo Alto", schedule: "the first three Mondays of each month",
    agendaUrl: "https://www.paloalto.gov/Departments/City-Clerk/City-Meeting-Groups/Meeting-Agendas-and-Minutes",
    primegov: "cityofpaloalto.primegov.com", primegovCommitteeId: 9 },
];

// If Stoa's most recent record for a city is older than this many days, we try
// to pull the latest past meeting directly from Legistar.
const STOA_STALENESS_DAYS = 21;

// ── Helpers ──

// ── Fetch Stoa data ──

function verifiedAgendaFor(config, record) {
  return config.verifiedAgendas?.find(({ recordId, date, requiredText }) =>
    recordId === record.id && date === record.date
    && (!requiredText || requiredText.every(text => agendaTextForMeeting(record).includes(text))));
}

async function fetchStoaMeetingsForCity(config) {
  const { stoaCity, councilBody = "City Council" } = config;
  // Try typed query first, then fall back to untyped (some cities lack type tags).
  // Los Gatos uses "Town Council"; everyone else "City Council".
  const typedParam = `&type=${councilBody.replace(/\s+/g, "+")}`;
  for (const typeParam of [typedParam, ""]) {
    const url = `https://www.stoa.works/api/council-meetings?city=${encodeURIComponent(stoaCity)}${typeParam}&limit=10`;
    const res = await fetch(url, {
      headers: { "User-Agent": "SouthBaySignal/1.0 (stanwood.dev; internal data sharing)" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) continue;
    const data = await res.json();
    let records = data.records ?? [];
    // If untyped, filter to likely City/Town Council records by title
    if (!typeParam && records.length > 0) {
      const council = records.filter((r) => {
        const title = (r.title || "").toLowerCase();
        // Los Gatos special meetings may be indexed as City Council with
        // just a resolution title. Require the reviewed packet match.
        return (config.city === "los-gatos" && r.city === stoaCity && verifiedAgendaFor(config, r)) ||
               title.includes("city council") || title.includes("town council") ||
               title.includes("council meeting") ||
               title.includes("please scroll") || title.includes("live translation");
      });
      records = council.length > 0 ? council : records;
    }
    if (records.length > 0) return records;
  }
  return [];
}

async function fetchStoaMeetings(cities) {
  console.log("Fetching from stoa.works/api/council-meetings (per-city)...");
  const allRecords = [];
  for (const config of cities) {
    const records = await fetchStoaMeetingsForCity(config);
    allRecords.push(...records);
  }
  console.log(`  Got ${allRecords.length} records total\n`);
  return allRecords;
}

// ── Legistar past-meeting fallback ──
//
// When Stoa hasn't ingested a city's most recent agenda yet, hit the Legistar
// Web API directly. Returns a record shaped like a Stoa record so the rest of
// the pipeline (hasRealContent, summarize, etc.) treats it the same way.
// Every city whose Stoa records have gone quiet reads from its own portal
// instead. Ordered by preference: Legistar returns structured event items, the
// rest return an agenda document this has to parse. A city with no entry here
// has no fallback — it carries forward and the freshness audit says so.
function pastMeetingFallback(config, onLegistarUnavailable) {
  if (config.legistarApi) {
    return { provider: "Legistar", fetch: (today) => fetchLegistarPastMeeting({
      client: config.legistarApi, bodyNames: config.legistarBodies, today, onUnavailable: onLegistarUnavailable,
    }) };
  }
  if (config.escribe) {
    return { provider: "eScribe", fetch: () => fetchEscribePastMeeting(config.escribe) };
  }
  if (config.civicclerk) {
    return { provider: "CivicClerk", fetch: (today) => fetchCivicClerkPastMeeting({ ...config.civicclerk, today }) };
  }
  if (config.civicengage) {
    return { provider: "CivicEngage", fetch: () => fetchCivicEngagePastMeeting(config.civicengage) };
  }
  if (config.primegov) {
    return { provider: "PrimeGov", fetch: () => fetchPrimeGovPastMeeting({
      domain: config.primegov, committeeId: config.primegovCommitteeId,
    }) };
  }
  return null;
}

// ── Claude summarization ──

// Meta-commentary parentheticals occasionally leak into keyTopics even though
// the prompt forbids them — Sonnet writes "Five-year service agreements
// authorized with vendors (names partially listed)" or "Closed session
// convened (details not public)". The qualifier is the model admitting its
// source data was thin; a resident reading the digest just sees filler in
// parens. Strip the parenthetical (and the leading whitespace) and keep the
// substantive part of the topic.
const META_PARENTHETICAL_PATTERNS = [
  /\s*\([^)]*\b(?:not\s+(?:made\s+)?public|details?\s+(?:not|un)\w*|specifics?\s+(?:not|un)\w*|partially\s+(?:listed|identified|named|disclosed)|name(?:s)?\s+(?:un)?(?:clear|listed|disclosed|given|withheld)|not\s+(?:yet\s+)?(?:specified|given|named|disclosed|listed|included|provided|shared|detailed)|unspecified|tbd|incomplete|omitted)\b[^)]*\)/i,
];

function cleanKeyTopic(topic) {
  let t = String(topic || "");
  // Removing just the caveat would make an unfinished heading sound verified.
  if (/\((?:the )?(?:agenda|source|excerpt)(?: text)? (?:is |was )?(?:cut off|truncated) (?:after|at)\b/i.test(t)) return "";
  for (const re of META_PARENTHETICAL_PATTERNS) {
    t = t.replace(re, "");
  }
  return t.replace(/\s+/g, " ").trim();
}

function cleanKeyTopics(topics) {
  if (!Array.isArray(topics)) return topics;
  return topics
    .map(cleanKeyTopic)
    .filter((t) => t.length > 0);
}

// Sonnet occasionally truncates two-word city names — most often "Mountain View"
// becomes "Mountain" ("the Mountain City Council held a special session…").
// Stephen has caught and hand-fixed this verbatim at least once (commit 15558a1).
// Keyed per-city so we only patch the digest belonging to that city — avoids
// touching incidental "Mountain" mentions in other cities' summaries.
const CITY_NAME_FIXES = {
  "Mountain View": [
    [/\bMountain (?=City|Town|Council)/g, "Mountain View "],
  ],
};

function enforceCityName(cityName, text) {
  if (typeof text !== "string") return text;
  const patterns = CITY_NAME_FIXES[cityName];
  if (!patterns) return text;
  let out = text;
  for (const [re, replacement] of patterns) {
    out = out.replace(re, replacement);
  }
  return out;
}

// bodyLabel is the verified name of the body that actually convened (see
// verifyLegistarBodyOnDate). It must be resolved *before* this call: on
// 2026-08-11 Santa Clara's July 16 Station Area Task Force digest opened "This
// Santa Clara City Council meeting agenda included…" because the relabel ran
// after summarization, so the prompt still said City Council. Pass it in.
async function summarize(config, meeting, bodyLabel) {
  const isYouTubeTranscript = meeting.source === "youtube-transcript";
  // Strip the VTT metadata prefix that appears in YouTube transcript records
  const rawExcerpt = agendaTextForMeeting(meeting).replace(/^Kind:\s*captions\s+Language:\s*\w+\s*/i, "").trim();

  const contentBlock = isYouTubeTranscript
    ? `Meeting transcript (partial — opening segment only): ${rawExcerpt}`
    : `Agenda highlights: ${rawExcerpt}`;

  const transcriptNote = isYouTubeTranscript
    ? `Note: the content above is the opening segment of the meeting transcript. It may only capture roll call and procedural items. Summarize what you can and be honest if the substantive agenda items aren't captured.`
    : "";

  const councilBody = bodyLabel ?? config.councilBody ?? "City Council";
  // Agendas publish days ahead of the meeting, so a digest is often written for
  // a meeting that hasn't happened yet. Without this the model defaults to past
  // tense ("The Council met to approve…"), which reports a scheduled meeting as
  // a completed one — a factual claim about a future event.
  const isUpcoming = meeting.date > ptDateISO();
  const tenseNote = isUpcoming
    ? `IMPORTANT: this meeting has NOT happened yet — it is scheduled for ${meeting.date} and the source is the published agenda. Write in the future tense ("the ${councilBody} will consider…", "is set to review…"). Never write that the ${councilBody} "met", "approved", "voted", "adopted", or "decided" — nothing has been decided yet.`
    : isYouTubeTranscript
      ? `The source is a partial meeting transcript. Describe only discussions or actions explicitly captured in it.`
      : `Describe what the published agenda listed. Attribute session start times to the schedule. Report completed discussions, public comments, or votes only when the source records them.`;
  const prompt = `Summarize this ${config.cityName}, CA ${councilBody} meeting for residents in plain English.

Meeting date: ${meeting.date}
${contentBlock}
Keywords: ${meeting.keywords.join(", ")}
${tenseNote}
${transcriptNote}

Return JSON with:
- "summary": 2-3 sentence plain-English overview of the supplied agenda or transcript (no jargon)
- "keyTopics": array of up to 5 short bullet strings (specific topics, not generic). Return only as many as the source actually supports — one distinct agenda item per bullet. A thin agenda gets 1-2 bullets; never restate the same item in different words to reach a count.

Be concrete. Write for someone who wants to know what's happening in their city.
When an agenda item includes several requests, keep each person, amount, and term attached to the specific request it applies to.
For a property purchase, distinguish the building and its intended use from the name of the project funding it. A budget title alone does not establish the use of the property.
In a closed session with city negotiators, identify the other negotiating party separately. Only say the owner would attend if the agenda says so.
Keep cancellations scoped to the exact body and meeting type. A canceled regular council meeting does not cancel a separately listed special or joint meeting on the same date; never flatten that distinction to "the meeting was canceled."
Do not include meta-commentary about incomplete or truncated source data (e.g. "vendor name incomplete in agenda", "details not publicly shared", "agenda item unclear"). Omit unsupported details. An excerpt that omits the start time or public-comment instructions cannot establish whether those details appear in the full agenda.

Agenda excerpts are often cut off mid-sentence ("...for FY 2026-", "provide direction on the"). Summarize only the part you can actually read; never guess how a truncated sentence ends or invent the missing object. Saratoga's June 3 2026 digest turned the fragment "provide direction on the" into a bullet about "implementing the chosen service level" — nothing in the source said that.

The source is an agenda, not minutes: it lists what is before the body, not the order things happened. Never narrate a sequence of events ("once the Council settled on X, it moved to Y") — the agenda cannot support it. Describe proposed actions as items for consideration, not a list of "notable decisions" already made.
Participation instructions and public-comment slots do not establish that anyone spoke. Never report that comments "were heard" or that the body discussed its attendance procedures based only on those notices.
If you include ways to attend, distinguish the meeting location from remote options and preserve any stated registration requirements for each option.
If you include public-comment deadlines, state what each one governs, such as forwarding comments to the body, publishing them with the agenda, or adding them to the meeting record. Omit timing details if the excerpt does not establish what the deadlines apply to.

Match the source's wording on sensitive framing. If the agenda says "federal civil enforcement," do not narrow it to "immigration enforcement," "tax enforcement," or any specific subtype unless the source explicitly uses that word.

Match the agenda's exact CEQA determination. "Not a Project" and "Exempt" are different findings — an item the agenda marks "Not a Project" is outside CEQA entirely, so never describe it as exempt or as having an exemption.`;

  // Go through the shared client: it disables extended thinking and raises a
  // named error on truncation. This call used to be an inline fetch asking for
  // 512 tokens with thinking left on, which on claude-sonnet-5 means the
  // response is [thinking, text] and the thinking block eats most of the
  // budget. Campbell's source excerpt is a garbled meeting transcript rather
  // than a clean agenda, so it drew the longest reasoning of any city and blew
  // the ceiling on roughly three runs in four (measured 2026-08-27: 9/12
  // truncated at 512, 0/12 at the current settings). The truncated JSON had no
  // closing brace, the regex below found nothing, and the throw was swallowed
  // by carryForward("summarize-failed") — seven weeks of a stale digest.
  return cachedGeneration({
    namespace: "council-digest",
    input: { prompt, model: CLAUDE_SONNET, maxTokens: 1500, contract: "digest-v1" },
    onHit: () => console.log(`[digest-cache] ${config.city}: unchanged verified source/prompt/model; reused result`),
    validate: value => typeof value?.summary === "string" && value.summary.length > 0
      && Array.isArray(value.keyTopics)
      && !hasUnsupportedMeetingAction(value, meeting)
      && !hasUnscopedMeetingCancellation(value, meeting),
    generate: async () => {
      const text = await callClaude(prompt, {
        apiKey: ANTHROPIC_API_KEY,
        maxTokens: 1500,
        label: `digest:${config.city}`,
      });

      // Extract the first JSON object from the response (handles trailing text/preamble)
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error(`No JSON in Claude response: ${text.substring(0, 100)}`);
      return { ...JSON.parse(jsonMatch[0]), generationTimestamp: new Date().toISOString() };
    },
  });
}

// ── Main ──

// Carry forward on partial regen — a city whose source has nothing fresh
// this run (Stoa ingestion gap, Legistar hiccup, Claude summarize error)
// used to just vanish from the output (`digests = {}` starts empty every
// run and there's no fallback merge), silently 404ing /gov/<city> after
// enough consecutive misses. los-altos disappeared this way for 3+ months
// (last real digest 2026-04-13) because Stoa's council-meetings ingestion
// for it currently returns only far-future stub placeholders with no past
// content — see feedback_carry_forward_on_partial_regen memory. D30/D31/D08.
function loadJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return {};
  }
}

async function main() {
  const previousDigests = loadJson(OUT_PATH);
  const { generatedAt: calendarTime, meetings: upcomingMeetings = {}, sourceHealth: calendarHealth = {} } = loadJson(UPCOMING_MEETINGS_PATH) ?? {};
  const args = process.argv.slice(2);
  const targets = args[0]?.match(/^--cities=([a-z,-]+)$/)?.[1].split(",");
  const cities = targets ? CITIES.filter(({ city }) => targets.includes(city)) : CITIES;
  if (args.length && (args.length !== 1 || !targets || targets.length !== cities.length
      || CITIES.some(({ city }) => !targets.includes(city) && !previousDigests[city]))) {
    throw Error("A scoped recovery requires known unique --cities=... and all other published digests");
  }
  const records = await fetchStoaMeetings(cities);
  let stoaArchive;

  // Group by city name (keep most recent City Council meeting per city)
  // PT, not UTC: the nightly run fires ~8pm PT, which is already "tomorrow" in
  // UTC. Using the UTC date let tomorrow's published agenda through the
  // past-meetings-only filter below, and the summary then described a meeting
  // that hadn't happened yet in the past tense (Los Gatos, 2026-08-03).
  const now = new Date();
  const today = ptDateISO(now);
  const currentClock = normalizeMeetingTime(ptClockString(now));
  const PLACEHOLDER_EXCERPTS = [
    "meeting agenda available",
    "search for specific items",
    "no items",
  ];
  // Boilerplate phrases that indicate the excerpt is meeting logistics, not substance
  const BOILERPLATE_PHRASES = [
    "how to observe the meeting",
    "cable channel",
    "live translations in over",
    "wordly.ai",
    "americans with disabilities act",
    "scroll to the end for information about",
    "rules of conduct of the meeting",
    // Remote-participation instructions. Santa Clara's ingested records are
    // nothing but this block (Zoom link, webinar ID, eComment steps), which
    // produced a "digest" that summarized how to join the meeting instead of
    // what was on the agenda.
    "webinar id",
    "ecomment",
    "submit written public comment",
  ];
  // A record whose *title* is the participation notice rather than a meeting
  // name never carries agenda content — the notice is the whole record.
  const LOGISTICS_TITLE = /\bconduct(?:s|ing)\b[^.]*\bmeetings?\b[^.]*\b(?:hybrid|in-person|remotely)\b/i;
  function hasRealContent(r) {
    // Screen the search preview for logistics-only records. Complete agendas
    // can append participation notices to substantive business; applying this
    // preview's boilerplate quota to them would reject valid source meetings.
    const ex = (r.excerpt || "").toLowerCase().trim();
    if (ex.length <= 80) return false;
    if (LOGISTICS_TITLE.test(r.title || "")) return false;
    if (PLACEHOLDER_EXCERPTS.some((p) => ex.includes(p))) return false;
    // If 2+ boilerplate phrases appear, it's meeting logistics not substance
    const boilerplateHits = BOILERPLATE_PHRASES.filter((p) => ex.includes(p)).length;
    if (boilerplateHits >= 2) return false;
    return true;
  }

  // Group by city — prefer most recent meeting with real content
  const byCity = {};
  for (const r of records) {
    if (r.date > today || isTestMeetingLabel(r.title)) continue;
    // Accept "City Council" or "Town Council" — Los Gatos is the only Town in SCC.
    if (r.meetingType !== "City Council" && r.meetingType !== "Town Council") continue;
    // Stoa mislabels some commission/board meetings as "City Council" — skip any
    // record whose title names a non-council body (e.g. Sunnyvale's "5:30 P.M.
    // PERSONNEL BOARD MEETING" came through typed City Council on 2026-06-08).
    const titleLower = (r.title || "").toLowerCase();
    if (/\b(commission|committee|board|authority|task force)\b/.test(titleLower) && !titleLower.includes("council")) continue;
    const existing = byCity[r.city];
    // Prefer records with real content; among those, take most recent
    const rReal = hasRealContent(r);
    if (!existing) {
      if (rReal) { byCity[r.city] = r; }
      continue;
    }
    const exReal = hasRealContent(existing);
    if (rReal && !exReal) { byCity[r.city] = r; continue; }
    if (!rReal && exReal) continue;
    if (r.date > existing.date) byCity[r.city] = r;
  }

  // Don't show meetings older than 9 months — stale data is worse than no data
  const STALE_CUTOFF = new Date();
  STALE_CUTOFF.setMonth(STALE_CUTOFF.getMonth() - 9);
  const staleIso = STALE_CUTOFF.toISOString().split("T")[0];

  const digests = {};
  const confirmedCouncilDates = {};

  // Reuse the previous run's digest for a city that comes up empty this run,
  // as long as it isn't itself past the 9-month floor — don't perpetuate
  // indefinitely-stale carried-forward data. Logs loudly (was a silent
  // `continue` before) so a persistent source gap is debuggable rather than
  // just watching the city quietly 404 a few weeks later.
  function carryForward(config, reason, sourceHealth) {
    const prev = previousDigests[config.city];
    if (!prev) {
      console.warn(`  ⚠️  ${config.cityName}: no source meeting AND no previous digest to carry forward (city=${config.city}, reason=${reason})`);
      return;
    }
    if (prev.meetingDateIso && prev.meetingDateIso < staleIso) {
      console.warn(`  ⚠️  ${config.cityName}: previous digest (${prev.meetingDateIso}) is also >9 months old — not carrying forward (city=${config.city}, reason=${reason})`);
      return;
    }
    // Count consecutive carried-forward runs so a persistent gap is separable
    // from one bad night. A successful run writes a fresh object without the
    // field, which resets the streak.
    const runs = (Number(prev.carriedForwardRuns) || 0) + 1;
    digests[config.city] = {
      ...prev,
      carriedForward: true,
      carryForwardReason: reason,
      carriedForwardRuns: runs,
      ...(sourceHealth ? { sourceHealth } : {}),
    };
    console.warn(`  ↻ ${config.cityName}: carrying forward previous digest (${prev.meetingDateIso}), run ${runs} in a row (city=${config.city}, reason=${reason})`);
  }

  // Cutoff: if Stoa's record is older than this, try Legistar fallback
  const stoaStaleCutoff = new Date(Date.now() - STOA_STALENESS_DAYS * 86_400_000)
    .toISOString().split("T")[0];

  for (const config of cities) {
    let meeting = byCity[config.stoaCity];
    let directLegistarEventId;
    let sourceHealth;
    const markLegistarUnavailable = detail => {
      if (sourceHealth) return;
      sourceHealth = { provider: "Legistar", status: "error", detail };
      console.warn(`  ⚠️  ${config.cityName}: Legistar unavailable (${detail})`);
    };
    const carry = reason => carryForward(config, reason, sourceHealth);

    if (config.escribe && meeting) {
      try {
        meeting = await recoverUnattributedMeetingAgenda(meeting, {
          fetchAgenda: (date) => fetchEscribePastMeeting({ ...config.escribe, today: date }),
        });
      } catch (error) {
        console.warn(`  ⚠️  ${config.cityName}: agenda verification failed: ${error.message}`);
        meeting = null;
      }
      if (!meeting) {
        carry("source-unverified");
        continue;
      }
    }

    const previousDigest = previousDigests[config.city];
    const publishedIso = previousDigest?.meetingDateIso;
    const councilBodies = config.legistarBodies ?? ["City Council"];
    const stoaStale = !meeting || meeting.date < stoaStaleCutoff;
    const sourceRegressed = publishedIso && meeting && meeting.date < publishedIso;
    // The meetings refresh can confirm a newer sitting when Stoa lacks a
    // usable agenda for it. That date can trigger the direct-source fallback.
    const calendar = upcomingMeetings[config.city];
    let archiveAttempt;
    let verifiedArchive;
    const recoverArchivedAgenda = () => archiveAttempt ??= (async () => {
      stoaArchive ??= loadJson(process.env.SBT_STOA_COUNCIL_ARCHIVE
        || join(homedir(), "Projects", "stoa.works", "src", "data", "council-meetings.json"));
      const options = {
        config, today, clock: currentClock, publishedDate: publishedIso, calendar,
        lastStarted: calendarHealth[config.city]?.lastStarted,
        stoaArchive: Array.isArray(stoaArchive) ? stoaArchive : [],
      };
      const captured = recoverCapturedLegistarAgenda(config.capturedAgenda, options);
      try {
        verifiedArchive = await recoverDocketCityDigest({
          ...options, captured, publishedDate: captured?.date ?? publishedIso,
        });
      } catch (error) {
        console.warn(`  ⚠️  ${config.cityName}: archive recovery failed: ${error.message}`);
        verifiedArchive = captured;
      }
      if (verifiedArchive) {
        const source = verifiedArchive === captured ? "a verified agenda capture" : "Docket City";
        console.log(`  ↻ ${config.cityName}: verified ${verifiedArchive.date} agenda from ${source} (${verifiedArchive.archiveUrl})`);
      }
      return verifiedArchive;
    })();
    const calendarHasNewerCouncil = config.legistarApi && meeting
      && calendar?.confirmation?.status === "confirmed"
      && calendar.confirmation.provider === "legistar"
      && calendar.date === calendar.confirmation.observedDate && calendar.closedSession === false
      && councilBodies.includes(calendar.bodyName)
      && calendar.date > meeting.date
      && (calendar.date < today || (calendar.date === today && calendar.startTime && calendar.startTime <= currentClock));
    const denial = config.legistarApi && recentLegistarDenial(calendarHealth[config.city], calendarTime, now);
    if (denial) {
      console.log("  " + config.cityName + ": reusing Legistar denial observed " + denial.observedAt);
      markLegistarUnavailable("HTTP 403");
    }
    const fallbackSource = denial ? null : pastMeetingFallback(config, markLegistarUnavailable);
    if ((stoaStale || sourceRegressed || calendarHasNewerCouncil) && fallbackSource) {
      const stoaDateLabel = meeting ? meeting.date : "none";
      const reason = sourceRegressed ? "regressed" : calendarHasNewerCouncil ? "behind the city calendar" : "stale";
      process.stdout.write(`  ↻ ${config.cityName}: Stoa ${reason} (${stoaDateLabel}), trying ${fallbackSource.provider}...`);
      try {
        const fallback = await fallbackSource.fetch(calendarHasNewerCouncil ? calendar.date : today);
        if (fallback?.latestCouncilDate && fallbackSource.provider === "CivicClerk"
          && isConfirmedMeeting(calendar) && calendar.confirmation.provider === "civicclerk"
          && calendar.closedSession === false && calendar.date > today) {
          confirmedCouncilDates[config.city] = {
            latestCouncilDate: fallback.latestCouncilDate,
            nextCouncilDate: calendar.date,
          };
          console.log("  CivicClerk calendar confirms " + config.cityName + " latest " +
            fallback.latestCouncilDate + ", next " + calendar.date);
        }
        if (fallback && (!meeting || fallback.date > meeting.date)) {
          meeting = fallback;
          directLegistarEventId = fallback.legistarEventId;
          console.log(` ✅ got ${fallback.date}`);
        } else {
          console.log(` — no newer record`);
        }
      } catch (e) {
        if (config.legistarApi) markLegistarUnavailable(e.message);
        console.log(` ⚠️  ${e.message}`);
      }
    }
    if (sourceHealth && (!meeting || meeting.date < staleIso || (publishedIso && meeting.date < publishedIso))) {
      meeting = await recoverArchivedAgenda() ?? meeting;
    }

    if (!meeting) {
      console.warn(`  ⚠️  ${config.cityName}: no recent City Council meeting from any source (city=${config.city}, stoaCity=${config.stoaCity}, legistarApi=${config.legistarApi ?? "none"})`);
      carry("no-source-meeting");
      continue;
    }
    if (meeting.date < staleIso) {
      console.warn(`  ⏭️  ${config.cityName}: most recent record is ${meeting.date} (>9 months old, skipping) (city=${config.city})`);
      carry("source-meeting-too-old");
      continue;
    }

    // Never replace a published digest with an OLDER meeting. Stoa serves a
    // sliding 10-record window, so when newer meetings fall out of it (or come
    // back without excerpts, failing hasRealContent) the "most recent with real
    // content" pick can land months behind what is already live. That regression
    // reads to a visitor as the city having gone quiet, which is worse than
    // holding the last good digest. Hit 2026-08-17: Los Gatos Aug 4 → May 19 and
    // Saratoga May 20 → March 18, neither city having a Legistar fallback.
    if (publishedIso && meeting.date < publishedIso) {
      console.warn(`  ⏮️  ${config.cityName}: source meeting ${meeting.date} predates published ${publishedIso} — holding previous digest (city=${config.city})`);
      carry("source-regressed");
      continue;
    }

    console.log(`  ⏳ ${config.cityName} (${meeting.date})...`);
    try {
      // Resolve the real body name BEFORE summarizing — the prompt names the
      // body, so relabeling afterward leaves the summary describing a City
      // Council meeting that never happened.
      // Use meetingType from Stoa (not hardcoded) so mislabeled records are
      // surfaced rather than masked. Falls back to "City Council" if absent.
      // councilBody (when set) hard-overrides — Los Gatos is officially a Town
      // and its body is the Town Council, but Stoa records sometimes come back
      // labeled "City Council".
      let bodyLabel = config.councilBody ?? meeting.meetingType ?? "City Council";
      // Set when the relabel can cite the retitled body's own agenda, so the
      // digest doesn't source an ARB/commission item to the Council's page.
      let bodySourceUrl = null;
      if (!config.councilBody && (config.legistarApi || config.primegov) && /^city council\b/i.test(bodyLabel)) {
        // Pass the record's own text: when several bodies met that day, the
        // verifier needs it to tell which one this agenda came from.
        const recordText = `${meeting.title || ""} ${agendaTextForMeeting(meeting)}`;
        let actual = null;
        if (meeting === verifiedArchive) {
          actual = { councilMet: true, sourceUrl: meeting.sourceUrl };
        } else if (config.legistarApi && !sourceHealth) {
          actual = await verifyLegistarBodyOnDate(config.legistarApi, meeting.date, recordText, {
            eventId: directLegistarEventId, onUnavailable: markLegistarUnavailable,
          });
        } else if (config.primegov) {
          actual = await verifyPrimeGovBodyOnDate(config.primegov, meeting.date, recordText);
        }
        if (config.legistarApi && (!actual || actual.body || actual.councilMet === false)) {
          const publishedCouncilDate = councilBodies.includes(previousDigest?.body) ? publishedIso : null;
          // When Council takes precedence, compare Council dates independently
          // of committee dates. Still require a recent agenda and guard against
          // replacing a Council digest with an older Council meeting.
          const councilFloor = publishedCouncilDate && publishedCouncilDate > stoaStaleCutoff
            ? publishedCouncilDate : stoaStaleCutoff;
          const recovered = sourceHealth ? null : await recoverLegistarDigestSource({
            client: config.legistarApi,
            bodyNames: config.legistarBodies,
            publishedDate: config.preferRecentCouncilAgenda ? councilFloor : publishedIso,
            newerThan: actual?.body && !config.preferRecentCouncilAgenda ? meeting.date : undefined,
            today,
            onUnavailable: markLegistarUnavailable,
          });
          const archived = !recovered && sourceHealth ? await recoverArchivedAgenda() : null;
          if (recovered) {
            meeting = recovered.meeting;
            actual = recovered.actual;
            bodyLabel = meeting.meetingType;
            console.log(`  ↻ ${config.cityName}: recovered verified ${bodyLabel} agenda (${meeting.date}) from Legistar`);
          } else if (archived) {
            meeting = archived;
            bodyLabel = archived.meetingType;
            actual = { councilMet: true, sourceUrl: archived.sourceUrl };
          } else if (actual?.body && config.preferRecentCouncilAgenda
              && publishedCouncilDate && publishedCouncilDate >= stoaStaleCutoff) {
            carry("council-source-unavailable");
            continue;
          }
        }
        if (config.primegov && (!actual || actual.body || actual.councilMet === false)) {
          const recovered = await recoverPrimeGovDigestSource({
            domain: config.primegov,
            committeeId: config.primegovCommitteeId,
            publishedDate: publishedIso,
            today,
          });
          if (recovered) {
            meeting = recovered.meeting;
            actual = recovered.actual;
            bodyLabel = meeting.meetingType;
            console.log(`  ↻ ${config.cityName}: recovered verified ${bodyLabel} agenda (${meeting.date}) from PrimeGov`);
          }
        }
        if (actual?.councilMet === true) bodySourceUrl = actual.sourceUrl;
        if (actual?.body) {
          console.warn(`  ⚠️  ${config.cityName}: no City Council meeting on ${meeting.date} — relabeling as "${actual.body}" (city=${config.city})`);
          bodyLabel = actual.body;
          bodySourceUrl = actual.sourceUrl;
        } else if (actual && actual.councilMet === false) {
          // The council provably did not sit, but several bodies did and the
          // record's text doesn't say which one this agenda came from. Naming
          // any of them would be a coin flip; keeping "City Council" is a claim
          // the calendar contradicts. Hold the previous digest instead — the
          // one option that asserts nothing false.
          console.warn(`  ⚠️  ${config.cityName}: no City Council meeting on ${meeting.date} and the record's body is ambiguous — holding previous digest (city=${config.city})`);
          carry("body-unresolved");
          continue;
        } else if (!actual) {
          // The verifier could not answer (fetch failed, or the date is absent
          // from the calendar). It is configured for this city precisely because
          // upstream mislabels reach here, so silence is not agreement — falling
          // through would publish an unchecked "City Council" heading on whatever
          // body actually met. Palo Alto's 2026-08-26 Economic Development
          // Committee meeting shipped as "Palo Alto City Council" this way on
          // 2026-09-01, complete with the Council's meets-on cadence and agenda
          // link; the identical PrimeGov call resolved the committee correctly
          // when replayed. Hold the previous digest and let the log say why.
          console.warn(`  ⚠️  ${config.cityName}: could not verify which body met on ${meeting.date} — holding previous digest (city=${config.city})`);
          carry("body-unverified");
          continue;
        }
      }

      const verifiedAgenda = verifiedAgendaFor(config, meeting);
      const parsed = verifiedAgenda?.summary && verifiedAgenda.keyTopics
        ? verifiedAgenda : await summarize(config, meeting, bodyLabel);
      if (hasUnsupportedMeetingAction(parsed, meeting)) {
        throw new Error("Completed discussion or public-comment claim is not supported by the meeting source");
      }
      if (hasUnscopedMeetingCancellation(parsed, meeting)) {
        throw new Error("Cancellation claim must distinguish the regular meeting from the separate special or joint meeting");
      }

      const meetingDateFormatted = new Date(meeting.date + "T12:00:00").toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric",
      });
      const heading = bodyLabel.toLowerCase().startsWith(`${config.cityName.toLowerCase()} `)
        ? bodyLabel : `${config.cityName} ${bodyLabel}`;
      digests[config.city] = {
        city: config.city,
        cityName: config.cityName,
        body: bodyLabel,
        meetingDate: meetingDateFormatted,
        meetingDateIso: meeting.date,
        title: `${heading} — ${meetingDateFormatted}`,
        summary: enforceCityName(config.cityName, verifiedAgenda?.summary ?? parsed.summary ?? ""),
        keyTopics: cleanKeyTopics(verifiedAgenda?.keyTopics ?? parsed.keyTopics ?? meeting.keywords.slice(0, 5))
          .map((t) => enforceCityName(config.cityName, t)),
        // config.schedule describes the *council's* cadence. When the digest is
        // relabeled to a committee or commission above, that cadence doesn't
        // apply — omit it rather than pair the wrong body with the wrong meets-on.
        schedule: /^(?:city|town) council(?:\s+(?:regular|special|joint)\s+meeting)?$/i.test(bodyLabel.trim()) ? config.schedule : null,
        // config.agendaUrl is the *City Council* agenda page, and it is the last
        // resort. When the digest was relabeled to another body above, citing it
        // misattributes the item to a body that never heard it — Palo Alto's
        // Aug 6 2026 ARB wireless item shipped pointing at the Council page — so
        // the relabeled body's own agenda wins. A first-party fallback likewise
        // already knows the exact page it read, and citing the portal's landing
        // page instead makes the reader hunt for the meeting being summarized.
        sourceUrl:
          // Prefer the reviewed municipal agenda to its archived citation.
          (meeting === verifiedArchive ? verifiedAgenda?.sourceUrl : undefined)
          ?? bodySourceUrl
          ?? (meeting.source === "cities-index" ? verifiedAgenda?.sourceUrl : undefined)
          ?? meeting.sourceUrl
          ?? verifiedAgenda?.sourceUrl
          ?? (config.legistar ? legistarMeetingUrl(config.legistar, meeting.date) : config.agendaUrl),
        generatedAt: parsed.generationTimestamp || new Date().toISOString(),
        ...(meeting === verifiedArchive ? { agendaArchiveUrl: meeting.archiveUrl } : {}),
        ...(sourceHealth ? { sourceHealth } : {}),
      };

      console.log(`  ✅ ${config.cityName}: ${meetingDateFormatted}`);
    } catch (err) {
      console.error(`  ❌ ${config.cityName}: summarize failed (city=${config.city}, meetingDate=${meeting.date}, source=${meeting.source ?? "stoa"}): ${err.message}`);
      carry("summarize-failed");
    }

    // Be polite — small delay between Claude calls
    await new Promise((r) => setTimeout(r, 300));
  }

  // Preserve existing file if no digests were generated (e.g. API credits exhausted)
  if (Object.keys(digests).length === 0) {
    console.warn("\n⚠️  No digests generated — preserving existing digests.json");
    await reportFreshness(previousDigests, today, {}, "no digests generated this run");
    return;
  }

  // Include carried-forward cards and cached summaries in the copy pass.
  for (const { city, verifiedAgendaSummary } of cities) {
    const digest = digests[city];
    if (!digest) continue;
    if (verifiedAgendaSummary && digest.meetingDateIso === verifiedAgendaSummary.date && digest.body === verifiedAgendaSummary.body) {
      digest.summary = verifiedAgendaSummary.summary;
      if (verifiedAgendaSummary.keyTopics) digest.keyTopics = verifiedAgendaSummary.keyTopics;
      digest.sourceUrl = verifiedAgendaSummary.sourceUrl;
    }
    const options = { cityId: city, meetingDateIso: digest.meetingDateIso };
    digest.summary = polishCivicCopy(digest.summary, options);
    if (Array.isArray(digest.keyTopics)) {
      digest.keyTopics = digest.keyTopics.map((topic) => polishCivicTopic(topic, options));
    }
  }
  const output = targets ? { ...previousDigests, ...digests } : digests;
  writeFileAtomic(OUT_PATH, JSON.stringify(output, null, 2) + "\n");
  console.log(`\nDone — ${Object.keys(digests).length} digests processed in ${OUT_PATH}`);

  await reportFreshness(output, today, confirmedCouncilDates);
}

// The carry-forward above is deliberately soft, which is why nobody noticed it
// running for seven weeks. Close that loop: say out loud, every run, which
// cities are publishing something a resident would call current — and DM #tasks
// when one isn't. See lib/digest-staleness.mjs for why the published meeting
// date, not the carry-forward streak, is the signal that actually tracks this.
async function reportFreshness(digests, today, confirmedCouncilDates, context = "") {
  const { alerts, ok } = auditDigestFreshness({ cities: CITIES, digests, today, confirmedCouncilDates });
  if (ok) {
    console.log("✅ freshness: no stale or stuck digests across " + CITIES.length + " cities");
    return;
  }

  console.warn(`\n⚠️  freshness: ${alerts.length} of ${CITIES.length} cities need attention`);
  for (const alert of alerts) console.warn(`   ${alert.cityName}: ${alert.detail}`);

  await catSignal({
    key: "digest-staleness",
    title: "Council digests are going stale",
    body:
      (context ? `${context}\n\n` : "") +
      `${alerts.length} of ${CITIES.length} city digests are past the ` +
      `${MAX_DIGEST_AGE_DAYS}-day floor or stuck on a carried-forward card:\n\n` +
      `${formatFreshnessAlert(alerts)}\n\n` +
      "Fix the upstream source (Stoa ingestion or the city's own portal), then " +
      "re-run `npm run generate-digests`.",
  });
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
