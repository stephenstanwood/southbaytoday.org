import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEGISTAR_CITIES, cityMeetingOutcome, fetchCivicClerkMeeting, fetchCivicEngageMeeting, fetchEscribeMeeting,
  fetchLegistarCitySchedule, fetchLegistarSchedule, fetchMilpitasCouncilMeeting, fetchNextMeeting, findLegistarCouncilMeeting,
  findNextCouncilMeeting, isSubstantiveItem,
  publishableMeetings, withCouncilArchiveCheck, withPaloAltoPreviews,
} from './generate-upcoming-meetings.mjs';
import { confirmMeeting, ptDateISO, recentLegistarDenial } from './lib/civic-meetings.mjs';
import { checkRetainedCouncilDates } from './lib/docket-city-digest.mjs';
import { nextCouncilMeeting } from '../src/lib/south-bay/nextCouncilMeeting.mjs';
import { agendaPreview, extractLegistarPublicTitles, extractPdfAgendaTitles, withPrimeGovPreview } from './lib/upcoming-council-agendas.mjs';
import { fetchLosGatosMeeting, fetchLosGatosSchedule, LOS_GATOS_MEETINGS_PAGE, losGatosScheduleDates, losGatosScheduleUrl,
  nextLosGatosScheduleDate } from './lib/los-gatos-meetings.mjs';
import { SUNNYVALE_CALENDAR_FEED, sunnyvaleCalendarSchedule } from './lib/sunnyvale-meetings.mjs';
import {
  fetchCampbellCalendar, fetchCampbellCouncilSchedule, fetchCupertinoSchedule, fetchLegistarCalendar, fetchPaloAltoMeeting,
  fetchPaloAltoSchedule, fetchSaratogaCouncilSchedule, santaClaraDecemberSchedule,
} from './lib/upcoming-council-calendars.mjs';

const schedule = `TOWN COUNCIL
MEETING SCHEDULE
2026 CALENDAR YEAR
July 7, 2026 Regular Council Meeting CANCELLED
July 21, 2026 Regular Council Meeting CANCELLED
October 20, 2026 Regular Council Meeting
*November 2, 2026 Regular Council Meeting
November 3, 2026 Regular Council Meeting CANCELLED
November 17, 2026 Regular Council Meeting
December 15, 2026 Regular Council Meeting
* Monday meeting`;
const scheduleUrl = 'https://www.losgatosca.gov/DocumentCenter/View/16888/Town-Council-Meeting-Schedule-';
const schedulePage = '<a class="fileType pdf" href="/DocumentCenter/View/16888/Town-Council-Meeting-Schedule-">Town Council Meeting Schedule </a>';

// Sample rows only. No recurrence or date from a fixture enters the published calendar.
const januarySchedule = `TOWN COUNCIL MEETING SCHEDULE
2027 CALENDAR YEAR
January 5, 2027 Regular Council Meeting CANCELED
January 19, 2027 Regular Council Meeting
*January 4, 2027 Regular Council Meeting
February 16, 2027 Regular Council Meeting`;
const januaryUrl = scheduleUrl.replace('16888', '18888');
const januaryPage = schedulePage.replace('16888', '18888');

// On Dec 17 the town replaced document 16888 in place. Its generic link still
// sits under the 2026 widget title. These are the first rows of the new PDF.
const replacementPage = '<section><h3 class="widgetTitle">2026 Town Council Meeting Schedule</h3>'
  + schedulePage + '</section>';
const replacementSchedule = `TOWN COUNCIL
MEETING SCHEDULE
2027 CALENDAR YEAR
January 5, 2027 Regular Council Meeting CANCELLED
January 19, 2027 Regular Council Meeting
February 2, 2027 Regular Council Meeting
February 16, 2027 Regular Council Meeting`;

function readReplacement({ page = replacementPage, text = replacementSchedule, today = '2026-12-17', previousMeeting } = {}) {
  return fetchLosGatosSchedule({ today, previousMeeting, sleep: async () => {},
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? page : '%PDF-1.7'),
    pdfToText: async () => text });
}

test('Los Gatos follows the replaced schedule through New Year despite the old widget title', async () => {
  for (const today of ['2026-12-17', '2027-01-05']) {
    const { meeting, cancellations, detail } = await readReplacement({ today });
    assert.equal(detail, undefined);
    assert.deepEqual(cancellations, [{ date: '2027-01-05', regularOnly: true }]);
    assert.equal(meeting.date, '2027-01-19');
    assert.equal(meeting.following.date, '2027-02-02');
    for (const row of [meeting, meeting.following]) {
      assert.equal(row.confirmation.sourceUrl, scheduleUrl);
      assert.equal(row.url, LOS_GATOS_MEETINGS_PAGE);
      assert.equal(row.startTime, null);
      assert.equal(row.location, null);
    }
  }
  const today = '2026-12-09';
  const { meeting: prior } = await readReplacement({ today, text: schedule });
  const replaced = await readReplacement({ today, previousMeeting: prior });
  const { meeting, health } = cityMeetingOutcome('Town of Los Gatos', replaced, prior, today);
  assert.equal(health.status, 'error');
  assert.deepEqual(health.retainedDates, ['2026-12-15']);
  assert.equal(meeting.date, '2026-12-15');
  assert.equal(meeting.following.date, '2027-01-19');
});

test('Los Gatos still rejects conflicting years, extra documents and malformed replacement rows', async () => {
  const dated = schedulePage.replace('>Town', '>2026 Town');
  for (const page of [
    replacementPage.replace(schedulePage, dated),
    replacementPage + dated,
    replacementPage.replace('16888', '99999'),
    replacementPage + januaryPage.replace('>Town', '>2027 Town'),
    replacementPage.replace('2026', '2025'),
  ]) await assert.rejects(readReplacement({ page }), /year/);
  await assert.rejects(readReplacement({ today: '2026-10-21' }), /year/);
  await assert.rejects(readReplacement({ today: '2027-01-05', text: schedule }), /year/);
  await assert.rejects(readReplacement({ text: replacementSchedule.replace('February 16, 2027', 'February 16, 2026') }), /Invalid/);
  await assert.rejects(readReplacement({ text: replacementSchedule.replace(' CANCELLED', '\nCANCELLED') }), /Unrecognized/);
  const exhausted = await readReplacement({ text: replacementSchedule.replace(/Meeting$/gm, 'Meeting CANCELLED') });
  assert.equal(exhausted.meeting, null);
  assert.match(exhausted.detail, /no future uncancelled/);
});

test('Los Gatos can replace the annual PDF before New Year, within the exact inclusive window', async () => {
  const today = '2026-12-16';
  assert.deepEqual(losGatosScheduleDates(januarySchedule, { today }), ['2027-01-04', '2027-01-19']);
  assert.deepEqual(losGatosScheduleDates(januarySchedule, { today, maxDays: 19 }), ['2027-01-04']);
  assert.deepEqual(losGatosScheduleDates(januarySchedule, { today: '2026-11-05' }), ['2027-01-04']);
  assert.deepEqual(losGatosScheduleDates(januarySchedule, { today: '2026-11-04' }), []);
  assert.deepEqual(losGatosScheduleDates(januarySchedule, { today: '2027-01-05' }), ['2027-01-19', '2027-02-16']);
  assert.throws(() => losGatosScheduleDates(januarySchedule, { today: '2026-10-21' }), /calendar year/);
  assert.throws(() => losGatosScheduleDates(januarySchedule, { today: '2026-11-31' }), /window/);
  assert.throws(() => losGatosScheduleDates(januarySchedule.replace('January 19, 2027', 'January 19, 2026'), { today }), /Invalid/);
  assert.throws(() => losGatosScheduleDates(schedule + '\n' + januarySchedule, { today }), /schedule/);
  assert.throws(() => losGatosScheduleDates(januarySchedule.replace(' CANCELED', '\nCANCELED'), { today }), /Unrecognized/);
  const meeting = await fetchLosGatosMeeting({ today, sleep: async () => {},
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? januaryPage : '%PDF-1.7'),
    pdfToText: async () => januarySchedule });
  assert.equal(meeting.date, '2027-01-04');
  assert.equal(meeting.startTime, null);
  assert.equal(meeting.following.confirmation.sourceUrl, januaryUrl);
});

test('Los Gatos combines explicitly labelled annual schedules and cites each actual PDF', async () => {
  const page = '<section><h3>2027 Town Council Meeting Schedule</h3>' + januaryPage + '</section>'
    + '<section><h3>2026 Town Council Meeting Schedule</h3>' + schedulePage + '</section>';
  const requests = [];
  const load = today => fetchLosGatosMeeting({ today,
    fetchFn: async url => {
      requests.push(url);
      if (url === LOS_GATOS_MEETINGS_PAGE) return new Response(page);
      return new Response('%PDF-' + (url === scheduleUrl ? schedule : januarySchedule));
    },
    pdfToText: async bytes => new TextDecoder().decode(bytes).slice(5),
    sleep: async ms => { requests.push(ms); } });
  const dec = await load('2026-12-09');
  assert.equal(dec.date, '2026-12-15');
  assert.equal(dec.confirmation.sourceUrl, scheduleUrl);
  assert.equal(dec.following.date, '2027-01-04');
  assert.equal(dec.following.confirmation.sourceUrl, januaryUrl);
  assert.deepEqual(requests, [LOS_GATOS_MEETINGS_PAGE, 10_000, scheduleUrl, 10_000, januaryUrl]);
  assert.equal((await load('2026-12-16')).date, '2027-01-04');
  requests.length = 0;
  assert.equal((await load('2027-01-01')).date, '2027-01-04');
  assert.deepEqual(requests, [LOS_GATOS_MEETINGS_PAGE, 10_000, januaryUrl]);
});

test('Los Gatos rejects competing documents, year conflicts and a cancelled replacement schedule', async () => {
  const dated = page => page.replace('>Town Council', '>2027 Town Council');
  const load = (page, text) => fetchLosGatosMeeting({ today: '2026-12-16', sleep: async () => {},
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? page : '%PDF-1.7'),
    pdfToText: async () => text });
  await assert.rejects(load(dated(schedulePage) + dated(januaryPage), januarySchedule), /unambiguous/);
  await assert.rejects(load(schedulePage + dated(januaryPage), januarySchedule), /unambiguous/);
  await assert.rejects(load(dated(januaryPage), schedule), /year/);
  await assert.rejects(load(dated(januaryPage).replace('/DocumentCenter/', 'https://evil.example/DocumentCenter/'), januarySchedule), /official town/);
  await assert.rejects(load(dated(januaryPage), januarySchedule.replace(/Meeting$/gm, 'Meeting CANCELLED')), /no future uncancelled/);
  assert.equal((await load(dated(januaryPage), januarySchedule)).date, '2027-01-04');
});

test('Los Gatos retains a still-current date from a missing year and respects explicit cancellations on failure', async () => {
  const today = '2026-12-09';
  const read = (page, december, previousMeeting, failJanuary = false) => fetchLosGatosSchedule({
    today, previousMeeting, sleep: async () => {},
    fetchFn: async url => {
      if (url === LOS_GATOS_MEETINGS_PAGE) return new Response(page);
      if (url === januaryUrl && failJanuary) return new Response('Unavailable', { status: 503 });
      return new Response('%PDF-' + (url === scheduleUrl ? december : januarySchedule));
    },
    pdfToText: async bytes => new TextDecoder().decode(bytes).slice(5),
  });
  const both = schedulePage.replace('>Town', '>2026 Town') + januaryPage.replace('>Town', '>2027 Town');
  const { meeting: prior } = await read(both, schedule);
  const outcome = result => cityMeetingOutcome('Town of Los Gatos', result, prior, today);
  const early = outcome(await read(januaryPage, null, prior));
  assert.equal(early.health.status, 'error');
  assert.deepEqual(early.health.retainedDates, ['2026-12-15']);
  assert.deepEqual(early.meeting, prior);

  const cancelled = schedule.replace('December 15, 2026 Regular Council Meeting', 'December 15, 2026 Regular Council Meeting CANCELLED');
  const partial = outcome(await read(both, cancelled, prior, true));
  assert.equal(partial.health.status, 'error');
  assert.match(partial.health.detail, /HTTP 503/);
  assert.deepEqual(partial.health.cancellations, [{ date: '2026-12-15', regularOnly: true }]);
  assert.deepEqual(partial.health.retainedDates, ['2027-01-04']);
  assert.deepEqual(partial.meeting, prior.following);
  const exhausted = await read(schedulePage, cancelled);
  assert.match(exhausted.detail, /no future uncancelled/);
  assert.equal(cityMeetingOutcome('Town of Los Gatos', exhausted, { ...prior, following: undefined }, today).meeting, null);
});

test('Los Gatos uses exact posted dates, including a moved Monday and cancellations', () => {
  assert.equal(nextLosGatosScheduleDate(schedule, { today: '2026-10-21' }), '2026-11-02');
  assert.equal(nextLosGatosScheduleDate(schedule, { today: '2026-11-03' }), '2026-11-17');
  assert.equal(nextLosGatosScheduleDate(schedule, { today: '2026-11-17' }), '2026-11-17');
  assert.equal(nextLosGatosScheduleDate(schedule, { today: '2026-07-01' }), null);
});

test('Los Gatos refuses missing, stale, exhausted or ambiguous schedules as source errors', () => {
  for (const text of [
    '',
    schedule.replace('2026 CALENDAR YEAR', '2025 CALENDAR YEAR'),
    schedule.replace('November 2, 2026', 'November 32, 2026'),
    schedule.replace('November 2, 2026', 'November 3, 2026'),
    schedule.replace('November 2, 2026 Regular Council Meeting', 'November 2, 2026 Regular Council Meeting POSTPONED'),
    'TOWN COUNCIL MEETING SCHEDULE 2026 CALENDAR YEAR',
  ]) assert.throws(() => nextLosGatosScheduleDate(text, { today: '2026-10-21' }));
  assert.throws(() => nextLosGatosScheduleDate(schedule, { today: '2026-12-16' }), /no future uncancelled/);
  assert.throws(() => nextLosGatosScheduleDate(schedule, { today: '2027-01-01' }), /current calendar year/);
});

test('Los Gatos follows the official schedule link and rejects missing or foreign documents', () => {
  assert.equal(losGatosScheduleUrl(schedulePage), scheduleUrl);
  assert.throws(() => losGatosScheduleUrl('<h1>Access denied</h1>'), /unambiguous/);
  assert.throws(() => losGatosScheduleUrl(schedulePage.replace('/DocumentCenter/', 'https://example.com/DocumentCenter/')), /official town document/);
  assert.throws(() => losGatosScheduleUrl(schedulePage + schedulePage.replace('16888', '99999')), /unambiguous/);
});

test('Los Gatos retrieves only permitted town page and PDF with an honest identity and crawl delay', async () => {
  const requests = [];
  const meeting = await fetchLosGatosMeeting({ today: '2026-10-21',
    fetchFn: async (url, options) => {
      requests.push(url);
      assert.match(options.headers['User-Agent'], /^SouthBaySignal\//);
      assert.equal(options.redirect, 'error');
      if (url === LOS_GATOS_MEETINGS_PAGE) return new Response(schedulePage);
      assert.equal(url, scheduleUrl);
      return new Response('%PDF-1.7\nfixture');
    },
    sleep: async ms => { requests.push(ms); },
    pdfToText: async bytes => {
      assert.equal(new TextDecoder().decode(bytes).slice(0, 5), '%PDF-');
      return schedule;
    },
  });
  assert.deepEqual(requests, [LOS_GATOS_MEETINGS_PAGE, 10_000, scheduleUrl]);
  assert.equal(meeting.date, '2026-11-02');
  assert.equal(meeting.displayDate, 'Mon, Nov 2');
  assert.equal(meeting.bodyName, 'Town Council');
  assert.equal(meeting.startTime, null);
  assert.deepEqual(meeting.agendaItems, []);
  assert.equal(meeting.confirmation.sourceUrl, scheduleUrl);
  assert.equal(meeting.confirmation.provider, 'town-of-los-gatos-schedule');
});

test('Los Gatos checks the town notice for the next public special meeting', async () => {
  const noticeUrl = 'https://www.losgatosca.gov/m/newsflash/home/detail/3046';
  const announcement = '<title>Town Council Swearing-In and Reorganization Special Council Meeting</title>'
    + '<div class="article-content redesign-text fr-view">'
    + '<p>This Special Council Meeting will be on December 8, 2026 at 7:00 p.m. in Council Chambers at 110 E Main St.</p></div>';
  const requests = [];
  const read = (today, notice = announcement) => fetchLosGatosMeeting({
    today,
    fetchFn: async (url) => {
      requests.push(url);
      if (url === LOS_GATOS_MEETINGS_PAGE) return new Response(schedulePage);
      if (url === scheduleUrl) return new Response('%PDF-1.7\nfixture');
      assert.equal(url, noticeUrl);
      return new Response(notice);
    },
    sleep: async ms => { requests.push(ms); },
    pdfToText: async () => schedule,
  });

  const special = await read('2026-12-03');
  assert.deepEqual(requests, [LOS_GATOS_MEETINGS_PAGE, 10_000, scheduleUrl, 10_000, noticeUrl]);
  assert.equal(special.date, '2026-12-08');
  assert.equal(special.startTime, '19:00');
  assert.equal(special.location, 'Council Chambers, 110 E Main St');
  assert.equal(special.bodyName, 'Town Council Special Meeting');
  assert.equal(special.url, noticeUrl);
  assert.equal(special.confirmation.sourceUrl, noticeUrl);
  // The regular meeting after the special one comes from the annual schedule.
  assert.equal(special.following.date, '2026-12-15');
  assert.equal(special.following.bodyName, 'Town Council');
  assert.equal(special.following.url, LOS_GATOS_MEETINGS_PAGE);
  assert.equal(special.following.confirmation.sourceUrl, scheduleUrl);

  const cancelled = await read('2026-12-03', announcement.replace('<title>', '<title>Cancelled: '));
  assert.equal(cancelled.date, '2026-12-15');
  requests.length = 0;
  assert.equal((await read('2026-12-09')).date, '2026-12-15');
  assert.deepEqual(requests, [LOS_GATOS_MEETINGS_PAGE, 10_000, scheduleUrl]);
});

test('Los Gatos access, transport and parser failures never become a successful empty calendar', async () => {
  const options = { today: '2026-10-21', sleep: async () => {}, pdfToText: async () => schedule };
  await assert.rejects(fetchLosGatosMeeting({ ...options, fetchFn: async () => new Response('Forbidden', { status: 403 }) }), /HTTP 403/);
  await assert.rejects(fetchLosGatosMeeting({ ...options, fetchFn: async () => { throw Error('transport unavailable'); } }), /transport unavailable/);
  await assert.rejects(fetchLosGatosMeeting({ ...options,
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? schedulePage : '<html>Verification required</html>') }), /not a PDF/);
  await assert.rejects(fetchLosGatosMeeting({ ...options, pdfToText: async () => '',
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? schedulePage : '%PDF-1.7') }), /schedule is missing/);
});

test('Santa Clara upcoming meetings query the actual council and authorities body', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const config = LEGISTAR_CITIES.find(city => city.city === 'santa-clara');
  const body = 'City Council and Authorities Concurrent';
  assert.equal(config.body, body);
  const today = ptDateISO();
  const sourceUrl = 'https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4892&GID=693';
  globalThis.fetch = async url => {
    if (String(url).endsWith('/EventItems')) return Response.json([]);
    assert.match(new URL(url).searchParams.get('$filter'), /EventBodyName eq 'City Council and Authorities Concurrent'/);
    return Response.json([{ EventId: 4892, EventDate: `${today}T00:00:00`,
      EventBodyName: body, EventTime: '5:30 PM', EventAgendaStatusName: 'Final', EventInSiteURL: sourceUrl,
      EventLocation: 'City Hall Council Chambers 1500 Warburton Avenue Santa Clara, CA 95050' }]);
  };
  const meeting = await fetchNextMeeting(config.client, config.site, config.body);
  assert.equal(meeting.bodyName, body);
  assert.equal(meeting.startTime, '17:30');
  assert.equal(meeting.location, 'City Hall Council Chambers');
  assert.equal(meeting.url, sourceUrl);
  assert.equal(meeting.confirmation.observedDate, today);
});

test('public Legistar calendars supply council dates before the Web API has posted agendas', async t => {
  const today = '2026-11-18';
  const dates = [
    ['mountain-view', '12/8/2026', '6:30 PM', '2026-12-08', '18:30', ''],
    ['sunnyvale', '12/1/2026', '4:30 PM', '2026-12-01', '17:30',
      'Special Meeting: Closed Session - 4:30 PM | Special Joint Meeting - 5:30 PM | Regular Meeting - 7 PM'],
    ['santa-clara', '12/1/2026', '5:30 PM', '2026-12-01', '17:30', ''],
  ];
  let config, html;
  const row = (n, body, date, clock, note) => `
    <tr id="ctl00_ContentPlaceHolder1_gridUpcomingMeetings_ctl00__${n}">
      <td>${body}</td><td>${date}</td><td></td><td>${clock}</td>
      <td>Council Chambers<br/><em>${note}</em></td><td>Meeting details</td><td>Not available</td>
    </tr>`;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://webapi.legistar.com/')) {
      // Vendor placeholders and a separate closed-only sitting are ineligible.
      return Response.json([
        {EventBodyName: config.body, EventDate: today, EventComment: 'Special Meeting Closed Session'},
        {EventBodyName: config.body, EventDate: '2027-12-31', EventTime: '12:15 AM'},
      ]);
    }
    assert.equal(url, `https://${config.site}.legistar.com/Calendar.aspx`);
    assert.equal(options.redirect, 'error');
    return new Response(html);
  });
  for (const [city, date, clock, expectedDate, expectedStart, note] of dates) {
    config = LEGISTAR_CITIES.find(config => config.city === city);
    html = `<table id="ctl00_ContentPlaceHolder1_gridUpcomingMeetings_ctl00">
      ${row(0, config.body, '11/24/2026', '5:30 PM', 'CANCELLED')}
      ${row(1, 'Council Appointments Review Committee', '11/25/2026', '5:30 PM', '')}
      ${row(2, config.body, date, clock, note)}
    </table>`;
    const meeting = await findNextCouncilMeeting(
      () => fetchNextMeeting(config.client, config.site, config.body, today),
      () => fetchLegistarCalendar(config, today, location => location),
    );
    assert.equal(meeting.bodyName, config.body);
    assert.equal(meeting.date, expectedDate);
    assert.equal(meeting.startTime, expectedStart);
    assert.equal(meeting.confirmation.observedDate, expectedDate);
    assert.equal(meeting.confirmation.provider, 'legistar-public-calendar');
  }
});

test('Legistar department calendar skips cancelled and closed slots and leaves a draft Cupertino time blank', async t => {
  const cell = (date, events) => `<td><a href="#${date}" title="Date" class="rsDateHeader">Date</a>${events}</td>`;
  const appointment = (n, label, notes) => `
    <a id="RadScheduler_ctl${n}_hypMeetingDetail" title="Not viewable by the public - draft">${label}</a>
    <span><em>${notes}</em></span>`;
  const sanJoseHtml = cell('2026-11-24', appointment(1, 'City Council 1:30 PM', 'CANCELLED'))
    + cell('2026-12-01', appointment(2, 'City Council Closed Session 9:30 AM', '')
      + appointment(3, 'City Council 1:30 PM', 'Closed Session at 9:30 a.m.'));
  const cupertinoHtml = cell('2026-11-19', appointment(1, 'CC 3:30 PM', 'Non-Televised Special Meeting Closed Session'))
    + cell('2026-12-01', appointment(2, 'CC 5:45 PM', 'Televised Special Meeting (5:45) and Televised Regular Meeting (6:45)'));
  t.mock.method(globalThis, 'fetch', async url => new Response(url.includes('sanjose') ? sanJoseHtml : cupertinoHtml));

  const sanJose = LEGISTAR_CITIES.find(config => config.city === 'san-jose');
  const sj = await fetchLegistarCalendar(sanJose, '2026-11-18', location => location);
  assert.equal(sj.meeting.date, '2026-12-01');
  assert.equal(sj.meeting.startTime, '13:30');
  assert.equal(sj.meeting.url, sanJose.departmentCalendar);
  assert.equal(sj.cancellations[0].date, '2026-11-24');

  const cupertino = LEGISTAR_CITIES.find(config => config.city === 'cupertino');
  const cu = await fetchLegistarCalendar(cupertino, '2026-11-18', location => location);
  assert.equal(cu.meeting.date, '2026-12-01');
  assert.equal(cu.meeting.startTime, null);
});

test('calendar reconciliation uses the earlier public slot, rejects a cancelled feed slot and keeps matched agendas', async () => {
  const feed = { date: '2026-12-01', startTime: '19:00', agendaItems: [{ title: 'Published agenda item' }] };
  const early = { date: feed.date, startTime: '17:30' };
  const fallback = (meeting, cancellations = []) => async () => ({ meeting, cancellations });
  assert.equal(await findNextCouncilMeeting(async () => feed, fallback(early)), early);
  assert.equal(await findNextCouncilMeeting(async () => feed, fallback({ ...feed, agendaItems: [] })), feed);
  assert.equal(await findNextCouncilMeeting(async () => feed, fallback(null, [
    { date: feed.date, scheduledTime: feed.startTime },
  ])), null);
  assert.equal(await findNextCouncilMeeting(async () => { throw Error('HTTP 503'); }, fallback(early)), early);
  await assert.rejects(findNextCouncilMeeting(async () => null, async () => { throw Error('calendar markup changed'); }), /markup changed/);
});

test('Cupertino uses its dated televised schedule during Legistar outages and applies explicit cancellations', async t => {
  const today = '2026-12-07';
  const document = '<div><h2>Live Televised Meeting/Event Schedule</h2><p>'
    + '<strong><br />City Council Oath of Office Ceremony<br />Thursday, December 10, 2026 - 7 p.m. (Live)<br />'
    + 'City Council Meeting<br />Tuesday, December 15, 2026 - 6:45 p.m. (Live)<br />'
    + 'City Council Meeting<br />Tuesday, January 5, 2027 - 6:45 p.m. (Canceled)<br />'
    + 'Planning Commission Meeting<br />Tuesday, January 12, 2027 - 6:45 p.m. (Live)</strong></p></div>';
  let robots = 'User-agent: *\nDisallow: /Sandbox/';
  t.mock.method(globalThis, 'fetch', async url => {
    const page = new URL(url);
    assert.equal(page.origin, 'https://www.cupertino.gov');
    if (page.pathname === '/robots.txt') return new Response(robots);
    assert.match(page.pathname, /\/Televised-Meeting-Schedule$/);
    return new Response(document);
  });
  const fail = async () => { throw Error('HTTP 403'); };
  const schedule = await findLegistarCouncilMeeting(fail, fail, () => fetchCupertinoSchedule(today));
  assert.equal(schedule.meeting.date, '2026-12-10');
  assert.equal(schedule.meeting.startTime, '19:00');
  assert.equal(schedule.meeting.confirmation.provider, 'cupertino-televised-schedule');
  assert.equal(schedule.meeting.following.date, '2026-12-15');
  assert.deepEqual(schedule.cancellations, [{ date: '2027-01-05', scheduledTime: '18:45' }]);
  assert.match(schedule.detail, /Legistar Web API: HTTP 403.*Legistar calendar: HTTP 403/);

  robots = 'User-agent: *\nDisallow: /Your-City/';
  await assert.rejects(fetchCupertinoSchedule(today), /excluded by robots/);
});

const sunnyvaleIcal = [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Sunnyvale Public Meetings Calendar',
  'X-WR-TIMEZONE:America/Los_Angeles',
  'BEGIN:VEVENT', 'UID:december', 'SUMMARY:City Council Meeting', 'DTSTART:20261201T190000',
  'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20261229T190000', 'EXDATE:20261229T190000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:december', 'SUMMARY:City Council Meeting', 'RECURRENCE-ID:20261215T190000',
  'DTSTART:20261208T184500', 'DESCRIPTION:Special Meeting: Study Session - 6:45 PM<br>Regular Meeting - 7 PM', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:january', 'SUMMARY:City Council Meeting', 'DTSTART:20270112T190000',
  'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;UNTIL=20270223T190000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:january', 'RECURRENCE-ID:20270126T190000', 'STATUS:CANCELLED', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:january', 'RECURRENCE-ID:20270112T190000', 'SUMMARY:City Council Meeting',
  'DTSTART:20270112T173000', 'STATUS:CONFIRMED', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:retreat', 'SUMMARY:City Council Retreat', 'DTSTART:20270114T163000Z', 'STATUS:CONFIRMED',
  'DESCRIPTION:Special Meeting: Council Retreat - 8:30 AM', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:closed', 'SUMMARY:City Council Meeting', 'DTSTART:20270105T170000',
  'DESCRIPTION:<b>Special Meeting:</b> Closed Session - 5 PM<br>Participation information', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:committee', 'SUMMARY:City Council Transportation Committee', 'DTSTART:20270106T190000', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('the Sunnyvale city refresh replaces moved dates and rolls through the Clerk’s public calendar during Legistar denials', async t => {
  const config = LEGISTAR_CITIES.find(({ city }) => city === 'sunnyvale');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(new URL(url).hostname);
    if (url !== SUNNYVALE_CALENDAR_FEED) return new Response(null, { status: 403 });
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Accept, 'text/calendar');
    return new Response(sunnyvaleIcal);
  });
  const schedule = await fetchLegistarCitySchedule(config, '2026-12-08');
  assert.deepEqual(calls, ['webapi.legistar.com', 'sunnyvaleca.legistar.com', 'calendar.google.com']);
  assert.equal(schedule.meeting.date, '2026-12-08');
  assert.equal(schedule.meeting.startTime, '18:45');
  assert.equal(schedule.meeting.confirmation.sourceUrl, SUNNYVALE_CALENDAR_FEED);
  assert.equal(schedule.meeting.following.date, '2027-01-12');
  assert.match(schedule.detail, /Legistar Web API: HTTP 403.*Legistar calendar: HTTP 403/);

  const today = '2026-12-09';
  const moved = confirmMeeting({ date: '2026-12-15', startTime: '19:00' }, {
    provider: 'legistar', sourceUrl: 'https://sunnyvaleca.legistar.com/Calendar.aspx',
  });
  const refreshed = await fetchLegistarCitySchedule(config, today);
  const outcome = cityMeetingOutcome('Legistar / Sunnyvale public meetings calendar', refreshed, moved, today);
  assert.equal(outcome.health.status, 'ok');
  assert.equal(outcome.health.retainedDates, undefined);
  assert.equal(outcome.meeting.date, '2027-01-12');
  assert.equal(outcome.meeting.startTime, '17:30');
  assert.equal(outcome.meeting.following.date, '2027-01-14');
  assert.deepEqual(refreshed.cancellations, [
    { date: '2026-12-15', scheduledTime: '19:00' },
    { date: '2026-12-29', scheduledTime: '19:00' },
    { date: '2027-01-26', scheduledTime: '19:00' },
    { date: '2027-01-12', scheduledTime: '19:00' },
  ]);
  assert.equal(sunnyvaleCalendarSchedule(sunnyvaleIcal, '2027-01-15').meeting.date, '2027-02-09');
});

test('Sunnyvale re-verifies a renamed retreat and rolls forward after the rescheduled January 12 meeting', async () => {
  const today = '2026-12-18';
  const oldTitle = sunnyvaleIcal.replace('SUMMARY:City Council Retreat', 'SUMMARY:City Council');
  const previous = sunnyvaleCalendarSchedule(oldTitle, today).meeting;
  assert.equal(previous.following.bodyName, 'City Council');
  const config = LEGISTAR_CITIES.find(c => c.city === 'sunnyvale');
  const denial = { observedAt: '2026-12-19T04:11:13Z', detail: 'Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403' };
  const schedule = await fetchLegistarCitySchedule({
    ...config, fetchMunicipalSchedule: day => sunnyvaleCalendarSchedule(sunnyvaleIcal, day),
  }, today, denial);
  const { meeting, health } = cityMeetingOutcome('Legistar / ' + config.municipalProvider, schedule, previous, today);
  assert.equal(health.legistarDeniedAt, denial.observedAt);
  assert.equal(health.status, 'ok');
  assert.equal(health.retainedDates, undefined);
  assert.equal(nextCouncilMeeting(meeting, '2027-01-12').startTime, '17:30');
  const retreat = nextCouncilMeeting(meeting, '2027-01-13');
  assert.equal(retreat.bodyName, 'City Council Retreat');
  assert.equal(retreat.date, '2027-01-14');
  assert.equal(retreat.startTime, '08:30');
  assert.equal(retreat.confirmation.sourceUrl, SUNNYVALE_CALENDAR_FEED);
  assert.deepEqual(nextCouncilMeeting(meeting, '2027-01-14'), retreat);
  assert.equal(nextCouncilMeeting(meeting, '2027-01-15'), null);
});

test('Sunnyvale excludes retreat committees, tentative, closed and cancelled sessions', () => {
  const today = '2027-01-13';
  const field = 'SUMMARY:City Council Retreat';
  const confirmed = '20270114T163000Z\r\nSTATUS:CONFIRMED';
  for (const calendar of [
    sunnyvaleIcal.replace(field, field + ' Planning Committee'),
    sunnyvaleIcal.replace(confirmed, '20270114T163000Z\r\nSTATUS:TENTATIVE'),
    sunnyvaleIcal.replace('Special Meeting: Council Retreat', 'Special Meeting: Closed Session'),
  ]) {
    assert.equal(sunnyvaleCalendarSchedule(calendar, today).meeting.date, '2027-02-09');
  }
  for (const calendar of [
    sunnyvaleIcal.replace(field, 'SUMMARY:Canceled - City Council Retreat'),
    sunnyvaleIcal.replace(confirmed, '20270114T163000Z\r\nSTATUS:CANCELLED'),
  ]) {
    const cancelled = sunnyvaleCalendarSchedule(calendar, today);
    assert.equal(cancelled.meeting.date, '2027-02-09');
    assert.ok(cancelled.cancellations.some(slot => slot.date === '2027-01-14' && slot.scheduledTime === '08:30'));
  }
});

test('an empty, invalid or denied Sunnyvale subscription preserves the existing failure guard', async t => {
  const today = '2026-12-09';
  const first = '2027-01-12';
  const previous = sunnyvaleCalendarSchedule(sunnyvaleIcal, today).meeting;
  const config = LEGISTAR_CITIES.find(({ city }) => city === 'sunnyvale');
  let response = () => new Response(null, { status: 403 });
  t.mock.method(globalThis, 'fetch', async url =>
    url === SUNNYVALE_CALENDAR_FEED ? response() : new Response(null, { status: 403 }));
  for (const failure of [
    { body: null, status: 403, error: /Sunnyvale calendar HTTP 403/ },
    { body: '<html>Unavailable</html>', status: 200, error: /city schedule/ },
    {
      body: sunnyvaleIcal.replace(/BEGIN:VEVENT[\s\S]*END:VEVENT\r\n/, ''), status: 200,
      error: /did not confirm a future public council meeting/,
    },
  ]) {
    response = () => new Response(failure.body, { status: failure.status });
    const schedule = await fetchLegistarCitySchedule(config, today);
    assert.match(schedule.detail, failure.error);
    const outcome = cityMeetingOutcome('Legistar', schedule, previous, today);
    assert.equal(outcome.health.status, 'error');
    assert.deepEqual(outcome.health.retainedDates, [first, '2027-01-14']);
    assert.deepEqual(outcome.meeting, previous);
  }
  const expired = sunnyvaleCalendarSchedule(sunnyvaleIcal, '2027-04-15');
  assert.equal(expired.meeting, null);
  assert.match(expired.detail, /did not confirm a future public council meeting/);
});

test('a scoped rerun reuses only a recent paired denial and still checks the municipal calendar', async t => {
  const observedAt = '2026-12-13T05:36:09Z';
  const now = new Date('2026-12-13T11:30:00Z');
  const detail = 'Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403: https://mountainview.legistar.com/Calendar.aspx';
  const denial = recentLegistarDenial({ detail: detail + ' | old archive finding' }, observedAt, now);
  assert.deepEqual(denial, { observedAt, detail });
  for (const value of [detail.replace('403', '503'), 'Legistar Web API: HTTP 403', undefined]) {
    assert.equal(recentLegistarDenial({ detail: value }, observedAt, now), null);
  }
  assert.equal(recentLegistarDenial({ detail }, '2026-12-13T12:00:00Z', now), null);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => { requests.push(url); throw Error('unexpected request'); });
  const config = LEGISTAR_CITIES.find(c => c.city === 'mountain-view');
  const schedule = await fetchLegistarCitySchedule(config, '2026-12-13', denial);
  const { health } = cityMeetingOutcome('Legistar', schedule, null, '2026-12-13');
  assert.equal(health.status, 'error');
  assert.equal(health.legistarDeniedAt, observedAt);
  assert.equal(recentLegistarDenial(health, now.toISOString(), new Date('2026-12-13T17:36:09Z')), null);
  const cancellations = [{ date: '2026-12-15', scheduledTime: '18:30' }];
  const city = { ...config, fetchMunicipalSchedule: async () => ({ cancellations }) };
  assert.deepEqual((await fetchLegistarCitySchedule(city, '2026-12-13', denial)).cancellations, cancellations);
  assert.deepEqual(requests, []);
});

test('Mountain View test meetings cannot become upcoming meetings through the feed or calendar', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'mountain-view');
  const html = '<table id="x_gridUpcomingMeetings_ctl00"><tr id="x_gridUpcomingMeetings_ctl00__0">' +
    '<td>City Council</td><td>12/11/2026</td><td></td><td>3:00 PM</td>' +
    '<td>Chambers<br><em>TEST MEETING</em></td><td>Meeting details</td><td>Final</td></tr></table>';
  t.mock.method(globalThis, 'fetch', async url => url.includes('Calendar.aspx') ? new Response(html) :
    Response.json([{ EventId: 3672, EventDate: '2026-12-11', EventTime: '3:00 PM',
      EventBodyName: 'City Council', EventComment: 'TEST MEETING', EventAgendaStatusName: 'Final' }]));
  const schedule = await fetchLegistarCitySchedule(config, '2026-12-10');
  assert.equal(schedule.meeting, null);
  assert.deepEqual(schedule.cancellations, []);
  assert.equal(schedule.detail, '');
});

test('the archive flags changes without replacing Santa Clara’s confirmed public time or treating a closed block as public', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'santa-clara');
  const date = '2026-12-15', today = '2026-12-13';
  const source = 'https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4896';
  const slot = confirmMeeting({ date, bodyName: config.body, startTime: '19:00', closedSession: false, url: source },
    { provider: 'City calendar', sourceUrl: source });
  const original = structuredClone(slot);
  const row = { ext_id: '4896', body_name: config.body, date, time: '5:30 PM', status: 'Final', source_url: source, item_count: 2 };
  let rows = [row], comment = '', time = '7:00 PM';
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /\n');
    if (url.includes('/api/')) return Response.json({ results: rows });
    if (url.endsWith('/meetings')) return new Response(`<a href="/ca/santa-clara/meeting/531312">
      <span class="row-title">${config.body}</span><span class="row-meta">Dec 15, 2026</span></a>`);
    return new Response(`<h1 class="doc">${config.body}</h1><div class="docmeta"><span>December 15, 2026</span>
      <span>5:30 PM</span><span>Final</span><span>${comment}</span></div><a href="${source}">Official record ↗</a>
      <h2 class="sec">Agenda — 2 items</h2><ol class="agenda">
      <li id="item-1"><span class="num">1</span><span class="t">Closed Session - 5:30 PM | Regular Meeting - ${time}</span></li>
      <li id="item-2"><span class="num">2</span><span class="t">Meeting disclosures</span></li></ol>`);
  });
  const check = () => checkRetainedCouncilDates(config, [slot], today);
  assert.match(await check(), /agenda lists 19:00 PT/);
  time = '7:30 PM';
  assert.match(await check(), /public time differs \(19:30 PT\)/);
  comment = 'CANCELLED';
  assert.match(await check(), /check cancellation/);
  for (const changes of [{ status: 'Postponed' }, { location: 'Meeting Cancelled' }, { time: 'Canceled' }]) {
    rows = [{ ...row, ...changes }];
    assert.match(await check(), /possible cancellation/);
  }
  rows = [{ ...row, date: '2026-12-14' }];
  assert.match(await check(), /no matching council listing.*additional council listing/);
  rows = [row, { ...row, ext_id: '5226' }];
  assert.match(await check(), /ambiguous/);
  assert.deepEqual(slot, original);
});

test('the upcoming archive check reads both agenda layouts and preserves a confirmed date with no public start', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'san-jose');
  const date = '2027-01-12', today = '2027-01-01';
  const source = 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=8325';
  const slot = confirmMeeting({ date, bodyName: config.body, startTime: null, closedSession: false, url: source },
    { provider: 'City calendar', sourceUrl: source });
  const outcome = cityMeetingOutcome('Legistar', { meeting: null, detail: 'Legistar HTTP 403' }, slot, today);
  const row = { ext_id: '8325', body_name: config.body, date, time: '1:30 PM', status: 'Final', source_url: source, item_count: 2 };
  let comment = '', currentMarkup = false;
  let secondItem = '<li id="item-2"><span class="num">2</span><span class="t">Park improvements</span></li>';
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /\n');
    if (url.includes('/api/')) return Response.json({ results: [row] });
    if (url.endsWith('/meetings')) return new Response('<a href="/ca/san-jose/meeting/540706">' +
      '<span class="row-title">City Council</span><span class="row-meta">Jan 12, 2027</span></a>');
    return new Response(`<h1 class="doc">City Council</h1><div class="docmeta">
      <span>January 12, 2027</span><span>1:30 PM</span><span>Final</span><span>${comment}</span></div>
      <a href="${source}">Official record ↗</a>
      <h2 class="sec">Agenda${currentMarkup ? "," : " —"} 2 items</h2><ol class="agenda${currentMarkup ? " rec-agenda" : ""}">
      <li id="item-1"><span class="num">1</span><span class="t">Street repairs</span></li>${secondItem}</ol>`);
  });
  const check = async expected => {
    const result = await withCouncilArchiveCheck(config, outcome, today);
    assert.deepEqual(result.meeting, slot);
    assert.equal(result.health.status, 'error');
    assert.deepEqual(result.health.retainedDates, [date]);
    assert.match(result.health.detail, expected);
  };
  await check(/public start unclear/);
  currentMarkup = true;
  await check(/Docket City \(archive only\): 2027-01-12 public start unclear/);
  comment = 'Closed Session';
  await check(/check closed session \(event 8325\)/);
  comment = '';
  secondItem = '';
  await check(/agenda check failed \(Docket City agenda items are missing or incomplete/);
});

test('the archive flags later dates and withdrawals even after the last confirmed slot expires', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'mountain-view');
  const row = (id, date, status = 'Final') => ({
    body_name: config.body, date, status, ext_id: String(id), item_count: 5,
    source_url: `https://mountainview.legistar.com/MeetingDetail.aspx?LEGID=${id}`,
  });
  const slots = [{ date: '2026-12-15', bodyName: config.body, legistarEventId: 3371 }];
  let rows = [
    row(3371, '2026-12-17'), row(3372, '2027-01-12', 'Postponed'),
    row(3373, '2027-05-01'), row(3374, '2026-12-04'), row(3375, '2026-12-32'),
    { ...row(3376, '2026-12-21'), body_name: 'City Council Closed Session' },
    { ...row(3377, '2026-12-22'), source_url: 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=3377' },
  ];
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url);
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /\n');
    return Response.json({ results: rows });
  });
  const report = await checkRetainedCouncilDates(config, slots, '2026-12-14');
  assert.match(report, /2026-12-15 no matching council listing/);
  assert.match(report, /2026-12-17.*3371/);
  const failure = { detail: 'Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403' };
  const outcome = cityMeetingOutcome('Legistar', failure, null, '2026-12-16');
  const after = await withCouncilArchiveCheck(config, outcome, '2026-12-16');
  assert.equal(after.meeting, null);
  assert.equal(after.health.status, 'error');
  assert.match(after.health.detail, /Legistar calendar: HTTP 403 \| Docket City \(archive only\):/);
  assert.match(after.health.detail, /2026-12-17.*3371/);
  assert.match(after.health.detail, /2027-01-12 possible cancellation or postponement/);
  assert.doesNotMatch(after.health.detail, /337[3-7]/);
  assert.equal(outcome.health.detail, failure.detail);
  rows = [row(3371, '2026-12-15', 'Cancelled'), row(3378, '2026-12-15')];
  const ambiguous = await checkRetainedCouncilDates(config, slots, '2026-12-14');
  assert.match(ambiguous, /ambiguous council listing/);
  assert.match(ambiguous, /possible cancellation or postponement.*3371/);
  rows = [row(3379, '2026-12-11')];
  assert.match(await checkRetainedCouncilDates(config, [], '2026-12-16'), /no additional council listing/);
  const empty = cityMeetingOutcome('Legistar', { meeting: null }, null, '2026-12-16');
  assert.equal(await withCouncilArchiveCheck(config, empty, '2026-12-16'), empty);
  const sunnyvale = LEGISTAR_CITIES.find(c => c.city === 'sunnyvale');
  assert.equal(await withCouncilArchiveCheck(sunnyvale, outcome, '2026-12-16'), outcome);
  assert.equal(requests.length, 8);
  assert.ok(requests.every(url => url.endsWith('/robots.txt') || url.endsWith('/mountain-view/meetings?limit=60')));
});

test('an explicit Legistar cancellation still clears a published date during a calendar failure', async t => {
  const today = '2026-12-07', date = '2026-12-08';
  const url = 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=417';
  const previous = confirmMeeting({ date, legistarEventId: 417, startTime: '13:30', bodyName: 'City Council', url },
    { provider: 'legistar', sourceUrl: url });
  t.mock.method(globalThis, 'fetch', async () => Response.json([
    { EventId: 417, EventDate: date, EventBodyName: 'City Council', EventTime: '1:30 PM', EventAgendaStatusName: 'Cancelled' },
  ]));
  const schedule = await findLegistarCouncilMeeting(
    () => fetchLegistarSchedule('sanjose', 'sanjose', 'City Council', today),
    async () => { throw Error('HTTP 503'); },
  );
  const outcome = cityMeetingOutcome('Legistar', schedule, previous, today);
  assert.equal(outcome.meeting, null);
  assert.deepEqual(outcome.health.cancellations, [{ date, scheduledTime: '13:30', legistarEventId: 417 }]);
  assert.equal(outcome.health.status, 'error');
  assert.equal(outcome.health.retainedDates, undefined);
});

test('a council cancellation or postponement notice cannot become a confirmed appointment', async t => {
  const today = '2026-12-14', date = '2026-12-15';
  let row;
  const itemRequests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    if (!url.endsWith('/EventItems')) return Response.json([row]);
    itemRequests.push(url);
    return Response.json([]);
  });
  for (const city of ['san-jose', 'mountain-view', 'santa-clara']) {
    const { client, site, body } = LEGISTAR_CITIES.find(c => c.city === city);
    const url = `https://${site}.legistar.com/MeetingDetail.aspx?LEGID=417`;
    const previous = confirmMeeting({ date, startTime: '18:30', bodyName: body, url },
      { provider: 'City calendar', sourceUrl: url });
    const event = { EventDate: date, EventId: 417, EventBodyName: body, EventTime: '6:30 PM', EventInSiteURL: url };
    const feed = () => fetchLegistarSchedule(client, site, body, today);
    for (const notice of [{ EventAgendaStatusName: 'Notice of Cancellation' },
      { EventAgendaStatusName: 'Postponement' }, { EventComment: 'Meeting Cancellation Notice' },
      { EventDescription: 'NOTICE OF POSTPONEMENT' },
      { EventAgendaStatusName: 'Cancellation Notice - Final' },
      { EventAgendaStatusName: 'Postponement Notice – Final' }]) {
      row = { ...event, ...notice };
      const schedule = await findLegistarCouncilMeeting(feed, async () => { throw Error('HTTP 403'); });
      const result = cityMeetingOutcome('Legistar', schedule, previous, today);
      assert.equal(result.meeting, null);
      assert.equal(result.health.status, 'error');
      assert.equal(result.health.cancellations[0].legistarEventId, 417);
    }
    assert.deepEqual(itemRequests, []);
    row = { ...event, EventComment: 'Discussion of cancellation of a contract and postponement of a hearing' };
    assert.equal((await feed()).meeting.date, date);
    assert.equal(itemRequests.pop(), `https://webapi.legistar.com/v1/${client}/Events/417/EventItems`);
  }
});

test('a final postponement notice on the public calendar withdraws only the old slot during an API outage', async t => {
  const city = LEGISTAR_CITIES.find(c => c.city === 'mountain-view');
  const previous = confirmMeeting({
    date: '2026-12-15', startTime: '18:30', bodyName: city.body, url: 'https://mountainview.legistar.com/Calendar.aspx',
  }, { provider: 'City calendar', sourceUrl: 'https://mountainview.legistar.com/Calendar.aspx' });
  const row = (index, date, agenda) => `<tr id="x_gridUpcomingMeetings_ctl00__${index}">
    <td>City Council</td><td>${date}</td><td></td><td>6:30 PM</td>
    <td>City Hall</td><td>Details</td><td>${agenda}</td></tr>`;
  t.mock.method(globalThis, 'fetch', async url => url === previous.url
    ? new Response(`<table id="x_gridUpcomingMeetings_ctl00">
        ${row(0, '12/15/2026', 'Postponement Notice - Final')}
        ${row(1, '12/17/2026', 'Final')}
      </table>`)
    : new Response('', { status: 403 }));
  const today = '2026-12-14';
  const schedule = await fetchLegistarCitySchedule(city, today);
  const { meeting, health } = cityMeetingOutcome('Legistar', schedule, previous, today);
  assert.equal(meeting.date, '2026-12-17');
  assert.equal(meeting.following, undefined);
  assert.deepEqual(health.cancellations, [{ date: '2026-12-15', scheduledTime: '18:30' }]);
  assert.match(health.detail, /Legistar Web API: HTTP 403/);
});

test('an exact San José public record follows a moved meeting even without an API event number', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'san-jose');
  const base = 'https://sanjose.legistar.com/MeetingDetail.aspx';
  const guid = 'A02918C1-4B7D-4B88-9F21-582D80561D48';
  const old = `${base}?GUID=${guid}&ID=1427106&Options=&Search=`;
  const previous = confirmMeeting({ date: '2026-12-15', startTime: '13:30', bodyName: config.body, url: old },
    { provider: 'City calendar', sourceUrl: old });
  let href = `${base}?ID=1427106&GUID=${guid.toLowerCase()}`, note = '';
  t.mock.method(globalThis, 'fetch', async url => {
    if (url !== config.departmentCalendar) return new Response('', { status: 403 });
    return new Response(`<td><a href="#2026-12-17" class="rsDateHeader">17</a>
      <a id="m_hypMeetingDetail" href="${href}">City Council 2:00 PM</a><em>${note}</em></td>`);
  });
  const check = async () => cityMeetingOutcome('Legistar', await fetchLegistarCitySchedule(config, '2026-12-14'),
    previous, '2026-12-14');
  const changed = await check();
  assert.equal(changed.meeting.date, '2026-12-17');
  assert.equal(changed.meeting.startTime, '14:00');
  assert.equal(changed.meeting.following, undefined);
  assert.match(changed.health.detail, /Legistar Web API: HTTP 403/);
  note = 'Notice of Postponement';
  assert.equal((await check()).meeting, null);
  for (const other of [`${base}?LEGID=1427106`, `${base}?ID=1427106`, old.replace('A02918', 'B02918'),
    old.replace('sanjose', 'mountainview'), old + '&ID=1', config.departmentCalendar]) {
    href = other;
    assert.deepEqual((await check()).meeting, previous);
  }
});

test('Santa Clara uses the public start in the same event’s agenda, even if both calendars list the closed opening', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'santa-clara');
  const url = 'https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4896&GID=693';
  let order = 'Closed Session - 5:30 PM | Regular Meeting - 7:00 PM';
  const business = 'Consider adoption of a replacement housing ordinance';
  const requests = [];
  t.mock.method(globalThis, 'fetch', async target => {
    requests.push(target);
    if (target.endsWith('/Calendar.aspx')) return new Response(`<table id="x_gridUpcomingMeetings_ctl00">
      <tr id="x_gridUpcomingMeetings_ctl00__0"><td>${config.body}</td><td>12/15/2026</td><td></td>
      <td>5:30 PM</td><td>City Hall</td><td><a href="${url}">Details</a></td><td>Final</td></tr></table>`);
    if (target.endsWith('/EventItems')) return Response.json([
      { EventItemAgendaSequence: 1, EventItemTitle: order },
      { EventItemAgendaSequence: 2, EventItemTitle: business, EventItemAgendaNumber: '3.' },
    ]);
    return Response.json([{ EventDate: '2026-12-15', EventId: 4896, EventBodyName: config.body,
      EventInSiteURL: url, EventTime: '5:30 PM', EventAgendaStatusName: 'Final' }]);
  });
  const read = async () => (await fetchLegistarCitySchedule(config, '2026-12-14')).meeting;
  const first = await read();
  assert.equal(first.startTime, '19:00');
  assert.equal(first.closedSessionStart, '17:30');
  assert.equal(first.agendaItems[0].title, business);
  assert.equal(requests.length, 3);
  order = 'Closed Session - 5:30 PM | Regular Meeting - 7:30 PM';
  assert.equal((await read()).startTime, '19:30');
  order = 'Closed Session - 4:30 PM | Regular Meeting - 7:30 PM';
  assert.equal((await read()).startTime, '17:30');
});

test('a Santa Clara public agenda must match the date before it can change the public time', async t => {
  const config = LEGISTAR_CITIES.find(c => c.city === 'santa-clara');
  const url = 'https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=4896';
  let printed = '12/15/2026';
  t.mock.method(globalThis, 'fetch', async target => {
    if (target === url) return new Response(`<span id="x_lblDate">${printed}</span>
      <tr id="x_gridMain_ctl00__1"><td></td><td></td><td></td><td></td><td></td>
      <td>Closed Session - 5:30 PM | Regular Meeting - 7:00 PM</td></tr>`);
    if (target.endsWith('/Calendar.aspx')) return new Response(`<table id="x_gridUpcomingMeetings_ctl00">
      <tr id="x_gridUpcomingMeetings_ctl00__0"><td>${config.body}</td><td>12/15/2026</td><td></td>
      <td>5:30 PM</td><td>City Hall</td><td><a href="${url}">Details</a></td><td>Final</td></tr></table>`);
    return new Response('', { status: 403 });
  });
  const read = async () => (await fetchLegistarCitySchedule(config, '2026-12-14')).meeting;
  const first = await read();
  assert.equal(first.startTime, '19:00');
  assert.deepEqual(first.agendaItems, []);
  printed = '12/08/2026';
  assert.equal((await read()).startTime, '17:30');
});

test('an incomplete schedule retains only current dates without an observed replacement', () => {
  const today = '2026-12-08';
  const url = 'https://sanjose.legistar.com/Calendar.aspx';
  const slot = (date, legistarEventId, startTime = '13:30') =>
    confirmMeeting({ date, legistarEventId, startTime, bodyName: 'City Council', url },
      { provider: 'legistar', sourceUrl: url });
  const next = slot('2026-12-08', 1);
  const following = slot('2026-12-15', 2);
  const previous = { ...next, following };
  const detail = 'Legistar calendar: HTTP 403';
  const resolve = meeting => cityMeetingOutcome('Legistar', { meeting, detail }, previous, today);

  assert.deepEqual(resolve(null).meeting, previous);
  assert.deepEqual(resolve(null).health.retainedDates, [next.date, following.date]);
  assert.deepEqual(resolve(slot(next.date, 1, '15:00')).meeting, { ...slot(next.date, 1, '15:00'), following });
  const moved = slot('2026-12-09', 1);
  assert.deepEqual(resolve(moved).meeting, { ...moved, following });
  const after = cityMeetingOutcome('Legistar', { meeting: null, detail }, previous, '2026-12-09');
  assert.deepEqual(after.meeting, following);
  assert.deepEqual(after.health.retainedDates, [following.date]);
  assert.deepEqual(cityMeetingOutcome('Legistar', { meeting: null }, previous, today),
    { meeting: null, health: { provider: 'Legistar', status: 'no-meeting' } });
});

test('an outage keeps the latest started sitting for digest verification and rolls forward on Pacific time', () => {
  const today = '2026-12-11';
  const url = 'https://santaclara.legistar.com/Calendar.aspx';
  const previous = confirmMeeting({ date: today, startTime: '15:00', closedSession: false,
    bodyName: 'City Council and Authorities Concurrent', url }, { provider: 'Legistar', sourceUrl: url });
  const failure = { meeting: null, detail: 'Legistar: HTTP 403' };
  const resolve = (schedule, generatedAt) => cityMeetingOutcome('Legistar', schedule, previous, today, { generatedAt });
  assert.equal(santaClaraDecemberSchedule(failure, previous, today, '14:59'), failure);
  assert.deepEqual(resolve(failure, '2026-12-11T22:59:00Z').meeting, previous);
  assert.equal(resolve(failure, '2026-12-11T23:00:00Z').meeting, null);
  const fromAgenda = santaClaraDecemberSchedule(failure, previous, today, '20:10');
  const { meeting, health } = resolve(fromAgenda, '2026-12-12T04:10:00Z');
  assert.equal(meeting.date, '2026-12-15');
  assert.equal(meeting.startTime, '19:00');
  assert.equal(health.status, 'error');
  assert.deepEqual(health.lastStarted, previous);
  assert.equal(health.retainedDates, undefined);
  const rerun = cityMeetingOutcome('Legistar', failure, meeting, '2026-12-12', {
    generatedAt: '2026-12-13T04:00:00Z', lastStarted: health.lastStarted,
  });
  assert.deepEqual(rerun.health.retainedDates, ['2026-12-15']);
  assert.deepEqual(rerun.health.lastStarted, previous);
  for (const update of [{ ...failure, meeting }, { ...failure, cancellations: [{ date: meeting.date }] }]) {
    assert.equal(santaClaraDecemberSchedule(update, previous, today, '20:10'), update);
  }
  assert.equal(santaClaraDecemberSchedule(failure, previous, '2026-12-12', '20:10'), failure);
  const cancelled = resolve({ ...failure, cancellations: [{ date: today }] }, '2026-12-12T04:10:00Z');
  assert.equal(cancelled.health.lastStarted, undefined);
});

test('Campbell falls back to the dated city calendar and skips closed and cancelled sessions', async t => {
  const event = (id, title, time) => `<li class="calendar-list-event">
    <h3><a href="/m/calendar/event/detail/${id}">${title}</a></h3>
    <div>${time} - No set end time</div><div class="calendar-location-content">Council Chamber</div>
  </li>`;
  t.mock.method(globalThis, 'fetch', async url => {
    const calendar = new URL(url);
    assert.equal(calendar.origin, 'https://campbellca.gov');
    assert.equal(calendar.searchParams.get('cat'), '22');
    assert.equal(calendar.searchParams.get('endDate'), '01/17/2027');
    return new Response(`<ul id="categories-options"></ul>
      <div id="calendar-events-header-2026-11-24"></div>
      ${event(1, 'City Council Regular Meeting - Cancelled', '7:00 PM')}
      <div id="calendar-events-header-2026-12-01"></div>
      ${event(2, 'City Council Executive Session', '6:30 PM')}
      ${event(3, 'City Council Regular Meeting', '7:00 PM')}`);
  });
  const meeting = await findNextCouncilMeeting(async () => null, () => fetchCampbellCalendar('2026-11-18'));
  assert.equal(meeting.date, '2026-12-01');
  assert.equal(meeting.startTime, '19:00');
  assert.equal(meeting.location, 'Council Chamber');
  assert.equal(meeting.url, 'https://campbellca.gov/m/calendar/event/detail/3');
  assert.match(meeting.confirmation.sourceUrl, /campbellca\.gov\/m\/calendar\?/);
});

test('Campbell uses explicit council schedule dates when the live calendars cannot confirm one', async t => {
  const url = 'https://www.campbellca.gov/189/City-Council';
  t.mock.method(globalThis, 'fetch', async requested => {
    assert.equal(requested, url);
    return new Response(
      '<h2>Meetings</h2><p>7:00 p.m.</p>'
      + '<p><strong>2026 CITY COUNCIL MEETING DATES</strong></p>'
      + '<p>November 2 (Monday)<br>November 17</p>'
      + '<p>December 1<br>December 15</p>'
      + '<p>January 5, 2027 (Meeting cancelled)<br>January 19, 2027&nbsp;</p>'
      + '<h2>State of the City</h2><p>January 12</p>',
    );
  });
  const next = await fetchCampbellCouncilSchedule('2026-12-02');
  assert.equal(next.date, '2026-12-15');
  assert.equal(next.startTime, null);
  assert.equal(next.location, null);
  assert.equal(next.confirmation.sourceUrl, url);
  assert.equal(next.confirmation.provider, 'campbell-council-schedule');
  // The cancelled January 5 date is skipped for the meeting after it too.
  assert.equal(next.following.date, '2027-01-19');
  assert.equal(next.following.confirmation.provider, 'campbell-council-schedule');
  const following = await fetchCampbellCouncilSchedule('2026-12-02', new Set(['2026-12-15']));
  assert.equal(following.date, '2027-01-19');
  assert.equal(await fetchCampbellCouncilSchedule('2027-01-20'), null);
});

test('Campbell schedule recovery fails with undated council information', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<h2>Meetings</h2><p>First and third Tuesday</p>'));
  await assert.rejects(fetchCampbellCouncilSchedule('2026-12-02'), /Missing Campbell City Council meeting schedule/);
});

test('Palo Alto selects the first public special or regular event and checks robots before reading its detail', async t => {
  const special = '/Events-Directory/City-Clerk/2026/Special-Meeting';
  const regular = '/Events-Directory/City-Clerk/2026/City-Council-Meeting';
  const excluded = '/Events-Directory/City-Clerk/2027/City-Council-Meeting';
  const card = (url, title, day, month, year = '2026') => `
    <article><a href="${url}"><h2 class="list-item-title">${title}</h2>
    <span class="part-date">${day}</span><span class="part-month">${month}</span><span class="part-year">${year}</span>
    <p class="list-item-address">Community Meeting Room,&nbsp;250 Hamilton Ave</p></a></article>`;
  const index = cards => `${cards.length} Result(s) Found ${cards.join('')}`;
  let totalDetails = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://www.paloalto.gov');
    if (parsed.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /Events-Directory/City-Clerk/2027/*\n');
    if (url.includes('Nov%2018')) {
      if (url.includes('pageindex=2')) {
        return new Response(index([
          card(special, 'City Council Meeting', '30', 'Nov'),
          card(regular, 'City Council Meeting', '7', 'Dec'),
        ]) + ' Page 2 of 2');
      }
      return new Response(index([
        card('/Events-Directory/City-Clerk/2026/Committee', 'Finance Committee', '19', 'Nov'),
        card('/Events-Directory/City-Clerk/2026/Cancelled', 'Canceled City Council Meeting', '23', 'Nov'),
      ]) + ' Page 1 of 2');
    }
    if (url.includes('Dec%201')) return new Response(index([card(regular, 'City Council Meeting', '7', 'Dec')]));
    if (url.includes('Jan%201')) return new Response(index([card(excluded, 'City Council Meeting', '11', 'Jan', '2027')]));
    assert.ok([special, regular].includes(parsed.pathname), url);
    totalDetails++;
    const [month, day] = parsed.pathname === special ? ['11', '30'] : ['12', '7'];
    return new Response(`<h1>City Council Meeting</h1><li data-start-year='2026' data-start-month='${month}'
      data-start-day='${day}' data-start-hour='17' data-start-mins='30'>City Council</li>`);
  });
  const november = await fetchPaloAltoMeeting('2026-11-18');
  assert.equal(november.date, '2026-11-30');
  assert.equal(november.startTime, '17:30');
  assert.equal(november.location, 'Community Meeting Room');
  assert.ok(november.url.endsWith(special));
  // The meeting after it is read from its own detail page too.
  assert.equal(november.following.date, '2026-12-07');
  assert.equal(november.following.startTime, '17:30');
  assert.ok(november.following.url.endsWith(regular));
  assert.equal(november.following.confirmation.observedDate, '2026-12-07');
  assert.equal(november.following.following, undefined);
  const december = await fetchPaloAltoMeeting('2026-12-01');
  assert.equal(december.date, '2026-12-07');
  assert.equal(december.startTime, '17:30');
  assert.equal(december.following, undefined);
  const january = await fetchPaloAltoMeeting('2027-01-01');
  assert.equal(january.date, '2027-01-11');
  assert.equal(january.startTime, null);
  assert.match(january.confirmation.sourceUrl, /Events-Directory\?/);
  assert.equal(totalDetails, 3);
});

test('Palo Alto empty directory rechecks permitted details, preserves excluded dates and reports incomplete coverage', async t => {
  const today = '2026-12-11';
  const slot = date => {
    const url = 'https://www.paloalto.gov/Events-Directory/City-Clerk/' + date.slice(0, 4) + '/City-Council-Meeting';
    return confirmMeeting({ date, url, bodyName: 'City Council Meeting', startTime: '16:30', closedSession: false },
      { provider: 'palo-alto-city-calendar', sourceUrl: url });
  };
  const previous = { ...slot('2026-12-14'), following: slot('2027-01-11') };
  const calls = [];
  let title = 'City Council Meeting';
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /Events-Directory/City-Clerk/2027/*\n');
    if (url.includes('Events-Directory?')) return new Response('<p class="no-item-text">No results found. Please try searching again.</p>');
    return new Response(`<h1>${title}</h1><li data-start-year="2026" data-start-month="12" data-start-day="14"
      data-start-hour="17" data-start-mins="15"></li>`);
  });
  const read = async () => cityMeetingOutcome('Palo Alto', await fetchPaloAltoSchedule(today, previous), previous, today);
  const { meeting, health } = await read();
  assert.equal(meeting.startTime, '17:15');
  assert.deepEqual(meeting.following, previous.following);
  assert.deepEqual(health.retainedDates, ['2027-01-11']);
  assert.equal(health.status, 'error');
  assert.match(health.detail, /returned no results/);
  title = 'Canceled City Council Meeting';
  const cancelled = await read();
  assert.deepEqual(cancelled.meeting, previous.following);
  assert.equal(cancelled.health.cancellations[0].date, '2026-12-14');
  assert.ok(!calls.includes(previous.following.url));
});

test('Saratoga reads the first public session from the dated English agenda', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-18T09:07:06Z') });
  const base = 'https://www.saratoga.ca.us';
  const index = `${base}/AgendaCenter/City-Council-13`;
  const agenda = '/AgendaCenter/ViewFile/Agenda/_11182026-1496';
  const cancelled = '/AgendaCenter/ViewFile/Agenda/_11182026-1497';
  const calls = [];
  let pdf = 'SARATOGA CITY COUNCIL\nREGULAR MEETING\nNovember 18, 2026\n'
    + '5:30 PM CLOSED SESSION\nMeeting Room | 13777 Fruitvale Avenue\n'
    + '6:00 PM JOINT SESSION\nCity Hall, Linda Callon Conference Room | 13777 Fruitvale Avenue\n'
    + '7:00 PM REGULAR SESSION\nSaratoga Civic Theater, Council Chambers | 13777 Fruitvale Avenue\n';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);
    if (url === `${base}${agenda}`) {
      assert.equal(options.redirect, 'error');
      return new Response('%PDF-1.7');
    }
    assert.equal(url, index);
    return new Response(`
      <a href="/AgendaCenter/ViewFile/Agenda/_11042026-1490">City Council Regular Meeting Agenda</a>
      <strong aria-label="Agenda for November 18, 2026"><abbr title="November">Nov</abbr> 18, 2026</strong>
      <a href="${cancelled}">Agenda</a>
      <a aria-label="November 18, 2026, Notice of Cancellation" href="${cancelled}">Agenda</a>
      <a href="/AgendaCenter/ViewFile/Agenda/_11182026-1498">City Council Meeting Chinese Agenda</a>
      <a href="${agenda}">City Council Regular Meeting Agenda</a>
      <a href="${agenda}">Agenda</a>
    `);
  });
  const options = { sleep: async ms => calls.push(ms), pdfToText: async () => pdf };
  const meeting = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.deepEqual(calls, [index, 10_000, `${base}${agenda}`]);
  assert.equal(meeting.date, '2026-11-18');
  assert.equal(meeting.displayDate, 'Wed, Nov 18');
  assert.equal(meeting.startTime, '18:00');
  assert.equal(meeting.location, 'City Hall, Linda Callon Conference Room');
  assert.equal(meeting.url, `${base}${agenda}`);
  assert.equal(meeting.confirmation.sourceUrl, meeting.url);

  pdf = pdf.replace('November 18, 2026', 'November 4, 2026');
  const dateOnly = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.equal(dateOnly.date, '2026-11-18');
  assert.equal(dateOnly.startTime, null);
  assert.equal(dateOnly.location, null);
});


test('Saratoga falls back to exact council dates before agendas post and honors cancellation notices', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-03T09:07:06Z') });
  const base = 'https://www.saratoga.ca.us';
  const index = base + '/AgendaCenter/City-Council-13';
  const scheduleUrl = base + '/241/City-Council';
  const calls = [];
  let cancel = false;
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);
    if (url === index) {
      return new Response('<a href="/AgendaCenter/ViewFile/Agenda/_12022026-1498">City Council Regular Meeting Agenda</a>'
        + (cancel ? '<a href="/AgendaCenter/ViewFile/Agenda/_12072026-1500">Notice of Cancellation</a>' : ''));
    }
    assert.equal(url, scheduleUrl);
    return new Response(`
      <div data-event-list-row="true">
      <input type="hidden" value="[&quot;2026-12-07&quot;,&quot;2026-12-16&quot;]" name="day-list" />
      <ol>
        <li data-event-i-d="2669">
          <h4 class="widgetTitle">Mon, Dec. 7</h4>
          <div><strong><a href="/Calendar.aspx?EID=2669">City Council Meeting - Special Meeting; Election Results – Reorganization</a></strong></div>
        </li>
        <li data-event-i-d="2518">
          <h4 class="widgetTitle">Wed, Dec. 16</h4>
          <div><strong><a href="/Calendar.aspx?EID=2518">City Council Meeting - Regular Meeting</a></strong></div>
        </li>
      </ol></div>
    `);
  });
  const options = { scheduleUrl, sleep: async ms => calls.push(ms) };
  const special = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.deepEqual(calls, [index, 10_000, scheduleUrl]);
  assert.equal(special.date, '2026-12-07');
  assert.equal(special.startTime, null);
  assert.equal(special.url, base + '/Calendar.aspx?EID=2669');
  assert.equal(special.confirmation.sourceUrl, scheduleUrl);

  cancel = true;
  const next = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.equal(next.date, '2026-12-16');
});

// Calendar widget as captured on the city's Council page on December 20, 2026.
const saratogaWidget = `
  <div class="row   narrow" data-event-list-row="true" style="">
    <input type="hidden" value="[&quot;2027-01-19&quot;,&quot;2027-02-03&quot;,&quot;2027-02-17&quot;]" name="day-list" />
    <div class="col col1 first last">
      <ol class="semanticList bullets">
        <li class="widgetItem inlineTitle " data-event-i-d="2746" >
          <h3 class="widgetTitle">Tue, Jan. 19  </h3>
          <div class="widgetDesc"><strong><a href="/Calendar.aspx?EID=2746">City Council Meeting - Regular Meeting</a></strong></div>
        </li>
        <li class="widgetItem inlineTitle " data-event-i-d="2760" >
          <h3 class="widgetTitle">Wed, Feb. 3  </h3>
          <div class="widgetDesc"><strong><a href="/Calendar.aspx?EID=2760">City Council Meeting - Regular Meeting</a></strong></div>
        </li>
        <li class="widgetItem inlineTitle " data-event-i-d="2747" >
          <h3 class="widgetTitle">Wed, Feb. 17  </h3>
          <div class="widgetDesc"><strong><a href="/Calendar.aspx?EID=2747">City Council Meeting - Regular Meeting</a></strong></div>
        </li>
      </ol>
    </div>
  </div>
`;
const saratogaScheduleUrl = 'https://www.saratoga.ca.us/241/City-Council';

test('Saratoga confirms the dates in h3 calendar rows and rolls over to the second meeting', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, saratogaScheduleUrl);
    return new Response(saratogaWidget);
  });
  const meeting = await fetchSaratogaCouncilSchedule(saratogaScheduleUrl, '2026-12-20', new Set());
  assert.equal(meeting.date, '2027-01-19');
  assert.equal(meeting.url, 'https://www.saratoga.ca.us/Calendar.aspx?EID=2746');
  assert.equal(meeting.startTime, null);
  assert.equal(meeting.following.date, '2027-02-03');
  assert.equal(meeting.following.url, 'https://www.saratoga.ca.us/Calendar.aspx?EID=2760');
  assert.equal(meeting.following.confirmation.sourceUrl, saratogaScheduleUrl);
  assert.equal(nextCouncilMeeting(meeting, '2027-01-19').date, '2027-01-19');
  assert.equal(nextCouncilMeeting(meeting, '2027-01-20').url, meeting.following.url);
  assert.equal(await fetchSaratogaCouncilSchedule(saratogaScheduleUrl, '2027-02-18', new Set()), null);
});

test('Saratoga distinguishes cancelled meetings and unreadable in-window calendar rows', async t => {
  let html = saratogaWidget
    .replace('EID=2746">City Council Meeting - Regular Meeting', 'EID=2746">City Council Meeting - Cancelled');
  t.mock.method(globalThis, 'fetch', async () => new Response(html));
  const readSchedule = () => fetchSaratogaCouncilSchedule(saratogaScheduleUrl, '2026-12-20', new Set());
  assert.equal((await readSchedule()).date, '2027-02-03');
  const cancelled = await fetchSaratogaCouncilSchedule(saratogaScheduleUrl, '2026-12-20',
    new Set(['2027-02-03', '2027-02-17']));
  assert.equal(cancelled, null);

  html = saratogaWidget.replaceAll('h3', 'h5');
  await assert.rejects(readSchedule, /Unrecognized Saratoga council calendar date heading/);
  html = saratogaWidget.replace('/Calendar.aspx?EID=2760', '/Calendar.aspx');
  await assert.rejects(readSchedule, /Unrecognized Saratoga council calendar row for 2027-02-03/);
  html = saratogaWidget.replace('data-event-i-d="2746"', 'data-event-id="2746"');
  await assert.rejects(readSchedule, /Missing Saratoga council calendar rows for 2027-01-19/);
  html = '<div data-event-list-row="true"><input name="day-list" value="[]"><ol></ol></div>';
  assert.equal(await readSchedule(), null);
});

test('San Jose session headings do not become agenda previews, including a canceled evening block', () => {
  assert.equal(isSubstantiveItem('Evening Session, Council Chambers, City Hall – Cancelled'), false);
  assert.equal(isSubstantiveItem('Afternoon Session, Council Chambers, City Hall'), false);
  assert.equal(isSubstantiveItem('Approval of Cancellation of the Services Agreement with the Contractor.'), true);
});


test('agenda previews strip concurrent-hearing instructions and minutes ratification', () => {
  const title = 'Funding for the South Bay Housing Program.';
  assert.deepEqual(agendaPreview([
    'Approve Sunnyvale Financing Authority Meeting Minutes of June 2, 2026',
    `Subject: ${title} - TO BE HEARD CONCURRENTLY WITH ITEMS 3.4 AND 9.1`,
    title,
  ]), [{ title, sequence: 1 }]);
});

test('Legistar public agenda items only attach to the matching meeting date', () => {
  const contents = `<span id="ctl00_ContentPlaceHolder1_lblDate"><font>12/8/2026</font></span>
    <table><tr id="ctl00_ContentPlaceHolder1_gridMain_ctl00__0">
    <td>26-1068</td><td>1</td><td>2.</td><td></td><td>Public Hearing</td>
    <td>Action on a Resolution Declaring the Results of the Municipal Election.</td></tr></table>`;
  assert.deepEqual(extractLegistarPublicTitles(contents, '2026-12-08'), [
    'Action on a Resolution Declaring the Results of the Municipal Election.',
  ]);
  assert.deepEqual(extractLegistarPublicTitles(contents, '2026-12-10'), []);
});

test('Campbell extracts the agenda from the dated eScribe meeting itself', async t => {
  const id = 'ff75a7db-bf51-444d-b2ca-bc990d341db4';
  const origin = 'https://pub-campbell.escribemeetings.com';
  const meetingUrl = `${origin}/Meeting.aspx?Id=${id}&Agenda=Agenda&lang=English`;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/GetCalendarMeetings')) {
      assert.equal(options.method, 'POST');
      return Response.json({ d: [{ ID:id, MeetingName:'City Council Regular Session Meeting', StartDate:'2026/12/01 19:00:00' }] });
    }
    assert.equal(url, meetingUrl);
    return new Response('<div class="AgendaItemTitle"><a>Approval of November Council Meeting Minutes</a></div>'
      + '<div class="AgendaItemTitle"><a>Consider adoption of a replacement housing ordinance</a></div>');
  });
  const meeting = await fetchEscribeMeeting('pub-campbell.escribemeetings.com', '2026-12-01');
  assert.equal(meeting.url, meetingUrl);
  assert.equal(meeting.startTime, '19:00');
  assert.deepEqual(meeting.agendaItems.map(({ title }) => title), ['Consider adoption of a replacement housing ordinance']);
});

test('Saratoga special agendas can identify substantive unnumbered items', () => {
  const outline = `
    CALL TO ORDER
    AGENDA ITEMS
    Declaration of the results for the November 3, 2026 General Municipal Election
    Recommended Action:
    Adopt the results.
    Staff Report
    Appointment of Mayor & Vice Mayor
    Recommended Actions:
    Accept nominations for the office of Mayor.
    ADJOURNMENT
    An unrelated assignment after the meeting
    Recommended Action:
  `;
  assert.deepEqual(extractPdfAgendaTitles(outline), [
    'Declaration of the results for the November 3, 2026 General Municipal Election', 'Appointment of Mayor & Vice Mayor',
  ]);
});

test('a captured official PrimeGov agenda matches the independently confirmed Pacific slot', () => {
  const agendaHtml = readFileSync(new URL('./fixtures/primegov/council-oct26.html', import.meta.url), 'utf8');
  const calendar = {
    date:'2026-10-26', startTime:'17:30', bodyName:'City Council Special Meeting',
    url:'https://www.paloalto.gov/Events-Directory/City-Clerk/2026/City-Council-Special-Meeting', agendaItems:[],
  };
  const published = withPrimeGovPreview(calendar, { agendaHtml });
  assert.equal(published.agendaItems.length, 5);
  assert.match(published.agendaItems[0].title, /Appointment of Candidates to the Public Art Commission/);
  assert.ok(!published.agendaItems.some(({ title }) => /approval of minutes|^conference/i.test(title)));
  assert.deepEqual(withPrimeGovPreview(calendar, { previousMeeting: published }), published);
  for (const differentSlot of [
    { date:'2026-10-27' }, { startTime:'18:30' }, { bodyName:'City Council Regular Meeting' },
  ]) {
    const updatedCalendar = { ...calendar, ...differentSlot };
    assert.equal(withPrimeGovPreview(updatedCalendar, { agendaHtml }), updatedCalendar);
    assert.equal(withPrimeGovPreview(updatedCalendar, { previousMeeting: published }), updatedCalendar);
  }
});

// ── The meeting after the next one ──────────────────────────────────────────
//
// The refresh runs once each evening. Each city's row also stores the meeting
// after its next one, so readers can roll forward the morning after a meeting
// instead of losing the city until the next refresh.

test('the Legistar feed stores the meeting after the next one, with its own agenda', async t => {
  const event = (id, date, extra = {}) => ({
    EventId: id, EventDate: `${date}T00:00:00`, EventBodyName: 'City Council', EventTime: '1:30 PM',
    EventInSiteURL: `https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=${id}&GID=317`, ...extra,
  });
  const itemRequests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const eventId = String(url).match(/\/Events\/(\d+)\/EventItems$/)?.[1];
    if (!eventId) {
      return Response.json([
        event(1, '2026-12-08'),
        event(2, '2026-12-08', { EventTime: '6:00 PM' }),
        event(3, '2026-12-10', { EventAgendaStatusName: 'Cancelled' }),
        event(4, '2026-12-15'),
        event(5, '2026-12-16'),
      ]);
    }
    itemRequests.push(Number(eventId));
    return Response.json([{ EventItemAgendaSequence: 1, EventItemAgendaNumber: '3.1',
      EventItemTitle: `Consider adoption of a replacement housing ordinance, part ${eventId}` }]);
  });
  const meeting = await fetchNextMeeting('sanjose', 'sanjose', 'City Council', '2026-12-07');
  assert.equal(meeting.date, '2026-12-08');
  assert.equal(meeting.startTime, '13:30');
  // A second session on the same day is not a following meeting; a cancelled one is skipped.
  assert.equal(meeting.following.date, '2026-12-15');
  assert.equal(meeting.following.displayDate, 'Tue, Dec 15');
  assert.equal(meeting.following.url, 'https://sanjose.legistar.com/MeetingDetail.aspx?LEGID=4&GID=317');
  assert.deepEqual(meeting.following.agendaItems.map(({ title }) => title),
    ['Consider adoption of a replacement housing ordinance, part 4']);
  assert.equal(meeting.following.confirmation.observedDate, '2026-12-15');
  assert.equal(meeting.following.following, undefined);
  assert.deepEqual(itemRequests, [1, 4]);
});

test('feed and calendar reconcile the following meeting the way they reconcile the next one', async () => {
  const feedNext = { date: '2026-12-08', startTime: '13:30', agendaItems: [{ title: 'Feed agenda' }] };
  const feedAfter = { date: '2026-12-15', startTime: '13:30', agendaItems: [{ title: 'Feed agenda, December 15' }] };
  const feed = { ...feedNext, following: feedAfter };
  const calendar = (meeting, cancellations = []) => async () => ({ meeting, cancellations });

  // Both sources agree: the feed's rows win the ties and keep their agendas.
  const agreed = await findNextCouncilMeeting(async () => feed, calendar({
    ...feedNext, agendaItems: [], following: { ...feedAfter, agendaItems: [] },
  }));
  assert.deepEqual(agreed, feed);

  // The calendar publishes a session between the feed's two.
  const special = { date: '2026-12-10', startTime: '17:00', agendaItems: [] };
  const between = await findNextCouncilMeeting(async () => feed, calendar({ ...feedNext, agendaItems: [], following: special }));
  assert.deepEqual(between, { ...feedNext, following: special });

  // A calendar cancellation of the feed's next slot promotes the feed's following meeting.
  const promoted = await findNextCouncilMeeting(async () => feed, calendar(null, [{ date: feedNext.date, scheduledTime: '13:30' }]));
  assert.deepEqual(promoted, feedAfter);

  // Without the feed, the calendar supplies both.
  const fromCalendar = await findNextCouncilMeeting(async () => { throw Error('HTTP 500'); }, calendar({ ...special, following: feedAfter }));
  assert.deepEqual(fromCalendar, { ...special, following: feedAfter });
});

test('public Legistar calendars also confirm the meeting after the next one', async t => {
  const config = LEGISTAR_CITIES.find(city => city.city === 'mountain-view');
  const row = (n, date, note = '') => `
    <tr id="ctl00_ContentPlaceHolder1_gridUpcomingMeetings_ctl00__${n}">
      <td>City Council</td><td>${date}</td><td></td><td>6:30 PM</td>
      <td>Council Chambers<br/><em>${note}</em></td><td>Meeting details</td><td>Not available</td>
    </tr>`;
  t.mock.method(globalThis, 'fetch', async () => new Response(`<table id="ctl00_ContentPlaceHolder1_gridUpcomingMeetings_ctl00">
    ${row(0, '12/8/2026')}${row(1, '12/15/2026', 'CANCELLED')}${row(2, '1/12/2027')}</table>`));
  const { meeting } = await fetchLegistarCalendar(config, '2026-12-07', location => location);
  assert.equal(meeting.date, '2026-12-08');
  assert.equal(meeting.following.date, '2027-01-12');
  assert.equal(meeting.following.startTime, '18:30');
  assert.equal(meeting.following.confirmation.provider, 'legistar-public-calendar');
});

test('Campbell stores the next eScribe meeting and the one after it, across a month boundary', async t => {
  const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
  const windows = [];
  const agendas = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/GetCalendarMeetings')) {
      const { calendarStartDate } = JSON.parse(options.body);
      windows.push(calendarStartDate);
      return Response.json({ d: calendarStartDate === '2026-12-01' ? [
        { ID: ids[0], MeetingName: 'City Council Regular Session Meeting', StartDate: '2026/12/15 19:00:00' },
        { ID: ids[1], MeetingName: 'City Council Regular Meeting - Cancelled', StartDate: '2026/12/29 19:00:00' },
      ] : [
        { ID: ids[1], MeetingName: 'City Council Regular Session Meeting', StartDate: '2027/01/05 19:00:00' },
      ] });
    }
    agendas.push(url);
    return new Response('<div class="AgendaItemTitle"><a>Consider adoption of a replacement housing ordinance</a></div>');
  });
  const cancelledDates = new Set();
  const meeting = await fetchEscribeMeeting('pub-campbell.escribemeetings.com', '2026-12-07', cancelledDates);
  assert.equal(meeting.date, '2026-12-15');
  assert.equal(meeting.following.date, '2027-01-05');
  assert.equal(meeting.following.startTime, '19:00');
  assert.equal(meeting.following.url,
    `https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=${ids[1]}&Agenda=Agenda&lang=English`);
  assert.equal(meeting.following.agendaItems.length, 1);
  assert.equal(meeting.following.confirmation.observedDate, '2027-01-05');
  assert.deepEqual(windows, ['2026-12-01', '2027-01-01']);
  assert.deepEqual([...cancelledDates], ['2026-12-29']);
  assert.equal(agendas.length, 2);
});

test('a failed later eScribe month keeps the next meeting without a following one', async t => {
  let posts = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    if (!url.endsWith('/GetCalendarMeetings')) return new Response('');
    if (++posts > 1) return new Response('unavailable', { status: 503 });
    return Response.json({ d: [{ ID: '11111111-1111-4111-8111-111111111111',
      MeetingName: 'City Council Regular Session Meeting', StartDate: '2026/12/15 19:00:00' }] });
  });
  const meeting = await fetchEscribeMeeting('pub-campbell.escribemeetings.com', '2026-12-07');
  assert.equal(meeting.date, '2026-12-15');
  assert.equal(meeting.following, undefined);
  assert.equal(posts, 2);
});

test('CivicClerk stores the meeting after the next one as its own event', async t => {
  const event = (id, date, extra = {}) => ({ id, categoryName: 'City Council', eventName: 'City Council Regular Meeting',
    eventDate: `${date}T19:00:00Z`, startDateTime: `${date}T19:00:00Z`, eventLocation: { address1: 'Council Chambers' }, ...extra });
  t.mock.method(globalThis, 'fetch', async url => {
    assert.match(String(url), /^https:\/\/losaltosca\.api\.civicclerk\.com\/v1\/Events\?/);
    return Response.json({ value: [
      event(3218, '2026-12-08'),
      event(3219, '2026-12-08', { eventName: 'City Council Closed Session', startDateTime: '2026-12-08T17:00:00Z' }),
      event(3220, '2027-01-12'),
    ] });
  });
  const meeting = await fetchCivicClerkMeeting({
    apiHost: 'losaltosca.api.civicclerk.com', today: '2026-12-07',
    meetingUrl: (event, hasItems) => `https://losaltosca.portal.civicclerk.com/event/${event.id}/${hasItems ? 'files' : 'overview'}`,
  });
  assert.equal(meeting.date, '2026-12-08');
  assert.equal(meeting.civicClerkEventId, 3218);
  assert.equal(meeting.following.date, '2027-01-12');
  assert.equal(meeting.following.civicClerkEventId, 3220);
  assert.equal(meeting.following.startTime, '19:00');
  assert.equal(meeting.following.url, 'https://losaltosca.portal.civicclerk.com/event/3220/overview');
  assert.equal(meeting.following.confirmation.provider, 'civicclerk');
});

const milpitasScheduleUrl = 'https://www.milpitas.gov/881/Meeting-Schedule';
const milpitasRow = (date, time, note) => `<tr><td>${date}</td><td>${time}</td><td>${note}</td></tr>`;
const december15 = milpitasRow('December 15, 2026<br>', '7:00 PM<br>', 'Regular Meeting<br>');
const january12 = milpitasRow('January 12, 2027', '5:30 PM', 'Special Meeting (in lieu of January 5th)');
const january19 = milpitasRow('January 19, 2027', '7:00 PM', 'Regular Meeting');
const milpitasPage = rows => `<h3>2027 Meeting Dates</h3>
  <p>Adopted by City Council November 17, 2026<br><em>Revised meeting date and times in italics</em></p>
  <table><tbody><tr><th>Date</th><th>Time</th><th>Meeting Type and Notes</th></tr>
  ${rows.join('')}</tbody></table>`;
const milpitasEvent = (id, date, time, other) => ({
  id, categoryName: 'City Council', eventName: 'City Council Meeting',
  eventDate: `${date}T${time}:00Z`, isPublished: 'Published', ...other,
});

function mockMilpitas(t, { events, rows = [december15, january12, january19], agenda } = {}) {
  const agendaRequests = [];
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    if (url.href === milpitasScheduleUrl) {
      return rows ? new Response(milpitasPage(rows)) : new Response('Unavailable', { status: 503 });
    }
    assert.equal(url.host, 'milpitasca.api.civicclerk.com');
    if (url.pathname === '/v1/Events') {
      const from = url.searchParams.get('$filter').match(/eventDate ge (\d{4}-\d{2}-\d{2})/)[1];
      return Response.json({ value: (events ?? []).filter(event => event.eventDate.slice(0, 10) >= from) });
    }
    agendaRequests.push(url.pathname);
    return new Response(agenda ?? '');
  });
  return agendaRequests;
}

test('Milpitas keeps the December 15 regular meeting when the feed only lists the December 8 special meeting', async t => {
  mockMilpitas(t, { events: [milpitasEvent(3070, '2026-12-08', '18:00', { eventName: 'City Council Special Meeting' })] });
  const first = await fetchMilpitasCouncilMeeting('2026-12-08');
  const published = publishableMeetings({ milpitas: first.meeting }, '2026-12-08').milpitas;
  assert.equal(published.civicClerkEventId, 3070);
  assert.equal(published.following.date, '2026-12-15');
  assert.equal(published.following.startTime, '19:00');
  assert.equal(published.following.url, milpitasScheduleUrl);
  assert.equal(published.following.confirmation.observedDate, '2026-12-15');
  assert.deepEqual(nextCouncilMeeting(published, '2026-12-09'), published.following);

  const refreshed = await fetchMilpitasCouncilMeeting('2026-12-09');
  assert.deepEqual(nextCouncilMeeting(refreshed.meeting, '2026-12-09'), published.following);
  assert.equal(refreshed.meeting.following.date, '2027-01-12');
  assert.equal(refreshed.detail, '');
});

test('Milpitas uses the matching posted agenda and keeps a different same-day event out of its preview', async t => {
  const calls = mockMilpitas(t, { events: [
    milpitasEvent(3120, '2026-12-15', '18:00', { eventName: 'City Council Special Closed Session Meeting' }),
    milpitasEvent(3121, '2026-12-15', '18:30'),
    milpitasEvent(3122, '2026-12-15', '19:00', { hasAgenda: true, publishedFiles: [{ type: 'Agenda', fileId: 5801 }] }),
  ], agenda: 'CALL TO ORDER\nROLL CALL\n1. Approve a replacement housing element\n'
    + 'Recommendation: adopt the proposed housing plan and direct staff to submit the plan for state review.\n'
    + '2. Consider funding for improvements at the public library\n'
    + 'Recommendation: approve the funding allocation for the construction phase.\nADJOURNMENT' });
  const { meeting } = await fetchMilpitasCouncilMeeting('2026-12-09');
  assert.equal(meeting.civicClerkEventId, 3122);
  assert.equal(meeting.startTime, '19:00');
  assert.match(meeting.url, /\/event\/3122\/files$/);
  assert.equal(meeting.agendaItems[0].title, 'Approve a replacement housing element');
  assert.equal(meeting.following.date, '2027-01-12');
  assert.deepEqual(calls, ['/v1/Meetings/GetMeetingFileStream(fileId=5801,plainText=true)']);
});

test('a dated Milpitas cancellation notice removes only its council slot', async t => {
  mockMilpitas(t, { events: [
    milpitasEvent(3122, '2026-12-15', '19:00', {
      hasAgenda: true, publishedFiles: [{ type: 'Agenda', name: '12.15.26 Cancellation Notice', fileId: 5801 }],
    }),
    milpitasEvent(3123, '2026-12-15', '17:30', { eventName: 'City Council Special Meeting' }),
    milpitasEvent(3124, '2027-01-12', '17:30', { categoryName: 'Planning Commission', eventName: 'Meeting - CANCELLED' }),
  ] });
  const { meeting, cancellations } = await fetchMilpitasCouncilMeeting('2026-12-09');
  assert.equal(meeting.civicClerkEventId, 3123);
  assert.equal(meeting.following.date, '2027-01-12');
  assert.ok(cancellations.some(({ civicClerkEventId }) => civicClerkEventId === 3122));
  assert.ok(cancellations.every(({ civicClerkEventId }) => civicClerkEventId !== 3124));
});

test('Milpitas honors struck dates, a reschedule notice and the official replacement date', async t => {
  mockMilpitas(t, { rows: [
    milpitasRow('<s>December 15, 2026</s>', '7:00 PM', 'Regular Meeting'),
    milpitasRow('<em>December 17, 2026</em>', '7:00 PM', 'Regular Meeting'),
    january12, january19,
  ], events: [
    milpitasEvent(3122, '2026-12-15', '19:00'),
    milpitasEvent(3123, '2026-12-16', '19:00', {
      hasAgenda: true, publishedFiles: [{ type: 'Agenda', name: 'Notice of Rescheduling', fileId: 5802 }],
    }),
    milpitasEvent(3124, '2027-01-05', '18:30'),
  ] });
  const { meeting } = await fetchMilpitasCouncilMeeting('2026-12-09');
  assert.equal(meeting.date, '2026-12-17');
  assert.equal(meeting.confirmation.sourceUrl, milpitasScheduleUrl);
  assert.equal(meeting.following.date, '2027-01-12');
});

test('the revised hour in Milpitas’s adopted schedule supersedes an old agenda time', async t => {
  const calls = mockMilpitas(t, { rows: [
    milpitasRow('December 15, 2026', '<em>7:30 PM</em>', 'Regular Meeting'), january12,
  ], events: [milpitasEvent(3122, '2026-12-15', '19:00', {
    hasAgenda: true, publishedFiles: [{ type: 'Agenda', fileId: 5801 }],
  })] });
  const { meeting } = await fetchMilpitasCouncilMeeting('2026-12-09');
  assert.equal(meeting.startTime, '19:30');
  assert.equal(meeting.confirmation.sourceUrl, milpitasScheduleUrl);
  assert.deepEqual(calls, []);
});

test('a Milpitas schedule outage retains only previously verified dates without a dated cancellation', async t => {
  mockMilpitas(t, { rows: null, events: [
    milpitasEvent(3122, '2026-12-15', '19:00', { eventName: 'City Council Meeting - Cancelled' }),
  ] });
  const previous = confirmMeeting({ date: '2026-12-15', startTime: '19:00', bodyName: 'City Council Regular Meeting',
    url: milpitasScheduleUrl }, { provider: 'adopted schedule', sourceUrl: milpitasScheduleUrl });
  previous.following = confirmMeeting({ date: '2027-01-12', startTime: '17:30', bodyName: 'City Council Special Meeting',
    url: milpitasScheduleUrl }, { provider: 'adopted schedule', sourceUrl: milpitasScheduleUrl });
  const schedule = await fetchMilpitasCouncilMeeting('2026-12-09');
  const result = cityMeetingOutcome('CivicClerk / City of Milpitas adopted meeting schedule', schedule, previous, '2026-12-09');
  assert.deepEqual(result.meeting, previous.following);
  assert.deepEqual(result.health.retainedDates, ['2027-01-12']);
  assert.equal(result.health.status, 'error');
  assert.match(result.health.detail, /adopted schedule: HTTP 503/);
});

test('Saratoga stores the meeting after its posted agenda from the next agenda or the dated schedule', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-03T09:07:06Z') });
  const base = 'https://www.saratoga.ca.us';
  const index = base + '/AgendaCenter/City-Council-13';
  const scheduleUrl = base + '/241/City-Council';
  const agenda = '/AgendaCenter/ViewFile/Agenda/_12072026-1501';
  const laterAgenda = '/AgendaCenter/ViewFile/Agenda/_12162026-1502';
  const calls = [];
  let postedLater = false;
  let scheduleFails = false;
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    if (url === index) {
      return new Response(`<a href="${agenda}">City Council Special Meeting Agenda</a>`
        + (postedLater ? `<a href="${laterAgenda}">City Council Regular Meeting Agenda</a>` : ''));
    }
    if (url.startsWith(base + '/AgendaCenter/ViewFile/')) return new Response('%PDF-1.7');
    assert.equal(url, scheduleUrl);
    if (scheduleFails) return new Response('unavailable', { status: 503 });
    return new Response(`
      <div data-event-list-row="true">
      <input type="hidden" value="[&quot;2026-12-07&quot;,&quot;2026-12-16&quot;]" name="day-list" />
      <ol>
        <li data-event-i-d="2669">
          <h4 class="widgetTitle">Mon, Dec. 7</h4>
          <div><strong><a href="/Calendar.aspx?EID=2669">City Council Meeting - Special Meeting</a></strong></div>
        </li>
        <li data-event-i-d="2518">
          <h4 class="widgetTitle">Wed, Dec. 16</h4>
          <div><strong><a href="/Calendar.aspx?EID=2518">City Council Meeting - Regular Meeting</a></strong></div>
        </li>
      </ol></div>
    `);
  });
  const options = { scheduleUrl, sleep: async ms => calls.push(ms), pdfToText: async () => '' };

  const scheduled = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.deepEqual(calls, [index, 10_000, base + agenda, 10_000, scheduleUrl]);
  assert.equal(scheduled.date, '2026-12-07');
  assert.equal(scheduled.url, base + agenda);
  assert.equal(scheduled.following.date, '2026-12-16');
  assert.equal(scheduled.following.url, base + '/Calendar.aspx?EID=2518');
  assert.equal(scheduled.following.confirmation.sourceUrl, scheduleUrl);

  // A posted agenda for the later meeting is read the same way as the first.
  calls.length = 0;
  postedLater = true;
  const posted = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.deepEqual(calls, [index, 10_000, base + agenda, 10_000, base + laterAgenda]);
  assert.equal(posted.following.date, '2026-12-16');
  assert.equal(posted.following.url, base + laterAgenda);
  assert.equal(posted.following.confirmation.provider, 'civicengage');

  // The schedule can fail without costing the next meeting.
  postedLater = false;
  scheduleFails = true;
  const alone = await fetchCivicEngageMeeting(base, 'City-Council-13', options);
  assert.equal(alone.date, '2026-12-07');
  assert.equal(alone.following, undefined);
});

test('Los Gatos reads the next posted date and the one after it from the same schedule', async () => {
  assert.deepEqual(losGatosScheduleDates(schedule, { today: '2026-10-21' }), ['2026-11-02', '2026-11-17']);
  assert.deepEqual(losGatosScheduleDates(schedule, { today: '2026-11-17' }), ['2026-11-17', '2026-12-15']);
  assert.deepEqual(losGatosScheduleDates(schedule, { today: '2026-12-01' }), ['2026-12-15']);
  assert.deepEqual(losGatosScheduleDates(schedule, { today: '2026-07-01' }), []);
  const meeting = await fetchLosGatosMeeting({ today: '2026-10-21',
    fetchFn: async url => new Response(url === LOS_GATOS_MEETINGS_PAGE ? schedulePage : '%PDF-1.7'),
    sleep: async () => {}, pdfToText: async () => schedule });
  assert.equal(meeting.date, '2026-11-02');
  assert.equal(meeting.following.date, '2026-11-17');
  assert.equal(meeting.following.displayDate, 'Tue, Nov 17');
  assert.equal(meeting.following.startTime, null);
  assert.equal(meeting.following.confirmation.provider, 'town-of-los-gatos-schedule');
  assert.equal(meeting.following.confirmation.sourceUrl, scheduleUrl);
});

test('a Palo Alto preview captured for the following meeting carries over once it is next', async () => {
  const agendaHtml = readFileSync(new URL('./fixtures/primegov/council-oct26.html', import.meta.url), 'utf8');
  const oct26 = {
    date: '2026-10-26', startTime: '17:30', bodyName: 'City Council Special Meeting',
    url: 'https://www.paloalto.gov/Events-Directory/City-Clerk/2026/City-Council-Special-Meeting', agendaItems: [],
  };
  const oct19 = { ...oct26, date: '2026-10-19', url: 'https://www.paloalto.gov/Events-Directory/City-Clerk/2026/City-Council-Meeting' };
  const previous = await withPaloAltoPreviews({ ...oct19, following: oct26 }, { agendaHtml });
  assert.deepEqual(previous.agendaItems, []);
  assert.equal(previous.following.agendaItems.length, 5);
  const current = await withPaloAltoPreviews(oct26, { previousMeeting: previous });
  assert.deepEqual(current.agendaItems, previous.following.agendaItems);
  assert.equal(current.agendaSource, 'primegov-html');
});

test('the publication gate keeps only a confirmed, later following meeting inside the window', () => {
  const confirmed = date => confirmMeeting({ date, bodyName: 'City Council', url: 'https://sanjose.legistar.com/Calendar.aspx' },
    { provider: 'legistar', sourceUrl: 'https://webapi.legistar.com/v1/sanjose/Events' });
  const gate = following => publishableMeetings({ 'san-jose': { ...confirmed('2026-12-08'), following } }, '2026-12-07')['san-jose'];
  assert.equal(gate(confirmed('2026-12-15')).following.date, '2026-12-15');
  // A projected date without its own observation, the same day, or past the window: next meeting only.
  assert.deepEqual(gate({ date: '2026-12-15', bodyName: 'City Council' }), confirmed('2026-12-08'));
  assert.deepEqual(gate(confirmed('2026-12-08')), confirmed('2026-12-08'));
  assert.deepEqual(gate(confirmed('2027-02-10')), confirmed('2026-12-08'));
  // Only one meeting follows.
  assert.equal(gate({ ...confirmed('2026-12-15'), following: confirmed('2026-12-22') }).following.following, undefined);
  // An unconfirmed next meeting still keeps the whole city out.
  assert.deepEqual(publishableMeetings({ 'san-jose': { date: '2026-12-08', following: confirmed('2026-12-15') } }, '2026-12-07'), {});
});
