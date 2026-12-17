import { readFileSync } from "node:fs";
import { ARTIFACTS } from "./paths.mjs";
import { displayDate, isoDate } from "./dates.mjs";

export const OFFICIAL_SNAPSHOT_SOURCES = Object.freeze({
  fetchLosAltosHistoryEvents: {
    label: "Los Altos History Museum",
    url: "https://www.losaltoshistory.org/events/?ical=1",
  },
  fetchSjJazzEvents: {
    label: "San Jose Jazz",
    url: "https://summerfest.sanjosejazz.org/lineup",
  },
  fetchLosAltosVillageEvents: {
    label: "Los Altos Village Association",
    url: "https://downtownlosaltos.org/wp-json/tribe/events/v1/events",
    preserveOnFailure: true,
  },
  fetchSvlgEvents: {
    label: "SVLG",
    url: "https://svlg.org/events/",
    preserveOnFailure: true,
  },
  fetchMaclaEvents: {
    label: "MACLA",
    url: "https://maclaarte.org/events/feed/",
    preserveOnFailure: true,
  },
});

function validWindow(event) {
  const window = event.snapshotWindow;
  if (event.source !== "MACLA") return window === undefined;
  // A dated, clock-free gallery run has an inclusive final Pacific day.
  if (!window) return event.ongoing === true && event.startDate <= event.date && event.date <= event.endDate
    && /^20\d{2}-\d{2}-\d{2}$/.test(event.endDate);
  const start = Date.parse(window.start);
  return Number.isFinite(start) && (window.exhibitEnd === null || Date.parse(window.exhibitEnd) > start);
}

/** Empty seasons are valid only after the live adapters successfully parse. */
export function inspectOfficialEventSnapshot(data, { now = new Date(), maxAgeHours = 30 } = {}) {
  if (!Number.isFinite(maxAgeHours) || maxAgeHours <= 0) throw new Error("invalid official snapshot maximum age");
  const fail = (reason) => { throw new Error(`official event snapshot: ${reason}`); };
  if (data?.version !== 1) fail("missing or unsupported format");
  let oldestAge = 0;
  const checkStamp = (label, stamp) => {
    const age = (now.getTime() - Date.parse(stamp)) / 3_600_000;
    if (!Number.isFinite(age)) fail(`${label} has no valid timestamp`);
    if (age < -1) fail(`${label} timestamp is in the future`);
    if (age > maxAgeHours) fail(`${label} is stale (${age.toFixed(1)}h; maximum ${maxAgeHours}h)`);
    oldestAge = Math.max(oldestAge, age);
  };
  checkStamp("generatedAt", data.generatedAt);
  let count = 0;
  for (const [id, definition] of Object.entries(OFFICIAL_SNAPSHOT_SOURCES)) {
    const source = data.sources?.[id];
    if (source?.sourceUrl !== definition.url) fail(`${id} has no verified source result`);
    // An explicit failed attempt is an input to optional-source policy. It
    // cannot carry rows or a success timestamp. Missing inputs still block.
    if (definition.preserveOnFailure && source.status === "error"
      && typeof source.error === "string" && source.error.trim()
      && !("events" in source) && !("observedAt" in source)) {
      checkStamp(id, source.attemptedAt);
      continue;
    }
    if (source.status !== "ok" || !Array.isArray(source.events) || "error" in source) {
      fail(`${id} has no verified source result`);
    }
    checkStamp(id, source.observedAt);
    if (source.events.some((event) => !event?.id || !event.title || event.source !== definition.label || !validWindow(event)
      || !/^20\d{2}-\d{2}-\d{2}$/.test(event.date || "") || !/^https:\/\//.test(event.url || ""))) {
      fail(`${id} contains malformed events`);
    }
    count += source.events.length;
  }
  return {
    name: "official-event-sources", status: "ok", count,
    timestamp: new Date(now.getTime() - oldestAge * 3_600_000).toISOString(),
    ageHours: Number(oldestAge.toFixed(2)), reason: null,
  };
}

export function readOfficialEventSnapshot(options = {}) {
  const data = JSON.parse(readFileSync(options.path || ARTIFACTS.officialEventSources, "utf8"));
  const health = inspectOfficialEventSnapshot(data, options);
  return { data, health };
}

export function officialSnapshotEvents(id, options = {}) {
  const { data } = readOfficialEventSnapshot(options);
  return eventsFromObservation(data.sources[id], options.now);
}

// Re-evaluate the Pacific day and the live adapter's show/closing instants at
// publication. A hosted run can cross midnight or start after a performance.
function eventsFromObservation(source, now = new Date()) {
  if (source.status === "error") throw new Error(source.error);
  const today = isoDate(now);
  const events = [];
  for (const { snapshotWindow, ...event } of source.events) {
    if (snapshotWindow && Date.parse(snapshotWindow.start) < now.getTime()) {
      if (!snapshotWindow.exhibitEnd || Date.parse(snapshotWindow.exhibitEnd) < now.getTime()) continue;
      Object.assign(event, { ongoing: true, time: null, endTime: null });
    }
    if (event.source === "MACLA" && event.ongoing && event.date < today && (snapshotWindow || event.endDate >= today)) {
      event.date = today;
      event.displayDate = displayDate(now);
    }
    if (event.date >= today) events.push(event);
  }
  return events;
}

/** Use the same validated input that supplied inputSnapshots, even for non-strict callers. */
export async function settleEventSource({ id, fn }, official) {
  try {
    if (!Object.hasOwn(OFFICIAL_SNAPSHOT_SOURCES, id)) {
      return { status: "fulfilled", value: await fn() };
    }
    const source = official.sources[id];
    const value = eventsFromObservation(source);
    console.log(`  ${OFFICIAL_SNAPSHOT_SOURCES[id].label}: ${value.length} events from Mini observation ${source.observedAt}`);
    return { status: "fulfilled", value, observedAt: source.observedAt };
  } catch (reason) {
    return { status: "rejected", reason };
  }
}
