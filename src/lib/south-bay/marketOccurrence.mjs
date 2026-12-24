const DEFAULT_TIMEOUT_MS = 12_000;

// Urban Village Farmers' Markets posts closures at https://uvfm.org/updates.
// Keep the Food calendar and projected events on the same dated exceptions.
// The 2027 calendar lists Jan 1, 2028 as undecided for Sunnyvale.
export const UVFM_EXCLUDED_DATES = {
  campbell: ["2026-05-17", "2026-10-18", "2027-05-16", "2027-10-17"],
  sunnyvale: ["2026-06-06", "2026-07-04", "2027-06-05", "2027-12-25"],
  santaClara: ["2026-10-03", "2027-12-25", "2028-01-01"],
  willowGlen: ["2027-12-25", "2028-01-01"],
};

// The operator lists Murphy Avenue at Washington.
// https://uvfm.org/sunnyvale-saturday
export const SUNNYVALE_FARMERS_MARKET_LOCATION = {
  venue: "Murphy Avenue at West Washington Avenue",
  address: "W Washington Ave & S Murphy Ave, Sunnyvale",
};

// https://www.cafarmersmkts.com/mountain-view-farmers-market
const HOPE_STREET_LOTS = { venue: "Hope St. Lots (Lots 4 & 8)", address: "190 Hope St, Mountain View, CA 94041" };
export const MOUNTAIN_VIEW_MARKET_RELOCATIONS = {
  "2026-09-20": HOPE_STREET_LOTS,
  "2026-09-27": HOPE_STREET_LOTS,
  "2026-10-04": HOPE_STREET_LOTS,
  "2026-11-08": HOPE_STREET_LOTS,
  "2026-11-29": HOPE_STREET_LOTS,
  "2026-12-13": HOPE_STREET_LOTS,
  // https://www.cafarmersmkts.com/events/market-relocates-jan-3-2027
  "2027-01-03": HOPE_STREET_LOTS,
};

// Los Gatos excludes Easter Sunday throughout the 2025–27 market agreement
// (pp. 2–3). Recheck the holiday rule when the town renews the agreement.
// https://mccmeetingspublic.blob.core.usgovcloudapi.net/losgatos-meet-7bd3497c79fd4a48b4847fdef4a9a6c2/ITEM-Attachment-006-222174299bb249fea22f735b7d5eab96.pdf
// https://www.cafarmersmkts.com/events/lg-closed-2025
// https://www.census.gov/data/software/x13as/genhol/easter-dates.html
export const LOS_GATOS_MARKET_EXCLUDED_DATES = ["2025-04-20", "2026-04-05", "2027-03-28"];

// The operator closes on December 26, 2026 and reopens January 2, 2027.
// https://www.cafarmersmkts.com/events/saratoga-closed-2026
export const SARATOGA_MARKET_EXCLUDED_DATES = ["2026-12-26"];

function decodeHtml(value) {
  return String(value || "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

export function marketPageText(html) {
  return decodeHtml(html)
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function marketPageConfirmsSchedule(html, evidencePatterns) {
  if (!Array.isArray(evidencePatterns) || evidencePatterns.length < 3) return false;
  const text = marketPageText(html);
  if (!text) return false;
  return evidencePatterns.every((pattern) => {
    if (!(pattern instanceof RegExp)) return false;
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

/**
 * Fetch and verify a first-party recurring-market page. This intentionally
 * fails closed: a dead page, generic redirect, or page that no longer states
 * the market name + weekday + hours cannot seed projected occurrences.
 */
export async function verifyMarketScheduleSource(market, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const checkedAt = options.checkedAt || new Date().toISOString();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

  if (!market?.url || typeof fetchImpl !== "function") {
    return { confirmed: false, reason: "missing-source" };
  }
  let sourceUrl;
  try {
    sourceUrl = new URL(market.url);
  } catch {
    return { confirmed: false, reason: "invalid-source-url" };
  }
  if (sourceUrl.protocol !== "https:") {
    return { confirmed: false, reason: "non-https-source" };
  }

  try {
    const response = await fetchImpl(sourceUrl.href, {
      redirect: "follow",
      headers: { "User-Agent": options.userAgent || "southbaytoday.org/data-pipeline" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response?.ok) {
      return { confirmed: false, reason: `http-${response?.status || "error"}` };
    }

    const finalUrl = new URL(response.url || sourceUrl.href);
    if (finalUrl.protocol !== "https:") {
      return { confirmed: false, reason: "non-https-redirect" };
    }
    const html = await response.text();
    if (!marketPageConfirmsSchedule(html, market.evidencePatterns)) {
      return { confirmed: false, reason: "schedule-not-confirmed" };
    }

    return {
      confirmed: true,
      sourceUrl: finalUrl.href,
      checkedAt,
    };
  } catch (error) {
    return { confirmed: false, reason: error?.name === "TimeoutError" ? "timeout" : "fetch-error" };
  }
}

export function marketOccurrenceEvidence(verification, date) {
  if (!verification?.confirmed || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
    return null;
  }
  return {
    kind: "first-party-market-schedule",
    sourceUrl: verification.sourceUrl,
    date,
    checkedAt: verification.checkedAt,
  };
}
