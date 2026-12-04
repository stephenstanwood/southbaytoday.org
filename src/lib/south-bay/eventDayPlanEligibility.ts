import { bucketForEvent } from "./buckets";
import { CITY_MAP, cityHasDayPlan } from "./cities";
import { requiresChildToAttend } from "./editorialQuality.mjs";
import { hasOutOfAreaDestination, isVirtualEvent, requiresAdvanceRegistration, requiresAttendanceConfirmation } from "./eventFilters.mjs";
import { isEventPublishable } from "./eventOccurrence.mjs";
import { applyVerifiedEventFacts } from "./eventSourceFacts.mjs";
import type { City } from "./types";

const EXCLUDED_TITLES = [
  /\b(?:practice|rehearsal|board meeting|staff meeting|committee meeting|regular meeting|special meeting|subcommittee|study session|storytime)\b/i,
  /\bcommission\b.*\bmeeting\b/i,
];
const ADULT_PROGRAM = /\b(parents?|caregivers?|adults?\s+only|seniors?|memoir|estate planning|tax\s+(prep|help)|investing|retirement|widow|grief|alzheimer|dementia|book club for adults|esl)\b/i;

interface PlanEvent {
  id?: string | null;
  date?: string | null;
  title?: string | null;
  time?: string | null;
  endTime?: string | null;
  city?: string | null;
  ongoing?: boolean | null;
  kidFriendly?: boolean | null;
  audienceAge?: unknown;
}

export function isDayPlanActivity(event: PlanEvent): boolean {
  return isEventPublishable(event) && !isVirtualEvent(event)
    && !requiresAdvanceRegistration(event) && !requiresAttendanceConfirmation(event)
    && !EXCLUDED_TITLES.some((pattern) => pattern.test(event.title ?? ""));
}

export function dayPlanAudienceExclusion(event: PlanEvent, kids: boolean): string | null {
  if (kids && event.kidFriendly === false) return "event is not kid-friendly";
  if (!kids && requiresChildToAttend(event)) return "requires a baby or young child in adult mode";
  if (kids && ADULT_PROGRAM.test(event.title ?? "")) return "title indicates adult-only programming, ignoring kidFriendly flag";
  if (!kids && event.audienceAge === "kids") return "kids-only event in adult plan";
  if (kids && event.audienceAge === "adult") return "adult-only event in kids plan";
  return null;
}

function eventClockMinutes(time: string | null | undefined): number | null {
  const clock = time?.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!clock) return null;
  const hour = Number(clock[1]);
  const period = clock[3]?.toUpperCase();
  const adjustedHour = period ? hour % 12 + (period === "PM" ? 12 : 0) : hour < 8 ? hour + 12 : hour;
  return adjustedHour * 60 + Number(clock[2]);
}

export function fitsFamilyEvening(time: string, endTime?: string | null): boolean {
  const start = eventClockMinutes(time);
  const end = eventClockMinutes(endTime);
  return (start === null || start <= 18 * 60 + 30) && (end === null || end <= 20 * 60);
}

/** Advertise modes consistent with the planner's listing and audience rules.
 * The requested date's event and meal candidates are checked at selection. */
export function eventDayPlanModes(listing: PlanEvent): { adults: boolean; kids: boolean } | undefined {
  const event: PlanEvent = applyVerifiedEventFacts(listing, { forDayPlan: true });
  const city = event.city as City;
  if (!event.id || !event.date || event.date !== listing.date || !Object.hasOwn(CITY_MAP, city) || !cityHasDayPlan(city)) return;
  if (!isDayPlanActivity(event) || hasOutOfAreaDestination(event)) return;
  const bucket = event.time ? bucketForEvent(event.time, "events") : "afternoon";
  if (!bucket || (!event.time && !event.ongoing)) return;
  const adults = !dayPlanAudienceExclusion(event, false);
  const kids = !dayPlanAudienceExclusion(event, true)
    && (bucket !== "evening" || !event.time || fitsFamilyEvening(event.time, event.endTime));
  return adults || kids ? { adults, kids } : undefined;
}
