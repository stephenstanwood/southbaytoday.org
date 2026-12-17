import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { eventSourceDefinitions, fetchSharksSchedule, inferCategory, isEventTimeBackfillCandidate } from '../generate-events.mjs';
import { buildSourceHealth, eventsForSourceResult, retainFailedOptionalSources } from '../lib/event-source-health.mjs';
import { applyVerifiedEventFacts } from '../../src/lib/south-bay/eventSourceFacts.mjs';
import { deduplicateEventSlots } from '../lib/event-url-dedup.mjs';
import { requiresAttendanceConfirmation } from '../../src/lib/south-bay/eventFilters.mjs';
import { getEventsForCity } from '../../src/data/south-bay/events-data.ts';

const capture = JSON.parse(readFileSync(new URL('../lib/fixtures/league-schedule-retention-2026-11-05.json', import.meta.url)));
const today = '2026-11-05';
const adapter = () => eventSourceDefinitions().find(source => source.id === 'fetchSantaCruzWarriorsSchedule');

test('regular season filters respect the 2027 schedules and school discounts stay off general admission', () => {
  const teams = month => getEventsForCity('san-jose', 'sports', month).map(event => event.id);
  assert.ok(teams(4).includes('sharks-home-games'));
  assert.ok(!teams(5).includes('sharks-home-games'));
  assert.ok(teams(5).includes('earthquakes-home-games'));
  assert.ok(!teams(6).includes('earthquakes-home-games'));
  assert.ok(teams(2).includes('bay-fc-games'));
  assert.ok(!teams(11).includes('bay-fc-games'));
  const giants = getEventsForCity('san-jose', 'sports', 6).find(event => event.id === 'sj-giants-milb');
  assert.equal(giants.cost, 'paid');
});

test('a Sharks home date does not inherit a default start or a clock from the season calendar', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-14T19:00:00Z') });
  const games = [null, 'invalid', '2026-12-26', '2026-12-27T03:00:00Z'].map((startTimeUTC, id) => ({
    id, gameType: 2, gameDate: '2026-12-26', startTimeUTC,
    homeTeam: { abbrev: 'SJS' }, awayTeam: { commonName: { default: 'Golden Knights' } },
  }));
  t.mock.method(globalThis, 'fetch', async () => Response.json({ games }));
  const events = await fetchSharksSchedule();
  assert.deepEqual(events.map(e => e.time), [null, null, null, '7:00 PM']);
  for (const e of events) {
    assert.equal(e.displayDate, 'Sat, Dec 26');
    assert.equal(isEventTimeBackfillCandidate(e), false);
  }
});

test('a gymnastics matchup stays in Sports on a family promotion night', () => {
  for (const promo of ["Kids Night Out", "Kids' Night Out"]) {
    assert.equal(inferCategory("Stanford Women's Gymnastics " + promo + " vs. Michigan",
      "Home meet with kids' activities.", "", "Maples Pavilion"), "sports");
  }
  assert.equal(inferCategory("Kids Gymnastics", "For children.", "", "Community Center"), "family");
});

test('a real Warriors schedule failure preserves 24 captured games and original provenance', async t => {
  const source = adapter();
  assert.equal(source.label, 'G League');
  const original = structuredClone(capture);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async input => {
    requests.push(String(input));
    return new Response('Forbidden', { status: 403 });
  });
  const failed = await Promise.allSettled([source.fn()]);
  assert.equal(requests.length, 1, 'an access refusal is not retried against another season');
  assert.equal(failed[0].status, 'rejected', 'non-strict callers must also report failure');
  const retained = retainFailedOptionalSources([source], failed, capture, { today });
  assert.deepEqual(retained.flatMap(eventsForSourceResult), capture.events);
  assert.deepEqual(capture, original, 'the actual source capture stays immutable');
  const [health] = buildSourceHealth([source], retained);
  assert.equal(health.status, 'error');
  assert.equal(health.count, 0);
  assert.equal(health.retainedCount, 24);
  assert.equal(health.retainedFrom, capture.generatedAt);
  assert.match(health.error, /403/);

  const repeated = retainFailedOptionalSources([source], failed, {
    generatedAt: '2026-11-06T13:00:00.000Z',
    events: retained.flatMap(eventsForSourceResult), sourceHealth: [health],
  }, { today: '2026-11-15' });
  assert.deepEqual(repeated.flatMap(eventsForSourceResult), capture.events.filter(event => event.date >= '2026-11-15'));
  assert.equal(repeated[0].retained.from, capture.generatedAt, 'a new refresh cannot restamp old verification');
});

test('the current official schedule preserves actual Pacific tipoffs without predicting game finishes', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-05T13:00:00.000Z') });
  t.mock.method(globalThis, 'fetch', async input => {
    assert.equal(String(input), capture.sourceEvidence.url);
    return Response.json(capture.schedule);
  });
  const events = await adapter().fn();
  assert.equal(events.length, 24);
  for (const event of events) {
    const published = capture.events.find(row => row.id === event.id);
    assert(published, event.id);
    for (const field of ['title', 'date', 'time', 'venue', 'city', 'url']) {
      assert.equal(event[field], published[field], `${event.id}: ${field}`);
    }
    assert.equal(event.endTime, null, 'the schedule supplies tipoff only');
  }
});

test('Warriors home designations in Orlando and San Francisco do not establish Santa Cruz dates', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-17T04:56:00Z') });
  // League schedule, Dec 16. The two Spurs matchups have different venues.
  const game = (gameId, gameDateTimeUTC, teamCity, teamName, arenaName, arenaCity, arenaState) => ({
    gameId, gameDateTimeUTC, arenaName, arenaCity, arenaState, isNeutral: false,
    homeTeam: { teamCity: 'Santa Cruz', teamName: 'Warriors' },
    awayTeam: { teamCity, teamName },
  });
  const local = game('2022600380', '2027-02-27T03:00:00Z', 'Austin', 'Spurs', 'Kaiser Permanente Arena', 'Santa Cruz', 'CA');
  const games = [
    game('2022600012', '2026-12-20T20:30:00Z', 'Laketown', 'Squadron', 'Orange County Convention Center', 'Orlando', 'FL'),
    local,
    game('2022600393', '2027-02-28T21:00:00Z', 'Austin', 'Spurs', 'Chase Center', 'San Francisco', 'CA'),
    { ...local, arenaName: undefined },
    { ...local, arenaCity: 'San Francisco' },
    { ...local, arenaState: 'FL' },
  ];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ leagueSchedule: { gameDates: [{ games }] } }));
  const events = await adapter().fn();
  assert.deepEqual(events.map(e => [e.date, e.time, e.venue, e.city]), [
    ['2027-02-26', '7:00 PM', 'Kaiser Permanente Arena', 'santa-cruz'],
  ]);
});

test('invalid schedule JSON fails closed while a valid empty season supersedes retained games', async t => {
  const source = adapter();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'temporarily unavailable' }));
  await assert.rejects(source.fn(), /no gameDates array/);
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return Response.json({ leagueSchedule: { gameDates: [] } });
  });
  const success = await Promise.allSettled([source.fn()]);
  assert.equal(requests, 2, 'the normal two-season empty-calendar check is preserved');
  const result = retainFailedOptionalSources([source], success, capture, { today });
  assert.deepEqual(result.flatMap(eventsForSourceResult), []);
  assert.equal(buildSourceHealth([source], result)[0].status, 'empty');
  assert.equal(result[0].retained, undefined);

  const replacement = [{ status: 'fulfilled', value: [{ ...capture.events[0], time: '5:00 PM' }] }];
  assert.deepEqual(retainFailedOptionalSources([source], replacement, capture, { today }), replacement);
});

test('retained league rows lose estimated finishes without changing published starts or unrelated events', () => {
  for (const original of [...capture.events, capture.nhlEvent]) {
    const before = structuredClone(original);
    const corrected = applyVerifiedEventFacts(original);
    assert.deepEqual(corrected, { ...original, endTime: null });
    assert.deepEqual(original, before);
    assert.deepEqual(applyVerifiedEventFacts(corrected), corrected);
  }
  for (const row of [
    { ...capture.nhlEvent, source: 'Ticketmaster' },
    { ...capture.nhlEvent, url: 'https://www.sapcenter.com/events/detail/published-occurrence' },
    { ...capture.events[0], id: 'other-performance' },
    { ...capture.events[0], source: 'SJSU Events' },
  ]) assert.deepEqual(applyVerifiedEventFacts(row), row, 'published finishes from other sources remain intact');
});

test('the confirmed Earthquakes playoff match replaces its conditional ticket listing', () => {
  const confirmed = {
    id: 'inbound-50bf41e3424ae91f',
    title: 'San Jose Earthquakes vs. Houston Dynamo FC – MLS Cup Playoffs Round One, Game 3',
    date: '2026-12-02',
    time: '7:00 PM',
    venue: 'PayPal Park',
    address: 'PayPal Park, San Jose',
    city: 'san-jose',
    category: 'sports',
    cost: null,
    description: 'The decisive third game. Fans in attendance receive a commemorative rally towel.',
    url: 'https://www.tixr.com/groups/sjearthquakes/events/audi-mls-cup-playoffs-rd-1-gm-3-earthquakes-vs-houston-dynamo-fc-213290',
    source: 'City Newsletter',
  };
  const conditional = {
    ...confirmed,
    id: 'tm-Z7r9jZ1AA7ffv',
    title: 'Houston Dynamo at San Jose Earthquakes: Western Conference Round One (Home Game 2, If Necessary)',
    url: 'https://www.ticketmaster.com/event/Z7r9jZ1AA7ffv',
    source: 'Ticketmaster',
    attendanceStatus: 'needs-confirmation',
    attendanceNote: "This match only takes place if the series goes to a third game. Check the Earthquakes' playoff schedule before going.",
  };
  const published = applyVerifiedEventFacts(confirmed);
  assert.deepEqual(published, { ...confirmed, cost: 'paid', address: '1123 Coleman Ave, San Jose, CA 95110' });
  const older = applyVerifiedEventFacts(conditional);
  assert.equal(older.title, published.title);
  assert.equal(older.url, published.url);
  assert.equal(requiresAttendanceConfirmation(older), false);
  assert.equal(older.attendanceNote, undefined);
  assert.equal(deduplicateEventSlots([older, published]).length, 1);
  assert.deepEqual(applyVerifiedEventFacts(older), older);

  const otherDate = { ...confirmed, date: '2026-12-03' };
  const soldOut = { ...confirmed, registration: 'full', cost: 'paid', costNote: 'From $75' };
  assert.equal(applyVerifiedEventFacts(otherDate), otherDate);
  assert.deepEqual(applyVerifiedEventFacts(soldOut), { ...published, registration: 'full', costNote: 'From $75' });
});
