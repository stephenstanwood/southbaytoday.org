import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { polishAroundTownItem, polishCivicCopy, polishCivicModifiers, polishCivicTopic } from "./lib/civic-copy.mjs";
import { recoverCapturedLegistarAgenda } from "./lib/digest-source.mjs";
import { recoverDocketCityDigest } from "./lib/docket-city-digest.mjs";
import mountainViewDec8Agenda from "./lib/verified-agendas/mountain-view-2026-12-08.json" with { type: "json" };

const scripts = dirname(fileURLToPath(import.meta.url));
const cities = ["campbell", "saratoga", "los-altos", "los-gatos", "san-jose", "mountain-view", "sunnyvale", "cupertino", "santa-clara", "milpitas", "palo-alto"];
const CAMPBELL_NOV_17_ID = "2d32a975-87ba-41aa-9897-6233cdfc7e72";
const MOUNTAIN_VIEW_COUNCIL_URL = "https://mountainview.legistar.com/MeetingDetail.aspx?LEGID=3369";
function run({ publishedDate = "2026-10-15", unavailable = false, runs = 1, campbellRecord = null, losGatosRecord = null, args = [],
  campbellPdEoc = false, santaClaraDate = null, santaClaraCouncilDate = null, sunnyvaleCalendar = null, mountainView = false, now,
  docketCity = null, sanJoseDigest = null, calendarData, cupertinoDigest,
  keyTopics = ['Review of winter storm preparedness activities', 'Proposed stream corridor protection changes'],
  summary = "The agenda listed winter storm preparedness and proposed changes to stream corridor protection." } = {}) {
  const root = mkdtempSync(join(tmpdir(), "sbt-digest-source-"));
  try {
    mkdirSync(join(root, "scripts"));
    mkdirSync(join(root, "src/data/south-bay"), { recursive: true });
    copyFileSync(join(scripts, "generate-digests.mjs"), join(root, "scripts/generate-digests.mjs"));
    symlinkSync(join(scripts, "lib"), join(root, "scripts/lib"));
    symlinkSync(join(scripts, "social"), join(root, "scripts/social"));
    const previous = Object.fromEntries(cities.map((city) => [city, {
      city, cityName: city, body: "City Council", meetingDateIso: "2026-10-26",
      title: `${city} previous digest`, summary: "Previously verified agenda", keyTopics: ["Original topic"],
      sourceUrl: "https://example.test/previous", generatedAt: "2026-10-27T01:00:00.000Z",
    }]));
    previous["palo-alto"] = { ...previous["palo-alto"], body: "Architectural Review Board", meetingDateIso: publishedDate };
    if (mountainView) Object.assign(previous["mountain-view"], {
      body: "Tennis Advisory Committee", meetingDateIso: "2026-11-19",
    });
    if (campbellPdEoc) Object.assign(previous.campbell, {
      meetingDateIso: "2026-11-02", carriedForward: true,
      carryForwardReason: "source-unverified", carriedForwardRuns: 3,
    });
    if (sunnyvaleCalendar) {
      previous.sunnyvale.meetingDateIso = "2026-11-17";
      writeFileSync(join(root, "src/data/south-bay/upcoming-meetings.json"), JSON.stringify({
        meetings: { sunnyvale: sunnyvaleCalendar },
      }));
    }
    if (sanJoseDigest) Object.assign(previous["san-jose"], sanJoseDigest);
    if (cupertinoDigest) Object.assign(previous.cupertino, cupertinoDigest);
    if (calendarData) writeFileSync(join(root, "src/data/south-bay/upcoming-meetings.json"), JSON.stringify(calendarData));
    const archive = join(root, "stoa-council-archive.json");
    if (docketCity) {
      previous.sunnyvale.meetingDateIso = "2026-12-01";
      previous.sunnyvale.carriedForwardRuns = 3;
      writeFileSync(archive, JSON.stringify(docketCity.stoaArchive));
    }
    const output = join(root, "src/data/south-bay/digests.json");
    writeFileSync(output, JSON.stringify(previous));
    const capture = join(root, "prompts.json");
    const fixture = join(scripts, "fixtures/primegov");
    let fixtureNow = campbellRecord ? "2026-11-16T03:40:00Z" : "2026-10-29T03:40:00Z";
    if (campbellPdEoc || santaClaraDate || losGatosRecord) fixtureNow = "2026-11-25T04:40:00Z";
    writeFileSync(join(root, "source-mocks.mjs"), `
      import fs from 'node:fs';
      const RealDate = Date;
      const now = ${JSON.stringify(now ?? fixtureNow)};
      globalThis.Date = class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [now])); }
        static now() { return new RealDate(now).getTime(); }
      };
      const fixture = ${JSON.stringify(fixture)};
      const prompts = [];
      const sunnyvaleCalendar = ${JSON.stringify(sunnyvaleCalendar)};
      const mountainView = ${mountainView};
      const mountainViewMeetings = [
        { EventId: 3369, EventDate: '2026-11-17T00:00:00', EventBodyName: 'City Council',
          EventInSiteURL: ${JSON.stringify(MOUNTAIN_VIEW_COUNCIL_URL)} },
        { EventId: 3599, EventDate: '2026-12-02T00:00:00', EventBodyName: 'Council Neighborhoods Committee',
          EventInSiteURL: 'https://mountainview.legistar.com/MeetingDetail.aspx?LEGID=3599' },
      ];
      const neighborhoodItems = [
        '2026 Neighborhood Meetings and Neighborhood Grant Program Review',
        'Agendas for Boards, Commissions, and Committees',
      ];
      const sunnyvaleCouncil = [
        { EventId: 4530, EventDate: '2026-12-01T00:00:00', EventBodyName: 'City Council',
          EventInSiteURL: 'https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4530' },
        { EventId: 4529, EventDate: '2026-11-17T00:00:00', EventBodyName: 'City Council',
          EventInSiteURL: 'https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4529' },
      ];
      const archive = ${JSON.stringify(docketCity?.pages ?? null)};
      const denied = ${JSON.stringify(calendarData?.sourceHealth ?? {})};
      globalThis.fetch = async (input, init) => {
        const url = new URL(String(input));
        if (archive && url.hostname === 'webapi.legistar.com') {
          if (denied.cupertino && url.pathname.startsWith('/v1/cupertino/')) process.exit(73);
          return new Response('Legistar access denied', { status: 403 });
        }
        if (archive && Object.hasOwn(archive, url.href)) {
          const value = archive[url.href];
          return typeof value === 'string' ? new Response(value) : Response.json(value);
        }
        if (url.hostname === 'www.stoa.works' && url.pathname === '/api/council-meetings') {
          if (url.searchParams.get('city') === 'Mountain View' && mountainView) {
            return Response.json({records: [{
              id: 69, city: 'Mountain View', date: '2026-12-02', meetingType: 'City Council',
              title: 'Minutes Approval', excerpt: neighborhoodItems.join('. '), keywords: [],
            }]});
          }
          if (url.searchParams.get('city') === 'Sunnyvale' && sunnyvaleCalendar) {
            return Response.json({records: [{
              id: 36, city: 'Sunnyvale', date: '2026-12-01', meetingType: 'City Council',
              title: '5:30 P.M. SPECIAL JOINT MEETING WITH PLANNING COMMISSION',
              excerpt: 'Review of potential strategies to encourage Missing Middle Housing in Sunnyvale, as part of the Housing Element.',
              keywords: ['Missing Middle Housing'],
            }, {
              id: 38, city: 'Sunnyvale', date: '2026-11-17', meetingType: 'City Council',
              title: 'Sunnyvale City Council',
              excerpt: 'Award of construction contract for Plaza del Sol Phase II and consideration of an RV permit parking program.',
              keywords: ['Plaza del Sol'],
            }]});
          }
          const campbell = ${JSON.stringify(campbellRecord)};
          if (url.searchParams.get('city') === 'Campbell' && campbell) {
            return Response.json({records: [campbell]});
          }
          const losGatos = ${JSON.stringify(losGatosRecord)};
          if (url.searchParams.get('city') === 'Los Gatos' && losGatos) {
            if (Array.isArray(losGatos)) return Response.json({records: url.searchParams.has('type') ? [] : losGatos});
            return Response.json({records: [losGatos]});
          }
          const santaClaraDate = ${JSON.stringify(santaClaraDate)};
          if (url.searchParams.get('city') === 'Santa Clara' && santaClaraDate) {
            return Response.json({records: [{
              id: 131, city: 'Santa Clara', date: santaClaraDate, meetingType: 'City Council', source: 'ingest',
              title: 'ZOOM WEBINAR FOR THE PUBLIC, REGISTRATION',
              excerpt: 'The agenda explains how to register for the Zoom webinar. The Stevens Creek Corridor Steering Committee is scheduled to review current corridor activities.',
              keywords: ['corridor'],
            }]});
          }
          const records = url.searchParams.get('city') === 'Palo Alto' ? [{
            id: 215, city: 'Palo Alto', date: '2026-10-22', meetingType: 'City Council', source: 'ingest',
            title: 'Review Fiscal Year 2026 Actuals and 2027 Adopted – No Action Needed (10 min)',
            excerpt: 'Review Fiscal Year 2026 Actuals and 2027 Adopted – No Action Needed (10 min). Memorandum for Fiscal Year 2026 Actual Expenditures – Action Needed (10 min). Capital Update – No Action Needed (15 min)',
            keywords: ['budget'],
          }] : [];
          return Response.json({records});
        }
        if (url.hostname === 'pub-campbell.escribemeetings.com' && ${campbellPdEoc}) {
          const id = ${JSON.stringify(CAMPBELL_NOV_17_ID)};
          if (url.pathname.endsWith('/PastMeetings')) {
            const { type } = JSON.parse(init.body);
            const meetings = type === 'City Council Regular Session Meeting - PD EOC'
              ? [{ Id: id, Start: '/Date(' + Date.parse('2026-11-18T03:00:00Z') + ')/', HasAgenda: true }]
              : [];
            return Response.json({ d: { Meetings: meetings } });
          }
          if (url.searchParams.get('Id') === id) return new Response(
            '<div class="AgendaItemTitle"><a>Urgency Ordinance for Detention or Custodial Facilities</a></div>' +
            '<div class="AgendaItemTitle"><a>Community Center Pool Replacement Project Design Services</a></div>',
          );
        }
        if (url.hostname === 'webapi.legistar.com' && sunnyvaleCalendar) {
          if (url.pathname === '/v1/sunnyvaleca/Events') {
            const filter = url.searchParams.get('$filter') ?? '';
            if (filter.includes('EventBodyName eq')) return Response.json(sunnyvaleCouncil);
            if (filter.includes('2026-12-01')) return Response.json([
              sunnyvaleCouncil[0],
              { EventId: 4658, EventDate: '2026-12-01T00:00:00', EventBodyName: 'Planning Commission',
                EventInSiteURL: 'https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4658' },
            ]);
            return Response.json([sunnyvaleCouncil[1]]);
          }
          if (url.pathname === '/v1/sunnyvaleca/Events/4530/EventItems') return Response.json([
            { EventItemAgendaNumber: '', EventItemTitle: '5:30 P.M. SPECIAL JOINT MEETING WITH PLANNING COMMISSION' },
            { EventItemAgendaNumber: 'A', EventItemTitle: 'Review of potential strategies to encourage Missing Middle Housing in Sunnyvale' },
            { EventItemAgendaNumber: '1.G', EventItemTitle: 'Award a five-year contract for Crossing Guard Services' },
          ]);
        }
        if (url.hostname === 'webapi.legistar.com' && mountainView) {
          if (url.pathname === '/v1/mountainview/Events') {
            const filter = url.searchParams.get('$filter') ?? '';
            if (filter.includes('EventBodyName eq')) return Response.json([mountainViewMeetings[0]]);
            return Response.json(mountainViewMeetings.filter(event => filter.includes(event.EventDate)));
          }
          if (url.pathname === '/v1/mountainview/Events/3369/EventItems') return Response.json([
            { EventItemAgendaNumber: '4.1', EventItemTitle: 'Potential Settlement Agreement for the mixed-use project at 749 West El Camino Real' },
            { EventItemAgendaNumber: '6.3', EventItemTitle: 'R3 Zoning District Update and Related City Plan Amendments' },
          ]);
          if (url.pathname === '/v1/mountainview/Events/3599/EventItems') return Response.json(
            neighborhoodItems.map((title, index) => ({ EventItemAgendaNumber: String(index + 1), EventItemTitle: title })),
          );
        }
        if (url.hostname === 'webapi.legistar.com' && ${JSON.stringify(santaClaraDate)}) {
          const councilDate = ${JSON.stringify(santaClaraCouncilDate)};
          if (url.pathname === '/v1/santaclara/Events') {
            const filter = url.searchParams.get('$filter') ?? '';
            if (councilDate && (filter.includes('EventBodyName eq') || filter.includes("EventDate ge datetime'" + councilDate))) {
              return Response.json([{
                EventId: 5057,
                EventBodyName: 'City Council and Authorities Concurrent',
                EventDate: councilDate + 'T00:00:00',
                EventInSiteURL: 'https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=5057',
              }]);
            }
            return Response.json([{ EventBodyName: 'Stevens Creek Corridor Steering Committee' }]);
          }
          if (url.pathname === '/v1/santaclara/Events/5057/EventItems' && councilDate) {
            return Response.json([
              { EventItemAgendaNumber: '5.', EventItemTitle: 'Public hearing on 316 apartments and a public park at 400 Saratoga Avenue' },
              { EventItemAgendaNumber: '6.', EventItemTitle: 'Action on the fiscal year-end report and related budget amendments' },
            ]);
          }
        }
        if (url.hostname === 'cityofpaloalto.primegov.com') {
          if (${unavailable}) return new Response('source unavailable', {status: 503});
          if (url.pathname.includes('ListArchivedMeetings')) return Response.json(JSON.parse(fs.readFileSync(fixture + '/archive-2026.json')));
          const id = url.searchParams.get('compiledMeetingDocumentFileId');
          if (id === '21874' || id === '21819') return new Response(fs.readFileSync(fixture + (id === '21874' ? '/council-oct26.html' : '/stormwater-oct22.html')));
        }
        if (url.hostname === 'api.anthropic.com') {
          prompts.push(JSON.parse(init.body)); fs.writeFileSync(${JSON.stringify(capture)}, JSON.stringify(prompts));
          return Response.json({ stop_reason: 'end_turn', content: [{type: 'text', text: JSON.stringify({
            summary: ${JSON.stringify(summary)},
            keyTopics: ${JSON.stringify(keyTopics)},
          })}] });
        }
        // Other cities retain their own published cards; no live I/O in this fixture.
        return new Response('unavailable in offline fixture', {status: 503});
      };
    `);
    let log = "";
    const requestCounts = [];
    for (let attempt = 0; attempt < runs; attempt++) {
    rmSync(capture, { force: true });
    log = execFileSync(process.execPath, ["--import", join(root, "source-mocks.mjs"), join(root, "scripts/generate-digests.mjs"), ...args], {
      cwd: root, encoding: "utf8", timeout: 30_000,
      env: { ...process.env, ANTHROPIC_API_KEY: "offline-fixture", SBT_STOA_COUNCIL_ARCHIVE: archive,
        SBT_NOTIFICATION_TEST_DIR: join(root, "notifications"), SBT_GENERATION_CACHE_DIR: join(root, "cache") },
      stdio: ["ignore", "pipe", "pipe"],
    });
    try { requestCounts.push(JSON.parse(readFileSync(capture)).length); } catch { requestCounts.push(0); }
    }
    const digests = JSON.parse(readFileSync(output));
    let prompts = [];
    try { prompts = JSON.parse(readFileSync(capture)); } catch {}
    return { previous, digests, prompts, log, requestCounts };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("the real digest generator recovers Council content from a fresh mislabeled committee record", () => {
  const { previous, digests, prompts, log } = run();
  const card = digests["palo-alto"];
  assert.equal(card.body, "City Council");
  assert.equal(card.meetingDateIso, "2026-10-26");
  assert.equal(card.schedule, "the first three Mondays of each month");
  assert.equal(card.sourceUrl, "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=21874");
  assert.equal(card.carriedForward, undefined);
  assert.equal(prompts.length, 1);
  assert.match(JSON.stringify(prompts), /Winter Storm Preparedness/);
  assert.match(JSON.stringify(prompts), /Chapter 18\.20/);
  assert.doesNotMatch(JSON.stringify(prompts), /Review Fiscal Year 2026 Actuals/);
  assert.match(log, /recovered verified City Council agenda \(2026-10-26\) from PrimeGov/);
  for (const city of cities.filter((city) => city !== "palo-alto")) {
    assert.equal(digests[city].summary, previous[city].summary);
    assert.equal(digests[city].generatedAt, previous[city].generatedAt);
  }
});

test("San José uses the final agenda for the December 8 session cancellations", () => {
  const stale = { meetingDateIso: "2026-12-08", summary: "The closed session starts at 9:30 a.m.",
    keyTopics: ["The evening session starts at 6:00 p.m."],
    sourceUrl: "https://www.docketcity.com/ca/san-jose/meeting/516711" };
  const now = "2026-12-09T05:00:00Z";
  const exact = run({ now, sanJoseDigest: stale }).digests["san-jose"];
  assert.equal(exact.carriedForward, true);
  assert.match(exact.sourceUrl, /^https:\/\/sanjose\.legistar\.com\/MeetingDetail\.aspx\?LEGID=8127&/);
  assert.match(exact.summary, /1:30 p\.m\. regular session.+closed and evening sessions as canceled/);
  assert.match(exact.keyTopics[0], /9:30 a\.m\. closed session and the 6:00 p\.m\. evening session as canceled/);
  assert.match(exact.keyTopics[1], /^The agenda grouped.+Item 3\.3.+Item 3\.4.+Item 9\.1/);
  assert.match(exact.keyTopics[4], /^The agenda grouped.+Item 8\.1.+Item 10\.2/);
  const other = run({ now, sanJoseDigest: { ...stale, meetingDateIso: "2026-12-01" } }).digests["san-jose"];
  assert.equal(other.summary, stale.summary);
  assert.deepEqual(other.keyTopics, stale.keyTopics);
});

test("a rerun recovers before the published-date guard instead of becoming stuck again", () => {
  const { digests, prompts } = run({ publishedDate: "2026-10-26" });
  assert.equal(digests["palo-alto"].meetingDateIso, "2026-10-26");
  assert.equal(digests["palo-alto"].body, "City Council");
  assert.equal(digests["palo-alto"].carriedForward, undefined);
  assert.equal(prompts.length, 1);
});

const docketOrigin = "https://www.docketcity.com";
const docketIndex = docketOrigin + "/api/v1/jurisdictions/ca/sunnyvale/meetings?limit=60";
const docketListing = docketOrigin + "/ca/sunnyvale/meetings";
const docketAgenda = docketOrigin + "/ca/sunnyvale/meeting/515403";
const officialSunnyvale = "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4530";
const parking = "Consider a change to residential off-street parking requirements";
const crossing = "Award a five-year contract for school crossing guard services";
const museum = "Review additional funding for the Orchard Heritage Park Museum expansion";
function docketFixture(layout = "legacy") {
  const date = "2026-12-01";
  const heading = layout === "current" ? "Agenda, 3 items" : "Agenda — 3 items";
  const listClass = layout === "current" ? "agenda rec-agenda" : "agenda";
  const museumTitle = layout === "current"
    ? '<span class="t"><a href="/ca/sunnyvale/legislation/example">Review additional funding for the Orchard…</a></span>' +
      `<details class="ftext"><summary>Show the full text <span>(${museum.length} characters)</span></summary><div>${museum}</div></details>`
    : `<span class="t">${museum}</span>`;
  const row = {
    ext_id: "4530", body_name: "City Council", date, time: "5:30 PM", status: "Final",
    source_url: officialSunnyvale, item_count: 3,
  };
  const pages = {
    [docketOrigin + "/robots.txt"]: "User-agent: *\nAllow: /\nDisallow: /admin/\n",
    [docketIndex]: { results: [
      { ...row, ext_id: "4531", date: "2026-12-31" },
      { ...row, ext_id: "4600", body_name: "Audit Committee", date: "2026-12-07" },
      { ...row, ext_id: "4532", date: "2026-12-07", status: "Cancelled" },
      { ...row, ext_id: "4533", date: "2026-12-06", body_name: "City Council Closed Session" },
      row,
    ] },
    [docketListing]: '<a class="row" href="/ca/sunnyvale/meeting/515403">' +
      '<span class="row-title">City Council</span><span class="row-meta"><span>Dec 1, 2026</span></span></a>',
    [docketAgenda]: '<h1 class="doc">City Council</h1><div class="docmeta">' +
      '<span>December 1, 2026</span><span>·</span><span>5:30 PM</span><span>Final</span></div>' +
      `<a href="${officialSunnyvale}">Official record ↗</a><h2 class="sec">${heading}</h2>` +
      `<ol class="${listClass}">` + [`<span class="t">${parking}</span>`, `<span class="t">${crossing}</span>`, museumTitle].map((title, i) =>
        `<li id="item-${i}"><span class="num">${i + 1}.</span>${title}</li>`).join("") + "</ol>",
  };
  return { row, pages, stoaArchive: [{
    city: "Sunnyvale", date, legistarEventId: 4530, legistarBodyName: "City Council",
    fullAgendaText: parking + ". " + crossing,
  }] };
}

const sunnyvaleConfirmation = {
  date: "2026-12-08", startTime: "18:45", closedSession: false, bodyName: "City Council",
  confirmation: {
    status: "confirmed", provider: "Sunnyvale City Clerk public meetings calendar",
    observedDate: "2026-12-08", sourceUrl: "https://calendar.google.com/calendar/",
  },
};

for (const layout of ["legacy", "current"]) {
  test(`the generator recovers a complete ${layout} archive agenda when Legistar returns 403`, () => {
    const docketCity = docketFixture(layout);
    const { digests, prompts } = run({ docketCity, sunnyvaleCalendar: sunnyvaleConfirmation, now: "2026-12-08T11:30:00Z" });
    const card = digests.sunnyvale;
    assert.equal(card.meetingDateIso, "2026-12-01");
    assert.equal(card.body, "City Council");
    assert.equal(card.sourceUrl, officialSunnyvale);
    assert.equal(card.agendaArchiveUrl, docketAgenda);
    assert.equal(card.carriedForwardRuns, undefined);
    assert.deepEqual(card.sourceHealth, { provider: "Legistar", status: "error", detail: "HTTP 403" });
    assert.match(JSON.stringify(prompts), /Orchard Heritage Park Museum expansion/);
    assert.doesNotMatch(JSON.stringify(prompts), /Show the full text|Award of construction contract for Plaza del Sol/);
  });
}

test("the generator carries forward when the archive agenda is incomplete or closed", async t => {
  for (const [name, changeAgenda] of [
    ["incomplete", html => html.replace(/<li id="item-2">.*?<\/li>/, "")],
    ["missing expanded title", html => html.replace(/<div>Review additional funding[^<]*<\/div>/, "")],
    ["closed", html => html.replace("<span>Final</span>", "<span>Final</span><span>Closed Session</span>")],
  ]) {
    await t.test(name, () => {
      const docketCity = docketFixture("current");
      docketCity.pages[docketAgenda] = changeAgenda(docketCity.pages[docketAgenda]);
      const { digests, previous, prompts } = run({
        docketCity, sunnyvaleCalendar: sunnyvaleConfirmation, now: "2026-12-08T11:30:00Z",
      });
      assert.equal(digests.sunnyvale.meetingDateIso, previous.sunnyvale.meetingDateIso);
      assert.equal(digests.sunnyvale.carriedForwardRuns, 4);
      assert.equal(digests.sunnyvale.summary, previous.sunnyvale.summary);
      assert.doesNotMatch(JSON.stringify(prompts), /Orchard Heritage Park Museum expansion/);
    });
  }
});

test("archive metadata alone cannot reset a carry-forward streak", () => {
  const docketCity = docketFixture();
  docketCity.stoaArchive[0].legistarEventId = 9999;
  const { digests, previous, prompts } = run({ docketCity, sunnyvaleCalendar: sunnyvaleConfirmation, now: "2026-12-08T11:30:00Z" });
  const card = digests.sunnyvale;
  assert.equal(card.carriedForwardRuns, 4);
  assert.equal(card.carryForwardReason, "source-regressed");
  assert.equal(card.sourceUrl, previous.sunnyvale.sourceUrl);
  assert.equal(card.summary, previous.sunnyvale.summary);
  assert.doesNotMatch(JSON.stringify(prompts), /Orchard Heritage Park Museum expansion/);
});

test("the archive refuses a partial agenda, mismatched source link and disallowed detail path", async t => {
  const { pages, stoaArchive } = docketFixture();
  const requests = [];
  t.mock.method(globalThis, "fetch", async url => {
    requests.push(url);
    const value = pages[url];
    return typeof value === "string" ? new Response(value) : Response.json(value ?? {});
  });
  const options = {
    config: { city: "sunnyvale", stoaCity: "Sunnyvale", legistarApi: "sunnyvaleca" },
    today: "2026-12-08", clock: "03:30", publishedDate: "2026-12-01", stoaArchive,
  };
  const original = pages[docketAgenda];
  pages[docketAgenda] = original.replace(/<li id="item-2">.*?<\/li>/, "");
  await assert.rejects(recoverDocketCityDigest(options), /items are missing/);
  pages[docketAgenda] = original.replace("LEGID=4530", "LEGID=9999");
  await assert.rejects(recoverDocketCityDigest(options), /did not provide the indexed council agenda/);
  pages[docketAgenda] = original;
  pages[docketOrigin + "/robots.txt"] += "Disallow: /ca/sunnyvale/meeting/\n";
  const count = requests.filter(url => url === docketAgenda).length;
  await assert.rejects(recoverDocketCityDigest(options), /policy excludes/);
  assert.equal(requests.filter(url => url === docketAgenda).length, count);
});

test("the archive respects the published date and a newer started official council slot", async t => {
  const { pages, stoaArchive } = docketFixture();
  t.mock.method(globalThis, "fetch", async url => {
    const value = pages[url];
    return typeof value === "string" ? new Response(value) : Response.json(value ?? {});
  });
  const options = {
    config: { city: "sunnyvale", stoaCity: "Sunnyvale", legistarApi: "sunnyvaleca" },
    today: "2026-12-08", clock: "03:30", publishedDate: "2026-12-01", stoaArchive, calendar: sunnyvaleConfirmation,
  };
  assert.equal((await recoverDocketCityDigest(options)).date, "2026-12-01");
  await assert.rejects(recoverDocketCityDigest({ ...options, publishedDate: "2026-12-02" }), /at or after 2026-12-02/);
  await assert.rejects(recoverDocketCityDigest({ ...options, clock: "20:00" }), /at or after 2026-12-08/);
  await assert.rejects(recoverDocketCityDigest({
    ...options, today: "2026-12-09", calendar: null, lastStarted: sunnyvaleConfirmation,
  }), /at or after 2026-12-08/);
});

test("a rolled-off Sunnyvale agenda requires the Clerk's exact public start and no later sitting", async t => {
  const { pages } = docketFixture();
  const feed = "https://calendar.google.com/calendar/ical/cityclerksunnyvale%40gmail.com/public/basic.ics";
  const event = (date, status = "CONFIRMED") => [
    "BEGIN:VEVENT", "UID:" + date, "DTSTART:" + date, "SUMMARY:City Council Meeting", "STATUS:" + status, "END:VEVENT",
  ];
  let events = event("20261202T013000Z"); // Dec 1, 5:30 PM Pacific
  t.mock.method(globalThis, "fetch", async url => {
    if (url === feed) return new Response(["BEGIN:VCALENDAR", "VERSION:2.0",
      "X-WR-CALNAME:Sunnyvale Public Meetings Calendar", "X-WR-TIMEZONE:America/Los_Angeles",
      ...events, "END:VCALENDAR"].join("\r\n"));
    return typeof pages[url] === "string" ? new Response(pages[url]) : Response.json(pages[url]);
  });
  const options = {
    config: { city: "sunnyvale", stoaCity: "Sunnyvale", legistarApi: "sunnyvaleca" },
    today: "2026-12-11", clock: "20:10", publishedDate: "2026-12-01",
  };
  assert.equal((await recoverDocketCityDigest(options)).sourceUrl, officialSunnyvale);
  for (events of [event("20261202T013000Z", "CANCELLED"), event("20261202T020000Z"),
    [...event("20261202T013000Z"), ...event("20261209T024500Z")]]) {
    await assert.rejects(recoverDocketCityDigest(options), /do not corroborate/);
  }
});

test("Cupertino rechecks the elapsed broadcast and the full special agenda before resetting the carry count", () => {
  const schedule = "https://www.cupertino.gov/Your-City/Divisions/Communications/City-Channel/Televised-Meeting-Schedule";
  const date = "2026-12-10", source = "https://cupertino.legistar.com/MeetingDetail.aspx?LEGID=5313";
  const path = "/ca/cupertino/meeting/527924";
  const items = [
    "December 10, 2026, commencing at 7:00 p.m. in 10350 Torre Avenue, Community Hall",
    "Certification of the Canvass of Returns for the November 3, 2026, General Municipal Election for City Council and Measure L",
    "Recognize outgoing Councilmember Sheila Mohan and outgoing Councilmember Liang Chao",
    "Recognize outgoing Mayor Kitty Moore",
    "Oath of Office of Recently Elected Councilmembers",
    "Councilmembers elect Mayor and Councilmembers elect Vice Mayor, Mayor and Vice Mayor Oath of Office",
  ];
  const entry = "City Council Oath of Office Ceremony<br>Thursday, December 10, 2026 - 7 p.m. (Live)";
  const tv = (text) => `<h2>Live Televised Meeting/Event Schedule</h2><p>${text}</p>
    <p>City Council Meeting<br>Tuesday, December 15, 2026 - 6:45 p.m. (Live)</p></div>`;
  const pages = {
    ["https://www.cupertino.gov/robots.txt"]: "User-agent: *\nDisallow: /private\n",
    [schedule]: tv(entry),
    [docketOrigin + "/robots.txt"]: "User-agent: *\nAllow: /\n",
    [docketOrigin + "/api/v1/jurisdictions/ca/cupertino/meetings?limit=60"]: { results: [{
      ext_id: "5313", body_name: "City Council", date, time: "7:00 PM", status: "Final",
      source_url: source, item_count: items.length,
    }] },
    [docketOrigin + "/ca/cupertino/meetings"]: `<a href="${path}"><span class="row-title">City Council</span><span class="row-meta">Dec 10, 2026</span></a>`,
    [docketOrigin + path]: `<h1 class="doc">City Council</h1><div class="docmeta"><span>December 10, 2026</span><span>7:00 PM</span><span>Final</span></div>` +
      `<a href="${source}">Official record ↗</a><h2 class="sec">Agenda — ${items.length} items</h2><ol class="agenda">` +
      items.map((title, i) => `<li id="item-${i}"><span class="num">${i + 1}</span><span class="t">${title}</span></li>`).join("") + "</ol>",
  };
  const options = {
    args: ["--cities=cupertino"], now: "2026-12-13T11:00:00Z", docketCity: { pages, stoaArchive: [] },
    cupertinoDigest: { meetingDateIso: date, carriedForward: true, carriedForwardRuns: 2 },
    calendarData: { generatedAt: "2026-12-13T05:36:09Z", sourceHealth: {
      cupertino: { detail: "Legistar Web API: HTTP 403 | Legistar calendar: HTTP 403: https://cupertino.legistar.com/Calendar.aspx" },
    } },
  };
  const { digests, requestCounts } = run(options);
  const card = digests.cupertino;
  assert.equal(card.sourceUrl, source);
  assert.equal(card.meetingDateIso, date);
  assert.equal(card.agendaArchiveUrl, docketOrigin + path);
  assert.equal(card.sourceHealth.detail, "HTTP 403");
  assert.equal(card.carriedForwardRuns, undefined);
  assert.match(card.summary, /was scheduled for 7 p.m./);
  assert.match(card.summary, /a swearing-in ceremony, and the selection of a mayor and vice mayor/);
  assert.match(card.keyTopics.join(" "), /Measure L/);
  assert.match(card.keyTopics[1], /outgoing councilmembers Sheila Mohan and Liang Chao, along with outgoing Mayor Kitty Moore/);
  assert.match(card.keyTopics[3], /elect a mayor and vice mayor\. Both were to take the oath of office\./);
  assert.deepEqual(requestCounts, [0]);
  const row = pages[docketOrigin + "/api/v1/jurisdictions/ca/cupertino/meetings?limit=60"].results[0];
  row.status = "Final-revised";
  assert.equal(run(options).digests.cupertino.carriedForwardRuns, 3);
  pages[docketOrigin + path] = pages[docketOrigin + path].replace(">Final<", ">Final-revised<");
  assert.equal(run(options).digests.cupertino.sourceUrl, source);
  const conflicting = { ...sunnyvaleConfirmation, date, startTime: "18:00",
    confirmation: { status: "confirmed", observedDate: date, provider: "cupertino-televised-schedule", sourceUrl: schedule } };
  assert.equal(run({ ...options, calendarData: { ...options.calendarData, meetings: { cupertino: conflicting } } })
    .digests.cupertino.carriedForwardRuns, 3);
  for (const text of ["", entry.replace("Live", "Canceled"), entry.replace("7 p.m.", "8 p.m."),
    entry + "<br>" + entry.replace("7 p.m.", "4 p.m."), entry + "<br>" + entry.replace("10,", "11,")]) {
    pages[schedule] = tv(text);
    const { digests, previous } = run(options);
    assert.equal(digests.cupertino.carriedForwardRuns, 3);
    assert.equal(digests.cupertino.summary, previous.cupertino.summary);
  }
});

test("Cupertino publishes the city's amended agenda when the December 15 archive matches it", () => {
  const { pages, row, stoaArchive } = docketFixture();
  const date = "2026-12-15";
  const path = "/ca/cupertino/meeting/531347";
  const source = "https://cupertino.legistar.com/MeetingDetail.aspx?LEGID=5305";
  const items = ["The Hanover Company apartment proposal", "McClellan Road Bridge Project design agreement"];
  pages[docketOrigin + "/api/v1/jurisdictions/ca/cupertino/meetings?limit=60"] = {
    results: [{ ...row, ext_id: "5305", date, time: "6:45 PM", source_url: source, item_count: items.length }],
  };
  pages[docketOrigin + "/ca/cupertino/meetings"] = `<a href="${path}"><span class="row-title">City Council</span><span class="row-meta">Dec 15, 2026</span></a>`;
  pages[docketOrigin + path] = '<h1 class="doc">City Council</h1><div class="docmeta"><span>December 15, 2026</span><span>6:45 PM</span><span>Final</span></div>' +
    `<a href="${source}">Official record</a><h2 class="sec">Agenda — 2 items</h2><ol class="agenda">` +
    items.map((title, i) => `<li id="item-${i}"><span class="num">${i + 1}</span><span class="t">${title}</span></li>`).join("") + "</ol>";
  const { digests } = run({
    args: ["--cities=cupertino"], now: "2026-12-17T11:00:00Z",
    docketCity: { pages, stoaArchive: [{
      ...stoaArchive[0], city: "Cupertino", date, legistarEventId: 5305, fullAgendaText: items.join(" "),
    }] },
  });
  assert.equal(digests.cupertino.meetingDateIso, date);
  assert.equal(digests.cupertino.sourceUrl, "https://www.cupertino.gov/files/assets/city/v/2/your-city/documents/agendas-and-packets/cc-12-15-26-agenda_amended.pdf");
  assert.equal(digests.cupertino.agendaArchiveUrl, docketOrigin + path);
});

test("a Final Mountain View test meeting is excluded even when an event ID and two titles match", async t => {
  const { pages, row, stoaArchive } = docketFixture();
  const path = "/ca/mountain-view/meeting/531367";
  const source = "https://mountainview.legistar.com/MeetingDetail.aspx?LEGID=3672";
  const date = "2026-12-11";
  const index = docketOrigin + "/api/v1/jurisdictions/ca/mountain-view/meetings?limit=60";
  pages[index] = { results: [{ ...row, date, ext_id: "3672", source_url: source }] };
  pages[docketOrigin + "/ca/mountain-view/meetings"] = pages[docketListing]
    .replace("/ca/sunnyvale/meeting/515403", path).replace("Dec 1,", "Dec 11,");
  const html = pages[docketAgenda].replace(officialSunnyvale, source).replace("December 1,", "December 11,");
  pages[docketOrigin + path] = html.replace("</div>", "<span>·</span><span>TEST MEETING</span></div>");
  t.mock.method(globalThis, "fetch", async url => typeof pages[url] === "string" ? new Response(pages[url]) : Response.json(pages[url]));
  const options = {
    config: { city: "mountain-view", legistarApi: "mountainview", stoaCity: "Mountain View" },
    today: "2026-12-13", clock: "02:00", publishedDate: "2026-12-08",
    stoaArchive: [{ ...stoaArchive[0], city: "Mountain View", date, legistarEventId: 3672 }],
  };
  await assert.rejects(recoverDocketCityDigest(options), /did not provide the indexed council agenda/);
  pages[docketOrigin + path] = html;
  assert.equal((await recoverDocketCityDigest(options)).date, date);
});

test("a same-day archived agenda needs an exact started public slot or the Stoa record as well", async t => {
  const { pages, row } = docketFixture();
  row.date = "2026-12-08";
  row.time = "6:45 PM";
  pages[docketListing] = pages[docketListing].replace("Dec 1, 2026", "Dec 8, 2026");
  pages[docketAgenda] = pages[docketAgenda].replace("December 1, 2026", "December 8, 2026").replace("5:30 PM", "6:45 PM");
  t.mock.method(globalThis, "fetch", async url => {
    const value = pages[url];
    return typeof value === "string" ? new Response(value) : Response.json(value ?? {});
  });
  const options = {
    config: { city: "sunnyvale", stoaCity: "Sunnyvale", legistarApi: "sunnyvaleca" },
    today: "2026-12-08", clock: "20:00", publishedDate: "2026-12-01", calendar: sunnyvaleConfirmation,
  };
  await assert.rejects(recoverDocketCityDigest({ ...options, clock: "18:44" }), /no eligible council agenda/);
  assert.equal((await recoverDocketCityDigest(options)).date, "2026-12-08");
  // A closed opening in the index cannot substitute for the public block
  // printed in the running order on the agenda itself.
  row.time = "5:30 PM";
  pages[docketAgenda] = pages[docketAgenda].replace("6:45 PM", "5:30 PM")
    .replace(museum, "Closed Session - 5:30 PM | Regular Meeting - 6:45 PM");
  assert.equal((await recoverDocketCityDigest(options)).date, "2026-12-08");
  await assert.rejects(recoverDocketCityDigest({ ...options, clock: "18:44",
    calendar: { ...sunnyvaleConfirmation, startTime: "17:30" } }), /did not provide/);
  await assert.rejects(recoverDocketCityDigest({ ...options, stoaArchive: [{
    city: "Sunnyvale", date: "2026-12-08", legistarEventId: 4530, legistarBodyName: "Audit Committee",
  }] }), /different date or body/);
});

test("the Campbell transcript keeps the verified agenda link for its record and meeting date", () => {
  const record = {
    id: 7378, city: "Campbell", date: "2026-11-02", meetingType: "City Council", source: "ingest",
    title: "Campbell City Council",
    excerpt: "Public hearing on the Campbell Technology Park project and an agreement for police recruitment advertising.",
    fullAgendaText: "The Council considered the Campbell Technology Park project and the All Star Talent agreement.",
    keywords: ["Campbell Technology Park", "All Star Talent"],
  };
  const { digests } = run({ campbellRecord: record });
  assert.equal(digests.campbell.meetingDateIso, record.date);
  assert.equal(digests.campbell.sourceUrl, "https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=dc3aba52-7cf5-4d1a-b3d6-d8a3315e9ee0&Agenda=Agenda&lang=English");

  for (const unrelated of [{ ...record, id: 7380 }, { ...record, date: "2026-11-03" }]) {
    assert.equal(run({ campbellRecord: unrelated }).digests.campbell.sourceUrl, "https://pub-campbell.escribemeetings.com/");
  }
});

test("the Los Gatos digest cites the exact agenda for its verified regular meeting record", () => {
  const record = {
    id: 7412, city: "Los Gatos", date: "2026-11-17", meetingType: "City Council", source: "ingest",
    title: "Approve the Minutes of the October 28, 2026, Closed Session Town Council Meeting.",
    excerpt: "Adopt an ordinance on objective design standards and consider adding a full-time Senior Planner to the fiscal year budget.",
    keywords: ["objective design standards", "Senior Planner"],
  };
  const card = run({ losGatosRecord: record }).digests["los-gatos"];
  assert.equal(card.meetingDateIso, record.date);
  assert.equal(card.sourceUrl, "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-0a1f648faf904226ba2223be87ebbdb8.pdf");

  const unrelated = run({ losGatosRecord: { ...record, id: 7413 } }).digests["los-gatos"];
  assert.equal(unrelated.sourceUrl, "https://losgatos-ca.municodemeetings.com/");
});

test("Los Gatos resolves the special meeting in untyped search only with a matching reviewed packet", () => {
  const special = {
    id: 12, city: "Los Gatos", date: "2026-12-08", meetingType: "City Council", source: "ingest",
    title: "Adopt a Resolution Accepting the Certification of the November 3, 2026, Los Gatos",
    excerpt: "Adopt a Resolution Accepting the Certification of the November 3, 2026, Los Gatos. Recognize Outgoing Mayor Rob Moore and Elect a Mayor and Vice Mayor",
  };
  const regular = { ...special, date: "2026-12-01", id: 7475, title: "Approve minutes of the Town Council" };
  const options = { now: "2026-12-12T04:10:00Z", args: ["--cities=los-gatos"] };
  const { digests, previous, requestCounts } = run({ ...options, losGatosRecord: [special, regular] });
  assert.equal(digests["los-gatos"].meetingDateIso, special.date);
  assert.equal(digests["los-gatos"].body, "Town Council");
  assert.match(digests["los-gatos"].sourceUrl, /MEET-Packet-2e9e7b/);
  assert.match(digests["los-gatos"].summary, /elect a mayor and vice mayor/);
  assert.deepEqual(requestCounts, [0]);
  for (const city of cities.filter(city => city !== "los-gatos")) assert.deepEqual(digests[city], previous[city]);
  const archived = { ...special, source: "cities-index", fullAgendaText: special.excerpt,
    sourceUrl: "https://cities-index.com/los_gatos/2026-12-08-city-council/agenda.html" };
  const recovered = run({ ...options, losGatosRecord: [archived, regular] }).digests["los-gatos"];
  assert.equal(recovered.sourceUrl, digests["los-gatos"].sourceUrl);
  assert.equal(recovered.carriedForward, undefined);
  const changed = { ...special, excerpt: special.excerpt.replace("a Mayor", "a Clerk") };
  assert.equal(run({ ...options, losGatosRecord: [changed, regular] }).digests["los-gatos"].meetingDateIso, regular.date);
});

test("the December 15 Los Gatos digest uses the full regular agenda when the import is clipped", () => {
  const regular = {
    id: 13, city: "Los Gatos", date: "2026-12-15", meetingType: "City Council", source: "ingest",
    title: "Approve the Minutes of the December 1, 2026, Closed Session Town Council Meeting.",
    excerpt: "Adopt Council Committee Appointments Effective January 1, 2027. Authorize the Town Manager to Execute the FY 2026-27 Transportation Fund for Clean. Authorize the Town Manager to Execute an Extension to the Fu",
    keywords: ["minutes", "december"],
  };
  const interviews = { ...regular, id: 14, title: "Commissioner interviews",
    excerpt: "Interview Applicants and Make Appointments to the Planning Commission and the" };
  const { digests } = run({ losGatosRecord: [interviews, regular], now: "2026-12-16T04:10:00Z", args: ["--cities=los-gatos"] });
  const card = digests["los-gatos"];
  assert.equal(card.meetingDateIso, regular.date);
  assert.match(card.sourceUrl, /losgatos-pubu\/MEET-Agenda-814039c2/);
  assert.match(card.summary, /public hearing on extending a temporary moratorium/);
  assert.match(card.summary, /lot splits and two-unit housing under SB 9/);
  const topics = card.keyTopics.join(" ");
  assert.match(topics, /10 months and 15 days/);
  assert.match(topics, /\$907,726 Transportation Fund for Clean Air/);
  assert.match(topics, /extension of the Valley Transportation Authority funding agreement for the Kennedy Road/);
  assert.doesNotMatch([card.summary, topics].join(" "), /cut off|interview/i);
});

test("topics that depend on a cut-off agenda heading are omitted in full", () => {
  const keep = "Review of the November 10, 2026, final City Council agenda";
  const { digests } = run({ keyTopics: [keep, 'An extension to an agreement (the agenda text is cut off after "Extension to the Fu")'] });
  assert.deepEqual(digests["palo-alto"].keyTopics, [keep]);
});

test("December 15 agendas distinguish a future discussion request and give Cupertino's evening start", () => {
  const santaClara = "The agenda includes proposed moratoriums on detention centers and data centers, an amendment to the 49ers stadium lease deadline, and several contracts and updates for city projects.";
  const cupertino = "The Cupertino City Council's amended regular meeting is scheduled for December 15, 2026, with a 6:45 start listed for the televised session at Cupertino Community Hall.";
  for (const [cityId, text, expected] of [["santa-clara", santaClara, /future.*data center/], ["cupertino", cupertino, /6:45 PM/]]) {
    const result = polishCivicCopy(text, { cityId });
    assert.match(result, expected);
    assert.equal(polishCivicCopy(result, { cityId }), result);
    assert.equal(polishCivicCopy(text, { cityId: "campbell" }), text);
  }
});

test("the December 15 summaries keep the evening start and the request for a later discussion", () => {
  const cupertino = { cityId: "cupertino" };
  const original = "The Cupertino City Council has an amended regular meeting scheduled for December 15, 2026, with a 6:45 start listed on the agenda.";
  const cached = "The amended agenda for the Cupertino City Council's December 15, 2026, regular meeting lists a 6:45 start.";
  const reviewed = polishCivicCopy(original, cupertino);
  assert.equal(reviewed, cached.replace("6:45", "6:45 PM"));
  assert.equal(polishCivicCopy(cached, cupertino), reviewed);
  assert.equal(polishCivicCopy(reviewed, cupertino), reviewed);
  for (const changed of [cached.replace("15,", "22,"), cached.replace("6:45", "6:15"), cached.replace("6:45", "6:45 AM")]) {
    assert.equal(polishCivicCopy(changed, cupertino), changed);
  }

  const santaClara = { cityId: "santa-clara" };
  const agenda = "The Santa Clara City Council and its Stadium Authority Board are scheduled to meet jointly on December 15, 2026, with a closed session at 5:30 PM and the regular joint meeting at 7:00 PM. The agenda includes a closed-session property negotiation, a retirement commendation for the City Librarian, several contract and budget items, and proposals on detention center and data center moratoriums and the 49ers stadium lease.";
  const clarified = polishCivicCopy(agenda, santaClara);
  assert.match(clarified, /temporary pause on new or expanded detention and custodial facilities.*49ers' stadium lease/);
  assert.match(clarified, /Mayor Hardy asked.*future.*data center/);
  assert.equal(polishCivicCopy(clarified, santaClara), clarified);
  const later = agenda.replace("15,", "22,").replace("49ers stadium", "49ers' stadium");
  assert.equal(polishCivicCopy(later, santaClara), later);

  const topic = "Detention centers: The City Council is set to consider adopting an emergency ordinance that would place a temporary pause on new or expanded detention and custodial facilities in Santa Clara.";
  const reviewedTopic = "Detention centers: The agenda lists an emergency ordinance to temporarily pause new or expanded detention and custodial facilities in Santa Clara.";
  const meeting = { ...santaClara, meetingDateIso: "2026-12-15" };
  assert.equal(polishCivicTopic(topic, meeting), reviewedTopic);
  assert.equal(polishCivicTopic(reviewedTopic, meeting), reviewedTopic);
  assert.equal(polishCivicTopic(topic, { ...meeting, meetingDateIso: "2027-01-19" }), topic);
});

test("Santa Clara agenda copy preserves the negotiating parties, lease dates and future request", () => {
  const city = { cityId: "santa-clara" };
  const summary = "The agenda lists several consent items (park path repairs, library design contracts, water rules), the 49ers stadium lease, and public works funding.";
  const edited = polishCivicCopy(summary, city);
  assert.match(edited, /library design contracts, and water rules\), the 49ers' stadium lease,/);
  assert.equal(polishCivicCopy(edited, city), edited);
  for (const [topic, pattern] of [
    ["Closed session at 5:45 PM: City negotiators (City Manager Jovan Grogan, Assistant City Manager Elizabeth Klotz, Parks & Recreation Director Damon Sparacino, City Attorney Glen Googins, assisted by CBRE) are listed to confer on purchasing a 2.79-acre property at 4590 Patrick Henry Drive; the other negotiating party is 4590 Patrick Henry, LLC, the owner.",
      /5:45 PM closed session.*2\.79-acre property at 4590 Patrick Henry Drive.*Jovan Grogan.*Elizabeth Klotz.*Damon Sparacino, and City Attorney Glen Googins.*CBRE.*owner, 4590 Patrick Henry, LLC/],
    ['Item 6: Proposed amendment to the Stadium Lease with Forty Niners SC Stadium Company LLC (StadCo) to extend the Stadium Authority\'s deadline for deciding whether to exercise its "put right" from April 1, 2027, to October 1, 2027. The put right would assign certain Authority rights and responsibilities to StadCo, including non-NFL-season stadium operations and funding for required capital improvements.',
      /Item 6 proposes.*Forty Niners SC Stadium Company LLC.*from April 1, 2027, to October 1, 2027\..*whether to exercise its "put right".*StadCo.*stadium operations during the non-NFL event season.*funding for required capital improvements/],
    ["The consent calendar includes water rules to comply with Assembly Bill 1572, the Non-Functional Turf Ban.",
      /Assembly Bill 1572, which restricts irrigation of nonfunctional turf with drinking water\.$/],
    ["Item 8: A written request from Mayor Hardy to place a future agenda item considering a 30-day interim moratorium on new data center development in Santa Clara. Also on the agenda: a commendation.",
      /item 8, Mayor Hardy asks in writing.*future agenda.*30-day interim moratorium.*Santa Clara\. Also on the agenda: a commendation\./],
  ]) {
    const result = polishCivicTopic(topic, city);
    assert.match(result, pattern);
    assert.equal(polishCivicTopic(result, city), result);
    assert.equal(polishCivicTopic(topic, { cityId: "campbell" }), topic);
  }
});

test("the December 15 Santa Clara digest names the single park pathway contract", () => {
  const city = { cityId: "santa-clara" };
  const lead = "The December 15, 2026, agenda lists a joint meeting. Other items include ";
  const tail = " an update on public works funded by Measure I.";
  const expected = lead + "library design contracts, a pathway rehabilitation contract for Mission City Memorial Park, and" + tail;
  for (const wording of [
    "library design and park pathway contracts, and",
    "contracts for library design and park pathways, as well as",
    "library design contracts, park pathway contracts, and",
  ]) {
    const summary = lead + wording + tail;
    assert.equal(polishCivicCopy(summary, city), expected);
    assert.equal(polishCivicCopy(expected, city), expected);
    assert.equal(polishCivicCopy(summary, { cityId: "campbell" }), summary);
    const later = summary.replace("December 15", "December 22");
    assert.equal(polishCivicCopy(later, city), later);
  }
});

test("December council digests clarify the detention-center proposal and proclamations", () => {
  const cases = [
    [
      "santa-clara",
      "The December 15, 2026, agenda lists an emergency temporary pause on detention centers alongside other proposals.",
      "The December 15, 2026, agenda lists an emergency ordinance to pause new or expanded detention and custodial facilities alongside other proposals.",
    ],
    [
      "palo-alto",
      "A closed session on a legal matter is scheduled for 4:45 to 5:45 PM, and proclamations recognize Hung Nguyen on his retirement and the Palo Alto Youth Climate Advisory Board.",
      "A closed session on a legal matter is scheduled for 4:45 to 5:45 PM. The agenda also lists proclamations honoring Hung Nguyen on his retirement and recognizing the Palo Alto Youth Climate Advisory Board.",
    ],
  ];
  for (const [cityId, before, after] of cases) {
    assert.equal(polishCivicCopy(before, { cityId }), after);
    assert.equal(polishCivicCopy(after, { cityId }), after);
  }
});

test("cached December property topics distinguish the building, budget and negotiating parties", () => {
  const paloAlto = { cityId: "palo-alto" };
  const santaClara = { cityId: "santa-clara" };
  const summary = "The December 14, 2026, Palo Alto City Council agenda includes a proposed $11.9 million property purchase for a new wastewater treatment lab building.";
  const reviewed = polishCivicCopy(summary, paloAlto);
  assert.match(reviewed, /\$11\.9 million purchase of an office building for wastewater treatment plant staff/);
  assert.equal(polishCivicCopy(reviewed, paloAlto), reviewed);
  assert.equal(polishCivicCopy(summary, santaClara), summary);
  const later = summary.replace("December 14", "December 21");
  assert.equal(polishCivicCopy(later, paloAlto), later);

  const purchase = "The agenda lists a request for authorization to negotiate and execute a purchase agreement for 1900 Embarcadero Road at $11,900,000 plus typical closing costs. The proposed purchase is for the new Laboratory and Environmental Services Building. The item also includes a Wastewater Treatment Fund budget amendment.";
  const office = polishCivicTopic(purchase, paloAlto);
  assert.match(office, /office building at 1900 Embarcadero Road for \$11,900,000 plus typical closing costs/);
  assert.match(office, /New Laboratory and Environmental Services Building project/);
  assert.equal(polishCivicTopic(office, paloAlto), office);
  const refreshed = "Property purchase: the council is asked to authorize a purchase agreement for 1900 Embarcadero Road at $11,900,000 plus typical closing costs, for the New Laboratory and Environmental Services Building project, with a related FY 2027 budget change in the Wastewater Treatment Fund.";
  const corrected = polishCivicTopic(refreshed, paloAlto);
  assert.match(corrected, /office building at 1900 Embarcadero Road for \$11,900,000 plus typical closing costs/);
  assert.match(corrected, /wastewater treatment plant staff/);
  assert.match(corrected, /FY 2027.*Wastewater Treatment Fund.*New Laboratory and Environmental Services Building project/);
  assert.equal(polishCivicTopic(corrected, paloAlto), corrected);
  assert.equal(polishCivicTopic(refreshed, santaClara), refreshed);
  assert.equal(polishCivicTopic(refreshed.replace("11,900,000", "12,100,000"), paloAlto), corrected.replace("11,900,000", "12,100,000"));
  for (const changed of [refreshed.replace("1900", "1902"), refreshed.replace("FY 2027", "FY 2028")]) {
    assert.equal(polishCivicTopic(changed, paloAlto), changed);
  }

  const other = purchase.replace("1900", "1902");
  assert.equal(polishCivicTopic(other, paloAlto), other);

  const session = "The agenda lists a 5:30 PM closed session on the possible purchase of a 2.79-acre property at 4590 Patrick Henry Drive. City negotiators will confer with the owner, 4590 Patrick Henry, LLC, on price, payment terms, and related provisions.";
  const agenda = polishCivicTopic(session, santaClara);
  assert.match(agenda, /5:30 PM.*2\.79-acre.*council would confer with city negotiators.*owner is 4590 Patrick Henry, LLC/);
  assert.equal(polishCivicTopic(agenda, santaClara), agenda);
  assert.equal(polishCivicTopic(session, paloAlto), session);
});

test("December council copy preserves revised times, amounts and requests when agendas refresh", () => {
  for (const [cityId, polish, before, after] of [
    ["santa-clara", polishCivicTopic,
      "Possible land purchase: In closed session, city negotiators are to discuss price and payment terms for buying an interest in 2.79 acres at 4590 Patrick Henry Drive, with the owner, 4590 Patrick Henry, LLC, as the other negotiating party.",
      "Possible land purchase: In closed session, city negotiators are to discuss price and payment terms for buying an interest in 2.79 acres at 4590 Patrick Henry Drive. The other negotiating party is the owner, 4590 Patrick Henry, LLC."],
    ["santa-clara", polishCivicTopic,
      "Closed session at 6:15 PM: city negotiators (City Manager, Assistant City Manager, Parks & Recreation Director, City Attorney, assisted by CBRE, Inc.) will confer on the possible purchase of a 3.2-acre property at 4590 Patrick Henry Drive; the other negotiating party is 4590 Patrick Henry, LLC (Owner), and the discussion covers price, payment terms, and related provisions",
      "At the 6:15 PM closed session, city negotiators (the City Manager, Assistant City Manager, Parks & Recreation Director, and City Attorney, assisted by CBRE, Inc.) will confer on the possible purchase of a 3.2-acre property at 4590 Patrick Henry Drive. The other negotiating party is the owner, 4590 Patrick Henry, LLC. The discussion covers price, payment terms, and related provisions."],
    ["santa-clara", polishCivicTopic,
      "Emergency ordinance for consideration to set a temporary moratorium on detention centers in Santa Clara; separately, a request from Mayor Hardy to place a future agenda item on a possible 30-day interim moratorium on new data center development",
      "A proposed emergency ordinance would set a temporary moratorium on detention centers in Santa Clara. Separately, Mayor Hardy asked that a future agenda include a possible 30-day interim moratorium on new data center development."],
    ["milpitas", polishCivicTopic,
      "Community Center roof: the Council is asked to receive the City Manager's report on the emergency temporary repair ordered November 20, 2026, vote on whether to continue the emergency action (requires a four-fifths vote), and approve a construction contract with Straight Edge Roofing, Inc. and a budget transfer for the roof renovation.",
      "Community Center roof: The Council is asked to receive the City Manager's report on the emergency temporary repair ordered November 20, 2026, and vote on whether to continue the emergency action. A four-fifths vote is required. The Council is also asked to approve a construction contract with Straight Edge Roofing, Inc., and a budget transfer for the roof renovation."],
    ["san-jose", polishCivicTopic,
      "Downtown Office Leasing Incentive Program: an item to extend and expand the program (item 8.3); the Mobilehome Replacement Pilot Program (item 8.4) is deferred to January 19, 2027, at the Administration's request",
      "Item 8.3 proposes extending and expanding the Downtown Office Leasing Incentive Program. The Mobilehome Replacement Pilot Program (item 8.4) is deferred to January 19, 2027, at the Administration's request."],
    ["campbell", polishCivicTopic,
      "Emergency motel program and library project: Consent item to add $74,000 to the Silicon Valley Independent Living Center contract for the Emergency Motel Program (new total not to exceed $221,500, term extended through June 30, 2027); also on the agenda, accepting the finished Measure O Campbell Library Renovations Project and accepting Organized Retail Theft Prevention grant funds.",
      "A consent item would add $74,000 to the Silicon Valley Independent Living Center contract for the Emergency Motel Program. It would raise the cap to $221,500 and extend the contract through June 30, 2027. The agenda also calls for accepting the finished Measure O Campbell Library Renovations Project and Organized Retail Theft Prevention grant funds."],
    ["saratoga", polishCivicTopic,
      "District A and the Saratoga Union School District would each pay the City $120,000 in FY 2026-27, rising 4% per year through FY 2030-31.",
      "District A and the Saratoga Union School District would each pay the City $120,000 in FY 2026-27. Each district's contribution would rise 4% per year through FY 2030-31."],
    ["los-altos", polishCivicCopy, "Also up for consideration are a design contract, a sewer system management plan update and endorsement of a countywide plan to end homelessness.",
      "Also up for consideration are a design contract, a sewer system management plan update, and an endorsement of a countywide plan to end homelessness."],
    ["los-altos", polishCivicTopic, "Design contract with Freyer & Laureta, Inc. for the FY2026/27 project",
      "Design contract with Freyer & Laureta, Inc., for the FY 2026/27 project"],
    ["san-jose", polishCivicTopic,
      "Consent calendar (items 2.1–2.36) lists routine business for a single vote, including agreements and the November 3, 2026, election results",
      "The consent calendar (items 2.1–2.36) lists routine business for a single vote, including agreements and the November 3, 2026, election results."],
    ["mountain-view", polishCivicCopy,
      "The Mountain View City Council and the Shoreline Regional Park Community have a joint special meeting on December 15, 2026, scheduled to start at 6:30 p.m. The agenda includes proposed bike lanes.",
      "A joint special meeting of the Mountain View City Council and the Shoreline Regional Park Community was scheduled for December 15, 2026, at 6:30 p.m. The agenda includes proposed bike lanes."],
    ["mountain-view", polishCivicCopy, "The agenda lists a student STEM recognition, a hearing, and other items.",
      "The agenda lists recognition of students for their achievements in STEM, a hearing, and other items."],
    ["cupertino", polishCivicCopy,
      "The Cupertino City Council has an amended regular meeting scheduled for December 15, 2026, with a 7:15 start listed on the agenda.",
      "The amended agenda for the Cupertino City Council's December 15, 2026, regular meeting lists a 7:15 start."],
    ["cupertino", polishCivicTopic,
      "Consent calendar item to award a design services agreement to Biggs Cardosa Associates, Inc. for the McClellan Road Bridge Project, not to exceed $480,000, with direction for staff to return to Council with Feasibility Study findings and recommendations.",
      "A consent item would award Biggs Cardosa Associates, Inc., a design services agreement worth up to $480,000 for the McClellan Road Bridge Project. It would also direct staff to report the feasibility study's findings and recommendations to the council."],
    ["cupertino", polishCivicTopic,
      "Consent calendar item to amend the Microsoft Volume Licensing agreement with Dell Marketing, L.P., adding $224,000 for a new not-to-exceed total of $564,939 through January 2029, along with a budget modification increasing appropriations by $26,100.",
      "A proposed amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L.P., would add $224,000, raising the cap to $564,939 through January 2029. The same consent item includes a budget modification that would increase appropriations by $26,100."],
    ["santa-clara", polishCivicTopic,
      "Stadium Lease amendment for consideration: extend from April 15, 2027, to October 1, 2027, the deadline for the Stadium Authority to decide whether to exercise its 'put right' to assign certain rights and responsibilities (including non-NFL-season stadium operations and required capital improvements funding) to the Forty Niners SC Stadium Company LLC",
      "A proposed stadium lease amendment would move the Stadium Authority's deadline from April 15, 2027, to October 1, 2027. By that date, the authority would have to decide whether to exercise its 'put right' to assign certain rights and responsibilities to the Forty Niners SC Stadium Company LLC, including stadium operations during the non-NFL event season and funding for required capital improvements."],
    ["milpitas", polishCivicTopic,
      "The Council is asked to vote on whether to continue the emergency action (requires a four-fifths vote), and approve a contract.",
      "The Council is asked to vote on whether to continue the emergency action (a four-fifths vote is required), and approve a contract."],
    ["palo-alto", polishCivicTopic,
      "Consider a five-year, not-to-exceed $7,800,000 tree pruning and removal contract with West Coast Arborists, Inc.",
      "Consider a five-year contract of up to $7,800,000 with West Coast Arborists, Inc., for tree pruning and removal"],
    ["cupertino", polishCivicCopy,
      "The Cupertino City Council's amended regular meeting is scheduled for December 15, 2026, with a 7:15 PM start listed for the televised session at Cupertino Community Hall.",
      "The amended agenda for the Cupertino City Council's December 15, 2026, regular meeting lists a 7:15 PM start for the televised session at Cupertino Community Hall."],
    ["cupertino", polishCivicTopic,
      "Consent item to award Biggs Cardosa Associates, Inc. a design services agreement (not to exceed $465,000) for the McClellan Road Bridge Project, with direction for staff to return to Council with Feasibility Study findings and recommendations.",
      "A consent item would award Biggs Cardosa Associates, Inc., a design services agreement worth up to $465,000 for the McClellan Road Bridge Project. It would also direct staff to report the feasibility study's findings and recommendations to the council."],
    ["cupertino", polishCivicTopic,
      "Consent item for a first amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L.P., adding $224,000 for a new not-to-exceed total of $564,939 through January 2029, along with Budget Modification No. 2627-463 increasing appropriations by $26,100.",
      "A proposed first amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L.P., would add $224,000, raising the cap to $564,939 through January 2029. The same consent item includes Budget Modification No. 2627-463, which would increase appropriations by $26,100."],
    ["mountain-view", polishCivicCopy, "It includes a student STEM recognition, plus two hearings.",
      "It includes recognition of students for their achievements in STEM, plus two hearings."],
    ["mountain-view", polishCivicTopic, "Actions on a pickleball court project covering preliminary study, design and construction",
      "Actions on a pickleball court project covering preliminary study, design, and construction"],
    ["mountain-view", polishCivicTopic, "Consent calendar items on a pickleball court preliminary study, design and construction (Project 23-36) and site improvements (Project 24-41)",
      "Consent calendar items on the preliminary study, design, and construction phases of the pickleball court project (23-36) and site improvements (Project 24-41)"],
    ["milpitas", polishCivicCopy, "The agenda covers a mix of routine business and contract and financial items for consideration.",
      "The agenda covers routine business, contracts, and financial matters."],
    ["milpitas", polishCivicTopic,
      "Community Center roof: the City Manager reports on the emergency repair ordered November 20, 2026, and the Council is asked to vote (four-fifths required) to continue the emergency action.",
      "Community Center roof: The City Manager reports on the emergency repair ordered November 20, 2026. The Council is asked to vote (four-fifths required) to continue the emergency action."],
    ["palo-alto", polishCivicCopy,
      "The December 14, 2026, Palo Alto City Council agenda lists two proclamations, a closed-session litigation briefing, a long run of contracts, budget and financial reports, and two larger discussion items: a review of the city's license plate reader technology and possible limits on oversized vehicle parking.",
      "The December 14, 2026, Palo Alto City Council agenda lists two proclamations, a closed-session litigation briefing, a series of contracts, and reports on the budget and city finances. The two main discussion items are a review of the city's license plate reader technology and possible limits on oversized vehicle parking."],
    ["santa-clara", polishCivicTopic,
      "Emergency ordinance for consideration to establish a temporary moratorium on detention centers in Santa Clara.",
      "A proposed emergency ordinance would establish a temporary moratorium on detention centers in Santa Clara."],
    ["santa-clara", polishCivicTopic, "Council member request from Mayor Hardy to place on a future agenda a discussion of a 30-day moratorium.",
      "Mayor Hardy asked that a future agenda include a discussion of a 30-day moratorium."],
    ["santa-clara", polishCivicTopic,
      "Closed session (listed for 6:15 PM): City negotiators will confer on the possible purchase of a 3.2-acre property at 4590 Patrick Henry Drive with the owner, 4590 Patrick Henry, LLC; the agenda lists price, payment terms and related provisions as under negotiation.",
      "The agenda lists a 6:15 PM closed session on the possible purchase of a 3.2-acre property at 4590 Patrick Henry Drive. The council would confer with city negotiators on price, payment terms, and related provisions. The owner is 4590 Patrick Henry, LLC."],
    ["santa-clara", polishCivicTopic,
      "Proposed amendment to the Stadium Lease with Forty Niners SC Stadium Company LLC that would extend the Stadium Authority's deadline to decide whether to exercise its 'put right' (assigning certain rights and responsibilities, including non-NFL event season stadium operations and funding for required capital improvements, to StadCo) from April 15, 2027, to October 1, 2027.",
      "A proposed amendment to the Stadium Lease with Forty Niners SC Stadium Company LLC would extend the Stadium Authority's deadline to decide whether to exercise its 'put right' from April 15, 2027, to October 1, 2027. Exercising that right would assign certain rights and responsibilities to StadCo, including non-NFL event season stadium operations and funding for required capital improvements."],
    ["palo-alto", polishCivicTopic,
      "Authorization to negotiate and execute a purchase agreement for 1900 Embarcadero Road for $12,100,000 plus typical closing costs, for the new Laboratory and Environmental Services Building, with a Wastewater Treatment Fund budget amendment.",
      "City staff sought authority to negotiate and sign an agreement to buy the office building at 1900 Embarcadero Road for $12,100,000 plus typical closing costs. The proposed Wastewater Treatment Fund amendment would increase the budget for the New Laboratory and Environmental Services Building project to help pay for the purchase."],
    ["santa-clara", polishCivicTopic,
      "Consent calendar items include a $490,000 not-to-exceed paving contract with Silicon Valley Paving for Mission City Memorial Park pathway rehabilitation, three library design services agreements (A, B, and C) totaling up to $1,600,000 combined, and a one-year extension of agreements with Habitat for Humanity.",
      "Consent calendar items include a paving contract of up to $490,000 with Silicon Valley Paving for Mission City Memorial Park pathway rehabilitation and three library design services agreements (A, B, and C) totaling up to $1,600,000. The consent calendar also includes a one-year extension of agreements with Habitat for Humanity."],
    ["palo-alto", polishCivicTopic,
      "License plate cameras: the council will discuss a report from the city's Independent Police Auditor on Automated License Plate Recognition technology and may direct staff to amend or end the contract with Flock Safety or an alternate provider.",
      "License plate cameras: the agenda called for reviewing the independent police auditor's report and considering whether to amend the Flock Safety contract, end it, or switch providers."],
    ["palo-alto", polishCivicTopic, "The proposal involves Flock Safety or an alternate provider; staff presentation and public comment are listed.",
      "The proposal involves Flock Safety or an alternate provider. The agenda lists a staff presentation and public comment."],
    ["san-jose", polishCivicTopic,
      "Ceremonial items: commendations for the Association of Indo Americans, the Willow Glen High School football team (first San José high school to win a state football championship), and History San José, plus a special presentation to San José Public Library Literacy and Reading Programs",
      "The agenda lists commendations for the Association of Indo Americans, the Willow Glen High School football team (the first from a San José high school to win a state football championship), and History San José. It also lists a special presentation to San José Public Library Literacy and Reading Programs."],
    ["san-jose", polishCivicTopic,
      "San José Diridon to Airport Connector Phase 2 Update (Item 5.1), along with a verbal City Manager report and a Labor Negotiations Update (Items 3.1 and 3.2)",
      "The agenda lists a Phase 2 update on the San José Diridon to Airport Connector (Item 5.1). Items 3.1 and 3.2 cover an oral report from the city manager and an update on labor negotiations."],
    ["san-jose", polishCivicTopic,
      "Land use items: General Plan amendments, rezonings and permits for properties at 0 Emory Street (The Alameda corner), 974 South 12th Street (demolition of a duplex on San Jose Water Company land), and 1030/1038 McKendrie Street, plus a consent-calendar detachment of land near El Camino Real and Campbell Avenue",
      "Land use items include General Plan amendments, rezonings, and permits for properties at 0 Emory Street (at the corner of The Alameda), 974 South 12th Street (demolition of a duplex on San Jose Water Company land), and 1030/1038 McKendrie Street. The consent calendar also lists the detachment of land near El Camino Real and Campbell Avenue."],
    ["san-jose", polishCivicTopic, "Consent calendar (routine items adopted together unless a councilmember pulls one): includes amendments to airport concession agreements.",
      "The consent calendar (routine items adopted together unless a councilmember pulls one) includes amendments to airport concession agreements."],
  ]) {
    assert.equal(polish(before, { cityId }), after);
    assert.equal(polish(after, { cityId }), after);
    assert.equal(polish(before, { cityId: "another-city" }), before);
    assert.deepEqual(before.match(/\d+/g), after.match(/\d+/g));
  }
});

test("the Los Gatos December 1 digest keeps the verified public agenda and its main items on refresh", () => {
  const record = {
    id: 7475, city: "Los Gatos", date: "2026-12-01", meetingType: "City Council", source: "ingest",
    title: "Approve the Minutes of the November 17, 2026, Closed Session Town Council Meeting.",
    excerpt: "Authorize the Town Manager to execute a services agreement with SSS Fire Protection. Review the Adult Recreation Center Roof Replacement Project.",
    keywords: ["SSS Fire Protection", "Adult Recreation Center"],
  };
  const { digests } = run({ losGatosRecord: record, now: "2026-12-02T04:40:00Z" });
  const card = digests["los-gatos"];
  assert.equal(card.meetingDateIso, "2026-12-01");
  assert.equal(card.sourceUrl, "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-5e4b4238c05f46f6b7f9b2dfcd776cf3.pdf");
  assert.match(card.summary, /North Forty.*SB 9.*winter storm emergency.*CalPERS/);
  assert.equal(card.keyTopics.length, 5);
  assert.match(card.keyTopics[0], /public hearing.*senior living/);
  assert.match(card.keyTopics[3], /up to \$5\.5 million to CalPERS/);

  const other = run({
    losGatosRecord: { ...record, id: 7476 },
    now: "2026-12-02T04:40:00Z",
  }).digests["los-gatos"];
  assert.equal(other.sourceUrl, "https://losgatos-ca.municodemeetings.com/");
  assert.equal(other.keyTopics[0], "Review of winter storm preparedness activities");
});

test("Campbell recovers the November 17 council agenda from the PD EOC meeting type", () => {
  const { digests, prompts } = run({
    campbellPdEoc: true,
    campbellRecord: {
      id: 7451, city: "Campbell", date: "2026-11-17", meetingType: "City Council", source: "ingest",
      title: "These are the minutes of the regular council meeting of November 2, 2026",
      excerpt: "These are the minutes of the regular council meeting of November 2, 2026. Unattributed transcript preview.",
      keywords: ["minutes"],
    },
    summary: "The agenda listed a proposed detention-facility moratorium and design services for the community pool.",
    keyTopics: ["Proposed detention-facility moratorium", "Design services for the community pool"],
  });
  const card = digests.campbell;
  assert.equal(card.meetingDateIso, "2026-11-17");
  assert.equal(card.body, "City Council");
  assert.equal(
    card.sourceUrl,
    `https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=${CAMPBELL_NOV_17_ID}&Agenda=Agenda&lang=English`,
  );
  assert.equal(card.carriedForward, undefined);
  assert.equal(card.carryForwardReason, undefined);
  assert.equal(card.carriedForwardRuns, undefined);
  const prompt = prompts.find(call => call.messages[0].content.includes("Campbell, CA City Council"));
  assert.ok(prompt, "Campbell agenda was sent to the summarizer");
  assert.match(prompt.messages[0].content, /Agenda highlights: Urgency Ordinance for Detention or Custodial Facilities/);
  assert.match(prompt.messages[0].content, /Community Center Pool Replacement Project/);
  assert.doesNotMatch(prompt.messages[0].content, /Unattributed transcript preview/);
});

test("Santa Clara's stadium agenda puts public comment first and makes reporting conditional", () => {
  const date = "2026-12-11";
  const body = "City Council and Authorities Concurrent";
  const official = "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=5226";
  const path = "/ca/santa-clara/meeting/531314";
  const items = [
    "Special Meeting of the City Council of the City of Santa Clara and the Board of the Stadium Authority on December 11, 2026, at 3:00 pm",
    "Call to Order in the Council Chambers", "Public Comment",
    "Conference with Real Property Negotiators: 49ers Training Facility, 104-43-052 Parking Lot, 104-43-051 Parking Lot, " +
      "Levi’s Stadium, Jovan D. Grogan, Glen R. Googins, Forty Niners Stadium LLC, and/or affiliate entities. " +
      "Lease of Real Property (price, terms of payment and related provisions)",
    "Convene to Closed Session (Sparacino Conference Room)",
    "REPORTS OF ACTION TAKEN IN CLOSED SESSION, IF ANY REQUIRED, TO BE PRESENTED BY THE CITY ATTORNEY IN PERSON IN COUNCIL CHAMBERS AND AT THE REGULAR MEETING ON DECEMBER 15, 2026.",
  ];
  const pages = {
    [docketOrigin + "/robots.txt"]: "User-agent: *\nAllow: /\n",
    [docketOrigin + "/api/v1/jurisdictions/ca/santa-clara/meetings?limit=60"]: { results: [{
      ext_id: "5226", body_name: body, date, time: "3:00 PM", status: "Final",
      source_url: official, item_count: items.length,
    }] },
    [docketOrigin + "/ca/santa-clara/meetings"]: `<a href="${path}"><span class="row-title">${body}</span><span class="row-meta">Dec 11, 2026</span></a>`,
    [docketOrigin + path]: `<h1 class="doc">${body}</h1><div class="docmeta"><span>December 11, 2026</span><span>3:00 PM</span><span>Final</span></div>` +
      `<a href="${official}">Official record</a><h2 class="sec">Agenda — ${items.length} items</h2><ol class="agenda">` +
      items.map((title, i) => `<li id="item-${i}"><span class="num">${i + 1}</span><span class="t">${title}</span></li>`).join("") + "</ol>",
  };
  const options = {
    args: ["--cities=santa-clara"], now: "2026-12-13T05:41:00Z",
    docketCity: { pages, stoaArchive: [{ city: "Santa Clara", date, legistarBodyName: body, legistarEventId: 5226, fullAgendaText: items.join(" ") }] },
  };
  const { digests, prompts } = run(options);
  const card = digests["santa-clara"];
  assert.equal(card.sourceUrl, official);
  assert.equal(card.agendaArchiveUrl, docketOrigin + path);
  assert.match(card.summary, /public comment in Council Chambers before a closed session/);
  assert.match(card.keyTopics.join(" "), /any required report.*December 15/i);
  assert.equal(prompts.length, 0);
  // A revised agenda with different reporting instructions must be reviewed afresh.
  pages[docketOrigin + path] = pages[docketOrigin + path].replace("DECEMBER 15", "DECEMBER 22");
  assert.equal(run(options).prompts.length, 1);
});

test("Santa Clara regeneration preserves the November 23 venue and remote option from the verified agenda", () => {
  const { digests, log } = run({
    santaClaraDate: "2026-11-23",
    summary: "The agenda lists a Stevens Creek Corridor Steering Committee meeting dated November 23, 2026, held over a Zoom webinar.",
    runs: 2,
  });
  const card = digests["santa-clara"];
  assert.equal(card.meetingDateIso, "2026-11-23");
  assert.equal(card.body, "Stevens Creek Corridor Steering Committee");
  assert.equal(card.carriedForward, undefined);
  assert.match(card.summary, /Council Chambers at San José City Hall \(200 E Santa Clara St\.\)/);
  assert.match(card.summary, /Remote attendees needed to register in advance to join the Zoom webinar/);
  assert.doesNotMatch(card.summary, /held over a Zoom webinar/);
  assert.equal(new URL(card.sourceUrl).searchParams.get("ID"), "1462004");
  assert.match(log, /digest-cache.+santa-clara.+reused result/);

  const summary = "The agenda listed updates to the committee's corridor study.";
  const later = run({ santaClaraDate: "2026-11-24", summary }).digests["santa-clara"];
  assert.equal(later.meetingDateIso, "2026-11-24");
  assert.equal(later.summary, summary);
});

test("a newer Santa Clara council agenda supersedes an accurately identified committee digest", () => {
  const options = { santaClaraDate: "2026-11-23", now: "2026-12-02T04:40:00Z" };
  const { digests, prompts } = run({ ...options, santaClaraCouncilDate: "2026-12-01" });
  const card = digests["santa-clara"];
  assert.equal(card.meetingDateIso, "2026-12-01");
  assert.equal(card.body, "City Council and Authorities Concurrent");
  assert.equal(card.sourceUrl, "https://santaclara.legistar.com/MeetingDetail.aspx?LEGID=5057");
  assert.equal(card.carriedForward, undefined);
  assert.ok(prompts.some(call => call.messages[0].content.includes("316 apartments")));

  const older = run({ ...options, santaClaraCouncilDate: "2026-11-17" }).digests["santa-clara"];
  assert.equal(older.meetingDateIso, "2026-11-23");
  assert.equal(older.body, "Stevens Creek Corridor Steering Committee");
});

test("Mountain View recovers its latest council agenda when newer advisory meetings are tagged as Council", () => {
  const { digests, log } = run({ mountainView: true, now: "2026-12-03T04:40:00Z", runs: 2 });
  const card = digests["mountain-view"];
  assert.equal(card.body, "City Council");
  assert.equal(card.meetingDateIso, "2026-11-17");
  assert.equal(card.sourceUrl, MOUNTAIN_VIEW_COUNCIL_URL);
  assert.equal(card.carriedForward, undefined);
  assert.match(log, /recovered verified City Council agenda \(2026-11-17\) from Legistar/);
  assert.match(log, /digest-cache.+mountain-view.+reused result/);
});

test("the regular digest generator recovers the December 8 Mountain View agenda when the live archives lag", () => {
  const docketCity = docketFixture();
  docketCity.pages[docketOrigin + "/api/v1/jurisdictions/ca/mountain-view/meetings?limit=60"] = {
    results: [{ body_name: "City Council", date: "2026-11-17", time: "5:00 PM", status: "Final" }],
  };
  const summary = "The Mountain View City Council's December 8, 2026, agenda covers a wide range of city business, " +
    "including the 2025–2030 Community Plan to End Homelessness, several zoning, water, and parks rules up for final approval, " +
    "and a proposed increase to the hotel tax. Items also include certifying the November 3 election results, " +
    "city pay updates, and agreements for trails, streets, and the Shoreline golf course.";
  const keyTopics = [
    "County presentation on 2025-2030 Community Plan to End Homelessness, plus an update and action plan under the Community for All item",
    "Proposed ordinance to raise the city's Transient Occupancy (hotel) Tax rate to 15%, alongside park fee studies, a park project list, and park fees",
  ];
  const { digests, prompts, log } = run({
    mountainView: true, docketCity, now: "2026-12-09T11:30:00Z", summary, keyTopics,
  });
  const card = digests["mountain-view"];
  assert.equal(card.meetingDateIso, "2026-12-08");
  assert.equal(card.body, "City Council");
  assert.equal(card.sourceUrl, mountainViewDec8Agenda.sourceUrl);
  assert.equal(card.agendaArchiveUrl, mountainViewDec8Agenda.archiveUrl);
  assert.equal(card.summary, summary.replace("Items also include certifying", "Other items include certification of")
    .replace("2025–2030", "2026–2030"));
  assert.deepEqual(card.keyTopics, [
    "County presentation on the 2026–2030 Community Plan to End Homelessness, plus an update and action plan under the Community for All item",
    "A proposed ordinance would raise the city's hotel tax (Transient Occupancy Tax) to 15%. A separate agenda item covers park fee studies, a park project list, and park fees.",
  ]);
  assert.equal(card.carriedForward, undefined);
  assert.deepEqual(card.sourceHealth, { provider: "Legistar", status: "error", detail: "HTTP 403" });
  assert.match(log, /verified 2026-12-08 agenda from a verified agenda capture/);
  const prompt = prompts.find(call => call.messages[0].content.includes("Mountain View, CA")).messages[0].content;
  const numbers = [...prompt.matchAll(/^(?:Agenda highlights: )?([3467]\.\d+) /gm)].map(match => match[1]);
  assert.deepEqual(numbers, [
    "3.1", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8", "4.9", "4.10", "4.11",
    "4.12", "4.13", "4.14", "6.1", "6.2", "7.1",
  ]);
  assert.match(prompt, /Historic Register Update and Downtown Historic District Initiation/);
  assert.doesNotMatch(prompt, /Neighborhood Meetings and Neighborhood Grant Program Review/);
});

test("the captured agenda cannot bypass completeness, identity, or the published and calendar dates", () => {
  const options = {
    config: { legistarApi: "mountainview", stoaCity: "Mountain View" },
    today: "2026-12-08", clock: "18:30", publishedDate: "2026-11-17", stoaArchive: [],
  };
  assert.equal(recoverCapturedLegistarAgenda(mountainViewDec8Agenda, options)?.date, "2026-12-08");
  assert.equal(recoverCapturedLegistarAgenda(mountainViewDec8Agenda, { ...options, clock: "18:29" }), null);
  assert.equal(recoverCapturedLegistarAgenda(mountainViewDec8Agenda, { ...options, publishedDate: "2026-12-09" }), null);
  const incomplete = { ...mountainViewDec8Agenda, items: mountainViewDec8Agenda.items.slice(0, -1) };
  assert.equal(recoverCapturedLegistarAgenda(incomplete, options), null);
  const stoaArchive = [{ city: "Mountain View", date: "2026-12-08", legistarEventId: 3370, legistarBodyName: "Planning Commission" }];
  assert.equal(recoverCapturedLegistarAgenda(mountainViewDec8Agenda, { ...options, stoaArchive }), null);
  const calendar = {
    date: "2026-12-15", startTime: "18:30", closedSession: false, bodyName: "City Council",
    confirmation: {
      status: "confirmed", provider: "legistar", observedDate: "2026-12-15",
      sourceUrl: "https://mountainview.legistar.com/Calendar.aspx",
    },
  };
  assert.equal(recoverCapturedLegistarAgenda(mountainViewDec8Agenda, { ...options, calendar, today: "2026-12-15" }), null);
});

const sunnyvaleCalendar = {
  date: "2026-12-01", startTime: "17:30", closedSession: false, bodyName: "City Council",
  confirmation: { status: "confirmed", provider: "legistar", observedDate: "2026-12-01" },
};

test("the newer confirmed Sunnyvale council agenda wins even when its joint heading names the Planning Commission", () => {
  const { digests, prompts } = run({ sunnyvaleCalendar, now: "2026-12-02T04:40:00Z" });
  const card = digests.sunnyvale;
  assert.equal(card.meetingDateIso, "2026-12-01");
  assert.equal(card.body, "City Council");
  assert.equal(card.sourceUrl, "https://sunnyvaleca.legistar.com/MeetingDetail.aspx?LEGID=4530");
  const prompt = prompts.find(call => call.messages[0].content.includes("Sunnyvale"));
  assert.ok(prompt);
  assert.match(prompt.messages[0].content, /Missing Middle Housing/);
  assert.match(prompt.messages[0].content, /Crossing Guard Services/);
  assert.doesNotMatch(prompt.messages[0].content, /Plaza del Sol/);
});

test("an upcoming or unconfirmed Sunnyvale calendar entry leaves the current digest eligible", () => {
  const beforeStart = run({ sunnyvaleCalendar, now: "2026-12-02T01:29:00Z" });
  assert.equal(beforeStart.digests.sunnyvale.meetingDateIso, "2026-11-17");

  const unconfirmed = run({
    sunnyvaleCalendar: { ...sunnyvaleCalendar, confirmation: { status: "unconfirmed" } },
    now: "2026-12-02T04:40:00Z",
  });
  assert.equal(unconfirmed.digests.sunnyvale.meetingDateIso, "2026-11-17");
});

test("unavailable sources and older recovered agendas preserve the published digest", () => {
  for (const args of [{ unavailable: true }, { publishedDate: "2026-10-27" }]) {
    const { previous, digests, prompts } = run(args);
    const card = digests["palo-alto"];
    for (const key of ["meetingDateIso", "body", "summary", "generatedAt", "sourceUrl"]) {
      assert.equal(card[key], previous["palo-alto"][key]);
    }
    assert.equal(card.carriedForward, true);
    assert.equal(prompts.length, 0);
  }
});


test("the real digest rerun verifies sources but avoids a second unchanged-input API call", () => {
  const { digests, requestCounts, log } = run({ runs: 2 });
  assert.deepEqual(requestCounts, [1, 0]);
  assert.equal(digests["palo-alto"].body, "City Council");
  assert.match(log, /trying PrimeGov.*got 2026-10-26/);
  assert.match(log, /unchanged verified source\/prompt\/model; reused result/);
});

test("civic generation preserves the complete reviewed area summary and its facts", () => {
  const before = "The October 26 Planning Commission study session agenda listed a proposal at 536 Hawthorn Avenue to demolish a 1,360 square foot duplex on a 0.29-acre R-3 lot and build three townhome-style condominiums in one two-story building. It also listed a tentative parcel map to split the lot into three.";
  const after = "The October 26 Planning Commission study session agenda listed a proposal at 536 Hawthorn Avenue to demolish a 1,360-square-foot duplex on a 0.29-acre R-3 lot and build three townhome-style condominiums in one two-story building. It also listed a tentative parcel map to split the lot into three.";
  const { digests } = run({ summary: before });
  assert.equal(digests["palo-alto"].summary, after);
  assert.deepEqual(after.match(/\d+(?:[,.]\d+)*/g), before.match(/\d+(?:[,.]\d+)*/g));
  assert.equal(polishCivicCopy(after), after);

  const replacement = "A revised proposal lists a 2,450.5 square foot duplex at 900 New Avenue. Staff requested a continuance to December 14, 2026. See https://example.org/proposal/2450.";
  assert.equal(polishCivicCopy(replacement), replacement.replace("2,450.5 square foot duplex", "2,450.5-square-foot duplex"));
});

test("digest copy fixes articles and modifiers while preserving the agenda item", () => {
  const topics = [
    [
      "Council is asked to amend Title 15 of the Municipal Code.",
      "The Council is asked to amend Title 15 of the Municipal Code.",
    ],
    [
      "The agenda lists a contract for audio visual repair and maintenance with David Carroll and Associates.",
      "The agenda lists a contract for audiovisual repair and maintenance with David Carroll and Associates.",
    ],
    [
      "A separate resolution, joint with the Housing Authority, would approve a revised employee handbook.",
      "A separate joint resolution with the Housing Authority would approve a revised employee handbook.",
    ],
  ];
  for (const [before, after] of topics) {
    assert.equal(polishCivicTopic(before), after);
    assert.equal(polishCivicTopic(after), after);
  }
});

test("a Palo Alto wireless appeal keeps the equipment and public comment details", () => {
  const topic = "Wireless equipment appeal: a quasi-judicial appeal of the Director's approval of two wireless facilities adding antennas, " +
    "equipment, and seven-foot fiberglass pole extensions to existing city-owned utility poles near 670 Guinda Street and 754 Homer Avenue, with public comment listed.";
  const paloAlto = { cityId: "palo-alto" };
  const revised = "The council agenda lists a quasi-judicial appeal of the Director's approval of two wireless facilities, with public comment. " +
    "The facilities would add antennas, equipment, and seven-foot fiberglass pole extensions to existing city-owned utility poles near 670 Guinda Street and 754 Homer Avenue.";
  assert.equal(polishCivicTopic(topic, paloAlto), revised);
  assert.equal(polishCivicTopic(revised, paloAlto), revised);
  assert.equal(polishCivicTopic(topic.replace("754 Homer Avenue", "750 Homer Avenue"), paloAlto),
    revised.replace("754 Homer Avenue", "750 Homer Avenue"));
  assert.equal(polishCivicTopic(topic, { cityId: "mountain-view" }), topic);
});

test("civic area copy preserves measurements, prices, existing hyphens, and non-text values", () => {
  for (const value of [
    "The building measures 1,360 square feet and costs $300 per square foot.",
    "Allow 1 square foot per resident and measure 1 square foot of floor space.",
    "The 1,360-square-foot duplex is listed for review.",
    null, undefined, 1360,
  ]) assert.equal(polishCivicCopy(value), value);
  assert.equal(polishCivicCopy("The November 3, 2026 meeting listed a 900 square foot building."),
    "The November 3, 2026, meeting listed a 900-square-foot building.");
});

test("Campbell civic copy restores sourced transportation measures without renaming the project", () => {
  const before = "Campbell Technology Park adds 1,368 trips. The only required mitigation is a mid-block crosswalk and an upgraded crossing on Campbell Technology Park and McGlinchey Lane.";
  const after = "Campbell Technology Park adds 1,368 trips. Required transportation measures include a mid-block crosswalk on Campbell Technology Parkway and another at East McGlincy Lane.";
  const headline = "Campbell Technology Park homes: traffic fixes limited to crosswalks, no vehicle mitigation";
  const correctedHeadline = "Campbell Technology Park housing plan includes pedestrian crossing upgrades";
  assert.equal(polishCivicCopy(before, { cityId: "campbell" }), after);
  assert.equal(polishCivicCopy(after, { cityId: "campbell" }), after);
  assert.equal(polishCivicModifiers(headline, { cityId: "campbell" }), correctedHeadline);
  assert.equal(polishCivicModifiers(correctedHeadline, { cityId: "campbell" }), correctedHeadline);
  assert.deepEqual(after.match(/\d[\d,]*/g), before.match(/\d[\d,]*/g));
  for (const cityId of [undefined, "san-jose"]) {
    assert.equal(polishCivicCopy(before, { cityId }), before);
    assert.equal(polishCivicModifiers(headline, { cityId }), headline);
  }
  assert.equal(polishCivicCopy("Campbell Technology Park and McGlinchey Lane residents discussed 14 homes.", { cityId: "sunnyvale" }),
    "Campbell Technology Park and McGlinchey Lane residents discussed 14 homes.");
  assert.equal(polishCivicCopy("Campbell Technology Park and nearby streets.", { cityId: "campbell" }),
    "Campbell Technology Park and nearby streets.");
});

test("civic copy keeps agenda items distinct from meetings and outcomes", () => {
  const headlines = [
    [
      "Cupertino council closed session listed two lawsuits, including a YIMBY case",
      "Cupertino council agenda lists a closed session on two lawsuits, including a YIMBY case",
    ],
    [
      "Council agenda listed extending Axon body camera and Taser contract to 2032",
      "Council agenda lists Axon body camera and Taser contract extension through 2032",
    ],
    [
      "Cupertino council agenda listed ordinance on council pay",
      "Cupertino council agenda lists an ordinance on member pay",
    ],
    [
      "Proposal to create La Avenida Cultural District surfaces at Rules Committee",
      "Rules Committee agenda lists La Avenida Cultural District proposal",
    ],
  ];
  for (const [before, after] of headlines) {
    assert.equal(polishCivicModifiers(before), after);
    assert.equal(polishCivicModifiers(after), after);
  }
  const before = "The agenda was for reviewing the draft December 1 council agenda.";
  const after = "The committee was scheduled to review the draft December 1 City Council agenda.";
  assert.equal(polishCivicCopy(before), after);
  assert.equal(polishCivicCopy(after), after);
});

test("council digests keep generic titles lowercase", () => {
  assert.equal(
    polishCivicCopy("The agenda includes the selection of a new Mayor and Vice Mayor."),
    "The agenda includes the selection of a new mayor and vice mayor.",
  );
  assert.equal(
    polishCivicCopy("The agenda includes choosing a new Vice Mayor."),
    "The agenda includes choosing a new vice mayor.",
  );
  const topics = [
    [
      "los-altos",
      "The agenda lists nominations and election of a Mayor and Vice Mayor for 2026/2027.",
      "The agenda lists nominations and election of a mayor and vice mayor for 2026/2027.",
    ],
    [
      "milpitas",
      "Vice Mayor: Mayor Montano is to recommend one councilmember to serve as Vice Mayor, and the Council is asked to move to approve that choice.",
      "Vice mayor: Mayor Montano is to recommend one councilmember to serve as vice mayor, and the Council is asked to move to approve that choice.",
    ],
    [
      "cupertino",
      "Oath of office for the recently elected Councilmembers",
      "Oath of office for the recently elected councilmembers",
    ],
    [
      "cupertino",
      "Councilmembers to elect a Mayor and a Vice Mayor, followed by the Mayor and Vice Mayor taking their oaths of office",
      "Councilmembers to elect a mayor and vice mayor, followed by oaths of office for both",
    ],
  ];
  for (const [cityId, before, after] of topics) {
    assert.equal(polishCivicTopic(before, { cityId }), after);
    assert.equal(polishCivicTopic(after, { cityId }), after);
  }
});

test("refreshed Campbell digest keeps the reviewed transcript and fence wording", () => {
  const summary = "The source for the November 2, 2026, Campbell City Council meeting is a video transcript, so this describes what the transcript shows was before the Council. The agenda centered on a 290-home housing development.";
  const topic = "The proposal would increase fence/wall height to 8 ft along Highway 17. Staff described it as a 'builder's remedy' project.";
  const reviewedSummary = "A video transcript shows what was before the Campbell City Council at its November 2, 2026, meeting. The agenda centered on a 290-home housing development.";
  const reviewedTopic = "The proposal would increase fence and wall height to 8 ft along Highway 17. Staff described it as a \"builder's remedy\" project.";
  assert.equal(polishCivicCopy(summary), reviewedSummary);
  assert.equal(polishCivicTopic(topic), reviewedTopic);
  assert.equal(polishCivicCopy(reviewedSummary), reviewedSummary);
  assert.equal(polishCivicTopic(reviewedTopic), reviewedTopic);
});

test("the Campbell consent calendar and agenda topics keep their punctuation", () => {
  const summary = "The agenda includes a routine consent calendar (meeting minutes, bills totaling $1,338,827.86, financial reports).";
  const reviewed = "The agenda includes a routine consent calendar (meeting minutes, bills totaling $1,338,827.86, and financial reports).";
  assert.equal(polishCivicCopy(summary), reviewed);
  assert.equal(polishCivicCopy(reviewed), reviewed);
  const options = { cityId: "campbell" };
  const election = "The agenda calls for the council to declare the results of the November 3, 2026, city election and for the city clerk to administer oaths of office";
  assert.equal(
    polishCivicTopic("Declaring results of the November 3, 2026, city election, with the City Clerk to administer oaths of office", options),
    election + ".",
  );
  assert.equal(polishCivicTopic("The council is to declare the results of the November 3, 2026, city election, and the City Clerk is to administer oaths of office.", options), election + ".");
  for (const topic of [
    "Replacement Housing and Demolition Control Ordinance: first reading of rules implementing the state Housing Crisis Act of 2019 and the city's Housing Element",
    "City Attorney transition: a proposed agreement with David Lim for city attorney services",
    "Extension of the interim urgency ordinance on detention facilities (Ordinance No. 26-2357) for 10 months and 15 days, plus a public hearing on an amended East Campbell Avenue Plan Lines Map",
    election,
  ]) {
    assert.equal(polishCivicTopic(topic, options), topic + ".");
    assert.equal(polishCivicTopic(topic + ".", options), topic + ".");
  }
});

test("the Palo Alto items keep proposal and zoning details clear", () => {
  const options = { cityId: "palo-alto" };
  const headline = "Keys School campus expansion with parking garage up for early review";
  const reviewedHeadline = "Board agenda listed early review of Keys School expansion and parking garage";
  assert.equal(polishCivicModifiers(headline, options), reviewedHeadline);
  assert.equal(polishCivicModifiers(reviewedHeadline, options), reviewedHeadline);
  const cases = [
    [
      "The plan includes new buildings, a parking garage, and a lot merger with 3945 El Camino Real, on land zoned Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40).",
      "The plan includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. The staff report identifies split zoning on that parcel, with Service Commercial (CS) and medium-density multifamily residential (RM-30).",
    ],
    [
      "The November 30 City Council agenda listed approval of purchase agreements for two Park Boulevard properties. 3525 Park Boulevard was priced at $2,200,000, and 3543 Park Boulevard was also on the list.",
      "Two Park Boulevard purchase agreements were up for approval on the November 30 City Council agenda. One covered 3525 Park Boulevard at $2,200,000. The other covered 3543 Park Boulevard.",
    ],
    [
      "The proposal includes new buildings, a parking garage, and a lot merger with 3945 El Camino Real, on land zoned Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40).",
      "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. The staff report identifies split zoning on that parcel, with Service Commercial (CS) and medium-density multifamily residential (RM-30).",
    ],
    [
      "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. The land is zoned Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40).",
      "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. The staff report identifies split zoning on that parcel, with Service Commercial (CS) and medium-density multifamily residential (RM-30).",
    ],
    [
      "The Architectural Review Board's December 3 agenda included a study session on objective design standards for the South of Forest Area (SOFA) Coordinated Area Plan. The item was listed as exempt from CEQA.",
      "The Architectural Review Board's December 3 agenda included a study session on objective design standards for the South of Forest Area (SOFA) Coordinated Area Plan. The item was listed as exempt from the California Environmental Quality Act.",
    ],
    [
      "The November 30 City Council agenda listed approval of purchase agreements for two Park Boulevard properties. One is 3525 Park Boulevard (APN 132-34-054) at $2,200,000. The other is 3543 Park Boulevard.",
      "Two Park Boulevard purchase agreements were up for approval on the November 30 City Council agenda. One covered 3525 Park Boulevard (parcel 132-34-054) at $2,200,000. The other covered 3543 Park Boulevard.",
    ],
    [
      "The closed session portion of the agenda listed potential litigation regarding 156 North California Avenue, with the city as defendant.",
      "The agenda also listed a closed session on potential litigation involving 156 North California Avenue, with the city as defendant.",
    ],
    [
      "It includes a proposed ban on using city-owned property as staging areas for civil immigration enforcement. The agenda also includes closed-session discussions of potential litigation and a proclamation for Dementia Awareness Month.",
      "It includes a proposed ban on staging civil immigration enforcement on city-owned property. The agenda also includes a proclamation for Dementia Awareness Month and closed-session discussions of potential litigation.",
    ],
  ];
  for (const [before, after] of cases) {
    assert.equal(polishCivicCopy(before, options), after);
    assert.equal(polishCivicCopy(after, options), after);
  }
  const before = "A resolution to prohibit use of city-owned or controlled property, including parking lots.";
  const after = "A resolution to prohibit the use of city-owned or city-controlled property, including parking lots.";
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
});

test("Santa Clara's stadium lease summary and topic keep their punctuation across refreshes", () => {
  const options = { cityId: "santa-clara" };
  const summary = "The agenda listed lease terms for Levi’s Stadium and nearby properties.";
  const topic = "The council and board were to review lease prices and payment terms for Levi’s Stadium, the 49ers training facility and two parking lots.";
  const reviewed = "The council and board were to review lease prices and payment terms for Levi's Stadium, the 49ers' training facility, and two parking lots.";
  assert.equal(polishCivicCopy(summary, options), "The agenda listed lease terms for Levi's Stadium and nearby properties.");
  assert.equal(polishCivicTopic(topic, options), reviewed);
  assert.equal(polishCivicTopic(reviewed, options), reviewed);
  assert.equal(polishCivicTopic(topic, { cityId: "another-city" }), topic);
});

test("Santa Clara's digest keeps its reviewed project and spending cap wording", () => {
  const options = { cityId: "santa-clara" };
  const examples = [
    [
      "Public hearing on a 316-unit apartment building at 400 Saratoga Avenue, which also involves reconfiguring the existing nine-hole golf course.",
      "Public hearing on a 316-unit apartment building at 400 Saratoga Avenue. The project also involves reconfiguring the existing nine-hole golf course.",
    ],
    [
      "Consent calendar items include a not-to-exceed $12 million authorization for IT purchases and a $3.5 million not-to-exceed cap across three Levi's Stadium inspection and materials-testing agreements.",
      "Consent calendar items include authorization for up to $12 million in IT purchases and a $3.5 million cap across three Levi's Stadium inspection and materials-testing agreements.",
    ],
    [
      "Library design: The Council will consider three agreements with ABA Studios, Group 4 Architecture, and Noll & Tam Architects for library facility design services, capped at $1.5 million combined.",
      "Library design: The council will consider library facility design agreements with ABA Studios, Group 4 Architecture, and Noll & Tam Architects. The three agreements have a combined cap of $1.5 million.",
    ],
    [
      "Consent calendar items include a not-to-exceed $12.5 million authorization for IT purchases.",
      "Consent calendar items include authorization for up to $12.5 million in IT purchases.",
    ],
  ];
  for (const [before, after] of examples) {
    assert.equal(polishCivicTopic(before, options), after);
    assert.equal(polishCivicTopic(after, options), after);
    assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  }
});

test("refreshed council summaries keep their reviewed agenda wording", () => {
  const examples = [
    [
      "Mountain View's November 17 joint special meeting with the Shoreline Regional Park Community listed potential settlements for two housing projects, an update to residential zoning, and proposed changes to rules for recreational vehicles and park fees.",
      "The agenda for Mountain View's November 17 joint special meeting with the Shoreline Regional Park Community listed potential settlements for two housing projects, an update to residential zoning, and proposed changes to rules for recreational vehicles and park fees.",
    ],
    [
      "The agenda for the November 17, 2026, Campbell City Council meeting listed several resolutions honoring longtime city staff, including the retirement of Chief Gary Berg after more than 32 years.",
      "The agenda for the November 17, 2026, Campbell City Council meeting listed several resolutions honoring longtime city staff, including one recognizing Chief Gary Berg's retirement after more than 32 years.",
    ],
    [
      "The agenda included a contract for designing a replacement of the Community Center pool.",
      "The agenda included a contract to design a replacement for the Community Center pool.",
    ],
    [
      "The agenda listed an urgency ordinance to set a temporary moratorium on approving applications for, and the establishment or operation of, detention or custodial detention facilities and custodial processing facilities.",
      "The agenda listed an urgency ordinance for a temporary moratorium on approving applications for detention facilities, custodial detention facilities, or custodial processing facilities. The moratorium would also cover establishing or operating those facilities.",
    ],
    [
      "The agenda listed a $417,400 contract with ELECCO of Milpitas to replace the Police Department's backup generator, with up to 15% for construction contingency.",
      "The agenda listed a $417,400 contract with ELECCO of Milpitas to replace the Police Department's backup generator, with a construction contingency of up to 15%.",
    ],
    [
      "Also listed were several council-sponsored community events seeking approval to spend city funds and accept donations, and a proposal to establish the La Avenida Cultural District.",
      "The agenda also listed a proposal to establish the La Avenida Cultural District and requests to spend city funds and accept donations for several council-sponsored community events.",
    ],
    [
      "The November 18 Planning Commission agenda listed a public hearing on a recommendation for a General Plan amendment and rezone at 400 Saratoga Avenue.",
      "The November 18 Planning Commission agenda listed a public hearing on whether to recommend amending the General Plan and rezoning 400 Saratoga Avenue.",
    ],
    [
      "The proposal would build a five-story, 316-unit apartment building, reconfigure the existing nine-hole golf course, and dedicate land for a public park.",
      "The proposal calls for constructing a five-story, 316-unit apartment building, reconfiguring the existing nine-hole golf course, and dedicating land for a public park.",
    ],
    [
      "It also listed updates to Council Policy 030, on adding an item to the agenda, which had been deferred from June 1.",
      "It also listed updates to Council Policy 030, which governs how items are added to the agenda. Consideration of those updates had been deferred from June 1.",
    ],
    [
      "The project is a 590-unit residential and 15,000-square-foot commercial mixed-use project at 2610 El Camino Real.",
      "The project is a mixed-use project at 2610 El Camino Real with 590 residential units and 15,000 square feet of commercial space.",
    ],
    [
      "The agenda listed authorizing a Request for Proposals and a local funding contribution for an affordable housing development at 340 Portage Avenue (Matadero Creek).",
      "The agenda listed a proposal to authorize a request for proposals and a local funding contribution for an affordable housing development at 340 Portage Avenue (Matadero Creek).",
    ],
  ];
  for (const [before, after] of examples) {
    assert.equal(polishCivicCopy(before), after);
    assert.equal(polishCivicCopy(after), after);
  }
  const proposal = "The agenda listed a proposal to establish the La Avenida Cultural District, brought by Councilmembers Ortiz, Mahan, Campos, Tordillos, and Candelas.";
  const reviewed = "The agenda listed a proposal to establish the La Avenida Cultural District, brought by Mayor Mahan and Councilmembers Ortiz, Campos, Tordillos, and Candelas.";
  assert.equal(polishCivicTopic(proposal, { cityId: "san-jose" }), reviewed);
  assert.equal(polishCivicTopic(reviewed, { cityId: "san-jose" }), reviewed);
  const aroundTown = "The November 18 Rules and Open Government Committee agenda listed \"Establishment of the La Avenida Cultural District,\" an item attributed to Councilmembers Ortiz, Mahan, Campos, Tordillos, and Candelas.";
  const corrected = aroundTown.replace("Councilmembers Ortiz, Mahan, Campos, Tordillos, and Candelas",
    "Mayor Mahan and Councilmembers Ortiz, Campos, Tordillos, and Candelas");
  assert.equal(polishCivicCopy(aroundTown, { cityId: "san-jose" }), corrected);
  assert.equal(polishCivicCopy(corrected, { cityId: "san-jose" }), corrected);
  assert.equal(polishCivicCopy(aroundTown, { cityId: "another-city" }), aroundTown);
});

test("civic modifiers keep numbers, identifiers, headline dates, and standalone terms exact", () => {
  const copy = "The fee for below market rate in-lieu fees would become a square footage-based fee. A City Council sponsored special event costs $25. See https://example.org/below-market-rate or email fee@example.org.";
  const reviewed = copy.replace("below market rate", "below-market-rate")
    .replace("square footage-based", "square-footage-based").replace("City Council sponsored", "City Council-sponsored");
  assert.equal(polishCivicCopy(copy), reviewed);
  assert.equal(polishCivicCopy(reviewed), reviewed);
  assert.deepEqual(reviewed.match(/\d+/g), copy.match(/\d+/g));
  const headline = "November 4, 2026 agenda: below market rate in-lieu fee changes";
  assert.equal(polishCivicModifiers(headline), headline.replace("below market rate", "below-market-rate"));
  for (const value of ["Fees remain below market rate.", "Measure the square footage.", null]) {
    assert.equal(polishCivicModifiers(value), value);
  }
});

test("Saratoga housing appeal keeps reviewed wording when its cached topic returns", () => {
  const cached = "Public hearing on an appeal of the Planning Commission's denial of a 69-unit project at 14076 Quito Road (55 townhome/condominium units plus 14 attached affordable accessory dwelling units on a 3.85-acre site split into 14 lots); staff recommended upholding the appeal and conditionally approving the project";
  const reviewed = "The agenda listed a public hearing on the appeal of the Planning Commission's denial of a 69-unit project at 14076 Quito Road. The project would split the 3.85-acre site into 14 lots and add 55 townhome or condominium units and 14 attached affordable accessory dwelling units. Staff recommended upholding the appeal and conditionally approving the project.";
  const options = { cityId: "saratoga" };
  assert.equal(polishCivicTopic(cached, options), reviewed);
  assert.equal(polishCivicTopic(reviewed, options), reviewed);
  assert.equal(polishCivicTopic(cached.replace("69-unit", "70-unit"), options), cached.replace("69-unit", "70-unit"));
});

test("Los Gatos digest restores the official name of the 2026 curb maintenance project", () => {
  const topic = "The agenda listed a request to authorize a Certificate of Acceptance and Notice of Completion for the 2026 Annual Curb project.";
  const corrected = polishCivicTopic(topic, { cityId: "los-gatos" });
  assert.match(corrected, /the 2026 Annual Curb, Gutter, and Sidewalk Maintenance Project\.$/);
  assert.equal(polishCivicTopic(corrected, { cityId: "los-gatos" }), corrected);
  assert.equal(polishCivicTopic(topic, { cityId: "campbell" }), topic);
});

test("Los Gatos digest keeps the adoption and separate authorizations clear", () => {
  const options = { cityId: "los-gatos" };
  const examples = [
    [
      "The agenda listed an ordinance amending Chapter 29 (Zoning Regulations) of the Town Code for adoption.",
      "The agenda listed adoption of an ordinance amending Chapter 29 (Zoning Regulations) of the Town Code.",
    ],
    [
      "The agenda listed authorizing a Certificate of Acceptance and Notice of Completion for the 2026 Annual Curb project, and the Town Manager's authority to execute a certificate of acceptance and notice of completion for another project.",
      "The agenda listed a request to authorize a Certificate of Acceptance and Notice of Completion for the 2026 Annual Curb, Gutter, and Sidewalk Maintenance Project. It also listed a request to authorize the Town Manager to execute a certificate of acceptance and notice of completion for another project.",
    ],
  ];
  for (const [before, after] of examples) {
    assert.equal(polishCivicTopic(before, options), after);
    assert.equal(polishCivicTopic(after, options), after);
    assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  }
});

test("Milpitas's December 3 digest distinguishes the salary effective dates", () => {
  const options = { cityId: "milpitas" };
  const before = "Mayor and Council salaries and employee benefits: the Council is asked to implement the Mayor and Council salaries set by Ordinance No. 128.13 through an amended job classification and salary table, effective December 8, 2026.";
  const after = "Under a resolution on the agenda, the salaries set by Ordinance No. 128.13 for the mayor and City Council would take effect on December 8, 2026. The amended citywide salary table would take effect December 27, 2026.";
  const benefits = " A separate joint resolution with the Housing Authority would approve a revised Unrepresented Employee Benefit Handbook effective November 17, 2026.";
  assert.equal(polishCivicTopic(before + benefits, options), after + benefits);
  assert.equal(polishCivicTopic(after + benefits, options), after + benefits);
  assert.equal(polishCivicTopic(before + benefits, { cityId: "another-city" }), before + benefits);
});

test("Milpitas travel requests keep the named attendees and event date on repeated copy passes", () => {
  const options = { cityId: "milpitas" };
  const firstEvent = "the Silicon Valley Chamber of Commerce's Holiday Extravaganza on December 2, 2026";
  const otherAttendees = "Mayor Montano, Councilmember Lam, and City Manager Hopkins";
  const secondEvent = "the Cities Association of Santa Clara County's Annual Winter Event.";
  const before = "Separate travel requests are also listed: Mayor Montano to " + firstEvent + ", and " + otherAttendees + " to " + secondEvent;
  const after = "The agenda lists a separate travel request for Mayor Montano to attend " + firstEvent
    + ". A second request is for " + otherAttendees + " to attend " + secondEvent;
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
});

test("refreshed San José permit summaries retain the stated valuation", () => {
  const options = { cityId: "san-jose" };
  const work = "A building permit was issued for an interior tenant improvement to an office building at 321 Park Avenue, listed as Adobe's.";
  const reviewed = "A building permit covers interior tenant improvements at 321 Park Avenue. It identifies the office building as Adobe's and lists a valuation of ";
  for (const valuation of ["$13,000,000", "$13,000,499.50"]) {
    const expected = reviewed + valuation + " for the work.";
    assert.equal(polishCivicCopy(work + " The permit valuation is " + valuation + ".", options), expected);
    assert.equal(polishCivicCopy(expected, options), expected);
  }
});

test("San José's holiday book drive keeps the district in the published agenda", () => {
  const shortTopic = "A proclamation and council-sponsored special event for the Holiday Children Book Drive in Council District 11 (Kamei).";
  const eventApprovals = "Council District 6 (Mulcahy) had an item seeking retroactive approval and approval of various council-sponsored events, and District 11 (Kamei) had an item seeking approval of a proclamation and a Holiday Children Book Drive event";
  const publishedTopic = "The agenda listed approval of a Holiday Children Book Drive proclamation and event sponsored by Council District 1 (Kamei)";
  const retroactiveApprovals = "Council District 9 (Foley) and District 7 (Doan) each had an item seeking retroactive approval of a Senior Symposium and a bus visit to the Vietnam Traveling Memorial Wall, respectively, as council-sponsored events using city funds and donated materials and services";
  for (const [topic, reviewed] of [
    [shortTopic, shortTopic.replace("District 11", "District 1")],
    [eventApprovals, "Council District 6 (Mulcahy) sought approval for several council-sponsored events, including retroactive approval for some. District 1 (Kamei) sought approval for the Holiday Children Book Drive and its proclamation."],
    [`${publishedTopic}, plus retroactive approval and approval of various events sponsored by Council District 6 (Mulcahy).`,
      `${publishedTopic}. It also listed several events sponsored by Council District 6 (Mulcahy) for approval, some retroactively.`],
    [retroactiveApprovals, `${retroactiveApprovals}.`],
  ]) {
    const corrected = polishCivicTopic(topic, { cityId: "san-jose" });
    assert.equal(corrected, reviewed);
    assert.equal(polishCivicTopic(corrected, { cityId: "san-jose" }), corrected);
    assert.equal(polishCivicTopic(topic, { cityId: "another-city" }), topic);
  }
});

test("San José's November 18 agenda review names the council date under review", () => {
  const options = { cityId: "san-jose" };
  const clarified = "The agenda listed the committee's review of the November 24, 2026, City Council agenda as canceled.";
  const summary = "The committee listed several proposals. The November 24, 2026, final agenda review was marked canceled.";
  assert.equal(polishCivicCopy(summary, options), `The committee listed several proposals. ${clarified}`);
  assert.equal(polishCivicTopic("The agenda marked the November 24, 2026, final agenda review as canceled.", options), clarified);
  assert.equal(polishCivicCopy("It listed the November 24, 2026, final agenda as cancelled and the December 1, 2026, draft agenda for review.", options),
    clarified + " It also listed the December 1, 2026, draft agenda for review.");
  assert.match(polishCivicTopic("The November 24, 2026, final agenda was listed as cancelled; the December 1 draft was listed for review.", options),
    /the committee's review of the November 24, 2026, City Council agenda as canceled/);
  assert.equal(polishCivicTopic(clarified, options), clarified);

  const refreshedSummary = "The committee listed several proposals. It listed the November 24, 2026, final agenda as cancelled and the December 1, 2026, draft agenda for review.";
  const refreshedTopic = "The November 24, 2026, final agenda was listed as cancelled; the December 1, 2026, draft agenda was listed for review, including adding new items and setting 'time certain' slots for specific items.";
  const expectedSummary = `The committee listed several proposals. ${clarified} It also listed the December 1, 2026, draft agenda for review.`;
  const expectedTopic = clarified + " It also listed the December 1, 2026, draft agenda for review, including adding new items and scheduling specific items at set times.";
  assert.equal(polishCivicCopy(refreshedSummary, options), expectedSummary);
  assert.equal(polishCivicTopic(refreshedTopic, options), expectedTopic);
  assert.equal(polishCivicTopic(expectedTopic, options), expectedTopic);
  assert.equal(polishCivicCopy(refreshedSummary, { cityId: "another-city" }), refreshedSummary);
});

test("refreshed planning copy identifies what the preschool hearing covered and gives the apartment count once", () => {
  const summary = "A hearing continued from November 9 was listed on the November 23 Planning Commission agenda for a 16,000-square-foot, two-story childcare and preschool at 855 E. Homestead Road It would replace a vacant commercial building, and the plan includes a new eight-foot masonry wall along the western property line and part of the southern property line.";
  const reviewed = "The November 23 Planning Commission agenda listed a hearing, continued from November 9, on a proposed 16,000-square-foot, two-story childcare and preschool facility at 855 E. Homestead Road. It would replace a vacant commercial building, and the plan includes a new eight-foot masonry wall along the western property line and part of the southern property line.";
  const headline = "Planning Commission agenda: 316-unit apartments at 400 Saratoga Avenue golf course";
  assert.equal(polishCivicCopy(summary, { cityId: "sunnyvale" }), reviewed);
  assert.equal(polishCivicCopy(reviewed, { cityId: "sunnyvale" }), reviewed);
  assert.equal(polishCivicModifiers(headline, { cityId: "santa-clara" }),
    "Planning Commission agenda lists 316 apartments at the 400 Saratoga Avenue golf course");
  assert.equal(polishCivicModifiers("Planning Commission agenda: 316 apartments at 400 Saratoga Avenue golf course"),
    "Planning Commission agenda lists 316 apartments at the 400 Saratoga Avenue golf course");
  assert.equal(polishCivicModifiers("400 Saratoga Avenue: 316-unit apartment building"),
    "400 Saratoga Avenue: 316-unit apartment building");
});

test("refreshed Santa Clara planning briefs keep the project sizes and permit language", () => {
  assert.equal(polishCivicModifiers("Neighbor appeal of Rita Court home addition on Planning Commission agenda"),
    "Planning Commission agenda lists neighbor's appeal of Rita Court home addition");
  const cases = [
    [
      "The project would also reconfigure the existing nine-hole golf course and dedicate land for a public park, and an Environmental Impact Report was prepared for it.",
      "The project would also reconfigure the existing nine-hole golf course and dedicate land for a public park. An Environmental Impact Report was prepared for the project.",
    ],
    [
      "The agenda listed an appeal of the Development Review Officer's approval of a 517-square-foot first-floor and 1,000-square-foot second-floor addition to a single-story home at 2261 Rita Court, on a 6,272-square-foot lot.",
      "The agenda listed an appeal of the Development Review Officer's approval of an addition at 2261 Rita Court. The proposal calls for adding 517 square feet on the first floor and 1,000 square feet on a new second floor. The existing single-story home sits on a 6,272-square-foot lot.",
    ],
    [
      "It also covered architectural review to demolish the existing vacant structures completely, and a minor use permit for offsite parking.",
      "It also listed an architectural review to allow complete demolition of the existing vacant structures and a minor use permit for off-site parking.",
    ],
  ];
  for (const [before, after] of cases) {
    assert.equal(polishCivicCopy(before, { cityId: "santa-clara" }), after);
    assert.equal(polishCivicCopy(after, { cityId: "santa-clara" }), after);
  }
});

test("refreshed civic briefs distinguish proposals from completed work and retain permit details", () => {
  const santaClara = { cityId: "santa-clara" };
  const parkingHeadline = "69-stall surface parking lot proposed on demolished site at 2740 Scott Boulevard";
  const parkingCopy = "It also listed architectural review to completely demolish the existing vacant structures and a minor use permit for offsite parking.";
  const mapCopy = "The November 18 Planning Commission agenda listed action on a vesting tentative subdivision map for condominium purposes. It covers 14 townhomes and a duplex building with commercial space.";
  const permitCopy = "The feed lists 2 permits at 1145 Littlejohn Way: a single-family rebuild and addition (permit valuation $788,232, issued Nov. 24) and an attached JADU (permit valuation $87,689, issued Nov. 25). A rebuild paired with an added junior accessory unit on the same lot is the kind of combination a neighbor might notice.";
  const sanJose = { cityId: "san-jose" };

  assert.equal(polishCivicModifiers(parkingHeadline, santaClara),
    "69-stall surface parking lot proposed at 2740 Scott Boulevard");
  assert.equal(polishCivicCopy(parkingCopy, santaClara),
    "It also listed an architectural review to allow complete demolition of the existing vacant structures and a minor use permit for off-site parking.");
  assert.equal(polishCivicCopy(mapCopy, santaClara),
    "The November 18 Planning Commission agenda listed consideration of a vesting tentative subdivision map for condominiums. The map covers 14 townhomes and a duplex building with commercial space.");
  const reviewed = polishCivicCopy(permitCopy, sanJose);
  assert.equal(reviewed,
    "The feed lists two permits at 1145 Littlejohn Way. The Nov. 24 permit covers a single-family home rebuild and addition at a declared valuation of $788,232. The Nov. 25 permit covers an attached junior accessory dwelling unit at a declared valuation of $87,689.");
  assert.equal(polishCivicCopy(reviewed, sanJose), reviewed);
  const isoPermitCopy = permitCopy.replace("Nov. 24", "2026-11-24").replace("Nov. 25", "2026-11-25");
  assert.equal(polishCivicCopy(isoPermitCopy.replace("$87,689", "$88,200"), sanJose),
    reviewed.replace("$87,689", "$88,200"));
});

test("refreshed council topics keep the reviewed parallel wording and preserve amounts", () => {
  const cases = [
    [
      "The consent calendar also listed approval of bills and claims totaling $3,439,007.77 and second reading of Ordinance 26-2356.",
      "The consent calendar also listed approval of bills and claims totaling $3,439,007.77 and the second reading of Ordinance 26-2356.",
    ],
    [
      "Proposed contract with Lignum Mellis of San Francisco, for no more than $175,000 plus up to 12.5% contingency, to complete the Building B Park Expansion Project",
      "Proposed contract with Lignum Mellis of San Francisco to complete the Building B Park Expansion Project for up to $175,000, plus a contingency of up to 12.5%",
    ],
    [
      "Proposed $417,400 contract with ELECCO of Milpitas, plus up to 15% contingency, to replace the Police Department's back-up generator",
      "Proposed $417,400 contract with ELECCO of Milpitas, plus a contingency of up to 15%, to replace the Police Department's back-up generator",
    ],
    [
      "Park and public safety contracts: the Council is asked to authorize the City Manager to sign an agreement with Lignum Mellis of San Francisco for the Building B Park Expansion Project (not to exceed $166,225, plus up to 10% construction contingency), and an agreement with ELECCO of Milpitas for the Police Department Back-Up Generator Replacement Project ($417,400, plus up to 15% construction contingency).",
      "Park and public safety contracts: the Council is asked to authorize the City Manager to sign an agreement with Lignum Mellis of San Francisco for the Building B Park Expansion Project (not to exceed $166,225, plus a construction contingency of up to 10%), and an agreement with ELECCO of Milpitas for the Police Department Back-Up Generator Replacement Project ($417,400, plus a construction contingency of up to 15%).",
    ],
    [
      "Discussion of a potential annexation of the Mountain Winery property, with Council asked to direct staff on any additional work it wants done",
      "The agenda listed a discussion of the possible annexation of the Mountain Winery property. The Council was asked to give staff direction on any follow-up work.",
    ],
    [
      "Discussion of a potential annexation of the Mountain Winery property, with the Council asked to direct staff on any additional work it wanted done",
      "The agenda listed a discussion of the possible annexation of the Mountain Winery property. The Council was asked to give staff direction on any follow-up work.",
    ],
    [
      "Cal Water presentation on water conservation measures, and a proposed Transit Signal Priority Policy on behalf of VTA",
      "Cal Water presentation on water conservation measures and a proposed Transit Signal Priority Policy on behalf of VTA",
    ],
    [
      "One is at 749 West El Camino Real (mixed-use) and the other is at 901-987 North Rengstorff Avenue (residential).",
      "One is at 749 West El Camino Real (mixed-use), and the other is at 901-987 North Rengstorff Avenue (residential).",
    ],
    [
      "The agenda listed a $3,268,600 contract with S & H Construction, Inc. for the Plaza del Sol Phase II ReBid Project.",
      "The agenda listed a $3,268,600 contract with S & H Construction, Inc., for the Plaza del Sol Phase II ReBid Project.",
    ],
    [
      "The City Manager would be authorized to sign an agreement with Freyer & Laureta, Inc. for $205,138.00 to design the FY2026/27 Structural Reach Replacement (Project WW01002).",
      "The City Manager would be authorized to sign an agreement with Freyer & Laureta, Inc., for $205,138.00 to design the FY2026/27 Structural Reach Replacement (Project WW01002).",
    ],
  ];
  for (const [before, after] of cases) {
    assert.equal(polishCivicTopic(before), after);
    assert.equal(polishCivicTopic(after), after);
    assert.deepEqual(after.match(/\d[\d,.]*\d/g), before.match(/\d[\d,.]*\d/g));
  }
});

test("the Palo Alto digest ties zoning to the parcel and attributes the proposed subdivision's exemption to the agenda", () => {
  const before = "531 Stanford Avenue: a public hearing on a request to divide one 31,363-square-foot parcel into 20 separately owned lots with a private road, in a multifamily residential zone (RM-30 with transit-oriented development overlay). The agenda lists it as exempt from environmental review under Assembly Bill 130.";
  const after = "531 Stanford Avenue: a public hearing on a request to divide one 31,363-square-foot parcel into 20 separately owned lots with a private road. The parcel is in a multifamily residential zone (RM-30 with a transit-oriented development overlay). The agenda lists the proposed subdivision as exempt from environmental review under Assembly Bill 130.";
  const options = { cityId: "palo-alto" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
});

test("the Saratoga digest separates the animal control options", () => {
  const before = "The Council was scheduled to give direction on animal control services: continue with San Jose Animal Care and Services, " +
    "or send a notice of non-renewal by December 31, 2026, and move to the County's Consumer and Environmental " +
    "Protection Agency ($253,405 for FY 2027-28) or another provider. A third option listed was to give notice of " +
    "non-renewal and work with the County on a revised scope before signing.";
  const after = "The Council was scheduled to consider three options for animal control services. One option was to continue with " +
    "San Jose Animal Care and Services. Another was to give notice of non-renewal by December 31, 2026, and move to the county's " +
    "Consumer and Environmental Protection Agency ($253,405 for FY 2027-28) or another provider. A third was to give " +
    "notice of non-renewal and work with the county on a revised scope before signing.";
  const options = { cityId: "saratoga" };
  const request = "Animal services contract: Council is asked to direct staff on whether to keep San Jose Animal Care and Services or issue a non-renewal notice by December 31, 2026.";
  const reviewed = request.replace("Council is", "The Council is");
  assert.equal(polishCivicTopic(request, options), reviewed);
  assert.equal(polishCivicTopic(reviewed, options), reviewed);
  assert.equal(polishCivicTopic(request, { cityId: "another-city" }), request);
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  assert.deepEqual(after.match(/\d+/g), before.match(/\d+/g));
});

test("the Saratoga digest ties the spending cap and dates to the Axon agreement", () => {
  const before = "License plate readers: the Council is asked to authorize the City Manager to enter an agreement with Axon for automatic license plate reader technology, not to exceed $816,527.29 from 1/01/2027 to 11/30/2031, pending County approval.";
  const after = "License plate readers: the Council is asked to authorize the City Manager to enter into an agreement with Axon for automatic license plate reader technology, with a spending cap of $816,527.29 for the term from January 1, 2027, to November 30, 2031, pending County approval.";
  const options = { cityId: "saratoga" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  const updatedCap = (text) => text.replace("$816,527.29", "$825,000");
  assert.equal(polishCivicTopic(updatedCap(before), options), updatedCap(after));
});

test("the Saratoga digest distinguishes County approval from the policy change", () => {
  const before = "License plate readers: the Council is asked to authorize the City Manager to enter into an agreement " +
    "with Axon for automatic license plate reader technology, with a spending cap of $816,527.29 for the " +
    "term from January 1, 2027, to November 30, 2031, pending County approval of an updated agreement " +
    "allowing the County to operate the city's system, and to adopt an updated ALPR policy. The city's " +
    "2023 contract with Flock was terminated June 30, 2026.";
  const after = "License plate readers: the Council is asked to authorize the City Manager to enter into an agreement " +
    "with Axon for automatic license plate reader technology, pending County approval of an updated " +
    "agreement allowing the County to operate the city's system. The proposed Axon agreement would run " +
    "from January 1, 2027, to November 30, 2031, with a spending cap of $816,527.29. The Council is also " +
    "asked to adopt an updated ALPR policy. The city's 2023 contract with Flock was terminated June 30, " +
    "2026.";
  const options = { cityId: "saratoga" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  const updatedTerms = text => text.replace("$816,527.29", "$825,000").replace("November 30, 2031", "December 31, 2031");
  assert.equal(polishCivicTopic(updatedTerms(before), options), updatedTerms(after));
});

test("the refreshed Saratoga camera item distinguishes the contract from the policy", () => {
  const before = "License plate reader cameras: Council is asked to authorize the City Manager to sign an agreement " +
    "with Axon for up to $816,527.29, running 1/01/2027 through 11/30/2031, pending County approval of an updated " +
    "agreement allowing the County to operate the city's system, and to adopt an updated ALPR policy. " +
    "The city's 2023 contract with Flock was terminated June 30, 2026.";
  const after = "License plate reader cameras: The Council is asked to authorize the City Manager to sign an " +
    "agreement with Axon, pending County approval of an updated agreement allowing the County to operate the " +
    "city's system. The proposed Axon agreement would run from January 1, 2027, through November 30, 2031, with " +
    "a spending cap of $816,527.29. The Council is also asked to adopt an updated policy on automatic license " +
    "plate readers. The city's 2023 contract with Flock was terminated June 30, 2026.";
  const options = { cityId: "saratoga" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
});

test("refreshed Golden Oak Court copy identifies the site being divided", () => {
  const options = { cityId: "sunnyvale" };
  assert.equal(polishCivicModifiers("Nine townhomes proposed on Golden Oak Court single-family lot", options),
    "Nine townhomes proposed for a single-family lot on Golden Oak Court");
  const summary = "The 0.35-acre site is zoned medium density residential (R-3), and the project would be subdivided into three lots including a common lot.";
  const reviewed = "The 0.35-acre site is zoned medium-density residential (R-3). The proposal would divide the site into three lots, including a common lot.";
  assert.equal(polishCivicCopy(summary, options), reviewed);
  assert.equal(polishCivicCopy(reviewed, options), reviewed);
});

test("Cupertino agenda topics introduce the consent items and reports with complete phrases", () => {
  const consentItems = "second reading of an ordinance amending Municipal Code Section 2.16.020 on City Council compensation" +
    "; adoption of the Active Transportation Plan";
  const environmentalAgreements = "on-call environmental review agreements with LSA Associates, MIG, PlaceWorks, Inc., " +
    "and David J. Powers & Associates, totaling no more than $1,500,000 over three years";
  const audiovisualAmendment = "a second amendment with David Carroll and Associates, Inc. for audiovisual repair and maintenance, " +
    "adding $290,400 for a total not to exceed $446,000 and extending the contract through December 31, 2029";
  const financialReport = "the City Manager's First Quarter Financial Report for Fiscal Year 2026-27 with a proposed budget " +
    "modification increasing appropriations by $1,309,701 and revenues by $1,400,939";
  const cases = [
    [
      "Proposed ordinance, under state law AB 1572, to ban using drinking water on \"nonfunctional\" (essentially decorative) turf",
      "Proposed ordinance under state law AB 1572 to ban the use of drinking water on \"nonfunctional\" (essentially decorative) turf",
    ],
    [
      "Consent Calendar (Items 2-12, routine items that may be approved with one motion) includes: " + consentItems +
        "; " + environmentalAgreements + "; " + audiovisualAmendment +
        "; and declaring properties as potential fire hazards from weeds for the Weed Abatement Program, with a hearing set for March 2, 2027.",
      "The consent calendar covers routine Items 2-12, which may be approved in one motion. It includes a " + consentItems +
        "; and " + environmentalAgreements + ". The consent calendar also includes " + audiovisualAmendment +
        ". The agenda also lists a Weed Abatement Program item to declare that weeds pose potential fire hazards on certain properties, with a hearing set for March 2, 2027.",
    ],
    [
      "Action Calendar: a Capital Improvement Programs Status Report, and " + financialReport + ", for a $91,238 increase to fund balance.",
      "The action calendar lists a Capital Improvement Programs Status Report and " + financialReport + ", for a $91,238 increase in the fund balance.",
    ],
  ];
  for (const [before, after] of cases) {
    assert.equal(polishCivicTopic(before, { cityId: "cupertino" }), after);
    assert.equal(polishCivicTopic(after, { cityId: "cupertino" }), after);
    assert.equal(polishCivicTopic(before, { cityId: "sunnyvale" }), before);
  }
});

test("San José housing and homelessness agenda items use parallel wording", () => {
  const plan = "endorsing the Santa Clara County 2026-2030 Community Plan to End Homelessness, " +
    "amending the agreement with the County's Office of Supportive Housing for Homelessness Prevention System funding";
  const housing = "affordable housing at 3707 Williams Road, and clarifying city tax exemptions for affordable housing projects.";
  const before = "Homelessness and housing: Items include " + plan + ", actions on " + housing;
  const after = "Homelessness and housing items include " + plan + ", taking action on " + housing;
  const options = { cityId: "san-jose" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
});

test("Santa Clara digest distinguishes the rink request from year-end budget business", () => {
  const before = "Councilmember Park's request to place a future discussion on the agenda about providing a winter ice skating rink in Santa Clara, " +
    "along with the FY 2025/26 budget year-end report and related budget amendments";
  const after = "The agenda lists Councilmember Park's request for a future discussion about providing a winter ice skating rink in Santa Clara. " +
    "It also lists the FY 2025/26 year-end budget report and related budget amendments.";
  const options = { cityId: "santa-clara" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(before + ".", options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "sunnyvale" }), before);
});

test("the real digest generator finishes sentence topics but preserves fragments and identifiers", () => {
  const keyTopics = [
    "The agenda listed a proposed agreement not to exceed $165,000 for fiscal year 2026-27",
    "The Consent Calendar included the 2026 Annual Code Update",
    "A revised Citywide Records Retention Schedule was listed for adoption by resolution on the Consent Calendar",
    "The Consent Calendar also listed the Treasurer's Report for the month ended September 30, 2026",
    "Review of the November 10, 2026, final City Council agenda",
    "The agenda listed details at https://example.org/agenda/2026",
  ];
  const { digests } = run({ keyTopics });
  assert.deepEqual(digests["palo-alto"].keyTopics, keyTopics.map((topic, i) => i < 4 ? topic + "." : topic));
  for (const topic of keyTopics) {
    const next = polishCivicTopic(topic);
    assert.equal(polishCivicTopic(next), next);
    assert.deepEqual(next.match(/\d+/g), topic.match(/\d+/g));
  }
  for (const value of ["The agenda listed a request to email fee@example.org", "The agenda listed a public hearing.", "The agenda listed:", null]) {
    assert.equal(polishCivicTopic(value), value);
  }
});

test("December agenda briefs clarify pending actions and drop repeated election copy", () => {
  const election = "The Dec. 8 council agenda has the council adopting a resolution to accept certification of the " +
    "November 3, 2026, election, recognizing outgoing Mayor Rob Moore, and electing a mayor and vice mayor. " +
    "The council will choose who leads it going forward.";
  const reviewedElection = "The Dec. 8 council agenda lists a resolution to accept certification of the November 3, 2026, " +
    "election, recognition of outgoing Mayor Rob Moore, and the election of a mayor and vice mayor.";
  const purchase = "The City Council's November 30 agenda listed approval of purchase agreements for 3525 Park Boulevard " +
    "at $2,200,000 and for the neighboring property at 3543 Park Boulevard.";
  const reviewedPurchase = "The City Council's November 30 agenda listed two purchase agreements for approval. " +
    "One covered 3525 Park Boulevard at $2,200,000. The other covered the neighboring property at 3543 Park Boulevard.";
  for (const [before, after] of [[election, reviewedElection], [purchase, reviewedPurchase]]) {
    assert.equal(polishCivicCopy(before), after);
    assert.equal(polishCivicCopy(after), after);
  }
  assert.equal(polishCivicCopy(purchase.replace("$2,200,000", "$2,400,000")),
    reviewedPurchase.replace("$2,200,000", "$2,400,000"));
});

test("December agenda topics retain times, dates, and officeholders after copy edits", () => {
  const session = "Closed session at 9:30 a.m. begins in open session with a labor negotiations update (Item 3.2), then " +
    "adjourns to a closed session; the regular session starts at 1:30 p.m. and the evening session at 6:00 p.m. " +
    "(or after all afternoon items are heard, whichever is later)";
  const reviewedSession = "The council meets in open session at 9:30 a.m. for a labor negotiations update (Item 3.2), " +
    "then adjourns to closed session. The regular session starts at 1:30 p.m. The evening session starts at 6:00 p.m. " +
    "or after all afternoon items are heard, whichever is later.";
  const ordinance = "A first reading of a temporary ordinance putting new state laws taking effect January 1, 2027, into place.";
  const reviewedOrdinance = "A first reading of a temporary ordinance to implement new state laws that take effect January 1, 2027.";
  const election = "The Council is asked to adopt a resolution confirming the official canvass and " +
    "declaring the final results of the candidate and ballot measure election.";
  const reviewedElection = "The Council is asked to adopt a resolution confirming the official canvass and " +
    "declaring the final results for candidates and ballot measures.";
  const oath = "Swearing-in: A ceremonial swearing-in is listed for Mayor Carmen Montano, Councilmember Bill Chuan, and " +
    "Councilmember Seema Kanani. The agenda notes the Council will take a short recess to reorganize.";
  const reviewedOath = "Swearing-in: The agenda lists ceremonial oaths of office for Mayor Carmen Montano, Councilmember Bill Chuan, and " +
    "Councilmember Seema Kanani. It also notes a short recess for the council to reorganize.";
  for (const [cityId, before, after] of [
    ["san-jose", session, reviewedSession],
    ["palo-alto", ordinance, reviewedOrdinance],
    ["milpitas", election, reviewedElection],
    ["milpitas", oath, reviewedOath],
  ]) {
    assert.equal(polishCivicTopic(before, { cityId }), after);
    assert.equal(polishCivicTopic(after, { cityId }), after);
    assert.equal(polishCivicTopic(before, { cityId: "another-city" }), before);
  }
  assert.equal(polishCivicTopic(session.replace("6:00 p.m.", "7:00 p.m."), { cityId: "san-jose" }),
    reviewedSession.replace("6:00 p.m.", "7:00 p.m."));
});

test("San José digest separates the leasing proposal from the deferred mobilehome item", () => {
  const before = "Downtown Office Leasing Incentive Program Extension and Expansion (Item 8.1); " +
    "the Mobilehome Replacement Pilot Program (Item 8.2) is deferred to 1/12/2027 per the Administration";
  const after = "Item 8.1 proposes extending and expanding the Downtown Office Leasing Incentive Program. " +
    "According to the administration, Item 8.2 on the Mobilehome Replacement Pilot Program is deferred until 1/12/2027.";
  const options = { cityId: "san-jose" };
  const update = text => text.replace("8.1", "9.3").replace("8.2", "9.5").replace("1/12/2027", "2/2/2027");
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(update(before), options), update(after));
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before, { cityId: "saratoga" }), before);
  const changed = before.replace("is deferred to", "is scheduled for");
  assert.equal(polishCivicTopic(changed, options), changed);
});

test("agenda copy keeps financial amounts and bill numbers in the reviewed phrases", () => {
  for (const [cityId, polish, before, after] of [
    ["saratoga", polishCivicTopic, "Project (funded by American Rescue Plan Act money)", "Project (funded through the American Rescue Plan Act)"],
    ["saratoga", polishCivicTopic, "Development Impact Fee (AB1600) report", "Development Impact Fee (AB 1600) report"],
    ["saratoga", polishCivicTopic,
      "General business: a resolution setting City Council assignments for calendar year 2027, and a proposal to move the January 20, 2027, regular meeting to Tuesday, January 19, 2027, with the League of California Cities New Mayor and Council Members Academy schedule attached as background.",
      "General business: a resolution setting City Council assignments for calendar year 2027 and a proposal to move the January 20, 2027, regular meeting to Tuesday, January 19, 2027, with the League of California Cities New Mayor and Council Members Academy schedule attached as background."],
    ["saratoga", polishCivicCopy,
      "includes school resource officer cost-sharing, yearly financial reports and 2027 City Council assignments.",
      "includes annual financial reports, 2027 City Council assignments, and proposed agreements to share school resource officer costs."],
    ["saratoga", polishCivicTopic,
      "The districts would each pay the city $118,000 in FY 2026-27, increasing 5% a year through FY 2030-31.",
      "The districts would each pay the city $118,000 in FY 2026-27, with payments rising 5% a year through FY 2030-31."],
    ["saratoga", polishCivicTopic,
      "13282 Pierce Road: A resolution would grant final map approval for two lots at this address.",
      "13282 Pierce Road: A resolution would approve the final map for two lots at this address."],
    ["los-altos", polishCivicTopic,
      "$205,138 agreement with Freyer & Laureta, Inc. to design the FY2026/27 Structural Reach Replacement (Project WW01002)",
      "$205,138 agreement with Freyer & Laureta, Inc., to design the FY 2026/27 Structural Reach Replacement (Project WW01002)"],
    ["cupertino", polishCivicCopy,
      "Emailed comments to publiccomment@cupertino.gov must arrive by 4:00 p.m. that day.",
      "Comments emailed to publiccomment@cupertino.gov must arrive by 4:00 p.m. that day."],
    ["cupertino", polishCivicTopic, "The project uses SB 330 and State Density Bonus law.", "The project uses SB 330 and the State Density Bonus Law."],
    ["santa-clara", polishCivicTopic, "Agreements totaling no more than $1,600,000 combined; and water system rule updates.", "Agreements totaling no more than $1,600,000; and water system rule updates."],
    ["palo-alto", polishCivicCopy, "Larger items include buying a property on Embarcadero Road, a review of cameras, and parking limits.",
      "Larger items include the purchase of a property on Embarcadero Road, a review of cameras, and parking limits."],
  ]) {
    assert.equal(polish(before, { cityId }), after);
    assert.equal(polish(after, { cityId }), after);
    assert.equal(polish(before, { cityId: "milpitas" }), before);
  }
});

test("the Kennedy Road brief describes an extension of the funding agreement", () => {
  const item = {
    cityId: "los-gatos", source: "council",
    headline: "December 15 agenda listed a proposed funding extension for the Kennedy Road sidewalk and bike lane project",
    summary: "The agenda listed a recommendation to extend the Valley Transportation Authority funding agreement.",
  };
  const reviewed = { ...item, headline: "December 15 agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement" };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  for (const headline of [
    "Agenda listed Kennedy Road sidewalk, bike lane funding extension",
    "Agenda listed funding extension for Kennedy Road sidewalk, bike lanes",
    "Agenda listed Kennedy Road sidewalk and bike lane funding extension",
  ]) {
    assert.deepEqual(polishAroundTownItem({ ...item, headline }), { ...item, headline: "Agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement" });
  }
});

test("Los Gatos brief names both zoning changes and keeps the bill number", () => {
  const item = {
    cityId: "los-gatos", source: "council",
    headline: "December 15 agenda listed SB 9 lot-split, two-unit zoning changes",
    summary: "The agenda listed adoption of an ordinance amending Los Gatos zoning rules for SB 9 urban lot splits and two-unit housing developments townwide, in response to state law changes.",
  };
  const reviewed = {
    ...item,
    headline: "December 15 agenda listed townwide zoning changes for SB 9 lot splits and two-unit housing",
    summary: "The agenda listed a proposal to adopt an ordinance updating townwide zoning rules for SB 9 urban lot splits and two-unit housing developments in response to state law changes.",
  };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  assert.deepEqual(polishAroundTownItem({
    ...item, headline: "December 15 agenda listed townwide SB 9 lot-split zoning changes",
  }), reviewed);
  assert.deepEqual(polishAroundTownItem({
    ...item,
    summary: "The agenda listed adoption of a townwide zoning ordinance amending SB 9 rules for urban lot splits and two-unit housing developments, responding to changes in state law.",
  }), reviewed);
});

test("Francisco Palou Court brief keeps permit dates, addresses and valuations", () => {
  const item = {
    cityId: "san-jose", source: "permit",
    headline: "New single-family home permits issued on Francisco Palou Court",
    summary: "Four listed permits, issued Dec. 15–16, are for new single-family residences at 2227, 2231, 2235 and 2239 Francisco Palou Court, with permit valuations from $431,381 to $512,234 each. One description carries the label \"Comm Hill 3.2.\"",
  };
  const reviewed = {
    ...item,
    headline: "Permits issued for new single-family homes on Francisco Palou Court",
    summary: "Four permits issued Dec. 15–16 cover new single-family homes at 2227, 2231, 2235 and 2239 Francisco Palou Court. Permit valuations range from $431,381 to $512,234. The label \"Comm Hill 3.2\" appears in one permit description.",
  };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const withUpdatedValuation = value => ({ ...value, summary: value.summary.replace("$512,234", "$513,275") });
  const published = {
    ...item,
    summary: "Permits issued Dec. 15–16 cover four new single-family residences at 2227, 2231, 2235 and 2239 Francisco Palou Court, with the 2239 permit labeled Comm Hill 3.2 (Communications Hill). Declared permit valuations range from $431,381 to $512,234 each.",
  };
  const cleaned = {
    ...published,
    headline: "Permits issued for new single-family homes on Francisco Palou Court",
    summary: 'Permits issued Dec. 15–16 cover four new single-family residences at 2227, 2231, 2235, and 2239 Francisco Palou Court. The permit for 2239 is labeled "Comm Hill 3.2" (Communications Hill). Declared valuations for individual permits range from $431,381 to $512,234.',
  };
  assert.deepEqual(polishAroundTownItem(withUpdatedValuation(published)), withUpdatedValuation(cleaned));
  assert.deepEqual(polishAroundTownItem(cleaned), cleaned);
  assert.deepEqual(polishAroundTownItem(withUpdatedValuation(item)), withUpdatedValuation(reviewed));
  const refresh = {
    ...item,
    headline: "Four new single-family home permits issued on Francisco Palou Court",
    summary: 'Permits issued Dec. 15–16 cover new single-family residences at 2227, 2231, 2235 and 2239 Francisco Palou Court, with permit valuations from $431,381 to $512,234 each. The description for 2239 labels it "Comm Hill 3.2," an apparent reference to Communications Hill, so neighbors there may want to watch this address cluster.',
  };
  const editedRefresh = {
    ...refresh,
    headline: "Four permits issued for new single-family homes on Francisco Palou Court",
    summary: 'Permits issued Dec. 15–16 cover new single-family homes at 2227, 2231, 2235 and 2239 Francisco Palou Court. Valuations for individual permits range from $431,381 to $512,234. The permit description for 2239 uses the label "Comm Hill 3.2," an apparent reference to Communications Hill.',
  };
  assert.deepEqual(polishAroundTownItem(withUpdatedValuation(refresh)), withUpdatedValuation(editedRefresh));
  assert.deepEqual(polishAroundTownItem(editedRefresh), editedRefresh);
});

test("Campbell brief clarifies the ordinance reading and preserves its number", () => {
  const item = {
    cityId: "campbell",
    source: "council",
    headline: "December 15 agenda listed housing replacement and demolition control ordinance",
    summary: "Campbell's December 15 City Council agenda listed a second reading of Ordinance 26-2362, to adopt a Replacement Housing and Demolition Control Ordinance.",
  };
  const reviewed = {
    ...item,
    summary: "Campbell's December 15 City Council agenda listed a second reading of Ordinance 26-2362 on replacement housing and demolition control.",
  };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
});

test("Campbell rezoning brief keeps the second reading and both zoning categories", () => {
  const summary = "The December 15 City Council agenda listed a second reading to rezone 480 Chapman Drive from Neighborhood Commercial to R-1-10, a single-family residential zone.";
  const item = {
    cityId: "campbell", source: "council",
    headline: "December 15 agenda listed residential rezoning for 480 Chapman Drive",
    summary,
  };
  const reviewed = { ...item, summary: summary.replace("second reading to rezone", "second reading of an ordinance to rezone") };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
});

test("Campbell building-code brief identifies the proposal being read", () => {
  const item = {
    cityId: "campbell", source: "council",
    headline: "December 15 agenda listed updated building and fire codes",
    summary: "The December 15 City Council agenda listed a second reading to re-adopt the 2025 California Building Code series with local amendments.",
  };
  const reviewed = {
    ...item,
    headline: "December 15 agenda listed proposed updates to building and fire codes",
    summary: "The December 15 City Council agenda listed a second reading of the proposal to re-adopt the 2025 California Building Code series with local amendments.",
  };
  assert.deepEqual(polishAroundTownItem(item), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const detailedSummary = "The December 15 City Council agenda listed a second reading to re-adopt the 2025 California building code series with local amendments, including fire, energy, electrical, plumbing and wildland-urban interface codes.";
  const editedDetail = {
    ...reviewed,
    summary: "The December 15 City Council agenda listed a second reading of the proposal to re-adopt the 2025 California building code series with local amendments. The proposal covers fire, energy, electrical, plumbing, and wildland-urban interface codes.",
  };
  assert.deepEqual(polishAroundTownItem({ ...item, summary: detailedSummary }), editedDetail);
  assert.deepEqual(polishAroundTownItem(editedDetail), editedDetail);
  const newerSummary = "The December 15 City Council agenda listed a second reading to adopt 2025 California building and fire codes with local amendments.";
  assert.deepEqual(polishAroundTownItem({ ...item, summary: newerSummary }), {
    ...reviewed,
    summary: "The December 15 City Council agenda listed a second reading of a proposal to adopt the 2025 California building and fire codes with local amendments.",
  });
});

test("Campbell and Milpitas summaries keep vote and appointment details in readable sentences", () => {
  const campbell = { cityId: "campbell", meetingDateIso: "2026-12-15" };
  const milpitas = { cityId: "milpitas" };
  const campbellReviewed = "It also lists final votes on local housing demolition and replacement rules, building and fire codes, East Campbell Avenue plan lines, and the rezoning of 480 Chapman Drive. Other items include advisory board appointments and the city's annual disclosure report on development impact fees.";
  const milpitasReviewed = "The council is also set to consider the mayor's recommended appointments to city commissions and review the city's audited financial reports for the year that ended June 30, 2026.";
  assert.equal(polishCivicCopy("It also lists final votes on local rules for housing demolition and replacement, building and fire codes, East Campbell Avenue plan lines, and rezoning 480 Chapman Drive, plus advisory board appointments and a review of certain fees charged to developers.", campbell), campbellReviewed);
  const retained = campbellReviewed.replace("the city's annual disclosure report on development impact fees", "a review of certain fees charged to developers");
  assert.equal(polishCivicCopy(retained, campbell), campbellReviewed);
  assert.equal(polishCivicCopy(retained, { ...campbell, meetingDateIso: "2027-01-19" }), retained);
  assert.equal(polishCivicCopy(campbellReviewed, campbell), campbellReviewed);
  assert.equal(
    polishCivicTopic("Final vote to adopt the 2025 California building and fire codes with local changes", campbell),
    "Final vote to re-adopt the 2025 California building and fire codes with local changes",
  );
  const ordinanceTopic = "Final vote on a Replacement Housing and Demolition Control ordinance";
  const reviewedTopic = "Final vote on the Replacement Housing and Demolition Control Ordinance";
  assert.equal(polishCivicTopic(ordinanceTopic, campbell), reviewedTopic);
  assert.equal(polishCivicTopic(reviewedTopic, campbell), reviewedTopic);
  assert.equal(polishCivicTopic(ordinanceTopic, { ...campbell, meetingDateIso: "2027-01-19" }), ordinanceTopic);
  assert.equal(polishCivicCopy("The Council is also set to consider the Mayor's picks for city commissions and review the city's audited financial reports for the year that ended June 30, 2026.", milpitas),
    milpitasReviewed);
  assert.equal(polishCivicCopy(milpitasReviewed, milpitas), milpitasReviewed);
  assert.equal(polishCivicCopy(campbellReviewed, milpitas), campbellReviewed);
});

test("copy edits replay on refreshed civic summaries and headlines", () => {
  const permit = {
    cityId: "san-jose",
    source: "permit",
    headline: "Four permits issued for new single-family homes on Francisco Palou Court",
    summary: 'Permits dated Dec. 15–16 cover new single-family homes at 2227, 2231, 2235 and 2239 Francisco Palou Court, with the 2239 permit labeled "Comm Hill 3.2." Declared permit valuations for the four listed permits range from $431,381 to $512,234 each.',
  };
  const kennedyRoad = {
    cityId: "los-gatos",
    source: "council",
    headline: "December 15 agenda listed Kennedy Road sidewalk, bike lane funding",
    summary: "The December 15, 2026, Town Council agenda listed a recommendation to extend a Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
  };
  const cafe = {
    cityId: "palo-alto",
    source: "council",
    headline: "Dec. 14 agenda listed five-year term for Ada's Café lease",
    summary: "The December 14 City Council agenda listed approval of a lease amendment with Ada's Café, for a five-year term, for the Community Center Café at Mitchell Park.",
  };
  const campbellOrdinance = {
    cityId: "campbell",
    source: "council",
    date: "2026-12-15",
    headline: "December 15 agenda listed replacement housing and demolition control rules",
    summary: "The December 15 City Council agenda listed a second reading of the Replacement Housing and Demolition Control Ordinance (26-2362). Residents planning to tear down homes may want to check its status and terms.",
  };
  for (const [before, after] of [
    [campbellOrdinance, {
      ...campbellOrdinance,
      headline: "December 15 agenda listed an ordinance on replacement housing and demolition control",
    }],
    [permit, {
      ...permit,
      summary: 'Permits dated Dec. 15–16 cover new single-family homes at 2227, 2231, 2235 and 2239 Francisco Palou Court. The permit for 2239 is labeled "Comm Hill 3.2." Declared permit valuations range from $431,381 to $512,234.',
    }],
    [kennedyRoad, {
      ...kennedyRoad,
      headline: "December 15 agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement",
    }],
    [cafe, {
      ...cafe,
      headline: "Dec. 14 agenda listed a five-year term for Ada's Café lease",
      summary: "The December 14 City Council agenda listed a proposal to approve a lease amendment with Ada's Café. The amendment would set a five-year term for the Community Center Café at Mitchell Park.",
    }],
  ]) {
    assert.deepEqual(polishAroundTownItem(before), after);
    assert.deepEqual(polishAroundTownItem(after), after);
  }
  const refreshedKennedyRoad = {
    ...kennedyRoad,
    headline: "December 15 agenda listed Kennedy Road sidewalk, bike lane extension",
    summary: "The December 15 Town Council agenda listed a recommendation to extend a Santa Clara Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
  };
  assert.deepEqual(polishAroundTownItem(refreshedKennedyRoad), {
    ...refreshedKennedyRoad,
    headline: "December 15 agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement",
  });
  const differentFunding = { ...refreshedKennedyRoad, summary: "The agenda listed a discussion of project funding." };
  assert.deepEqual(polishAroundTownItem(differentFunding), differentFunding);
});

test("council copy keeps revised meeting times, agenda item numbers, and contract details", () => {
  for (const [cityId, polish, draft, reviewed] of [
    ["santa-clara", polishCivicTopic,
      "Stadium lease: A proposed amendment would move the Stadium Authority's deadline from March 31 to October 1, 2027, to decide whether to shift certain duties to the 49ers' stadium company, including non-NFL season operations and funding for required capital improvements.",
      "Stadium lease: A proposed amendment would move the Stadium Authority's decision deadline from March 31 to October 1, 2027. The authority would decide whether to shift certain duties to the 49ers' stadium company. Those duties include non-NFL season operations and funding for required capital improvements."],
    ["mountain-view", polishCivicTopic, "Proposed adoption of a strategy for low- and middle-income homeownership",
      "Proposed adoption of a strategy to support homeownership for low- and middle-income households"],
    ["cupertino", polishCivicCopy,
      "Comments emailed to publiccomment@cupertino.gov must arrive by 3:00 p.m. that day to be forwarded to the Council before the meeting.",
      "To have comments forwarded to the council before the meeting, email them to publiccomment@cupertino.gov by 3:00 p.m. that day."],
    ["cupertino", polishCivicTopic,
      "Proposed design services agreement with Biggs Cardosa Associates, up to $465,000, for the McClellan Road Bridge Project, with feasibility study findings to come back to the Council",
      "Proposed design services agreement of up to $465,000 with Biggs Cardosa Associates for the McClellan Road Bridge Project. The council would receive the feasibility study's findings."],
    ["cupertino", polishCivicCopy,
      "The Cupertino City Council's amended agenda for December 15, 2026, schedules a regular meeting at 7:15 p.m. at Community Hall, 10350 Torre Avenue, with options to watch on TV or online and to comment by Zoom or phone (Zoom requires advance registration). Comments must arrive by 4:00 p.m.",
      "The amended agenda sets the Cupertino City Council's regular meeting for December 15, 2026, at 7:15 p.m. in Community Hall, 10350 Torre Avenue. People can watch on TV or online and comment by phone or on Zoom. Zoom comments require advance registration. Comments must arrive by 4:00 p.m."],
    ["campbell", polishCivicCopy, "The agenda lists new business items including a new city attorney agreement.",
      "The agenda lists new business items, including a new city attorney agreement."],
    ["campbell", polishCivicCopy,
      "The agenda includes declaring the election results, having oaths of office administered, and choosing a mayor.",
      "The agenda includes declaring the election results, administering oaths of office, and choosing a mayor."],
    ["saratoga", polishCivicTopic,
      "Village parking: The council is asked to accept the Village Parking Districts Improvement Project as complete and authorize recording a completion notice for the GradeTech Inc. construction contract.",
      "Village parking: The council is asked to accept the Village Parking Districts Improvement Project as complete and authorize the recording of a completion notice for the GradeTech Inc. construction contract."],
    ["saratoga", polishCivicCopy, "The agenda was posted December 12, 2026; it is a list of items before the Council, not a record of what was decided.",
      "The agenda was posted on December 12, 2026. It does not record the Council's decisions."],
    ["san-jose", polishCivicCopy,
      "The agenda lists a 9:45 a.m. closed session (opening in Council Chambers, with a labor negotiations update, then moving to a conference room) followed by a 2:15 p.m. regular session at City Hall.",
      "The agenda lists a 9:45 a.m. closed session. The council is scheduled to begin in Council Chambers with an update on labor negotiations, then move to a conference room. The regular session is scheduled for 2:15 p.m. at City Hall."],
    ["san-jose", polishCivicTopic,
      "General Plan first review cycle for 2027: General Plan amendment hearings for two sites on Emory Street, plus a consent land-use item on a detachment of property near Campbell Avenue",
      "The first General Plan review cycle for 2027 includes amendment hearings for two sites on Emory Street. A land-use item on the consent calendar concerns the detachment of property near Campbell Avenue."],
    ["san-jose", polishCivicTopic,
      "San José Diridon to Airport Connector Phase 3 update (item 4.2), along with a labor negotiations update (item 2.7) and a verbal report from City Manager Lee (item 2.1)",
      "The agenda lists a Phase 3 update on the San José Diridon to Airport Connector (item 4.2), an update on labor negotiations (item 2.7), and an oral report from City Manager Lee (item 2.1)."],
    ["cupertino", polishCivicTopic,
      "Public hearing on The Hanover Company's 361-unit apartment proposal at 19220-19310 Stevens Creek Boulevard, replacing office buildings and including tree removal",
      "The agenda lists a public hearing on The Hanover Company's 361-unit apartment proposal at 19220-19310 Stevens Creek Boulevard. The project would replace office buildings and include tree removal."],
    ["los-altos", polishCivicTopic,
      "Design contract with Freyer & Laureta, Inc., for the FY 2027/28 Structural Reach Replacement (Project WW01003), in the amount of $212,311.50, with the City Manager authorized to execute the agreement",
      "A $212,311.50 design contract with Freyer & Laureta, Inc., for the FY 2027/28 Structural Reach Replacement (Project WW01003) and authorization for the City Manager to sign the agreement"],
  ]) {
    assert.equal(polish(draft, { cityId }), reviewed);
    assert.equal(polish(reviewed, { cityId }), reviewed);
    assert.equal(polish(draft, { cityId: "milpitas" }), draft);
  }
});

test("Los Altos's December 8 vacancy discussion concerned Larry Lang's at-large seat", () => {
  const options = { cityId: "los-altos", meetingDateIso: "2026-12-08" };
  const prefix = "The agenda includes receiving Councilmember Pete Dailey's resignation";
  const contract = " Also up for consideration is a $205,138 design contract for a replacement project.";
  const expected = prefix + ". The council was scheduled to consider how to fill Larry Lang's former at-large seat after he moved to the District 4 seat." +
    " Also up for consideration is a $205,138 design contract to replace damaged sewer pipes.";
  for (const phrase of [
    " with no further action proposed.",
    ". The agenda proposes no further action on the resignation.",
    ". The council was also scheduled to consider how to fill the vacant seat.",
    ". The council was scheduled to consider how to fill the vacant seat.",
  ]) {
    const before = prefix + phrase + contract;
    assert.equal(polishCivicCopy(before, options), expected);
    assert.equal(polishCivicCopy(before, { ...options, meetingDateIso: "2026-12-15" }), before);
  }
  assert.equal(polishCivicCopy(expected, options), expected);
});

test("San José permit wording preserves the recorded lot and address", () => {
  const permit = {
    source: "permit",
    cityId: "san-jose",
    headline: "Permits issued for new single-family homes on Francisco Palou Court",
    date: "2026-12-16",
    summary: "The description for 2239 identifies it as Lot 40 of Comm Hill 3.2, pointing to new housing on Communications Hill.",
  };
  const reviewed = {
    ...permit,
    summary: "The permit for 2239 describes the property as Lot 40 of Comm Hill 3.2, pointing to new housing on Communications Hill.",
  };
  assert.deepEqual(polishAroundTownItem(permit), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
});

test("San José accessory dwelling unit brief retains its permit valuation range", () => {
  const opening = "Permits for new accessory dwelling units were issued Dec. 28–30 at 1469 Richards Avenue, 1108 Pine Avenue, 1080 Del Mar Avenue and 7246 Pittsfield Way.";
  const permit = {
    source: "permit",
    cityId: "san-jose",
    date: "2026-12-30",
    sourceUrl: "https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_PermitsAndComplaints/MapServer/7",
    headline: "New-construction ADU permits issued across several San José addresses",
    summary: opening + " Homeowners weighing a backyard unit can use their declared permit valuations, which range from $81,979 to $131,764, as reference points, though these are not actual construction costs.",
  };
  const reviewed = {
    ...permit,
    headline: "San José issues permits to build accessory dwelling units",
    summary: "San José issued permits Dec. 28–30 for new accessory dwelling units at 1469 Richards Avenue, 1108 Pine Avenue, 1080 Del Mar Avenue and 7246 Pittsfield Way. The declared permit values range from $81,979 to $131,764 and offer a rough guide for homeowners considering a backyard unit. Actual construction costs can differ.",
  };
  assert.deepEqual(polishAroundTownItem(permit), reviewed);
  assert.deepEqual(polishAroundTownItem(reviewed), reviewed);
  const newValuation = item => ({ ...item, summary: item.summary.replace("$131,764", "$142,100") });
  assert.deepEqual(polishAroundTownItem(newValuation(permit)), newValuation(reviewed));
});

test("Milpitas bleacher and accessibility copy preserves the contract amount", () => {
  const before = "Sports Center bleacher replacement and accessibility (ADA) improvements: proposed $1,172,455 construction contract with Guerra Construction Group";
  const after = "Sports Center bleacher replacement and ADA upgrades: proposed $1,172,455 construction contract with Guerra Construction Group";
  const options = { cityId: "milpitas" };
  assert.equal(polishCivicTopic(before, options), after);
  assert.equal(polishCivicTopic(after, options), after);
  assert.equal(polishCivicTopic(before.replace("$1,172,455", "$1,180,000"), options), after.replace("$1,172,455", "$1,180,000"));
});

test("Milpitas roof topic keeps the emergency work separate from the contract", () => {
  const options = { cityId: "milpitas", meetingDateIso: "2026-12-15" };
  const topic = "Community Center roof: whether to continue emergency action after temporary repairs were ordered November 17, plus a roof renovation contract with Straight Edge Roofing and a budget transfer";
  const reviewed = "Community Center roof: The council will consider whether to continue emergency action after temporary repairs were ordered on November 17. The agenda also lists a roof renovation contract with Straight Edge Roofing and a budget transfer.";
  assert.equal(polishCivicTopic(topic, options), reviewed);
  assert.equal(polishCivicTopic(reviewed, options), reviewed);
});

test("Palo Alto's wastewater project topic identifies what the extension applies to", () => {
  const options = { cityId: "palo-alto", meetingDateIso: "2026-12-14" };
  const topic = "Wastewater treatment plant project: Adding $1,253,375 to Tanner Pacific's construction management contract for the Gravity Thickener Rehabilitation Project, for a total of $2,350,970, and extending it to March 31, 2029";
  const reviewed = "Wastewater treatment plant project: Adding $1,253,375 to Tanner Pacific's construction management contract for the Gravity Thickener Rehabilitation Project, for a total of $2,350,970, and extending the contract to March 31, 2029";
  assert.equal(polishCivicTopic(topic, options), reviewed);
  assert.equal(polishCivicTopic(reviewed, options), reviewed);
});
