import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { eventSourceDefinitions, fetchMaclaEvents, fetchSjJazzEvents } from "../generate-events.mjs";
import { snapshotOfficialSources } from "./snapshot-official-sources.mjs";
import { inspectOfficialEventSnapshot, officialSnapshotEvents, OFFICIAL_SNAPSHOT_SOURCES, readOfficialEventSnapshot, settleEventSource } from "../lib/official-event-snapshot.mjs";
import { buildSourceHealth, eventsForSourceResult, retainFailedOptionalSources, sourceProblems } from "../lib/event-source-health.mjs";

const NOW = new Date("2026-10-18T12:00:00Z");
const jazzEvent = {
  id: "sample-performance", title: "Sample Jazz Performance", date: "2026-10-21", time: "5:30 PM",
  source: "San Jose Jazz", url: "https://summerfest.sanjosejazz.org/artists/sample-performance",
};
function snapshot(stamp = NOW.toISOString()) {
  return { version: 1, generatedAt: stamp, sources: Object.fromEntries(
    Object.entries(OFFICIAL_SNAPSHOT_SOURCES).map(([id, definition]) => [id, {
      status: "ok", sourceUrl: definition.url, observedAt: stamp,
      events: id === "fetchSjJazzEvents" ? [jazzEvent] : [],
    }]),
  ) };
}
function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "sbt-official-sources-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("legacy observations of the retired museum do not affect the current snapshot", (t) => {
  const path = join(scratch(t), "snapshot.json");
  const data = snapshot();
  data.sources.fetchLosAltosHistoryEvents = {
    status: "ok", sourceUrl: "https://www.losaltoshistory.org/events/?ical=1", observedAt: "2026-10-17T12:00:00Z",
    events: [{ id: "lecture", title: "History Lecture", date: "2026-10-21", source: "Los Altos History Museum",
      url: "https://www.losaltoshistory.org/events/history-lecture/" }],
  };
  writeFileSync(path, JSON.stringify(data));
  const health = inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 });
  assert.equal(health.count, 1);
  assert.equal(health.timestamp, NOW.toISOString());
  assert.deepEqual(officialSnapshotEvents("fetchSjJazzEvents", { path, now: NOW }), [jazzEvent]);
  assert.deepEqual(officialSnapshotEvents("fetchSjJazzEvents", { path, now: new Date("2026-10-22T12:00:00Z"), maxAgeHours: 120 }), []);

  data.sources.fetchSjJazzEvents.events = [];
  writeFileSync(path, JSON.stringify(data));
  assert.equal(inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 }).count, 0);
  assert.deepEqual(officialSnapshotEvents("fetchSjJazzEvents", { path, now: NOW }), []);
});

test("stale, future, failed, missing, and malformed source results fail closed", () => {
  const inspect = (data) => inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 });
  assert.throws(() => inspect(snapshot("2026-10-18T03:59:59Z")), /stale/);
  assert.throws(() => inspect(snapshot("2026-10-18T14:00:00Z")), /future/);
  for (const change of [
    data => { delete data.sources.fetchSjJazzEvents; },
    data => { data.sources.fetchSjJazzEvents.status = "error"; },
    data => { data.sources.fetchSjJazzEvents.sourceUrl = "https://example.com/"; },
    data => { data.sources.fetchSjJazzEvents.events = null; },
    data => { data.sources.fetchSjJazzEvents.events[0] = { ...jazzEvent, date: null }; },
  ]) {
    const data = structuredClone(snapshot()); change(data);
    assert.throws(() => inspect(data), /no verified source result|malformed events/);
  }
  const data = snapshot();
  data.sources.fetchSjJazzEvents.observedAt = "2026-10-18T03:00:00Z";
  assert.throws(() => inspect(data), /fetchSjJazzEvents is stale/, "a new envelope cannot freshen an old source");
});

test("CAPTCHA responses never become empty success, even without strict mode", async (t) => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response('<html><head><meta http-equiv="refresh" content="0;/.well-known/sgcaptcha/?r=x"></head></html>', {
      status: 202, headers: { "sg-captcha": "challenge", "content-type": "text/html" },
    });
  };
  t.after(() => { globalThis.fetch = original; });
  await assert.rejects(fetchSjJazzEvents({ live: true }), /upstream CAPTCHA challenge/);
  assert.deepEqual(calls, [OFFICIAL_SNAPSHOT_SOURCES.fetchSjJazzEvents.url],
    "a challenge must stop collection at the advertised lineup");
});

test("Jazz accepts a parsed past festival but rejects an unrecognized lineup", async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => new Response(`
    <title>San Jose Jazz Summer Fest 2001</title>
    <div class="artist col-sm-12"><span class="month-date">Aug 7</span>
      <span class="time">5:45pm</span><span class="stage-name">Main Stage</span>
      <h3><a href="https://summerfest.sanjosejazz.org/artists/archived-artist">Archived artist</a></h3>
    </div>`);
  assert.deepEqual(await fetchSjJazzEvents({ live: true }), []);
  globalThis.fetch = async () => new Response("<html><h1>New page layout</h1></html>");
  await assert.rejects(fetchSjJazzEvents({ live: true }), /parser returned no artist performances/);
});

test("a failed live source preserves the complete previous snapshot byte for byte", async (t) => {
  const outputPath = join(scratch(t), "snapshot.json");
  const before = JSON.stringify(snapshot());
  writeFileSync(outputPath, before);
  await assert.rejects(snapshotOfficialSources({ outputPath, adapters: {
    fetchSjJazzEvents: async () => { throw new Error("upstream CAPTCHA challenge"); },
  } }), /CAPTCHA/);
  assert.equal(readFileSync(outputPath, "utf8"), before);
});

test("the writer publishes validated sources and never requests the retired museum", async (t) => {
  const outputPath = join(scratch(t), "snapshot.json");
  assert.ok(!eventSourceDefinitions().some(({ id }) => id === "fetchLosAltosHistoryEvents"));
  const data = await snapshotOfficialSources({ outputPath, adapters: {
    ...emptyAdapters,
    fetchLosAltosHistoryEvents: async () => assert.fail("retired museum adapter was called"),
    fetchSjJazzEvents: async ({ live }) => { assert.equal(live, true); return [jazzEvent]; },
  } });
  assert.ok(!Object.hasOwn(data.sources, "fetchLosAltosHistoryEvents"));
  assert.equal(inspectOfficialEventSnapshot(data).count, 1);
  assert.deepEqual(JSON.parse(readFileSync(outputPath)), data);
});

const regional = eventSourceDefinitions().filter(({ id }) => [
  "fetchLosAltosVillageEvents", "fetchSvlgEvents", "fetchMaclaEvents",
].includes(id));
const emptyAdapters = Object.fromEntries(Object.keys(OFFICIAL_SNAPSHOT_SOURCES).map(id => [id, async () => []]));

test("the three intermittent hosted reads use fresh Mini observations, not previous listings or another request", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-17T09:00:00Z") });
  const outputPath = join(scratch(t), "snapshot.json");
  const ids = regional.map(source => source.id);
  assert.equal(ids.length, 3);
  const requests = [];
  t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    requests.push(url.hostname);
    switch (url.hostname) {
      case "downtownlosaltos.org":
        return Response.json({ total_pages: 1, events: [{
          id: 123, title: "Holiday Market", url: "https://downtownlosaltos.org/event/holiday-market-2/",
          start_date: "2026-12-17 16:00:00", end_date: "2026-12-17 20:00:00",
        }] });
      case "svlg.org":
        return new Response(["01", "02"].map((month, i) => `
          <article class="mec-event-article mec-toggle-2027${month}-1">
            <h3 class="mec-event-title"><a href="https://svlg.org/events/${month}/">Coffee and Conversation</a></h3>
            <span class="mec-start-date-label">${i ? "4 Feb" : "7 Jan"}</span>
          </article>`).join(""));
      case "maclaarte.org":
        return new Response(`<rss><channel><item><title>Threads of Identity</title>
          <link>https://maclaarte.org/events/threadsofidentity2026/</link>
          <content:encoded>December 4, 2026 – March 6, 2027</content:encoded>
          </item></channel></rss>`);
      default: throw new Error("unexpected request");
    }
  });
  const adapters = { ...emptyAdapters, ...Object.fromEntries(regional.map(({id, fn}) => [id, fn])) };
  const snapshot = await snapshotOfficialSources({ outputPath, adapters });
  assert.deepEqual(requests, ["downtownlosaltos.org", "svlg.org", "maclaarte.org"]);
  t.mock.timers.setTime(Date.parse("2026-12-17T11:42:00Z"));
  const { data, health } = readOfficialEventSnapshot({ path: outputPath, maxAgeHours: 8 });
  assert.equal(health.count, 4);
  assert.throws(() => readOfficialEventSnapshot({ path: outputPath, maxAgeHours: 2 }), /stale/);
  const results = await Promise.all(regional.map(source => settleEventSource(source, data)));
  const rows = buildSourceHealth(regional, results);
  assert.deepEqual(rows.map(row => [row.status, row.count, row.observedAt]), [
    ["ok", 1, snapshot.generatedAt], ["ok", 2, snapshot.generatedAt], ["ok", 1, snapshot.generatedAt],
  ]);
  assert.equal(requests.length, 3);
  assert.deepEqual(results.flatMap(eventsForSourceResult).map(event => event.date),
    ["2026-12-17", "2027-01-07", "2027-02-04", "2026-12-17"]);
  const previous = { sourceHealth: rows, generatedAt: new Date().toISOString(), events: results.flatMap(eventsForSourceResult) };

  // Reproduce the three errors using the live adapters, including a real
  // unrecognized layout distinct from a recognized challenge.
  globalThis.fetch.mock.mockImplementation(async input => {
    const url = new URL(input);
    requests.push(url.hostname);
    if (url.hostname === "downtownlosaltos.org") return new Response("Forbidden", { status: 403 });
    if (url.hostname === "svlg.org") return new Response("<html>No cards</html>");
    return new Response('<meta content="0;/.well-known/sgcaptcha/?r=x">', { status: 202 });
  });
  const failed = await snapshotOfficialSources({ outputPath, adapters });
  assert.equal(requests.length, 6, "no retry, alternate endpoint or detail fetch on a refusal");
  assert.equal(inspectOfficialEventSnapshot(failed).count, 0);
  const failures = await Promise.all(regional.map(source => settleEventSource(source, failed)));
  assert.equal(requests.length, 6, "a recorded error must not trigger another request");
  const retained = retainFailedOptionalSources(regional, failures, previous, { today: "2026-12-17" });
  assert.deepEqual(retained.flatMap(eventsForSourceResult), previous.events);
  const errors = buildSourceHealth(regional, retained);
  assert.deepEqual(errors.map(row => row.error), ["403", "SVLG calendar has no recognizable event cards", "MACLA returned an upstream CAPTCHA challenge"]);
  assert.equal(sourceProblems(errors).tolerated.length, 3);
  for (const [i, row] of errors.entries()) {
    assert.equal(row.status, "error");
    assert.equal(row.count, 0);
    assert.equal(row.retainedCount, rows[i].count);
    assert.equal(row.retainedFrom, snapshot.generatedAt);
    assert.deepEqual(row.lastLiveDateCounts, rows[i].dateCounts);
    assert.equal(row.observedAt, undefined);
  }
  const repeated = retainFailedOptionalSources(regional, failures, { ...previous, sourceHealth: errors }, { today: "2026-12-18" });
  assert.equal(repeated[0].retained, undefined);
  assert.equal(repeated[2].retained.from, snapshot.generatedAt);
  const empty = await snapshotOfficialSources({ outputPath, adapters: emptyAdapters });
  const replacements = await Promise.all(regional.map(source => settleEventSource(source, empty)));
  assert.deepEqual(retainFailedOptionalSources(regional, replacements, previous, { today: "2026-12-17" }).flatMap(eventsForSourceResult), []);

  for (const id of ids) {
    const check = patch => inspectOfficialEventSnapshot({
      ...failed, sources: { ...failed.sources, [id]: { ...failed.sources[id], ...patch } },
    }, { maxAgeHours: 8 });
    assert.throws(() => check({ events: [] }), /no verified/);
    assert.throws(() => check({ observedAt: snapshot.generatedAt }), /no verified/);
    assert.throws(() => check({ attemptedAt: "2026-12-17T01:00:00Z" }), /stale/);
    assert.throws(() => check({ error: "" }), /no verified/);
    assert.throws(() => check({ sourceUrl: "https://example.com" }), /no verified/);
  }
});

test("MACLA snapshot consumption honors the Pacific day, exhibition closing clock and concert start", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-17T23:00:00-08:00") });
  const path = join(scratch(t), "snapshot.json");
  const item = (title, slug, date, time, endDate, endHour) => `<item>
    <title>${title}</title><link>https://maclaarte.org/events/${slug}/</link>
    <content:encoded>${slug === "threadsofidentity2026" ? "December 4, 2026 – March 6, 2027" : title}</content:encoded>
    <mec:startDate>${date}</mec:startDate><mec:startHour>${time}</mec:startHour>
    <mec:endDate>${endDate}</mec:endDate><mec:endHour>${endHour}</mec:endHour>
  </item>`;
  const xml = "<rss><channel>" +
    item("Threads of Identity", "threadsofidentity2026", "2026-12-04", "noon", "2026-12-04", "5:00 pm") +
    item("Gallery exhibition", "gallery", "2026-11-01", "1:00 pm", "2026-12-18", "3:00 am") +
    item("Late concert", "concert", "2026-12-18", "2:00 am", "2026-12-18", "4:00 am") + "</channel></rss>";
  t.mock.method(globalThis, "fetch", async () => new Response(xml));
  const data = await snapshotOfficialSources({ outputPath: path, adapters: { ...emptyAdapters, fetchMaclaEvents } });
  const at = time => officialSnapshotEvents("fetchMaclaEvents", {
    path, now: new Date("2026-12-18T" + time + ":00-08:00"), maxAgeHours: 8,
  });
  assert.deepEqual(at("01:00").map(event => event.date), Array(3).fill("2026-12-18"));
  assert.ok(at("01:00").every(event => event.displayDate === "Fri, Dec 18" && !event.snapshotWindow));
  assert.deepEqual(at("02:01").map(event => event.title), ["Threads of Identity", "Gallery exhibition"]);
  assert.deepEqual(at("03:01").map(event => event.title), ["Threads of Identity"]);
  data.sources.fetchMaclaEvents.events[1].snapshotWindow.start = "invalid";
  assert.throws(() => inspectOfficialEventSnapshot(data), /malformed/);
});

test("every caller consumes official snapshots without an opt-in flag and preserves output on invalid inputs", (t) => {
  const repo = fileURLToPath(new URL("../../", import.meta.url));
  const sandbox = scratch(t);
  for (const path of ["scripts", "src/lib", "src/data/south-bay"]) {
    cpSync(join(repo, path), join(sandbox, path), { recursive: true });
  }
  symlinkSync(join(repo, "node_modules"), join(sandbox, "node_modules"), "dir");
  const path = join(sandbox, "src/data/south-bay/official-event-sources.json");
  const run = (env) => spawnSync(process.execPath, ["--input-type=module", "-e", `
    globalThis.fetch = async () => { throw new Error("challenged host must not be requested"); };
    const {fetchSjJazzEvents} = await import("./scripts/generate-events.mjs");
    console.log(JSON.stringify(await fetchSjJazzEvents()));
  `], { cwd: sandbox, env, encoding: "utf8", timeout: 15_000 });
  const fresh = snapshot(new Date().toISOString());
  const futureEvent = { ...jazzEvent, date: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) };
  fresh.sources.fetchSjJazzEvents.events = [futureEvent];
  const published = ["upcoming-events.json", "events-archive.json", "events-retired.json"];
  const before = published.map((name) => readFileSync(join(sandbox, "src/data/south-bay", name)));
  for (const flag of [undefined, "0", "1"]) {
    const env = { PATH: process.env.PATH, SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS: "8" };
    if (flag !== undefined) env.SBT_USE_OFFICIAL_EVENT_SNAPSHOT = flag;
    writeFileSync(path, JSON.stringify(fresh));
    const result = run(env);
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(JSON.parse(result.stdout.trim()), [futureEvent]);

    for (const invalid of ["stale", "failed", "missing"]) {
      const data = invalid === "stale"
        ? snapshot(new Date(Date.now() - 9 * 3_600_000).toISOString()) : structuredClone(fresh);
      if (invalid === "failed") data.sources.fetchSjJazzEvents.status = "error";
      if (invalid === "missing") rmSync(path);
      else writeFileSync(path, JSON.stringify(data));
      assert.notEqual(run(env).status, 0, `${invalid} snapshot must not fall through to a live fetch (flag ${flag})`);

      // Exercise the real generator's early abort, rather than just the reader.
      const cli = spawnSync(process.execPath, ["scripts/generate-events.mjs"], {
        cwd: sandbox, env, encoding: "utf8", timeout: 15_000,
      });
      assert.ifError(cli.error);
      assert.equal(cli.status, 1, cli.stdout + cli.stderr);
      assert.match(cli.stderr, /official event snapshot:|ENOENT/);
      published.forEach((name, index) => assert.deepEqual(
        readFileSync(join(sandbox, "src/data/south-bay", name)), before[index], `${invalid}, flag ${flag}: ${name}`,
      ));
    }
  }
});
