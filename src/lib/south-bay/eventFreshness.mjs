// ---------------------------------------------------------------------------
// eventFreshness — track when each event was first seen by our scraper.
//
// Stamps every event with `firstSeenAt` so the UI can surface a "JUST ADDED"
// badge for items that appeared in the last few days. Repeat visitors get a
// reason to scan the events tab again instead of assuming "same list as
// yesterday".
//
// Flow:
//   1. Load persistent cache (id → ISO firstSeenAt).
//   2. For each current event:
//        - keep the earliest timestamp for the ID, exhibit run or performance.
//        - missing entry: stamp with NOW (or backdated NOW on cold start).
//   3. Prune entries whose event id no longer appears in the dataset AND
//      whose firstSeenAt is older than 90 days. Keeps the cache from
//      ballooning while preserving history for events that drop out and
//      come back.
//   4. Persist cache, write firstSeenAt onto each event in-place.
//
// Cold-start behavior: if the cache is empty on first run, we backdate every
// event by 7 days so the badge doesn't flood the entire list with "JUST
// ADDED" pills the moment the feature ships.
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { THEATER_BILLING, theaterName, sameSharksOpponent } from "./eventPerformance.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, "..", "..", "..");
const CACHE_PATH = join(REPO_ROOT, "src", "data", "south-bay", "event-first-seen-cache.json");

const PRUNE_AFTER_DAYS = 90;
const COLD_START_BACKDATE_DAYS = 7;

function loadCache() {
  if (!existsSync(CACHE_PATH)) return { byId: {}, generatedAt: null };
  try {
    const parsed = JSON.parse(readFileSync(CACHE_PATH, "utf8"));
    if (!parsed.byId) parsed.byId = {};
    return parsed;
  } catch {
    return { byId: {}, generatedAt: null };
  }
}

function saveCache(cache) {
  cache.generatedAt = new Date().toISOString();
  writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + "\n");
}

// ICA and SJSU can assign a new ID each day an exhibit remains on view.
// Match the entire untimed run. Receptions, timed sessions and later runs
// at the same URL must get their own first sighting.
function ongoingRunKey(event) {
  if (event?.ongoing !== true || event.time || event.endTime || event.timedEntry) return null;
  const { source, url, title, city, venue, startDate, endDate, date } = event;
  if (!source || !url || !title || !city || !venue || !startDate || !endDate
      || !(startDate <= date && date <= endDate && startDate < endDate)) return null;
  return JSON.stringify([source, url, title, city, venue, startDate, endDate]);
}

// Feeds can replace a ticket link or switch presenters, changing the ID.
// A production URL can cover multiple performances, even on the same day.
// Only compare fully identified, in-person listings at the same local time.
function slotKey(event) {
  if (!event || event.ongoing || event.timedEntry || event.virtual) return null;
  const { date, time, city, venue, source, title, url } = event;
  if (!date || !/^\d{1,2}:\d{2} [AP]M$/.test(time) || !city || !venue || !source || !title || !url) return null;
  return JSON.stringify([date, time, city]);
}

const SAN_JOSE_STAGES = new Set([
  "California Theatre", "Center for the Performing Arts", "Montgomery Theater", "San Jose Civic",
]);

function sameListing(a, b) {
  if (a.venue === b.venue) {
    if (a.title === b.title && a.url === b.url) return true;
    // The city calendar and the theatre alternate as the selected source
    // for the same performance. slotKey already matches date, time and city.
    if (a.city === "campbell" && a.venue === "Heritage Theatre" && a.title === b.title
        && ((a.source === "City of Campbell" && b.source === "Heritage Theatre")
          || (a.source === "Heritage Theatre" && b.source === "City of Campbell"))) return true;
    if (a.source === b.source && a.source === "City Newsletter") {
      if (a.title === b.title) return true;
      // Promotions can rename the same Stanford game. Require the game's
      // own ticket link, never a season schedule or a promotions page.
      if (a.venue === "Maples Pavilion" && a.category === "sports" && b.category === "sports"
          && a.url === b.url && /^https:\/\/tickets\.gostanford\.com\/events\/[^/?#]+/.test(a.url)) return true;
    }
  }
  if (a.city !== "san-jose") return false;
  if (sameSharksOpponent(a, b)) return true;
  const venue = theaterName(a.venue);
  if (!SAN_JOSE_STAGES.has(venue) || venue !== theaterName(b.venue)) return false;
  if (a.source === b.source && a.source === "Opera San José") return a.title === b.title;
  const billingA = THEATER_BILLING.get(a.source);
  const billingB = THEATER_BILLING.get(b.source);
  if (!billingA || !billingB) return false;
  return a.title.replace(billingA, "") === b.title.replace(billingB, "");
}

export function stampFirstSeen(events, history = []) {
  const cache = loadCache();
  const stats = updateFirstSeenCache(events, cache, history, new Date());
  saveCache(cache);
  return stats;
}

export function updateFirstSeenCache(events, cache, history, now) {
  const isColdStart = Object.keys(cache.byId).length === 0;
  const nowIso = now.toISOString();
  const coldStartIso = new Date(now.getTime() - COLD_START_BACKDATE_DAYS * 86400_000).toISOString();
  const stampIso = isColdStart ? coldStartIso : nowIso;

  const firstByRun = new Map();
  const bySlot = new Map();
  for (const past of history) {
    const seen = Date.parse(past?.firstSeenAt);
    if (!Number.isFinite(seen) || seen > now.getTime()) continue;
    const key = ongoingRunKey(past);
    if (key && (!firstByRun.has(key) || seen < Date.parse(firstByRun.get(key)))) {
      firstByRun.set(key, past.firstSeenAt);
    }
    const slot = slotKey(past);
    if (slot) {
      if (!bySlot.has(slot)) bySlot.set(slot, []);
      bySlot.get(slot).push(past);
    }
  }

  let stamped = 0;
  let fresh = 0;
  const seenIds = new Set();

  for (const e of events) {
    if (!e.id) continue;
    seenIds.add(e.id);
    const existing = cache.byId[e.id];
    const run = firstByRun.get(ongoingRunKey(e));
    let first = run && (!existing || Date.parse(run) < Date.parse(existing)) ? run : existing;
    for (const past of bySlot.get(slotKey(e)) ?? []) {
      if ((!first || Date.parse(past.firstSeenAt) < Date.parse(first)) && sameListing(e, past)) {
        first = past.firstSeenAt;
      }
    }
    if (!first && !isColdStart) fresh++;
    e.firstSeenAt = first || stampIso;
    cache.byId[e.id] = e.firstSeenAt;
    stamped++;
  }

  // Prune entries for events that have dropped out of the dataset and are
  // also older than the prune horizon — keeps the cache lean without
  // forgetting recently-vanished events that may reappear.
  const pruneCutoff = now.getTime() - PRUNE_AFTER_DAYS * 86400_000;
  let pruned = 0;
  for (const [id, ts] of Object.entries(cache.byId)) {
    if (seenIds.has(id)) continue;
    const tsMs = new Date(ts).getTime();
    if (Number.isFinite(tsMs) && tsMs < pruneCutoff) {
      delete cache.byId[id];
      pruned++;
    }
  }

  return { stamped, fresh, pruned, coldStart: isColdStart };
}
