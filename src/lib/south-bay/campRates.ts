import type { Program } from "./campFinder";
import { formatCents, formatRange, fullDate, monthDay, sessionLength } from "./campFormat";

type Price = NonNullable<Program["price"]>;
type Rate = Price["rates"][number];
type DisplayRate = { label: string; value: string };

const EARLY = /\bearly[- ](?:bird|booking|registration|enrollment|discount)\b/i;
const CARE = /\b(?:with (?:both care|[\w ]*(?:morning care|afternoon care|extended care|aftercare|before care|after care|care)\b)|early drop[- ]off|late pick[- ]?up)\b/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CUTOFF_DATE = /\b(jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\.?\s+(\d{1,2})(?:,?\s+(20\d\d))?/i;

function cutoffFor(label: string, p: Program) {
  if (!EARLY.test(label)) return null;
  const bracket = label.match(/\(([^()]+)\s+cutoff\)/i);
  const deadline = bracket?.[1] ?? label.match(/\b(?:cutoff|until|through|before|ends|by)\s+([^·(]+)/i)?.[1];
  const match = deadline?.match(CUTOFF_DATE);
  if (!match) return null;
  const month = String(MONTHS.indexOf(match[1].toLowerCase().slice(0, 3)) + 1).padStart(2, "0");
  const day = match[2].padStart(2, "0");
  const yr = match[3] ? Number(match[3]) : p.season;
  const iso = [yr, month, day].join("-");
  const start = p.sessions[0]?.start;
  const inferred = !match[3] && start && iso > start ? [yr - 1, month, day].join("-") : iso;
  return { date: inferred, repeatedSuffix: bracket?.[0], before: /\bbefore\s/i.test(label) };
}

function normalizedDate(text: string): string {
  return text.toLowerCase()
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g, "$1")
    .replace(/[\s.,]+/g, " ")
    .replace(/\s*[-–—]\s*/g, "–");
}

export function campRates(p: Program, today: string) {
  const rates = p.price?.rates ?? [];
  const cutoffDates = new Map<string, boolean>();
  const cutoffs = rates.map((rate) => {
    const cutoff = cutoffFor(rate.label, p);
    if (cutoff) cutoffDates.set(cutoff.date, cutoff.before || cutoffDates.get(cutoff.date) === true);
    return cutoff;
  });
  const shared = cutoffDates.size === 1 ? cutoffDates.entries().next().value : undefined;
  const dayLengths = p.sessions.map((s) => sessionLength(s.start, s.end));
  const shortDates = p.sessions.filter((_, i) => /^[234] days$/.test(dayLengths[i]))
    .map((s) => normalizedDate(formatRange(s.start, s.end)));
  const regularWeek = dayLengths.some((length) => /^(?:[5-7] days|1 week)$/.test(length));
  const sections: Record<string, DisplayRate[]> = {
    "Short weeks": [],
    // A single-day camp’s price is its day rate, not a discount or a fee.
    "Day and drop-in rates": [],
    "Extended care rates": [],
    "Discounts, fees and other rates": [],
    "More tuition rates": [],
  };
  const tuition: DisplayRate[] = [];

  rates.forEach((rate: Rate, index) => {
    const cutoff = cutoffs[index];
    const label = shared && cutoff?.repeatedSuffix ? rate.label.replace(cutoff.repeatedSuffix, "").trim() : rate.label;
    const item = { label, value: rate.cents === 0 ? "Free" : formatCents(rate.cents) };
    const text = normalizedDate(label);
    if (rate.kind === "care" || CARE.test(label)) sections["Extended care rates"].push(item);
    else if (regularWeek && shortDates.some((date) => text.includes(date))) sections["Short weeks"].push(item);
    else if (rate.kind === "drop-in") sections["Day and drop-in rates"].push(item);
    else if (rate.kind && (!EARLY.test(label) || rate.kind !== "discount")) sections["Discounts, fees and other rates"].push(item);
    else tuition.push(item);
  });

  // Keep the main table concise on brochures with many tuition variants.
  if (tuition.length > 8) sections["More tuition rates"] = tuition.splice(8);
  const labels = rates.map((r) => r.label).join("\n");
  const sibling = /\b(?:sibling (?:discount|tuition|rate|enrollment)|(?:additional|eligible|qualifying) (?:enrolled )?sibling)\b/i.test(labels);
  const multiWeek = /\bmulti[- ]week(?: or sibling)? discount\b|\b\d+ or more weeks\b/i.test(labels);
  const multiCamp = /\bmulti[- ](?:camp|session)(?: or sibling)? discount\b|\b\d+ or more (?:camp bookings|sessions?)\b/i.test(labels);
  const early = shared && shared[0] >= today ? "Early bird " + (shared[1] ? "before " : "until ") + monthDay(shared[0]) : null;
  const cutoffNote = shared && !early ? "Early-bird deadline was " + fullDate(shared[0]) + "." : null;
  return {
    tuition,
    sections: Object.entries(sections).filter(([, items]) => items.length > 0),
    badges: [early, sibling && "Sibling discount", multiWeek && "Multi-week discount", multiCamp && "Multi-camp discount"].filter(Boolean) as string[],
    cutoffNote,
  };
}
