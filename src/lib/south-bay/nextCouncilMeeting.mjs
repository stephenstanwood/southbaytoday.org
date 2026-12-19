// upcoming-meetings.json is refreshed once each evening. Each city's row is its
// next council meeting, carrying the meeting after it under `following`
// (scripts/generate-upcoming-meetings.mjs). Readers take the first of the two
// dated on or after their Pacific day, so the morning after a meeting a city
// shows its following meeting instead of going blank until the next refresh.

/** Match the clerk’s full title so retreat committees remain separate.
 * @param {string | null | undefined} bodyName
 */
export function isCouncilRetreat(bodyName) {
  return /^city council retreat$/i.test(bodyName ?? "");
}

/**
 * The stored meeting to show on `todayIso` (a Pacific YYYY-MM-DD day), without
 * its nested `following` row, or null when both stored meetings have passed.
 *
 * @template {{ date?: string | null, following?: unknown }} T
 * @param {T | null | undefined} stored
 * @param {string} todayIso
 * @returns {Omit<T, "following"> | null}
 */
export function nextCouncilMeeting(stored, todayIso) {
  for (const candidate of [stored, stored?.following]) {
    if (candidate && typeof candidate === "object" && typeof candidate.date === "string" && candidate.date >= todayIso) {
      const { following: _following, ...meeting } = candidate;
      return meeting;
    }
  }
  return null;
}

/**
 * A source error can affect just one of the two slots. A dated announcement
 * alone cannot verify calendar changes. After rollover
 * distinguish an unavailable calendar from a confirmed empty one.
 * @param {{status: string, partialCoverage?: boolean, retainedDates?: readonly string[]} | null | undefined} health
 * @param {{date?: string | null} | null | undefined} meeting
 */
export function councilCalendarNotice(health, meeting) {
  if (health?.status !== "error") return null;
  if (!meeting) return "We couldn’t confirm the next meeting.";
  return health.partialCoverage || (meeting.date && health.retainedDates?.includes(meeting.date))
    ? "We couldn’t check for changes or cancellations."
    : null;
}
