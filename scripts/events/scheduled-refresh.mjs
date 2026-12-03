#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import { loadEnvLocal } from "../lib/env.mjs";
import { writeJsonAtomic } from "../lib/io.mjs";
import { catSignal } from "../lib/notify.mjs";
import {
  DEFAULT_REPO_ROOT,
  preflightNewsletterCheckout,
} from "../newsletter/scheduled-preflight.mjs";
import {
  hasRecentSuccessfulRefresh,
  RETRY_SLOT_SUPPRESSION_HOURS,
} from "./refresh-schedule.mjs";
import { acquireRefreshLock, WATCHDOG_LOCK_WAIT_MS } from "./refresh-lock.mjs";
import { MINI_REQUIRED_SNAPSHOT_NAMES } from "./event-refresh-health.mjs";
import { finalizeReviewedEventCopy, publishEventRefresh } from "./publish-refresh.mjs";

const PREFIX = "[events-scheduled]";
const LOCK_TASK = "events-refresh";
const DEFAULT_LOCK_SCRIPT = join(
  homedir(),
  ".claude",
  "scheduled-tasks",
  "lib",
  "repo-lock.sh",
);
const DEFAULT_STATE_PATH = join(
  homedir(),
  "Library",
  "Application Support",
  "SouthBayToday",
  "events-refresh-state.json",
);

function log(message) {
  console.log(`${PREFIX} ${new Date().toISOString()} ${message}`);
}

function run(command, args, {
  cwd,
  env = process.env,
  allowStatuses = [0],
  timeout = 30 * 60_000,
} = {}) {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit", timeout });
  if (result.error) throw new Error(`${command} failed: ${result.error.message}`);
  if (!allowStatuses.includes(result.status)) {
    throw new Error(`${command} ${args.join(" ")} exited ${result.status}${result.signal ? ` (${result.signal})` : ""}`);
  }
  return result;
}

function runGit(repoRoot, args, options = {}) {
  return run("git", ["-C", repoRoot, ...args], options);
}

function readState(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return {}; }
}

function recentlySucceeded(path) {
  return hasRecentSuccessfulRefresh({ lastSuccessAt: readState(path).lastSuccessAt });
}

// The lock's age is evidence of an expired lease, not proof of a crash or of
// who wrote the current edits. Name the prior holder without recommending
// deletion of source code or data that another task may still own.
let stolenLockHolder = null;

function runRepoLock(script, action, { allowBusy = false } = {}) {
  const result = spawnSync(script, [action, LOCK_TASK], { encoding: "utf8" });
  const output = `${result.stdout || ""}${result.stderr || ""}`;
  if (output) process.stdout.write(output);
  const stolen = output.match(/stealing stale lock from '([^']+)'/);
  if (stolen) stolenLockHolder = stolen[1];
  if (result.error) throw new Error(`repo lock ${action} failed: ${result.error.message}`);
  if (allowBusy && result.status === 1) return false;
  if (result.status !== 0) throw new Error(`repo lock ${action} failed with exit ${result.status}`);
  return true;
}

/** Retain the prior lease context without treating edits as disposable. */
function annotateDirtyCheckout(message) {
  if (!stolenLockHolder || !/tracked changes/.test(message)) return message;
  return `${message}\n\n(Prior lock holder '${stolenLockHolder}' exceeded the lock age limit.`
    + " Verify its process and lease ownership, then preserve complete diffs,"
    + " staged and untracked files before recovery. These changes may include"
    + " source code and must not be discarded as generated output.)";
}

function refreshLock(script) {
  runRepoLock(script, "refresh");
}

function runNode(repoRoot, relativePath, lockScript, timeout) {
  log(`running ${relativePath}`);
  run(process.execPath, [join(repoRoot, relativePath)], {
    cwd: repoRoot,
    env: {
      ...process.env,
      SBT_STRICT_EVENT_REFRESH: "1",
      SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS: "2",
    },
    timeout,
  });
  refreshLock(lockScript);
}

function ensureWatchdogAgent(repoRoot) {
  if (process.platform !== "darwin" || process.env.SBT_SKIP_AGENT_ENSURE === "1") return;
  run(
    "/bin/bash",
    [join(repoRoot, "scripts", "events", "install-mini-refresh.sh"), "--watchdog-only"],
    { cwd: repoRoot, timeout: 60_000 },
  );
}

function commitGeneratedData(repoRoot) {
  runGit(repoRoot, ["add", "--", "src/data/south-bay"]);
  const diff = spawnSync("git", ["-C", repoRoot, "diff", "--cached", "--quiet"]);
  if (diff.error) throw new Error(`git diff failed: ${diff.error.message}`);
  if (diff.status === 0) {
    log("no generated-data changes to commit");
    return false;
  }
  if (diff.status !== 1) throw new Error(`git diff --cached exited ${diff.status}`);

  const stamp = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date()).replace(",", "");
  runGit(repoRoot, ["commit", "-m", `chore: refresh event sources ${stamp} PT`]);
  return true;
}

const args = new Set(process.argv.slice(2));
const force = args.has("--force");
const preflightOnly = args.has("--preflight-only");
const waitForLock = args.has("--wait-for-lock");
const repoRoot = process.env.SBT_EVENTS_REPO_ROOT || DEFAULT_REPO_ROOT;
const lockScript = process.env.SBT_REPO_LOCK_SCRIPT || DEFAULT_LOCK_SCRIPT;
const statePath = process.env.SBT_EVENTS_REFRESH_STATE || DEFAULT_STATE_PATH;

loadEnvLocal(join(repoRoot, ".env.local"));

try {
  ensureWatchdogAgent(repoRoot);
} catch (error) {
  console.error(`${PREFIX} ${new Date().toISOString()} BLOCKED: ${error.message}`);
  await catSignal({
    key: "events-refresh-watchdog-install",
    title: "Event refresh watchdog could not be restored",
    body: error.message,
  });
  process.exit(1);
}

if (!force && !preflightOnly && recentlySucceeded(statePath)) {
  log(
    `last successful Mini refresh is under ${RETRY_SLOT_SUPPRESSION_HOURS}h old;`
    + " retry slot is a no-op",
  );
  process.exit(0);
}

let lockHeld = false;
let generated = false;
let primaryError = null;
try {
  if (!existsSync(lockScript)) throw new Error(`required SBT repo lock is missing: ${lockScript}`);
  lockHeld = await acquireRefreshLock({
    tryAcquire: () => runRepoLock(lockScript, "acquire", { allowBusy: true }),
    maxWaitMs: waitForLock ? WATCHDOG_LOCK_WAIT_MS : 0,
    onWait: (ms) => log(`shared repo lock is busy; retrying acquisition in ${ms / 1_000}s`),
  });
  if (!lockHeld) {
    log("shared repo lock is busy; deferring to the next launchd retry slot");
    process.exitCode = 0;
  } else {
    log(`acquired shared repo lock (${LOCK_TASK})`);
    const before = preflightNewsletterCheckout({ repoRoot, log: console.log });
    if (preflightOnly) {
      log(`preflight-only complete at ${before.head.slice(0, 12)}`);
    } else {
      generated = true;
      runNode(repoRoot, "scripts/playwright-scrapers.mjs", lockScript, 40 * 60_000);
      runNode(repoRoot, "scripts/pull-inbound-events.mjs", lockScript, 10 * 60_000);
      runNode(repoRoot, "scripts/events/snapshot-official-sources.mjs", lockScript, 5 * 60_000);
      const generateAndCommit = () => {
        runNode(repoRoot, "scripts/generate-events.mjs", lockScript, 45 * 60_000);
        // Run the review on the actual generated bytes. Source text and cached
        // blurbs can still contain the old wording when the generator writes them.
        const revised = finalizeReviewedEventCopy(repoRoot);
        if (revised > 0) log("retained reviewed copy on " + revised + " generated event(s)");
        // Audit before every commit so a hard virtual/location finding blocks publication.
        runNode(repoRoot, "scripts/audit-events.mjs", lockScript, 5 * 60_000);
        commitGeneratedData(repoRoot);
      };
      generateAndCommit();

      let sourceHead = before.originHead;
      const after = publishEventRefresh({
        repoRoot,
        log: console.log,
        snapshotMaxAgeHours: 2,
        requiredSnapshotNames: MINI_REQUIRED_SNAPSHOT_NAMES,
        regenerateAfterOverlap(originHead) {
          // Use the collected inputs and the merged source and editorial rules.
          // Strict generation revalidates the snapshots before writing the feed.
          generateAndCommit();
          sourceHead = originHead;
        },
      });
      writeJsonAtomic(statePath, {
        lastSuccessAt: new Date().toISOString(),
        head: after.head,
        sourceHead,
      });
      log(`refresh pushed successfully at HEAD=${after.head.slice(0, 12)}`);
    }
  }
} catch (error) {
  primaryError = error;
  const blockedMessage = annotateDirtyCheckout(error.message);
  console.error(`${PREFIX} ${new Date().toISOString()} BLOCKED: ${blockedMessage}`);
  if (generated) {
    // The checkout was proven clean while the lock was held. Roll back only
    // uncommitted generated JSON so a failed run cannot wedge every later job.
    try {
      runGit(repoRoot, ["restore", "--staged", "--worktree", "--", "src/data/south-bay"]);
      log("restored uncommitted generated data after failure");
    } catch (restoreError) {
      console.error(`${PREFIX} rollback failed: ${restoreError.message}`);
    }
  }
  await catSignal({
    key: "events-scheduled-refresh",
    title: "Scheduled event refresh failed",
    body: blockedMessage,
  });
  process.exitCode = 1;
} finally {
  if (lockHeld) {
    try {
      runRepoLock(lockScript, "release");
      log(`released shared repo lock (${LOCK_TASK})`);
    } catch (error) {
      console.error(`${PREFIX} repo lock release failed: ${error.message}`);
      if (!primaryError) process.exitCode = 1;
    }
  }
}
