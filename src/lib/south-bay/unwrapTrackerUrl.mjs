// ---------------------------------------------------------------------------
// unwrapTrackerUrl — resolve email-newsletter tracker URLs to their final
// destination, then strip tracking params (utm_*, mc_*, fbclid, etc.).
//
// Why: city newsletters arrive with link-wrapping like cc.rs6.net (Constant
// Contact), list-manage.com/track/click (Mailchimp), connect.cdm.org/site/R
// (Convio), email.live.stanford.edu/c (dotdigital), wordfly, cmail19. Those
// URLs are tied to a single email blast — they expire, look ugly when shared,
// and offer no preview when previewed in iMessage / Slack. Resolving once at
// ingest gives us durable canonical URLs (eventbrite, ticketmaster, the
// venue's own page).
//
// Cached persistently (url-unwrap-cache.json) so we never re-fetch the same
// tracker. Cache keys are hashes, and unresolved redirects store null.
// The cache is committed, so neither field may store a subscriber token.
// ---------------------------------------------------------------------------

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAbsoluteHttpUrl } from "./httpUrl.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, "..", "..", "..");
const CACHE_PATH = join(REPO_ROOT, "src", "data", "south-bay", "url-unwrap-cache.json");

const USER_AGENT = "Mozilla/5.0 (compatible; SouthBayTodayBot/1.0; +https://southbaytoday.org)";
const FETCH_TIMEOUT_MS = 12_000;
const CONCURRENCY = 3;
const POLITE_DELAY_MS = 200;
const CUSTOMER_IO_TRACKER = /^https?:\/\/e\.customeriomail\.com(?::\d+)?\/e\/c(?:[/?#]|$)/i;

// Hosts/path patterns that wrap a real destination URL inside a redirect.
// Conservative — only match patterns we KNOW are tracker wrappers, not
// every URL with a query string.
const TRACKER_PATTERNS = [
  /\bcc\.rs6\.net\/tn\.jsp/i,                  // Constant Contact
  // Mailchimp — both the legacy /track/click path and the newer
  // us*.list-manage.com/<token>?e=<subscriber>&c2id=<campaign> form. Nothing
  // real is ever hosted on list-manage.com, so match the whole domain: the
  // newer form carries our own subscriber id, which must never be published.
  /\blist-manage\.com\b/i,                      // Mailchimp
  /\/rts\/go2\.aspx\b/i,                        // Adestra / Upland (l.e.<brand>.com)
  /\bconnect\.cdm\.org\/site\/R\b/i,            // Convio / Blackbaud
  /\bsecure2\.convio\.net\/cdm\/site\/R\b/i,   // Children's Discovery Museum's Convio redirect
  /\bemail\.live\.stanford\.edu\/c\//i,         // Stanford dotdigital
  /\bapp\.mail\.gostanford\.com\/e\/er\b/i,     // Stanford Athletics / Oracle Eloqua
  /\bclick\.fanmail\./i,                        // SJ Earthquakes / Marketo
  /\bcmail\d+\.com\/t\//i,                      // Campaign Monitor
  /\be\.wordfly\.com\/click\?/i,                // WordFly
  /\bemail-link\.parentsquare\.com\b/i,         // ParentSquare
  /\bct\.sendgrid\.net\b/i,                     // SendGrid click tracking
  CUSTOMER_IO_TRACKER,                       // Customer.io click tracking
  /\bclick\.icptrack\.com\b/i,                  // iContact
  /\btrk\.klclick\d*\.com\b/i,                  // Klaviyo
  /\bclicks\.aweber\.com\b/i,                   // AWeber
  /\bapp\.dvcomms\.net\/api\/Communication\/Click\b/i, // JAMsj newsletter click wrapper
  /\bbit\.ly\b/i,                               // Bit.ly shorteners
  /\btinyurl\.com\b/i,                          // TinyURL
  /\blinks?-?\d*\.govdelivery\.com\/CL0\//i,    // GovDelivery / Granicus (city newsletters)
  // Levi's Stadium / 49ers marketing sends (Salesforce Marketing Cloud). The
  // whole path is one opaque per-send token — nothing real is hosted on this
  // host, so match the domain the way we do list-manage.com.
  /\bls\.49ers\.com\b/i,                        // Levi's Stadium / 49ers email
  // PatronPoint (library marketing platform) click redirects. The /r/ token
  // base64-decodes to the recipient's own `email` field and a 64-hex
  // `contactHash` — a per-subscriber identifier that must never be published.
  /\bpatronpoint\.com\/r\//i,                   // PatronPoint library newsletters
  // Amazon SES click tracking (awstrack.me). Used by NoveList's LibraryAware
  // sends for the county library newsletters. The destination is URL-encoded
  // directly in the path after /L0/, so we decode rather than fetch.
  /\bawstrack\.me\/L0\//i,                      // Amazon SES click tracking
  // LibraryAware short links carry `SID=<subscriber uuid>` — the recipient's
  // own identifier, which must never be published. Follow the redirect to the
  // library's real event page instead.
  /\blibraryaware\.com\b/i,                      // NoveList LibraryAware
];

// GovDelivery (Granicus) wraps the destination URL-encoded directly in the
// path: links-2.govdelivery.com/CL0/<encoded-destination>/1/<tracking>...
// We can decode it without a network fetch (and the tracker links expire),
// so resolve it by parsing the path rather than following the redirect.
function decodeGovDelivery(url) {
  const m = /\/CL0\/([^/]+)/i.exec(url);
  if (!m) return null;
  try {
    const dest = decodeURIComponent(m[1]);
    if (/^https?:\/\//i.test(dest)) return stripTrackingParams(dest);
  } catch {
    // fall through
  }
  return null;
}

// Amazon SES click tracking uses the same shape as GovDelivery:
// <id>.r.<region>.awstrack.me/L0/<encoded-destination>/1/<tracking>...
// Decode the path segment instead of following the (per-send, expiring) link.
function decodeAwsTrack(url) {
  const m = /\/L0\/([^/]+)/i.exec(url);
  if (!m) return null;
  try {
    const dest = decodeURIComponent(m[1]);
    if (/^https?:\/\//i.test(dest)) return dest;
  } catch {
    // fall through
  }
  return null;
}

// Tracking params to strip from the FINAL resolved URL (still useful to
// keep affiliate tags like `aff=` for Eventbrite — those carry attribution
// the venue cares about and don't degrade UX).
const TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "mc_cid", "mc_eid",
  "dm_i", "dm_t",
  "_hsenc", "_hsmi",
  "fbclid", "gclid", "msclkid", "yclid",
  "_ga", "_gl",
  "ref_src", "ref_url",
  "vero_id", "vero_conv",
  "ck_subscriber_id",
  "trk", "trkcampaign",
  // Oracle Eloqua can carry the recipient identifier onto the organizer URL.
  "elq", "elqtrackid", "elqaid", "elqat", "elqcampaignid", "elqak",
]);

export function isTrackerUrl(url) {
  if (!url || typeof url !== "string") return false;
  return TRACKER_PATTERNS.some((re) => re.test(url.trim()));
}

export function stripTrackingParams(url) {
  try {
    const u = new URL(url);
    let changed = false;
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        u.searchParams.delete(key);
        changed = true;
      }
    }
    if (!changed) return url;
    // If query is now empty, drop the trailing ?
    const result = u.toString();
    return result.endsWith("?") ? result.slice(0, -1) : result;
  } catch {
    return url;
  }
}

// Customer.io stores the destination and per-send metadata in a base64url
// JSON path segment. Read the destination locally without registering a click.
function decodeCustomerIo(url) {
  try {
    const payload = new URL(url).pathname.split("/")[3];
    if (!payload || !/^[A-Za-z0-9_-]+={0,2}$/.test(payload)) return null;
    const destination = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))?.href;
    if (typeof destination !== "string") return null;
    const parsed = new URL(destination);
    return parsed.username || parsed.password ? null : destination;
  } catch {
    return null;
  }
}

/** Keep the organizer destination only when it can be published directly. */
export function publicEventSourceUrl(url) {
  if (typeof url !== "string") return null;
  const destination = CUSTOMER_IO_TRACKER.test(url.trim()) ? decodeCustomerIo(url) : url;
  if (!destination || !normalizeAbsoluteHttpUrl(destination) || isTrackerUrl(destination)) return null;
  return stripTrackingParams(destination.replace(/&amp;/gi, "&"));
}

/** Public copies of archived and retired listings need only their clean links. */
export function publicEventLinks(event) {
  const { urlOriginal, ...published } = event;
  if (published.url) published.url = publicEventSourceUrl(published.url);
  return published;
}

// ---------------------------------------------------------------------------
// Persistent cache
// ---------------------------------------------------------------------------

function trackerCacheKey(url) {
  return createHash("sha256").update(url).digest("hex");
}

export function normalizeTrackerCache(raw) {
  const byHash = {};
  for (const [key, value] of Object.entries(raw?.byHash ?? {})) {
    if (/^[0-9a-f]{64}$/.test(key)) byHash[key] = publicEventSourceUrl(value);
  }
  for (const [url, value] of Object.entries(raw?.byUrl ?? {})) {
    const key = trackerCacheKey(url);
    if (!Object.hasOwn(byHash, key)) byHash[key] = value === url ? null : publicEventSourceUrl(value);
  }
  return { byHash, generatedAt: raw?.generatedAt ?? null };
}

function loadCache() {
  try {
    if (existsSync(CACHE_PATH)) return normalizeTrackerCache(JSON.parse(readFileSync(CACHE_PATH, "utf8")));
  } catch { /* retry resolution with an empty cache */ }
  return normalizeTrackerCache();
}

function saveCache(cache) {
  cache.generatedAt = new Date().toISOString();
  writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + "\n");
}

// ---------------------------------------------------------------------------
// Resolver
// ---------------------------------------------------------------------------

async function resolveOne(url, depth = 0) {
  if (CUSTOMER_IO_TRACKER.test(url.trim())) return publicEventSourceUrl(url);

  // GovDelivery embeds the destination in the path — decode it directly,
  // no fetch needed (and the tracker URL expires after the email blast).
  const govDest = decodeGovDelivery(url);
  if (govDest) return govDest;

  // Amazon SES (awstrack.me) does the same. Its payload is often a second
  // tracker (LibraryAware), so re-resolve once when that happens rather than
  // publishing a URL that still carries a subscriber id.
  const awsDest = decodeAwsTrack(url);
  if (awsDest) {
    if (depth < 2 && isTrackerUrl(awsDest)) {
      const deeper = await resolveOne(awsDest, depth + 1);
      if (deeper) return deeper;
    }
    return stripTrackingParams(awsDest);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    // Use GET (HEAD is rejected by many tracker endpoints with 405).
    // redirect: "follow" is the default — fetch chases up to 20 hops and
    // exposes the final URL via response.url.
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    // Even 4xx/5xx final pages still expose the resolved URL — tracker
    // worked, the destination just blocks bots. Keep the resolved URL.
    if (res.url && res.url !== url) {
      // A wrapper can redirect straight into another wrapper — chase once more
      // so the published URL is never itself a tracker.
      if (depth < 2 && isTrackerUrl(res.url)) {
        const deeper = await resolveOne(res.url, depth + 1);
        if (deeper) return deeper;
      }
      return stripTrackingParams(res.url);
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Resolve a list of URLs with bounded concurrency and a small politeness
// delay. Returns a Map(originalUrl → resolvedUrl). Uses the persistent
// cache; new resolutions are written back to the cache at the end.
export async function unwrapMany(urls, { verbose = false } = {}) {
  const cache = loadCache();
  const result = new Map();
  const todo = [];
  for (const u of urls) {
    if (!u) continue;
    if (result.has(u)) continue;
    if (!isTrackerUrl(u)) {
      // Not a tracker — return as-is (still useful for the caller).
      result.set(u, u);
      continue;
    }
    const key = trackerCacheKey(u);
    if (Object.hasOwn(cache.byHash, key)) {
      result.set(u, cache.byHash[key] ?? u);
      continue;
    }
    todo.push(u);
  }

  if (verbose) {
    console.log(`  🔗 unwrap: ${urls.length} input, ${todo.length} new (cache hit ${urls.length - todo.length})`);
  }

  let resolved = 0;
  let failed = 0;
  const queue = todo.slice();
  async function worker() {
    while (queue.length) {
      const u = queue.shift();
      const finalUrl = publicEventSourceUrl(await resolveOne(u));
      cache.byHash[trackerCacheKey(u)] = finalUrl;
      result.set(u, finalUrl ?? u);
      if (finalUrl) resolved++;
      else failed++;
      await sleep(POLITE_DELAY_MS);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length || 1) }, worker));

  if (todo.length) saveCache(cache);

  if (verbose) {
    console.log(`  🔗 unwrap done: ${resolved} resolved, ${failed} unresolved`);
  }
  return result;
}

// Convenience: resolve a single URL synchronously against the cache, or
// async-resolve and persist if missing. Used when only one event needs it.
export async function unwrapOne(url) {
  const m = await unwrapMany([url]);
  return m.get(url) ?? url;
}
