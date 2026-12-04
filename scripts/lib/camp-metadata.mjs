import { hasExtendedCare } from "../../src/lib/south-bay/campPricing.mjs";

const TERMS = new Set(["summer", "winter-break", "spring-break", "in-service"]);

export function recognizedTerm(value) {
  return TERMS.has(value) ? value : undefined;
}

const IN_SERVICE = /\b(?:in[- ]service|no[- ]school|single[- ]day|mlk|martin luther king)\b/i;
const SPRING = /\b(?:spring|march|april)[- ](?:break|camp|tennis)\b/i;
const WINTER = /\b(?:winter|mid[- ]year[- ]break|december[- ](?:week|break)|christmas|new[- ]year|president(?:s[’']?|[’']s)?[- ](?:day|week)|ski[- ]week|february[- ]break)\b/i;

/** For older records, the actual calendar keeps generic program names in the
 * right season. Explicit provider/source terms take precedence at the caller. */
export function termFromCalendar(name, start, end) {
  if (start) {
    const monthDay = start.slice(5);
    if ((monthDay >= "06-01" && monthDay <= "08-31") ||
        (monthDay >= "05-25" && monthDay <= "05-31" && end.slice(5) >= "06-01")) {
      return "summer";
    }
  }
  if (IN_SERVICE.test(name)) return "in-service";
  if (SPRING.test(name)) return "spring-break";
  if (WINTER.test(name)) return "winter-break";
  if (!start) return "summer";
  if (start === end) return "in-service";
  const month = Number(start.slice(5, 7));
  if (month <= 2 || month === 12) return "winter-break";
  if (month <= 5) return "spring-break";
  return "in-service";
}

const CLOCK = "(?:(?:0?[1-9]|1[0-2])(?::[0-5]\\d)?(?:\\s*[ap]\\.?m\\.?)?|noon)";
const CLOCK_RANGE = new RegExp(`(?<![0-9:/])(${CLOCK})\\s*(?:[-–—]|\\bto\\b)\\s*(${CLOCK})(?![0-9:/])`, "gi");
const FULL_DAY = /\b(?:full[- ]day(?! (?:final|last|saturday|sunday)\b)|whole[- ]day|all[- ]day)\b/i;
const HALF_DAY = /\bhalf[- ]day\b/i;
const NON_HOURS = /\b(?:cancellations?|refund|registrations?|deadline|tuition due|pay by|book by|cancel by|early[- ]bird until)\b/i;

function parseClock(token) {
  if (token.toLowerCase() === "noon") return { minute: 720, meridiem: "p" };
  const parts = /^(\d{1,2})(?::(\d{2}))?\s*([ap])?/i.exec(token);
  const meridiem = parts[3]?.toLowerCase();
  const minute = Number(parts[1]) % 12 * 60 + Number(parts[2] ?? 0) + (meridiem === "p" ? 720 : 0);
  return { minute, meridiem };
}

function formatClock(minute, showMeridiem) {
  if (minute === 720) return "noon";
  const hour = Math.floor(minute / 60) % 12 || 12;
  const remainder = minute % 60;
  return `${hour}${remainder ? `:${String(remainder).padStart(2, "0")}` : ""}${showMeridiem ? (minute < 720 ? " a.m." : " p.m.") : ""}`;
}

/** Read only clock ranges whose a.m./p.m. evidence establishes both ends. */
function postedHours(label) {
  const results = [];
  for (const part of label.split(/\s*·\s*|[.!?]\s+(?=[A-Z][a-z])/g)) {
    for (const match of part.matchAll(CLOCK_RANGE)) {
      // A registration/discount window or a separate care add-on isn't camp hours.
      const prefix = part.slice(0, match.index);
      const before = prefix.split(/[,;]|\b(?:or|and)\b/).at(-1) ?? "";
      const after = part.slice(match.index + match[0].length);
      if (NON_HOURS.test(before) || hasExtendedCare(prefix) || /^\s*care\b/i.test(after)) continue;
      const [, from, to] = match;
      const a = parseClock(from);
      const b = parseClock(to);
      if (!a.meridiem && !b.meridiem) continue;
      let start = a.minute;
      let end = b.minute;
      if (!a.meridiem && b.meridiem === "p" && start + 720 < end) start += 720;
      if (a.meridiem && !b.meridiem && end <= start) end += 720;
      const duration = end - start;
      if (duration <= 0 || duration > 14 * 60) continue;
      results.push({
        text: `${formatClock(start, (start < 720) !== (end < 720))}–${formatClock(end, true)}`,
        duration,
      });
    }
  }
  return results;
}

/** Use explicit provider wording, or compute a duration from posted clock
 * hours. Unspecified options stay absent so the finder can label them unknown. */
export function campSchedule(name, variant, kind, price) {
  const descriptions = [name, variant ?? "", ...(price?.rates ?? []).map((r) => r.label)];
  const extendedCare = descriptions.some(hasExtendedCare);
  if (kind === "overnight") return extendedCare ? { extendedCare: true } : {};
  const hours = [...new Map(descriptions.flatMap(postedHours).map((value) => [value.text, value])).values()];
  const fullDay = descriptions.some((s) => FULL_DAY.test(s)) || hours.some((s) => s.duration >= 360);
  const halfDay = descriptions.some((s) => HALF_DAY.test(s)) || hours.some((s) => s.duration <= 240);
  return {
    ...(hours.length && { hours: hours.map((s) => s.text) }),
    ...(fullDay && { fullDay: true }),
    ...(halfDay && { halfDay: true }),
    ...(extendedCare && { extendedCare: true }),
  };
}
