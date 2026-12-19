import { eventToSchema } from "./eventSchema";
import { isCouncilRetreat } from "./nextCouncilMeeting.mjs";

export const CIVIC_EVENT_IMAGE_URL = "https://southbaytoday.org/og/og-gov.jpg";

export interface CivicMeetingSchemaRecord {
  date?: string | null;
  bodyName?: string | null;
  location?: string | null;
  url?: string | null;
}

interface CivicMeetingSchemaOptions {
  cityId: string;
  cityName: string;
  cityWebsite?: string | null;
  meeting?: CivicMeetingSchemaRecord | null;
}

/** Map a source-confirmed civic meeting through the site's shared Event schema.
 * The generic local-government artwork accurately represents every council
 * meeting; no photograph of a different event is implied. */
export function civicMeetingToSchema({
  cityId,
  cityName,
  cityWebsite,
  meeting,
}: CivicMeetingSchemaOptions): Record<string, unknown> | null {
  if (!meeting?.date) return null;

  const council = cityId === "los-gatos" ? "Town Council" : "City Council";
  const bodyName = meeting.bodyName || council;
  const meetingName = /\bmeeting$/i.test(bodyName) || isCouncilRetreat(bodyName) ? bodyName : bodyName + " meeting";
  return eventToSchema({
    title: `${cityName} ${meetingName}`,
    date: meeting.date,
    venue: meeting.location,
    organizerName: `${cityName} ${council}`,
    organizerUrl: cityWebsite,
    cityName,
    url: meeting.url,
    pageUrl: `https://southbaytoday.org/gov/${cityId}`,
    image: CIVIC_EVENT_IMAGE_URL,
    description: `Official meeting information for the ${cityName} ${council}.`,
  });
}
