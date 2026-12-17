#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { eventSourceDefinitions } from "../generate-events.mjs";
import { ARTIFACTS } from "../lib/paths.mjs";
import { writeJsonAtomic } from "../lib/io.mjs";
import { inspectOfficialEventSnapshot, OFFICIAL_SNAPSHOT_SOURCES } from "../lib/official-event-snapshot.mjs";

export async function snapshotOfficialSources({
  outputPath = ARTIFACTS.officialEventSources,
  adapters = Object.fromEntries(eventSourceDefinitions().map(({ id, fn }) => [id, fn])),
} = {}) {
  const sources = {};
  // Keep host requests sequential. Never put retained data in a fresh snapshot.
  for (const [id, definition] of Object.entries(OFFICIAL_SNAPSHOT_SOURCES)) {
    if (typeof adapters[id] !== "function") throw new Error(`Missing official source adapter: ${id}`);
    const sourceUrl = definition.url;
    try {
      const events = await adapters[id]({ live: true, forSnapshot: true });
      sources[id] = { status: "ok", sourceUrl, observedAt: new Date().toISOString(), events };
    } catch (error) {
      if (!definition.preserveOnFailure) throw error;
      sources[id] = { status: "error", sourceUrl, attemptedAt: new Date().toISOString(), error: String(error.message || error) };
    }
  }
  const snapshot = { version: 1, generatedAt: new Date().toISOString(), sources };
  inspectOfficialEventSnapshot(snapshot);
  writeJsonAtomic(outputPath, snapshot);
  console.log(`Verified official source snapshot → ${outputPath}`);
  return snapshot;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  snapshotOfficialSources().catch((error) => { console.error(error); process.exitCode = 1; });
}
