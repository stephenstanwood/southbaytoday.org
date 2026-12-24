const ROUTINE_PERMIT = /\b(re-?roof(?:ing)?|roofing|roof replacement)\b/i;
const SIGN_PERMIT = /\b(?:signs?|signage)\b/i;
const SUBSTANTIVE_PROJECT =
  /\b(?:addition|commercial|demolition|housing|mixed-use|new construction|office|residential|tenant improvement|units?)\b/i;

/** The featured permits are examples. Only the generator sees the entire window. */
export function aduCountForPrompt({ stats, dateRange }) {
  const count = stats?.aduPermits;
  if (!Number.isSafeInteger(count) || count < 0 || !dateRange) {
    return "Omit any ADU total. The selected records are incomplete.";
  }
  return `The city’s permit snapshot lists ${count} ADU ${count === 1 ? "permit" : "permits"} for ${dateRange}. This count covers all ADU work and may include repairs such as reroofing. Never use it as a count of new units or new construction. Include the date range if reporting that total. Never infer a total or a share from the selected records.`;
}

/** Nonpositive or missing valuations are unavailable, not a reported $0. */
export function permitValuationForPrompt(permit) {
  const value = permit?.valuation;
  return Number.isFinite(value) && value > 0
    ? `declared permit valuation $${value.toLocaleString("en-US")}`
    : "permit valuation unavailable";
}

/** No supplied permit valuation establishes a zero-dollar project. */
export function hasUnsupportedZeroPermitValuation(item) {
  const text = `${item?.headline || ""} ${item?.summary || ""}`;
  return /\$\s*0(?:\.0+)?(?!\d|[.,]\d)|\b(?:zero[- ]dollar|zero)\s+(?:declared\s+|permit\s+)*valuation\b|\bvaluation\s+(?:(?:is|of|was)\s+)?zero\b/i.test(text);
}

/** Keep only permits that can support a substantive Around Town item. */
export function isAroundTownPermitCandidate(permit) {
  const description = String(permit?.description || "");

  // San José 2026-151404-CI identifies the reroof only in WORKDESCRIPTION.
  if (ROUTINE_PERMIT.test(description) || ROUTINE_PERMIT.test(permit?.workType ?? "")) return false;
  if (
    permit?.category === "entitlement" &&
    SIGN_PERMIT.test(description) &&
    !SUBSTANTIVE_PROJECT.test(description) &&
    !(permit?.valuation > 500_000) &&
    !(permit?.units > 0)
  ) {
    return false;
  }
  if (permit?.valuation > 500_000) return true;
  if (["residential-new", "commercial-large", "entitlement"].includes(permit?.category)) return true;
  return permit?.units > 0;
}
