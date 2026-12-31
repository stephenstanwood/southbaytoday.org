import type { RecentlyFunded } from "../../data/south-bay/tech-companies";

export function fundingAmountMillions(amount: string): number | null {
  const match = /\$\s*([\d.]+)\s*([MB])/i.exec(amount);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  return match[2].toUpperCase() === "B" ? value * 1000 : value;
}

function formatFundingTotal(millions: number): string {
  if (millions >= 1000) {
    const billions = millions / 1000;
    return `$${billions.toFixed(billions >= 10 ? 0 : 1)}B`;
  }
  return `$${Math.round(millions)}M`;
}

export function fundingYearSummary(
  rounds: readonly Pick<RecentlyFunded, "date" | "category" | "amount">[],
  todayIso: string,
) {
  const year = todayIso.slice(0, 4);
  const categories = new Map<RecentlyFunded["category"], number>();
  let roundCount = 0;
  let totalMillions: number | null = null;

  for (const round of rounds) {
    if (round.date.slice(0, 4) !== year || round.date > todayIso) continue;
    roundCount++;
    categories.set(round.category, (categories.get(round.category) ?? 0) + 1);
    if (/^up to\s/i.test(round.amount.trim())) continue;
    const amount = fundingAmountMillions(round.amount);
    if (amount !== null) totalMillions = (totalMillions ?? 0) + amount;
  }

  const [leadingCategory] = [...categories].sort(([a, aCount], [b, bCount]) =>
    bCount - aCount || a.localeCompare(b, "en-US"),
  );
  return {
    year,
    roundCount,
    total: totalMillions === null ? null : formatFundingTotal(totalMillions),
    leadingCategory,
  };
}

// Below this many rounds, a year's total and category lead say very little.
const MIN_HEADLINE_ROUNDS = 5;

// The Tech page headline: this year's figures once there are enough of them,
// otherwise last year's full-year figures. Without the fallback both stats
// turn into dashes every January 1. The returned year labels the figures.
export function fundingHeadlineSummary(
  rounds: Parameters<typeof fundingYearSummary>[0],
  todayIso: string,
) {
  const current = fundingYearSummary(rounds, todayIso);
  if (current.roundCount >= MIN_HEADLINE_ROUNDS && current.total !== null) return current;
  const previous = fundingYearSummary(rounds, `${Number(current.year) - 1}-12-31`);
  return previous.roundCount > current.roundCount && previous.total !== null ? previous : current;
}

export function fundingStage(round: string): string {
  const series = /(?:^|\+\s*)Series\s+([A-Z])/i.exec(round);
  if (series) return `Series ${series[1].toUpperCase()}`;
  if (/^Pre-(?:Series )?A$/i.test(round)) return "Pre-Series A";
  if (/^Pre-Seed\b/i.test(round)) return "Pre-seed";
  if (/^Seed\b/i.test(round)) return "Seed";
  if (/^Venture\b/i.test(round)) return "Venture";
  if (/^Strategic\b/i.test(round)) return "Strategic";
  return round;
}
