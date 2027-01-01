#!/usr/bin/env node

import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

import { DEFAULT_REPO_ROOT, pushGeneratedDataCheckout } from "../newsletter/scheduled-preflight.mjs";
import { inspectEventRefreshOutput } from "./event-refresh-health.mjs";
import { writeJsonAtomic } from "../lib/io.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";

export const EVENT_OUTPUT = "src/data/south-bay/upcoming-events.json";
const OUTPUT_MAX_AGE_HOURS = 1;
const HOSTED_SNAPSHOT_MAX_AGE_HOURS = 8;

/** Apply the copy desk's reviewed wording to the generated file before audit. */
export function finalizeReviewedEventCopy(repoRoot) {
  const outputPath = join(repoRoot, EVENT_OUTPUT);
  const data = JSON.parse(readFileSync(outputPath, "utf8"));
  let revised = 0;
  for (const [index, event] of data.events.entries()) {
    const reviewed = polishReviewedEventCopy(event);
    if (isDeepStrictEqual(event, reviewed)) continue;
    data.events[index] = reviewed;
    revised++;
  }
  if (revised > 0) writeJsonAtomic(outputPath, data);
  return revised;
}

export function inspectEventPublication(data, options) {
  const health = inspectEventRefreshOutput({ data, maxAgeHours: OUTPUT_MAX_AGE_HOURS, ...options });
  if (!health.ok) return health;

  const unrevised = data.events.find((event) => !isDeepStrictEqual(event, polishReviewedEventCopy(event)));
  return unrevised
    ? { ...health, ok: false, problems: ["reviewed display copy regressed for " + (unrevised.id || unrevised.title)] }
    : health;
}

// The workflow has already committed its generated data. The publisher preserves
// remote commits and their side of a generated conflict, then rechecks health
// before each push.
export function publishEventRefresh({
  repoRoot = DEFAULT_REPO_ROOT,
  log = console.log,
  snapshotMaxAgeHours = HOSTED_SNAPSHOT_MAX_AGE_HOURS,
  requiredSnapshotNames,
  regenerateAfterOverlap,
} = {}) {
  const outputPath = join(repoRoot, EVENT_OUTPUT);
  const originalOutput = regenerateAfterOverlap ? readFileSync(outputPath, "utf8") : null;
  let overlappingHead;

  function inspect(output) {
    return inspectEventPublication(JSON.parse(output), { snapshotMaxAgeHours, requiredSnapshotNames });
  }

  function publish() {
    return pushGeneratedDataCheckout({
      repoRoot,
      log,
      verify({ state, originHead }) {
        const output = readFileSync(outputPath, "utf8");
        const health = inspect(output);
        if (!health.ok) {
          if (state === "merged-remote-with-local-data"
            && originalOutput !== null && output !== originalOutput && inspect(originalOutput).ok) {
            overlappingHead = originHead;
          }
          throw new Error(`event publication blocked: ${health.problems.join("; ")}`);
        }
        log(`[events-publication] healthy: ${health.eventCount} events across ${health.sourceCount} adapters`);
      },
    });
  }

  try {
    return publish();
  } catch (error) {
    if (!overlappingHead) throw error;
    log(`[events-publication] merge replaced healthy output (${error.message}); regenerating once from the merged checkout`);
    regenerateAfterOverlap(overlappingHead);
    return publish();
  }
}

function refreshHostedEvents(repoRoot) {
  function run(command, args, options = {}) {
    execFileSync(command, args, { cwd: repoRoot, stdio: "inherit", ...options });
  }

  function generateAndCommit() {
    run(process.execPath, ["scripts/generate-events.mjs"], {
      env: {
        ...process.env,
        SBT_STRICT_EVENT_REFRESH: "1",
        SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS: String(HOSTED_SNAPSHOT_MAX_AGE_HOURS),
      },
    });
    const revised = finalizeReviewedEventCopy(repoRoot);
    console.log(`[events-publication] retained reviewed copy on ${revised} generated event(s)`);
    run(process.execPath, [
      "scripts/events/verify-refresh-output.mjs",
      "--max-age-hours", String(OUTPUT_MAX_AGE_HOURS),
      "--snapshot-max-age-hours", String(HOSTED_SNAPSHOT_MAX_AGE_HOURS),
    ]);
    run("git", ["add", "--", "src/data/south-bay"]);
    const diff = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: repoRoot, stdio: "inherit" });
    if (diff.error) throw diff.error;
    if (diff.status === 0) return;
    if (diff.status !== 1) throw new Error(`git diff --cached exited ${diff.status}`);
    run("git", ["commit", "-m", "chore: refresh upcoming events"]);
  }

  generateAndCommit();
  return publishEventRefresh({ repoRoot, regenerateAfterOverlap: generateAndCommit });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes("--hosted")) refreshHostedEvents(DEFAULT_REPO_ROOT);
    else publishEventRefresh();
  } catch (error) {
    console.error(`[events-publication] ${error.message}`);
    process.exitCode = 1;
  }
}
