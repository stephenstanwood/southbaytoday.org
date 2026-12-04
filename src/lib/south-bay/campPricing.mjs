import { sessionDays, sessionPricePer, sessionWeeks } from "./campSchedule.mjs";

const CARE = /\b(?:(?:extended|morning|afternoon|optional|prepaid) (?:\w+ )?care|before[- ]?(?:and after[- ]?)?care|after[- ]?care|(?:before|after)[- ](?:camp|school) care|extended day|early drop[- ]off|late pick[- ]up|care (?:through|until))\b/i;
const WITHOUT_CARE = /\b(?:no|without) (?:(?:before|after|extended|morning|afternoon)[- ]?)?care\b/gi;
const STANDALONE_FEE = /^(?:(?:new student|first[- ]time|one[- ]time|nonrefundable|optional|required|annual|standard|household|family)\s+)*(?:\$\d+(?:\.\d+)?\s+)?(?:(?:application(?: processing)?|registration|enrollment|processing|service|equipment|materials?) fee|deposit)\b/i;
const FEE_BUNDLE = /\b(?:with|including|includes|plus)\b.{0,55}\b(?:(?:application|registration|enrollment) fees?|optional\b.{0,30}\bfees?)\b/i;
const DISCOUNT = /\b(?:siblings?|additional child|multiple weeks|multi[- ](?:camp|week|session)|\d+ or more (?:camps|weeks)|(?:three|five) or more (?:camps|weeks)|two or more (?:camps|participants))\b/i;
const DAILY_RATE = /\bper[- ]day\b|^(?:single|one|1)[- ]day\b|\bsingle (?:morning|afternoon) drop[- ]?in\b|\b1[- ]day drop[- ]?in\b/i;
const WHOLE_DAY_PACKAGE = /\b(?:two|three|four|five|six|seven|[2-7])[- ]days? at \$/i;
const TUITION_WITH_CARE = /\b(?:tuition|(?:regular|full|standard|half)[- ]day|session|program|camp)\b.*\b(?:with|including|included|includes)\b|\bwith (?:optional )?care\b.*\bincluded\b/i;

export function hasExtendedCare(label) {
  return CARE.test(label.replace(WITHOUT_CARE, ""));
}

/** Classify price options that need a qualification beside the camp tuition. */
export function rateKind(label) {
  if (STANDALONE_FEE.test(label) || FEE_BUNDLE.test(label)) return "fee";
  if (/\b(?:sliding[- ]scale|financial[- ]aid|need[- ]based|scholarship)\b/i.test(label)) return "aid";
  if (DISCOUNT.test(label)) return "discount";
  if (hasExtendedCare(label)) return "care";
  if (DAILY_RATE.test(label) && !WHOLE_DAY_PACKAGE.test(label)) return "drop-in";
  if (/\bdrop[- ]?ins?\b/i.test(label) && !/\b(?:weekly|week|tuition)\b/i.test(label)) return "drop-in";
}

const WEEK_NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Week counts that qualify this particular price, such as "Full seven-week program". */
function explicitWeeks(label) {
  if (/\b(?:per[- ]week|weekly)\b/i.test(label)) return 1;
  const m = /^(?:full |session [\w]+, )?(one|two|three|four|five|six|seven|eight|nine|ten|\d+)[- ]weeks?\b/i.exec(label);
  return m ? (WEEK_NUMBER[m[1].toLowerCase()] ?? Number(m[1])) : null;
}

function uniformWeeks(sessions) {
  const weeks = sessions.map(({ start, end }) => sessionWeeks(sessionDays(start, end)));
  return weeks.length && weeks[0] !== null && weeks.every((value) => value === weeks[0]) ? weeks[0] : null;
}

/** Every rate remains on the detail record. The topline compares available
 * tuition choices in one unit; optional fees and discounts stay in their
 * labeled rows. Daily charges stay outside weekly budget comparisons.
 * @param {{ unit: "day" | "week" | "session", rates: { label: string, cents: number, kind?: ReturnType<typeof rateKind> }[] } | null} price
 * @param {{ start: string, end: string }[]} sessions
 * @returns {{ summaryPrice: [number, number, "day" | "week" | "session"] | null, weeklyCents: number | undefined }}
 */
export function summarizePrice(price, sessions) {
  if (!price?.rates.length) return { summaryPrice: null, weeklyCents: undefined };
  const rates = price.rates.map((r) => ({ ...r, kind: r.kind ?? rateKind(r.label) }));
  const base = rates.filter((r) => !r.kind);
  // If the operator only publishes the total with included care or fees,
  // that total still buys the camp. A fee by itself never does.
  const bundled = rates.filter((r) =>
    (r.kind === "care" && TUITION_WITH_CARE.test(r.label)) ||
    (r.kind === "fee" && FEE_BUNDLE.test(r.label) && !STANDALONE_FEE.test(r.label)),
  );
  const daily = rates.filter((r) => r.kind === "drop-in" && DAILY_RATE.test(r.label));
  const tuition = base.length ? base : bundled.length ? bundled : rates.filter((r) => r.kind === "discount");
  if (!tuition.length) {
    if (!daily.length) return { summaryPrice: null, weeklyCents: undefined };
    const cents = daily.map((r) => r.cents);
    const max = Math.max(...cents);
    return { summaryPrice: [Math.min(...cents), max, "day"], weeklyCents: max === 0 ? 0 : undefined };
  }

  const defaultPer = sessionPricePer(price.unit, sessions);
  const statedWeeks = tuition.map((r) => explicitWeeks(r.label));
  const comparedWeeks = uniformWeeks(sessions);
  const per = statedWeeks.some((weeks) => weeks > 1) ? "session" : defaultPer;
  const cents = tuition.map((r) => r.cents);
  const comparable = tuition.flatMap((rate, i) => {
    if (rate.kind === "discount") return [];
    if (rate.cents === 0) return [0];
    if (defaultPer === "day") return [];
    const weeks = statedWeeks[i] ?? (defaultPer === "week" ? 1 : comparedWeeks);
    return weeks > 0 ? [Math.ceil(rate.cents / weeks)] : [];
  });
  return {
    summaryPrice: [Math.min(...cents), Math.max(...cents), per],
    weeklyCents: comparable.length ? Math.min(...comparable) : undefined,
  };
}
