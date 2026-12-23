import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { eventSourceDefinitions, fetchMaclaEvents } from "../generate-events.mjs";
import { snapshotOfficialSources } from "./snapshot-official-sources.mjs";
import { inspectOfficialEventSnapshot, OFFICIAL_SNAPSHOT_SOURCES, readOfficialEventSnapshot, settleEventSource } from "../lib/official-event-snapshot.mjs";
import { buildSourceHealth, eventsForSourceResult, retainFailedOptionalSources, sourceProblems } from "../lib/event-source-health.mjs";

const NOW = new Date("2026-10-18T12:00:00Z");
const villageEvent = {
  id: "sample-market", title: "Sample Market", date: "2026-10-21", time: "5:30 PM",
  source: "Los Altos Village Association", url: "https://downtownlosaltos.org/event/sample-market/",
};
const retiredSourceIds = ["fetchLosAltosHistoryEvents", "fetchSjJazzEvents"];
function snapshot(stamp = NOW.toISOString()) {
  return { version: 1, generatedAt: stamp, sources: Object.fromEntries(
    Object.entries(OFFICIAL_SNAPSHOT_SOURCES).map(([id, definition]) => [id, {
      status: "ok", sourceUrl: definition.url, observedAt: stamp,
      events: id === "fetchLosAltosVillageEvents" ? [villageEvent] : [],
    }]),
  ) };
}
function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "sbt-official-sources-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("legacy museum and Summer Fest observations do not affect the current snapshot", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  const path = join(scratch(t), "snapshot.json");
  const data = snapshot();
  data.sources.fetchLosAltosHistoryEvents = {
    status: "ok", sourceUrl: "https://www.losaltoshistory.org/events/?ical=1", observedAt: "2026-10-17T12:00:00Z",
    events: [{ id: "lecture", title: "History Lecture", date: "2026-10-21", source: "Los Altos History Museum",
      url: "https://www.losaltoshistory.org/events/history-lecture/" }],
  };
  data.sources.fetchSjJazzEvents = {
    status: "ok", sourceUrl: "https://summerfest.sanjosejazz.org/lineup", observedAt: "2026-10-17T12:00:00Z",
    events: [{
      id: "sample-performance", title: "Sample Jazz Performance", date: "2026-10-21", source: "San Jose Jazz",
      url: "https://summerfest.sanjosejazz.org/artists/sample-performance",
    }],
  };
  writeFileSync(path, JSON.stringify(data));
  const health = inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 });
  assert.equal(health.count, 1);
  assert.equal(health.timestamp, NOW.toISOString());
  const source = eventSourceDefinitions().find(({ id }) => id === "fetchLosAltosVillageEvents");
  const readEvents = async (maxAgeHours) => {
    const verified = readOfficialEventSnapshot({ path, maxAgeHours });
    return eventsForSourceResult(await settleEventSource(source, verified.data));
  };
  assert.deepEqual(await readEvents(8), [villageEvent]);
  t.mock.timers.setTime(Date.parse("2026-10-22T12:00:00Z"));
  assert.deepEqual(await readEvents(120), []);

  t.mock.timers.setTime(NOW.getTime());
  data.sources.fetchLosAltosVillageEvents.events = [];
  writeFileSync(path, JSON.stringify(data));
  assert.equal(inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 }).count, 0);
  assert.deepEqual(await readEvents(8), []);
});

test("stale, future, failed, missing, and malformed source results fail closed", () => {
  const inspect = (data) => inspectOfficialEventSnapshot(data, { now: NOW, maxAgeHours: 8 });
  assert.throws(() => inspect(snapshot("2026-10-18T03:59:59Z")), /stale/);
  assert.throws(() => inspect(snapshot("2026-10-18T14:00:00Z")), /future/);
  for (const change of [
    data => { delete data.sources.fetchLosAltosVillageEvents; },
    data => { data.sources.fetchLosAltosVillageEvents.status = "error"; },
    data => { data.sources.fetchLosAltosVillageEvents.sourceUrl = "https://example.com/"; },
    data => { data.sources.fetchLosAltosVillageEvents.events = null; },
    data => { data.sources.fetchLosAltosVillageEvents.events[0] = { ...villageEvent, date: null }; },
  ]) {
    const data = structuredClone(snapshot()); change(data);
    assert.throws(() => inspect(data), /no verified source result|malformed events/);
  }
  const data = snapshot();
  data.sources.fetchLosAltosVillageEvents.observedAt = "2026-10-18T03:00:00Z";
  assert.throws(() => inspect(data), /fetchLosAltosVillageEvents is stale/, "a new envelope cannot freshen an old source");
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
  await assert.rejects(fetchMaclaEvents({ live: true }), /upstream CAPTCHA challenge/);
  assert.deepEqual(calls, [OFFICIAL_SNAPSHOT_SOURCES.fetchMaclaEvents.url],
    "a challenge must stop collection at the advertised calendar");
});

test("a malformed live result preserves the complete previous snapshot byte for byte", async (t) => {
  const outputPath = join(scratch(t), "snapshot.json");
  const before = JSON.stringify(snapshot());
  writeFileSync(outputPath, before);
  await assert.rejects(snapshotOfficialSources({ outputPath, adapters: {
    ...emptyAdapters,
    fetchLosAltosVillageEvents: async () => [{ ...villageEvent, date: null }],
  } }), /malformed events/);
  assert.equal(readFileSync(outputPath, "utf8"), before);
});

test("the writer publishes validated sources and skips retired adapters", async (t) => {
  const outputPath = join(scratch(t), "snapshot.json");
  assert.ok(!eventSourceDefinitions().some(({ id }) => retiredSourceIds.includes(id)));
  const data = await snapshotOfficialSources({ outputPath, adapters: {
    ...emptyAdapters,
    fetchLosAltosHistoryEvents: async () => assert.fail("retired museum adapter was called"),
    fetchSjJazzEvents: async () => assert.fail("retired Summer Fest adapter was called"),
    fetchLosAltosVillageEvents: async ({ live }) => { assert.equal(live, true); return [villageEvent]; },
  } });
  assert.ok(retiredSourceIds.every((id) => !Object.hasOwn(data.sources, id)));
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
  const source = regional.find(({ id }) => id === "fetchMaclaEvents");
  const at = async time => {
    t.mock.timers.setTime(Date.parse(`2026-12-18T${time}:00-08:00`));
    const verified = readOfficialEventSnapshot({ path, maxAgeHours: 8 });
    return eventsForSourceResult(await settleEventSource(source, verified.data));
  };
  const open = await at("01:00");
  assert.deepEqual(open.map(event => event.date), Array(3).fill("2026-12-18"));
  assert.ok(open.every(event => event.displayDate === "Fri, Dec 18" && !event.snapshotWindow));
  assert.deepEqual((await at("02:01")).map(event => event.title), ["Threads of Identity", "Gallery exhibition"]);
  assert.deepEqual((await at("03:01")).map(event => event.title), ["Threads of Identity"]);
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
    const {eventSourceDefinitions} = await import("./scripts/generate-events.mjs");
    const {readOfficialEventSnapshot, settleEventSource} = await import("./scripts/lib/official-event-snapshot.mjs");
    const {data} = readOfficialEventSnapshot({maxAgeHours: Number(process.env.SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS)});
    const source = eventSourceDefinitions().find(({id}) => id === "fetchLosAltosVillageEvents");
    const result = await settleEventSource(source, data);
    if (result.status === "rejected") throw result.reason;
    console.log(JSON.stringify(result.value));
  `], { cwd: sandbox, env, encoding: "utf8", timeout: 15_000 });
  const fresh = snapshot(new Date().toISOString());
  const futureEvent = { ...villageEvent, date: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) };
  fresh.sources.fetchLosAltosVillageEvents.events = [futureEvent];
  const published = ["upcoming-events.json", "events-archive.json", "events-retired.json"];
  const before = published.map((name) => readFileSync(join(sandbox, "src/data/south-bay", name)));
  for (const flag of [undefined, "0", "1"]) {
    const env = { PATH: process.env.PATH, SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS: "8" };
    if (flag !== undefined) env.SBT_USE_OFFICIAL_EVENT_SNAPSHOT = flag;
    writeFileSync(path, JSON.stringify(fresh));
    const result = run(env);
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(JSON.parse(result.stdout.trim().split("\n").at(-1)), [futureEvent]);

    for (const invalid of ["stale", "invalid-failure", "missing"]) {
      const data = invalid === "stale"
        ? snapshot(new Date(Date.now() - 9 * 3_600_000).toISOString()) : structuredClone(fresh);
      if (invalid === "invalid-failure") data.sources.fetchLosAltosVillageEvents.status = "error";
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
