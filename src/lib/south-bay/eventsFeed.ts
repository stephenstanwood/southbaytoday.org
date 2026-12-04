// Shared builder for the events-feed endpoints. Both routes render on demand
// (see the prerender note in each route file); the on-disk JSON stays full
// for plan-day + other server consumers.
//
// Served-copy trims: past events (with a 1-day grace so paging back doesn't
// hit an empty day) and the server-only `audienceAge` field. Archive entries
// still dated today are included in the all-day calendar count. The optional
// windowDays cap is how the "near" feed stays small — clients that only show
// the next week or two shouldn't pay for December's events on first paint.
import upcomingData from "../../data/south-bay/upcoming-events.json";
import { eventDayPlanModes } from "./eventDayPlanEligibility";
import { isDatedEvent } from "./eventPagePool";
import { eventPermalink, publishedEventListings } from "./eventPermalinks";
import { addDaysIso } from "./timeHelpers";
import { todayPT } from "./useTodayPT";

const { generatedAt } = upcomingData as { generatedAt?: string };

export function buildEventsPayload(windowDays?: number, todayPt = todayPT()) {
  const cutoff = addDaysIso(todayPt, -1);
  const horizon = windowDays === undefined ? null : addDaysIso(todayPt, windowDays);

  const events = publishedEventListings(todayPt).events
    .filter((e) => {
      if (!e.date || e.date < cutoff || (horizon && e.date > horizon)) return false;
      return isDatedEvent(e) || e.date >= todayPt;
    })
    .map((e) => {
      const { audienceAge: _audienceAge, ...trimmed } = e;
      return {
        ...trimmed,
        eventPageUrl: eventPermalink(e, todayPt),
        dayPlanModes: e.date && e.date >= todayPt ? eventDayPlanModes(e) : undefined,
      };
    });

  return {
    generatedAt,
    eventCount: events.length,
    ...(windowDays !== undefined && horizon ? { window: { days: windowDays, through: horizon } } : {}),
    events,
  };
}

export const FEED_CACHE_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400",
};
