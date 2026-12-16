#!/usr/bin/env node
// Used by the existing Mini southbaysignal-data-refresh caller. No new timer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { isConfirmedMeeting, ptDateISO, storedMeetings } from './lib/civic-meetings.mjs';
import {
  fromReviewedCalendar, inCouncilWindow, isCancelledCalendarSlot, retainPublishedMeetings, reviewedCouncilDate,
} from './lib/upcoming-council-calendars.mjs';
import { writeJsonAtomic } from './lib/io.mjs';

export const TASK = 'southbaysignal-data-refresh';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = 'src/data/south-bay/upcoming-meetings.json';
const CITIES = ['san-jose', 'mountain-view', 'sunnyvale', 'cupertino', 'santa-clara',
  'palo-alto', 'saratoga', 'campbell', 'milpitas', 'los-altos', 'los-gatos'];
const STATE = path.join(os.homedir(), '.local/state/sbt-data-refresh');
const HELPER = path.join(os.homedir(), '.claude/scheduled-tasks/lib/repo-lock.sh');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export function validateMeetings(data, { previous, now = Date.now(), maxAgeMs = 2 * 60 * 60_000 } = {}) {
  const age = now - Date.parse(data?.generatedAt);
  if (!Number.isFinite(age) || age < -60_000 || age > maxAgeMs) throw Error('Meetings artifact is not freshly generated');
  if (!data.meetings || !data.sourceHealth) throw Error('Meetings and source health are required');
  const today = ptDateISO(new Date(now));
  for (const city of CITIES) {
    const health = data.sourceHealth[city], meeting = data.meetings[city];
    if (!health?.provider || !['ok', 'no-meeting', 'error'].includes(health.status)) throw Error(`${city}: missing source outcome`);
    const { retainedDates = [], cancellations = [] } = health;
    if (!Array.isArray(retainedDates) || !Array.isArray(cancellations) || cancellations.some(row =>
      !inCouncilWindow(row?.date, today) || (row.scheduledTime != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.scheduledTime)))) {
      throw Error(`${city}: invalid failure metadata`);
    }
    const failed = typeof health.detail === 'string' && health.detail.trim();
    if ((health.status === 'error' || retainedDates.length || cancellations.length || health.lastStarted || health.partialCoverage) && !failed) {
      throw Error(`${city}: failure needs its actual reason`);
    }
    if (health.partialCoverage && (health.status !== 'error' || health.partialCoverage !== true || !meeting)) {
      throw Error(`${city}: partial coverage requires a source error`);
    }
    const hasMeeting = health.status === 'ok' || (health.status === 'error' && (retainedDates.length > 0 || health.partialCoverage === true));
    if (hasMeeting !== Boolean(meeting) || (failed && health.status === 'no-meeting')
      || (retainedDates.length > 0 && health.status !== 'error')) throw Error(`${city}: meeting/source outcome mismatch`);
    const observed = storedMeetings(meeting).filter(row => !retainedDates.includes(row.date));
    // A reused denial alone supplies no new dates. Verify a reviewed slot
    // against the original published snapshot, including at completion.
    if (observed.some(fromReviewedCalendar) || (observed.length && health.legistarDeniedAt && health.provider === 'Legistar')) {
      const reviewed = reviewedCouncilDate(city, previous, health, today, new Date(data.generatedAt));
      if (!health.partialCoverage || !reviewed || !isDeepStrictEqual(meeting, reviewed)) {
        throw Error(`${city}: new date does not match the reviewed council schedule`);
      }
    }
    if (failed) {
      const expected = retainPublishedMeetings(previous?.meetings?.[city], observed, cancellations, today, {
        generatedAt: data.generatedAt, lastStarted: previous?.sourceHealth?.[city]?.lastStarted,
      });
      if (!isDeepStrictEqual(retainedDates, expected.retainedDates)
        || !isDeepStrictEqual(health.lastStarted, expected.lastStarted)
        || !isDeepStrictEqual(meeting ?? null, expected.meeting)
        || observed.some(row => isCancelledCalendarSlot(row, cancellations))) {
        throw Error(`${city}: source failure changed or dropped a confirmed published meeting without a verified update`);
      }
    }
    if (!meeting) continue;
    // The row's following meeting (for the morning after the next one) meets
    // the same bar: confirmed, current, a council session, on a later date.
    const { following } = meeting;
    if (following != null && (typeof following !== 'object' || following.following != null
      || !(following.date > meeting.date))) {
      throw Error(`${city}: the following meeting must be one later meeting`);
    }
    for (const row of storedMeetings(meeting)) {
      if (!isConfirmedMeeting(row) || row.date < today
        || Date.parse(`${row.date}T12:00:00Z`) - now > 61 * 86_400_000
        || !/council/i.test(row.bodyName || '') || !/^https:\/\//.test(row.url || '')) {
        throw Error(`${city}: unconfirmed, expired or invalid council meeting`);
      }
      if (city === 'santa-clara' && row.bodyName !== 'City Council and Authorities Concurrent') {
        throw Error('santa-clara: unexpected council body');
      }
    }
  }
  if (Object.keys(data.meetings).some(city => !CITIES.includes(city))) throw Error('Unknown meeting city');
  return { generatedAt: data.generatedAt, meetings: Object.keys(data.meetings).length,
    unresolved: Object.entries(data.sourceHealth).filter(([, health]) => health.status === 'error') };
}

export async function waitForRefreshLock({ stateDir = STATE, helper = HELPER,
  waitMs = 25 * 60_000, pollMs = 30_000, now = Date.now, sleep = delay,
  runLock = args => execFileSync('/bin/bash', [helper, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(),
  report = console.log } = {}) {
  if (!Number.isFinite(waitMs) || waitMs < 0 || !Number.isFinite(pollMs) || pollMs <= 0) throw Error('Invalid lock wait bounds');
  const pendingFile = path.join(stateDir, 'pending.json');
  const previous = fs.existsSync(pendingFile) ? JSON.parse(fs.readFileSync(pendingFile, 'utf8')) : {};
  const start = now();
  const pending = { task: TASK, requestedAt: previous.requestedAt || new Date(start).toISOString(),
    attemptAt: new Date(start).toISOString(), status: 'waiting' };
  writeJsonAtomic(pendingFile, pending);
  for (;;) {
    const status = runLock(['status', TASK]);
    // Never call acquire on an occupied lock, even an old one. The existing
    // helper's stale-recovery policy is unchanged for its other callers.
    if (status === 'free') {
      let acquired = false;
      try { runLock(['acquire', TASK]); acquired = true; }
      catch (error) { if (error.status !== 1) throw error; } // A fresh owner won the race; wait.
      if (acquired) {
        try { writeJsonAtomic(pendingFile, { ...pending, status: 'acquired', acquiredAt: new Date(now()).toISOString() }); }
        catch (error) { runLock(['release', TASK]); throw error; }
        report(`Refresh acquired the existing repo mutex after ${now() - start}ms`);
        return true;
      }
    } else if (!status.startsWith('held by ')) {
      throw Error(`Unrecognized repo mutex status: ${status}`);
    }
    const remaining = start + waitMs - now();
    if (remaining <= 0) {
      writeJsonAtomic(pendingFile, { ...pending, status: 'deferred', lastLockStatus: status });
      report(`Refresh remains pending: ${status}; the next canonical run retries this request`);
      return false;
    }
    report(`Refresh waiting for the repo mutex: ${status}`);
    await sleep(Math.min(pollMs, remaining));
  }
}

export function completeRefresh({ root = ROOT, stateDir = STATE, helper = HELPER } = {}) {
  const status = execFileSync('/bin/bash', [helper, 'status', TASK], { encoding: 'utf8' }).trim();
  if (!status.startsWith(`held by '${TASK}' `)) throw Error('Keep the refresh mutex through publication verification');
  const bytes = fs.readFileSync(path.join(root, DATA));
  const data = JSON.parse(bytes);
  const pendingFile = path.join(stateDir, 'pending.json');
  const pending = JSON.parse(fs.readFileSync(pendingFile, 'utf8'));
  if (pending.task !== TASK || pending.status !== 'acquired' || !Number.isFinite(Date.parse(pending.acquiredAt))
    || Date.parse(data.generatedAt) < Date.parse(pending.acquiredAt)) {
    throw Error('Meetings must be generated during this acquired refresh, not inherited from an earlier run');
  }
  const git = args => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const head = git(['rev-parse', 'HEAD']);
  const committed = execFileSync('git', ['-C', root, 'show', `HEAD:${DATA}`]);
  const remote = git(['ls-remote', 'origin', 'refs/heads/main']).split(/\s/)[0];
  if (!bytes.equals(committed) || head !== remote) throw Error('Meetings must match the pushed main commit before clearing recovery');
  // Use the parent of the commit that changed the artifact, even when other
  // commits since publication left its bytes alone.
  const [previousCommit] = git(['log', '-1', '--format=%P', 'HEAD', '--', DATA]).split(' ');
  const previous = previousCommit ? readPublishedMeetings(root, previousCommit) : undefined;
  const summary = validateMeetings(data, { previous });
  const receipt = { task: TASK, status: 'published', checkedAt: new Date().toISOString(),
    commit: head, artifactSha256: hash(bytes), ...summary };
  writeJsonAtomic(path.join(stateDir, 'completed.json'), receipt);
  fs.rmSync(pendingFile);
  return receipt;
}

function readPublishedMeetings(root, commit = 'HEAD') {
  return JSON.parse(execFileSync('git', ['-C', root, 'show', commit + ':' + DATA], { encoding: 'utf8' }));
}

async function main(args) {
  if (args[0] === 'wait') {
    if (!await waitForRefreshLock()) process.exitCode = 75;
  } else if (args[0] === 'check') {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, DATA), 'utf8'));
    console.log(JSON.stringify(validateMeetings(data, { previous: readPublishedMeetings(ROOT) })));
  } else if (args[0] === 'complete') {
    console.log(JSON.stringify(completeRefresh()));
  } else throw Error('Use data-refresh-recovery.mjs wait|check|complete');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
