const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NBSP = "\u00a0";

/** Inclusive calendar span, with ISO dates compared at midnight UTC. */
export function sessionDays(start, end) {
  return (Date.parse(end) - Date.parse(start)) / DAY_MS + 1;
}

/** A one-week session can be shortened by a holiday. Longer spans like
 * Monday through the following Wednesday don't establish a two-week price. */
export function sessionWeeks(days) {
  const weeks = Math.ceil(days / 7);
  return days >= 7 * weeks - 3 && weeks > 0 ? weeks : null;
}

/**
 * @param {"day" | "week" | "session" | undefined} unit
 * @param {{ start: string, end: string }[]} sessions
 * @returns {"day" | "week" | "session"}
 */
export function sessionPricePer(unit, sessions) {
  if (unit === "day" || unit === "week") return unit;
  const spans = sessions.map(({ start, end }) => sessionDays(start, end));
  if (spans.length && spans.every((days) => days === 1)) return "day";
  if (spans.length && spans.every((days) => sessionWeeks(days) === 1)) return "week";
  return "session";
}

export function formatCampDateRange(start, end) {
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);
  const first = `${MONTHS[startMonth - 1]}${NBSP}${startDay}`;
  if (start === end) return first;
  const last = startYear === endYear && startMonth === endMonth ? endDay : `${MONTHS[endMonth - 1]}${NBSP}${endDay}`;
  return `${first}–${last}`;
}

/** Both the live finder and compact archive use the same date phrasing. */
export function formatCampSessions(sessions, season) {
  if (!sessions?.length) return `${season} dates not posted yet`;
  const [first, end] = sessions[0];
  if (sessions.length === 1) return formatCampDateRange(first, end);
  const last = sessions.reduce((max, [, date]) => date > max ? date : max, end);
  return `${sessions.length} sessions, ${formatCampDateRange(first, last)}`;
}
