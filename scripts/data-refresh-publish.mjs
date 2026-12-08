#!/usr/bin/env node
// Publication for the general Mini data refresh, under its existing mutex.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateMeetings } from "./data-refresh-recovery.mjs";
import { MINI_REQUIRED_SNAPSHOT_NAMES, MINI_SNAPSHOT_REFRESH_AFTER_HOURS } from "./events/event-refresh-health.mjs";
import { EVENT_OUTPUT, finalizeReviewedEventCopy, inspectEventPublication } from "./events/publish-refresh.mjs";
import { DEFAULT_REPO_ROOT, pushGeneratedDataCheckout } from "./newsletter/scheduled-preflight.mjs";

const MEETINGS = "src/data/south-bay/upcoming-meetings.json";
const EVENT_FILES = [
  EVENT_OUTPUT,
  "src/data/south-bay/inbound-events.json",
  "src/data/south-bay/events-archive.json",
  "src/data/south-bay/events-retired.json",
  "src/data/south-bay/events-suspected-issues.json",
];
const SCRIPT = fileURLToPath(import.meta.url);
const AUDIT = fileURLToPath(new URL("./audit-events.mjs", import.meta.url));

function git(repoRoot, args) {
  return execFileSync("git", ["-C", repoRoot, ...args], { encoding: "utf8", timeout: 30_000 }).trim();
}

function checkEventOutput(repoRoot) {
  const data = JSON.parse(readFileSync(join(repoRoot, EVENT_OUTPUT), "utf8"));
  const health = inspectEventPublication(data, {
    requiredSnapshotNames: MINI_REQUIRED_SNAPSHOT_NAMES,
    snapshotMaxAgeHours: MINI_SNAPSHOT_REFRESH_AFTER_HOURS,
  });
  if (!health.ok) throw new Error(health.problems.join("; "));
  console.log("[data-refresh] verified reviewed copy and fresh inputs for " + health.eventCount + " events");
}

function auditEvents(repoRoot, { checkOnly = false } = {}) {
  const args = checkOnly ? [AUDIT, "--check-only"] : [AUDIT];
  execFileSync(process.execPath, args, {
    cwd: repoRoot, timeout: 5 * 60_000,
    env: { ...process.env, SBT_EVENTS_REPO_ROOT: repoRoot },
    stdio: checkOnly ? ["ignore", "pipe", "inherit"] : "inherit",
  });
}

export function prepareEventData(repoRoot) {
  const revised = finalizeReviewedEventCopy(repoRoot);
  console.log("[data-refresh] finalized reviewed copy for " + revised + " events");
  checkEventOutput(repoRoot);
  auditEvents(repoRoot);
}

function verifyCandidate(repoRoot, originHead, includeEvents) {
  // The Git preflight proved the checkout is clean. Compare its files against
  // the specific upstream commit it reconciled, including after a rejected push.
  const changed = git(repoRoot, ["diff", "--name-only", originHead, "HEAD", "--", MEETINGS, ...EVENT_FILES])
    .split("\n").filter(Boolean);
  if (includeEvents) {
    checkEventOutput(repoRoot);
    auditEvents(repoRoot, { checkOnly: true });
  } else if (changed.some((path) => EVENT_FILES.includes(path))) {
    throw new Error("event data changed despite a failed or skipped event refresh");
  }
  if (changed.includes(MEETINGS)) {
    const candidate = JSON.parse(readFileSync(join(repoRoot, MEETINGS), "utf8"));
    const previous = JSON.parse(git(repoRoot, ["show", originHead + ":" + MEETINGS]));
    validateMeetings(candidate, { previous });
    console.log("[data-refresh] verified council meetings against the reconciled main");
  }
}

export function publishDataRefresh({
  repoRoot = DEFAULT_REPO_ROOT, includeEvents = true, log = console.log,
} = {}) {
  return pushGeneratedDataCheckout({
    repoRoot,
    log,
    verify({ originHead }) {
      // Start Node again so a merge that updated the source or editorial rules
      // is checked using the files now in the checkout.
      try {
        const output = execFileSync(process.execPath, [SCRIPT, "verify", originHead, includeEvents ? "events" : "without-events"], {
          cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 6 * 60_000,
        }).trim();
        if (output) log(output);
      } catch (error) {
        throw new Error(error.stderr?.trim() || error.message, { cause: error });
      }
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === SCRIPT) {
  const [command, arg, mode] = process.argv.slice(2);
  try {
    if (command === "prepare-events" && !arg) {
      prepareEventData(DEFAULT_REPO_ROOT);
    } else if (command === "publish" && (!arg || arg === "--without-events") && !mode) {
      const result = publishDataRefresh({ includeEvents: !arg });
      console.log(JSON.stringify(result));
    } else if (command === "verify" && /^[0-9a-f]{40}$/.test(arg) && ["events", "without-events"].includes(mode)) {
      verifyCandidate(process.cwd(), arg, mode === "events");
    } else {
      throw new Error("Use data-refresh-publish.mjs prepare-events or publish [--without-events]");
    }
  } catch (error) {
    console.error("[data-refresh] BLOCKED: " + error.message);
    process.exitCode = 1;
  }
}
