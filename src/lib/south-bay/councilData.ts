import type { City } from "./types";

export interface DigestData {
  city: string;
  cityName: string;
  body: string;
  meetingDate: string;
  meetingDateIso?: string;
  title: string;
  summary: string;
  keyTopics: string[];
  nextMeeting?: string | null;
  // null when the digest covers a committee/commission rather than the council,
  // whose published cadence wouldn't apply.
  schedule: string | null;
  sourceUrl: string;
  generatedAt?: string;
}

interface AgendaItem {
  title: string;
  sequence: number;
}

export interface CouncilSourceHealth {
  status: string;
  partialCoverage?: boolean;
  retainedDates?: readonly string[];
}

export interface UpcomingCouncilMeeting {
  date: string;
  displayDate: string;
  /** 24-hour local "HH:MM" of the first block readers may attend, or null when
   * the portal posts no start time. */
  startTime?: string | null;
  /** Set when the entry's posted hour was a closed session and `startTime` had
   * to be moved past it (Sunnyvale opens most sittings this way). */
  closedSessionStart?: string | null;
  bodyName: string;
  location: string | null;
  /** Closed/non-televised sitting — nothing a resident can attend or watch. */
  closedSession?: boolean;
  url: string;
  agendaItems?: AgendaItem[];
  /** The meeting after this one. Show the stored row through
   * nextCouncilMeeting(), which rolls forward once this one has passed. */
  following?: UpcomingCouncilMeeting;
}

// Canonical city order in the turnstile when "all" are selected. San José leads
// (largest by population), then a rough north-to-south sweep.
export const COUNCIL_CITIES: readonly City[] = [
  "san-jose",
  "santa-clara",
  "sunnyvale",
  "mountain-view",
  "palo-alto",
  "los-altos",
  "cupertino",
  "campbell",
  "saratoga",
  "los-gatos",
  "milpitas",
];

// Where "View agendas →" sends a resident when there's no specific next-meeting
// URL. Every entry below was fetched and confirmed to load; several used to
// point at hosts that had gone 404, stopped resolving, or frozen into an
// archive while still answering 200. Re-verify before editing.
export const COUNCIL_AGENDA_URLS: Readonly<Partial<Record<City, string>>> = {
  // Campbell moved to eScribe in late 2025; the old Agenda Center is frozen at
  // 2025-10-07 and must not be linked as current.
  "campbell": "https://pub-campbell.escribemeetings.com/",
  "saratoga": "https://www.saratoga.ca.us/AgendaCenter/City-Council-13",
  // Los Altos moved to CivicClerk; losaltosca.gov/AgendaCenter now titles
  // itself "Archived Agenda Center" and stops at 2025-04-22.
  "los-altos": "https://losaltosca.portal.civicclerk.com/",
  // Los Gatos: municodemeetings.com is the only agenda source losgatosca.gov
  // links to. It refuses our automated requests, so we can't verify it the way
  // the others were verified — kept because it's the town's own published link.
  "los-gatos": "https://losgatos-ca.municodemeetings.com/",
  "san-jose": "https://sanjose.legistar.com/Calendar.aspx",
  "mountain-view": "https://mountainview.legistar.com/Calendar.aspx",
  "sunnyvale": "https://sunnyvaleca.legistar.com/Calendar.aspx",
  "cupertino": "https://cupertino.legistar.com/Calendar.aspx",
  "santa-clara": "https://santaclara.legistar.com/Calendar.aspx",
  // ci.milpitas.ca.gov no longer serves; the city is on milpitas.gov.
  "milpitas": "https://www.milpitas.gov/129/Agendas-Minutes",
  // cityofpaloalto.org/Government/City-Clerk/... 404s; this is the page the
  // city's own City Council page links to.
  "palo-alto": "https://www.paloalto.gov/Departments/City-Clerk/City-Meeting-Groups/Meeting-Agendas-and-Minutes",
};

/** The feed provides the venue's local wall-clock time. */
export function formatCouncilTime(value: string | null | undefined): string | null {
  const match = value?.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}
