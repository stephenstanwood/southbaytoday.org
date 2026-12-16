import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { waitForRefreshLock, validateMeetings, completeRefresh, TASK } from './data-refresh-recovery.mjs';
import { confirmMeeting, ptDateISO, recentLegistarDenial } from './lib/civic-meetings.mjs';
import { cityMeetingOutcome, fetchLegistarCitySchedule, LEGISTAR_CITIES, withCouncilArchiveCheck } from './generate-upcoming-meetings.mjs';
import { reviewedCouncilDate } from './lib/upcoming-council-calendars.mjs';
import { councilCalendarNotice, nextCouncilMeeting } from '../src/lib/south-bay/nextCouncilMeeting.mjs';

function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sbt-refresh-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function data(now = Date.now()) {
  const cities = ['san-jose', 'mountain-view', 'sunnyvale', 'cupertino', 'santa-clara',
    'palo-alto', 'saratoga', 'campbell', 'milpitas', 'los-altos', 'los-gatos'];
  const date = ptDateISO(new Date(now));
  return { generatedAt: new Date(now).toISOString(),
    meetings: { 'san-jose': confirmMeeting({ date, bodyName: 'City Council',
      url: 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8107' },
    { provider: 'legistar', sourceUrl: 'https://webapi.legistar.com/v1/sanjose/Events' }) },
    sourceHealth: Object.fromEntries(cities.map(city => [city, { provider: 'fixture',
      status: city === 'san-jose' ? 'ok' : 'no-meeting' }])) };
}

test('a busy canonical caller waits, then acquires after the real owner releases', async t => {
  const stateDir = temporary(t), calls = [];
  let clock = Date.now(), polls = 0;
  const result = await waitForRefreshLock({ stateDir, waitMs: 3000, pollMs: 1000,
    now: () => clock, sleep: async ms => { clock += ms; }, report: () => {},
    runLock: args => { calls.push(args[0]);
      return args[0] === 'status' ? (++polls < 3 ? "held by 'sbs-fact-check' age 3m (stale at 45m)" : 'free') : 'acquired'; } });
  assert.equal(result, true);
  assert.deepEqual(calls, ['status', 'status', 'status', 'acquire']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, 'pending.json'))).status, 'acquired');
});

test('an occupied old lock is never acquired or released; a later run consumes the pending request', async t => {
  const stateDir = temporary(t), calls = [];
  const initial = await waitForRefreshLock({ stateDir, waitMs: 0, report: () => {},
    runLock: args => { calls.push(args[0]); return "held by 'real-long-running-owner' age 90m (stale at 45m)"; } });
  assert.equal(initial, false);
  assert.deepEqual(calls, ['status']);
  const before = JSON.parse(fs.readFileSync(path.join(stateDir, 'pending.json')));
  assert.equal(before.status, 'deferred');
  assert.equal(await waitForRefreshLock({ stateDir, report: () => {}, runLock: args => args[0] === 'status' ? 'free' : 'acquired' }), true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, 'pending.json'))).requestedAt, before.requestedAt);
});

test('a new owner winning acquisition is retried without a release', async t => {
  const stateDir = temporary(t), calls = [];
  let clock = 1000, acquisitions = 0;
  assert.equal(await waitForRefreshLock({ stateDir, now: () => clock, waitMs: 1000,
    pollMs: 100, sleep: async ms => { clock += ms; }, report: () => {},
    runLock: args => { calls.push(args[0]);
      if (args[0] === 'status') return 'free';
      if (++acquisitions === 1) throw Object.assign(Error('busy'), { status: 1 });
      return 'acquired'; } }), true);
  assert.deepEqual(calls, ['status', 'acquire', 'status', 'acquire']);
});

test('unknown lock state fails closed and keeps recovery pending', async t => {
  const stateDir = temporary(t), calls = [];
  await assert.rejects(waitForRefreshLock({ stateDir, report: () => {},
    runLock: args => { calls.push(args[0]); return 'unavailable'; } }), /Unrecognized/);
  assert.deepEqual(calls, ['status']);
  assert.ok(fs.existsSync(path.join(stateDir, 'pending.json')));
});

test('publication rejects stale, past, unconfirmed and missing-provider data while preserving explicit errors', () => {
  const now = Date.now();
  assert.equal(validateMeetings(data(now), { now }).meetings, 1);
  const stale = data(now - 4 * 86_400_000);
  assert.throws(() => validateMeetings(stale, { now }), /freshly generated/);
  const past = data(now); past.meetings['san-jose'].date = '2020-01-01';
  assert.throws(() => validateMeetings(past, { now }), /expired/);
  const unconfirmed = data(now); delete unconfirmed.meetings['san-jose'].confirmation;
  assert.throws(() => validateMeetings(unconfirmed, { now }), /unconfirmed/);
  const missing = data(now); delete missing.sourceHealth['los-gatos'];
  assert.throws(() => validateMeetings(missing, { now }), /missing source/);
  const failed = data(now); failed.sourceHealth['los-gatos'] = { provider: 'MuniCode', status: 'error', detail: 'HTTP 403' };
  assert.deepEqual(validateMeetings(failed, { now }).unresolved, [['los-gatos', failed.sourceHealth['los-gatos']]]);
  failed.sourceHealth['san-jose'].status = 'error'; failed.sourceHealth['san-jose'].detail = 'HTTP 500';
  assert.throws(() => validateMeetings(failed, { now }), /outcome mismatch/);
});

test('publication rejects losing or silently changing a confirmed date during provider failure', () => {
  const now = Date.parse('2026-12-08T04:30:00Z');
  const previous = data(now);
  const city = 'san-jose';
  const date = '2026-12-08';
  const row = previous.meetings[city];
  const upcoming = { ...row, date, startTime: '13:30', confirmation: { ...row.confirmation, observedDate: date } };
  previous.meetings[city] = upcoming;
  const failed = data(now);
  delete failed.meetings[city];
  const health = { provider: 'Legistar', status: 'error', detail: 'HTTP 403' };
  failed.sourceHealth[city] = health;
  assert.throws(() => validateMeetings(failed, { now, previous }), /source failure changed or dropped/);

  const retained = { ...failed, meetings: { [city]: upcoming },
    sourceHealth: { ...failed.sourceHealth, [city]: { ...health, retainedDates: [date] } } };
  assert.equal(validateMeetings(retained, { now, previous }).meetings, 1);
  retained.meetings[city] = { ...upcoming, startTime: '15:00' };
  assert.throws(() => validateMeetings(retained, { now, previous }), /source failure changed or dropped/);

  failed.sourceHealth[city] = { ...health, cancellations: [{ date, scheduledTime: '13:30' }] };
  assert.equal(validateMeetings(failed, { now, previous }).meetings, 0);
  failed.sourceHealth[city] = { provider: 'Legistar', status: 'no-meeting' };
  assert.equal(validateMeetings(failed, { now, previous }).meetings, 0);
});

test('a move or withdrawal across dates needs the same council record during partial coverage', () => {
  const now = Date.parse('2026-12-14T16:00:00Z');
  const previous = data(now), current = data(now), city = 'san-jose';
  const url = previous.meetings[city].url;
  current.sourceHealth[city] = { provider: 'Legistar', status: 'ok', detail: 'Legistar calendar: HTTP 403' };
  const moved = current.meetings[city] = confirmMeeting({
    date: '2026-12-17', startTime: '14:00', bodyName: 'City Council', url: url + '&GID=317',
  }, { provider: 'legistar', sourceUrl: url });
  const check = () => validateMeetings(current, { now, previous });
  assert.equal(check().meetings, 1);
  moved.url = url.replace('LEGID', 'ID');
  assert.throws(check, /changed or dropped/);
  delete current.meetings[city];
  current.sourceHealth[city].status = 'error';
  const cancellation = { date: '2026-12-17', scheduledTime: '14:00', url };
  current.sourceHealth[city].cancellations = [cancellation];
  assert.equal(check().meetings, 0);
  cancellation.url = url.replace('sanjose', 'mountainview');
  assert.throws(check, /changed or dropped/);
});

test('partial calendar coverage preserves the exact prior public start as the digest floor', () => {
  const now = Date.parse('2026-12-12T04:10:00Z');
  const previous = data(now), current = data(now);
  const city = 'santa-clara';
  const url = 'https://santaclara.legistar.com/Calendar.aspx';
  const slot = (date, startTime) => confirmMeeting({ date, startTime, closedSession: false,
    bodyName: 'City Council and Authorities Concurrent', url }, { provider: 'City calendar', sourceUrl: url });
  const prior = previous.meetings[city] = slot('2026-12-11', '15:00');
  const health = current.sourceHealth[city] = {
    provider: 'Legistar', status: 'error', detail: 'HTTP 403', partialCoverage: true, lastStarted: prior,
  };
  current.meetings[city] = slot('2026-12-15', '19:00');
  assert.deepEqual(validateMeetings(current, { now, previous }).unresolved, [[city, health]]);
  health.status = 'ok';
  assert.throws(() => validateMeetings(current, { now, previous }), /partial coverage/);
  health.status = 'error';
  health.lastStarted = { ...prior, startTime: '12:00' };
  assert.throws(() => validateMeetings(current, { now, previous }), /source failure changed/);
  delete health.lastStarted;
  assert.throws(() => validateMeetings(current, { now, previous }), /source failure changed/);
});

test('reviewed dates cover only the two attested councils, preserving the live failures and their original clock', async t => {
  const baseline = '2026-12-16T04:10:45.686Z', now = new Date('2026-12-16T05:00:00Z');
  const today = ptDateISO(now);
  const previous = data(Date.parse(baseline)), current = data(now);
  previous.meetings = {};
  current.meetings = {};
  t.mock.method(globalThis, 'fetch', async url => {
    assert.match(url, /^https:\/\/www\.docketcity\.com\//);
    return url.endsWith('/robots.txt') ? new Response('User-agent: *\nAllow: /\n')
      : Response.json({ results: [{ body_name: 'City Council', date: '2026-12-15' }] });
  });
  for (const city of ['san-jose', 'mountain-view', 'santa-clara']) {
    const config = LEGISTAR_CITIES.find(entry => entry.city === city);
    const url = `https://${config.site}.legistar.com/Calendar.aspx`;
    const detail = 'Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403: ' + url;
    const lastStarted = confirmMeeting({ date: today, startTime: '13:30', closedSession: false, bodyName: config.body, url },
      { provider: 'public calendar', sourceUrl: url });
    const health = previous.sourceHealth[city] = { status: 'error', provider: 'Legistar', detail, lastStarted };
    const denial = recentLegistarDenial(health, baseline, now);
    const schedule = await fetchLegistarCitySchedule(config, today, denial);
    const reviewed = reviewedCouncilDate(city, previous, schedule, today, now);
    if (city === 'santa-clara') {
      assert.equal(reviewed, null);
    } else {
      assert.equal(reviewed.date, '2027-01-12');
      assert.equal(reviewed.startTime, null);
      assert.equal(reviewed.location, null);
      assert.equal(reviewed.following, undefined);
      assert.equal(new URL(reviewed.url).searchParams.get('From'), '1/12/2027');
      assert.equal(new URL(reviewed.confirmation.sourceUrl).hostname,
        city === 'san-jose' ? 'legistar.granicus.com' : 'content.govdelivery.com');
      for (const other of [{}, { ...schedule, meeting: reviewed }, { ...schedule, cancellations: [{ date: reviewed.date }] }]) {
        assert.equal(reviewedCouncilDate(city, previous, other, today, now), null);
      }
      assert.equal(reviewedCouncilDate(city, previous, schedule, today, new Date('2026-12-16T16:10:46Z')), null);
    }
    const outcome = cityMeetingOutcome('Legistar', { ...schedule, meeting: reviewed, partialCoverage: !!reviewed },
      null, today, { generatedAt: current.generatedAt, lastStarted });
    const checked = await withCouncilArchiveCheck(config, outcome, today);
    assert.equal(checked.health.status, 'error');
    assert.equal(checked.health.legistarDeniedAt, baseline);
    assert.ok(checked.health.detail.startsWith(detail + ' | Docket City (archive only):'));
    assert.deepEqual(checked.health.lastStarted, lastStarted);
    current.sourceHealth[city] = checked.health;
    if (!reviewed) continue;
    assert.match(checked.health.detail, /2027-01-12 no matching council listing/);
    assert.match(councilCalendarNotice(checked.health, checked.meeting), /changes or cancellations/);
    current.meetings[city] = checked.meeting;
    const retained = cityMeetingOutcome('Legistar', schedule, reviewed, today);
    assert.deepEqual(retained.health.retainedDates, [reviewed.date]);
    const withdrawal = { detail: 'calendar unavailable', cancellations: [{ date: reviewed.date, scheduledTime: '18:30' }] };
    assert.equal(cityMeetingOutcome('Legistar', withdrawal, reviewed, today).meeting, null);
    assert.equal(cityMeetingOutcome('Legistar', { meeting: null }, reviewed, today).meeting, null);
    assert.equal(cityMeetingOutcome('Legistar', schedule, reviewed, '2027-01-13').meeting, null);
  }
  const result = validateMeetings(current, { now, previous });
  assert.equal(result.meetings, 2);
  assert.equal(result.unresolved.length, 3);
  const later = { ...previous, generatedAt: new Date(+now - 1000).toISOString() };
  assert.throws(() => validateMeetings(current, { now, previous: later }), /reviewed council schedule/);
  current.meetings['mountain-view'].startTime = '18:30';
  assert.throws(() => validateMeetings(current, { now, previous }), /reviewed council schedule/);
});

test('the last retained meeting expires into a visible source failure, preserving its start for digests', () => {
  const now = Date.parse('2026-12-16T04:00:00Z'); // Dec 15, 8 p.m. Pacific
  const previous = data(now - 86_400_000), candidate = data(now);
  candidate.meetings = {};
  const detail = 'Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403';
  for (const [city, startTime] of [['san-jose', '13:30'], ['mountain-view', '18:30'], ['santa-clara', '19:00']]) {
    const url = 'https://' + city.replace('-', '') + '.legistar.com/Calendar.aspx';
    const bodyName = city === 'santa-clara' ? 'City Council and Authorities Concurrent' : 'City Council';
    const slot = confirmMeeting({ date: '2026-12-15', bodyName, startTime, closedSession: false, url },
      { provider: 'legistar', sourceUrl: url });
    previous.meetings[city] = slot;
    previous.sourceHealth[city] = { provider: 'Legistar', status: 'error', detail, retainedDates: [slot.date] };
    const { meeting, health } = cityMeetingOutcome('Legistar', { detail }, slot, slot.date, { generatedAt: candidate.generatedAt });
    candidate.sourceHealth[city] = health;
    assert.equal(meeting, null);
    assert.equal(health.status, 'error');
    assert.deepEqual(health.lastStarted, slot);
    assert.equal(nextCouncilMeeting(slot, '2026-12-16'), null);
    assert.ok(councilCalendarNotice(health, meeting));
  }
  const result = validateMeetings(candidate, { previous, now });
  assert.equal(result.meetings, 0);
  assert.equal(result.unresolved.length, 3);
  delete candidate.sourceHealth['santa-clara'].lastStarted;
  assert.throws(() => validateMeetings(candidate, { previous, now }), /santa-clara: source failure/);
});

test('recovery clears only after the fresh artifact matches committed and pushed main', t => {
  const temporaryRoot = temporary(t), root = path.join(temporaryRoot, 'repo');
  const remote = path.join(temporaryRoot, 'remote.git'), stateDir = path.join(temporaryRoot, 'state');
  const helper = path.join(temporaryRoot, 'lock.sh');
  fs.mkdirSync(path.join(root, 'src/data/south-bay'), { recursive: true });
  fs.mkdirSync(stateDir);
  fs.writeFileSync(helper, `printf "held by '${TASK}' age 0m (stale at 45m)"`);
  const pendingFile = path.join(stateDir, 'pending.json');
  const pending = { task: TASK, status: 'acquired', acquiredAt: new Date(Date.now() - 60_000).toISOString() };
  fs.writeFileSync(pendingFile, JSON.stringify(pending));
  const artifact = path.join(root, 'src/data/south-bay/upcoming-meetings.json');
  fs.writeFileSync(artifact, JSON.stringify(data()));
  const git = args => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' });
  git(['init', '-b', 'main']);
  execFileSync('git', ['init', '--bare', remote], { stdio: 'pipe' });
  git(['remote', 'add', 'origin', remote]); git(['add', '.']);
  git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', 'commit', '-m', 'fixture']);
  assert.throws(() => completeRefresh({ root, stateDir, helper }), /pushed main/);
  assert.ok(fs.existsSync(path.join(stateDir, 'pending.json')));
  git(['push', 'origin', 'main']);
  fs.writeFileSync(pendingFile, JSON.stringify({ ...pending, acquiredAt: new Date(Date.now() + 1000).toISOString() }));
  assert.throws(() => completeRefresh({ root, stateDir, helper }), /during this acquired refresh/);
  assert.ok(fs.existsSync(pendingFile));
  fs.writeFileSync(pendingFile, JSON.stringify(pending));
  fs.appendFileSync(artifact, '\n');
  assert.throws(() => completeRefresh({ root, stateDir, helper }), /pushed main/);
  git(['restore', 'src/data/south-bay/upcoming-meetings.json']);
  assert.equal(completeRefresh({ root, stateDir, helper }).status, 'published');
  assert.equal(fs.existsSync(path.join(stateDir, 'pending.json')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(stateDir, 'completed.json'))).meetings, 1);

  const dropped = data();
  delete dropped.meetings['san-jose'];
  dropped.sourceHealth['san-jose'] = { provider: 'Legistar', status: 'error', detail: 'HTTP 403' };
  fs.writeFileSync(pendingFile, JSON.stringify(pending));
  fs.writeFileSync(artifact, JSON.stringify(dropped));
  git(['add', '.']);
  git(['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', 'commit', '-m', 'incomplete refresh']);
  git(['push', 'origin', 'main']);
  assert.throws(() => completeRefresh({ root, stateDir, helper }), /source failure changed or dropped/);
  assert.ok(fs.existsSync(pendingFile));
});

test('the following meeting meets the same publication bar as the next one', () => {
  const now = Date.now();
  const day = days => new Date(Date.parse(`${ptDateISO(new Date(now))}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  const confirmed = (date, extra = {}) => confirmMeeting({ date, bodyName: 'City Council',
    url: 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8108', ...extra },
  { provider: 'legistar', sourceUrl: 'https://webapi.legistar.com/v1/sanjose/Events' });
  const withFollowing = following => {
    const artifact = data(now);
    artifact.meetings['san-jose'].following = following;
    return artifact;
  };

  assert.equal(validateMeetings(withFollowing(confirmed(day(7))), { now }).meetings, 1);
  const unconfirmed = confirmed(day(7)); delete unconfirmed.confirmation;
  assert.throws(() => validateMeetings(withFollowing(unconfirmed), { now }), /unconfirmed/);
  assert.throws(() => validateMeetings(withFollowing(confirmed(day(70))), { now }), /expired or invalid/);
  assert.throws(() => validateMeetings(withFollowing(confirmed(day(7), { bodyName: 'Planning Commission' })), { now }), /invalid council meeting/);
  assert.throws(() => validateMeetings(withFollowing(confirmed(day(7), { url: 'http://sanjose.legistar.com/' })), { now }), /invalid council meeting/);
  // It must be one meeting, on a later date than the next one.
  assert.throws(() => validateMeetings(withFollowing(confirmed(day(0))), { now }), /one later meeting/);
  assert.throws(() => validateMeetings(withFollowing({ ...confirmed(day(7)), following: confirmed(day(14)) }), { now }), /one later meeting/);

  const santaClara = withFollowing(undefined);
  santaClara.sourceHealth['santa-clara'].status = 'ok';
  santaClara.meetings['santa-clara'] = { ...confirmed(day(1), { bodyName: 'City Council and Authorities Concurrent' }),
    following: confirmed(day(8)) };
  assert.throws(() => validateMeetings(santaClara, { now }), /santa-clara: unexpected council body/);
});
