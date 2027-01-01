import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { prepareEventData, publishDataRefresh } from "../data-refresh-publish.mjs";
import { polishReviewedEventCopy } from "../../src/lib/south-bay/eventCopyEdits.mjs";
import { MINI_REQUIRED_SNAPSHOT_NAMES, REQUIRED_SOURCE_IDS } from "./event-refresh-health.mjs";
import { finalizeReviewedEventCopy, publishEventRefresh } from "./publish-refresh.mjs";

const OUTPUT = "src/data/south-bay/upcoming-events.json";
const SNAPSHOT = "src/data/south-bay/playwright-events.json";
const INBOUND = "src/data/south-bay/inbound-events.json";
const AUDIT = "src/data/south-bay/events-suspected-issues.json";
const ISING_SOURCE_EVENT = {
  id: "scu-1f18f9ebffe82f96",
  title: "iSing's Holiday Concert",
  date: "2026-12-19",
  source: "Santa Clara University",
  blurb: "Hear iSing's holiday concert at Mission Santa Clara de Asís, a Saturday late-afternoon performance in the mission setting.",
};
const ISING_REVIEWED_EVENT = {
  ...ISING_SOURCE_EVENT,
  blurb: "Hear iSing's holiday concert at Mission Santa Clara de Asís late Saturday afternoon.",
};

function git(repo, ...args) {
  const result = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });
  assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

function put(repo, path, data) {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n");
}

function commit(repo, message) {
  git(repo, "add", ".");
  git(repo, "commit", "-m", message);
  return git(repo, "rev-parse", "HEAD");
}

function output(id) {
  const now = new Date().toISOString();
  return {
    generatedAt: now,
    eventCount: 1,
    events: [{ id }],
    sourceHealth: REQUIRED_SOURCE_IDS.map((id) => ({ id, label: id, status: "ok", count: 1 })),
    inputSnapshots: MINI_REQUIRED_SNAPSHOT_NAMES.map((name) => ({ name, status: "ok", timestamp: now })),
  };
}

function setup(t, { commitRefresh = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "sbt-refresh-push-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, "remote.git"), seed = join(root, "seed"), checkout = join(root, "checkout");
  git(root, "init", "--bare", "--initial-branch=main", remote);
  git(root, "clone", remote, seed);
  git(seed, "config", "user.name", "SBT test");
  git(seed, "config", "user.email", "test@southbaytoday.org");
  put(seed, OUTPUT, output("previous"));
  put(seed, SNAPSHOT, { events: [{ id: "previous-input" }] });
  put(seed, INBOUND, { events: [] });
  commit(seed, "previous events");
  git(seed, "push", "-u", "origin", "main");
  git(root, "clone", remote, checkout);
  git(checkout, "config", "user.name", "SBT test");
  git(checkout, "config", "user.email", "test@southbaytoday.org");
  let local;
  if (commitRefresh) {
    put(checkout, OUTPUT, output("fresh"));
    local = commit(checkout, "chore: refresh upcoming events");
  }
  return { remote, seed, checkout, local };
}

for (const [scenario, expected] of [
  ["once", "regenerates after an overlapping edit"],
  ["twice", "blocks after a second unhealthy overlap"],
  ["stale input", "blocks when the merged input snapshot is stale"],
]) {
  test(`the hosted CLI ${expected}`, (t) => {
    const { remote, seed, checkout } = setup(t, { commitRefresh: false });
    const { cases } = JSON.parse(readFileSync(new URL(
      "../lib/fixtures/reviewed-event-copy-2027-01-01-workshop-robotics-and-game-night.json",
      import.meta.url,
    ), "utf8"));
    const review = cases.find(({ field, events }) => field === "blurb" && events[0].id === "tm-G5vYZ__dR42iQ");
    const event = {
      ...review.events[0], source: review.source, blurb: review.refreshed,
      description: "Banda Maguey performs with EDM DJs Ella and GEO at San Jose Civic.",
    };
    const older = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const staleInput = new Date(Date.now() - 9 * 3_600_000).toISOString();
    const previous = output("previous");
    previous.generatedAt = older;
    previous.events.unshift(event);
    previous.eventCount = 2;
    put(seed, OUTPUT, previous);
    put(seed, INBOUND, { pulledAt: previous.inputSnapshots.find(({ name }) => name === "inbound-events").timestamp });

    // Exercise the exact CLI, Git preflight and health verifier with offline
    // source generation. The competing checkout pushes during generation.
    for (const path of [
      "scripts/events/publish-refresh.mjs",
      "scripts/events/verify-refresh-output.mjs",
      "scripts/newsletter/scheduled-preflight.mjs",
    ]) {
      put(seed, path, readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
    }
    for (const path of [
      "scripts/events/event-refresh-health.mjs",
      "scripts/lib/io.mjs",
      "src/lib/south-bay/eventCopyEdits.mjs",
    ]) {
      mkdirSync(dirname(join(seed, path)), { recursive: true });
      symlinkSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), join(seed, path));
    }
    put(seed, "scripts/generate-events.mjs", `
      import assert from 'node:assert/strict';
      import { readFileSync, writeFileSync } from 'node:fs';
      import { execFileSync } from 'node:child_process';
      assert.equal(process.env.SBT_STRICT_EVENT_REFRESH, '1');
      assert.equal(process.env.SBT_EVENT_SNAPSHOT_MAX_AGE_HOURS, '8');
      const output = ${JSON.stringify(OUTPUT)};
      const inbound = ${JSON.stringify(INBOUND)};
      const seed = ${JSON.stringify(seed)};
      const reviewed = ${JSON.stringify(review.reviewed)};
      const scenario = ${JSON.stringify(scenario)};
      const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
      const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\\n');
      const existing = read(output);
      const mergedReview = existing.events[0].blurb === reviewed;
      const generatedEvent = ${JSON.stringify(event)};
      // The production refresh can have no cached preview for the reviewed listing.
      if (mergedReview) delete generatedEvent.blurb;
      else generatedEvent.blurb = 'Banda Maguey shares the stage with EDM DJs Ella and GEO.';
      const data = {
        ...existing, generatedAt: new Date().toISOString(),
        events: [generatedEvent, { id: mergedReview ? 'generated-from-merged-feed' : 'generated-first-pass' }],
      };
      data.inputSnapshots.find(({ name }) => name === 'inbound-events').timestamp = read(inbound).pulledAt;
      save(output, data);
      if (!mergedReview || scenario === 'twice') {
        const pending = read(seed + '/' + output);
        pending.events[0].blurb = reviewed;
        if (mergedReview) pending.events[1].id = 'second-remote-change';
        save(seed + '/' + output, pending);
        if (scenario === 'stale input') save(seed + '/' + inbound, { pulledAt: ${JSON.stringify(staleInput)} });
        const git = (...args) => execFileSync('git', ['-C', seed, ...args]);
        git('add', output, inbound);
        git('commit', '-m', 'copy-edit: retain the reviewed blurb');
        git('push');
      }
    `);
    commit(seed, "prepare the hosted refresh fixture");
    git(seed, "push");
    git(checkout, "pull", "--ff-only");

    const result = spawnSync(process.execPath, ["scripts/events/publish-refresh.mjs", "--hosted"], {
      cwd: checkout, encoding: "utf8", timeout: 30_000,
    });
    assert.ifError(result.error);
    const logs = result.stdout + result.stderr;
    const head = git(remote, "rev-parse", "main");
    const editorial = git(seed, "rev-parse", "HEAD");
    const published = JSON.parse(git(remote, "show", `main:${OUTPUT}`));
    assert.match(logs, /resolving generated-data overlap from origin\/main \(src\/data\/south-bay\/upcoming-events\.json\)/);
    assert.equal(logs.match(/regenerating once from the merged checkout/g)?.length, 1, logs);
    assert.equal(published.events[0].blurb, review.reviewed);
    git(remote, "merge-base", "--is-ancestor", editorial, head);
    if (scenario === "once") {
      assert.equal(result.status, 0, logs);
      assert.notEqual(head, editorial);
      assert.notEqual(published.generatedAt, older);
      assert.equal(published.events[1].id, "generated-from-merged-feed");
      assert.equal(logs.match(/\[events-output-health\] healthy:/g)?.length, 2);
    } else {
      assert.equal(result.status, 1, logs);
      assert.equal(head, editorial, "a failed recovery leaves the remote edit at the tip");
      assert.equal(published.generatedAt, older);
      if (scenario === "twice") {
        assert.match(logs, /event publication blocked:.*maximum 1h/);
        assert.equal(published.events[1].id, "second-remote-change");
      } else {
        assert.match(logs, /events-output-health.*inbound-events snapshot is 9\.0h old \(maximum 8h\)/);
      }
    }
  });
}

const scheduledCases = [
  "normalizes source copy and publishes before its heartbeat",
  "regenerates once after a stale overlap using the merged review and fresh inputs",
  "blocks a second stale overlap without claiming success",
];

for (const [overlaps, scenario] of scheduledCases.entries()) {
  test(`the installed scheduled CLI ${scenario}`, (t) => {
    const { remote, seed, checkout } = setup(t);
    const root = dirname(checkout);
    const statePath = join(root, "heartbeat.json");
    const lockPath = join(root, "repo-lock.sh");
    const lockLog = join(root, "lock.log");
    put(root, "repo-lock.sh", `#!/bin/sh\nprintf '%s\\n' "$1" >> '${lockLog}'\n`);
    chmodSync(lockPath, 0o755);
    const expected = "SJSU Dance presents Images, the annual fall showcase of student choreography and performance.";
    const sourceEvents = [
      ["hammertheatre-d02b97ae57983195", "2026-12-03"],
      ["hammertheatre-4dc7d7ae9f93e02d", "2026-12-04"],
    ].map(([id, date]) => ({
      id, date, title: "SJSU Dance presents Images", time: "3:30 PM", endTime: null,
      city: "san-jose", venue: "SJSU Dance Theatre, SPX 216 (Spartan Complex)",
      address: "1 Washington Sq, San Jose, CA 95113", category: "arts", cost: "paid",
      source: "Hammer Theatre",
      url: "https://plugin.vbotickets.com/v5.0/event.asp?eid=209941&s=79a65cd2-b50c-42b3-9e4f-8c90b2436a6d",
      description: "SJSU Dance presents IMAGES the annual Fall showcase of student choreography. and performance. Featuring new and original works created and performed by SJSU Dance Majors and Minors as well as…",
    }));
    const reviewedPath = "scripts/reviewed-showtime.txt";
    const reviewedTime = "4:15 PM";
    const freshSnapshots = output("fresh").inputSnapshots;
    for (const { name, timestamp } of freshSnapshots) {
      put(seed, `src/data/south-bay/${name}.json`, { timestamp });
    }
    const normalizer = new URL("../generate-events.mjs", import.meta.url).href;
    // Substitute the source fetches in the isolated Git fixture. Run the actual
    // scheduler, copy normalizer, merge/push guard and heartbeat.
    put(seed, "scripts/generate-events.mjs", `
      import { existsSync, readFileSync, writeFileSync } from 'node:fs';
      import { execFileSync } from 'node:child_process';
      import { polishDescription } from ${JSON.stringify(normalizer)};
      const data = ${JSON.stringify(output("fresh"))};
      data.events = ${JSON.stringify(sourceEvents)};
      for (const event of data.events) event.description = polishDescription(event.description);
      data.events.push(${JSON.stringify(ISING_SOURCE_EVENT)});
      data.eventCount = data.events.length;
      for (const snapshot of data.inputSnapshots) {
        const raw = JSON.parse(readFileSync('src/data/south-bay/' + snapshot.name + '.json', 'utf8'));
        snapshot.timestamp = raw.timestamp;
      }
      const review = ${JSON.stringify(reviewedPath)};
      const reviewedVersion = existsSync(review) ? Number(readFileSync(review, 'utf8')) : 0;
      if (reviewedVersion) data.events[0].time = ${JSON.stringify(reviewedTime)};
      const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\\n');
      save(${JSON.stringify(OUTPUT)}, data);
      if (reviewedVersion < ${overlaps}) {
        const older = structuredClone(data);
        older.inputSnapshots.forEach(item => item.timestamp = new Date(Date.now() - 4.3 * 3600000).toISOString());
        older.events[older.events.length - 1] = ${JSON.stringify(ISING_REVIEWED_EVENT)};
        older.events[0].time = ${JSON.stringify(reviewedTime)};
        save(${JSON.stringify(join(seed, OUTPUT))}, older);
        writeFileSync(${JSON.stringify(join(seed, reviewedPath))}, String(reviewedVersion + 1));
        const git = (...args) => execFileSync('git', ['-C', ${JSON.stringify(seed)}, ...args]);
        git('add', ${JSON.stringify(OUTPUT)}, review);
        git('commit', '-m', 'competing editorial output with older inputs');
        git('push');
      }
    `);
    for (const script of ["playwright-scrapers.mjs", "pull-inbound-events.mjs", "events/snapshot-official-sources.mjs", "audit-events.mjs"]) {
      put(seed, `scripts/${script}`, "// External producer fixture.\n");
    }
    commit(seed, "installed producer fixtures");
    git(seed, "push");
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("./scheduled-refresh.mjs", import.meta.url)), "--force"], {
      cwd: checkout, encoding: "utf8", timeout: 30_000,
      env: { PATH: process.env.PATH, HOME: root, NODE_TEST_CONTEXT: process.env.NODE_TEST_CONTEXT,
        SBT_NOTIFICATION_TEST_DIR: join(root, "notifications"), SBT_SKIP_AGENT_ENSURE: "1",
        SBT_EVENTS_REPO_ROOT: checkout, SBT_REPO_LOCK_SCRIPT: lockPath, SBT_EVENTS_REFRESH_STATE: statePath },
    });
    assert.ifError(result.error);
    const logs = result.stdout + result.stderr;
    assert.equal(result.status, overlaps === 2 ? 1 : 0, logs);
    const head = git(remote, "rev-parse", "main");
    const sourceHead = git(seed, "rev-parse", "HEAD");
    const published = JSON.parse(git(remote, "show", `main:${OUTPUT}`));
    assert.deepEqual(published.events, [
      ...sourceEvents.map((event, i) => ({
        ...event, description: expected, time: overlaps > 0 && i === 0 ? reviewedTime : event.time,
      })),
      ISING_REVIEWED_EVENT,
    ]);
    assert.match(logs, /retained reviewed copy on 1 generated event/);
    const lockActions = readFileSync(lockLog, "utf8").trim().split("\n");
    assert.equal(lockActions[0], "acquire");
    assert.equal(lockActions.at(-1), "release");
    assert.equal(logs.split("running scripts/audit-events.mjs").length - 1, overlaps ? 2 : 1);
    assert.equal(logs.match(/regenerating once from the merged checkout/g)?.length ?? 0, overlaps ? 1 : 0);
    git(remote, "merge-base", "--is-ancestor", sourceHead, head);
    if (overlaps === 2) {
      assert.match(logs, /BLOCKED: event publication blocked:.*maximum 2h/);
      assert.equal(existsSync(statePath), false, "a second unhealthy overlap cannot stamp success");
      assert.equal(head, sourceHead, "the two Mini generations stay unpublished");
    } else {
      assert.ok(logs.includes("[events-publication] healthy:"), logs);
      assert.deepEqual(published.inputSnapshots, freshSnapshots);
      const heartbeat = JSON.parse(readFileSync(statePath, "utf8"));
      assert.equal(heartbeat.head, head);
      assert.equal(heartbeat.sourceHead, sourceHead);
    }
  });
}

test("publication retries the rejected push and preserves the competing fact-check and Mini snapshot", (t) => {
  const { remote, seed, checkout, local } = setup(t);
  let competing;
  const logs = [];
  const result = publishEventRefresh({ repoRoot: checkout, log(line) {
    logs.push(line);
    // Reproduce the exact race: another writer advances main after the fetch.
    if (!competing && line.includes("verified state=")) {
      put(seed, "src/data/south-bay/tech-companies.ts", "export const companies = [];\n");
      put(seed, "docs/qa/fact-check.md", "Source-verified correction\n");
      put(seed, SNAPSHOT, { events: [{ id: "newer-mini-input" }] });
      competing = commit(seed, "fact-check: exclude out-of-county funding round");
      git(seed, "push");
    }
  } });
  assert.equal(result.pushed, true);
  assert.ok(logs.some((line) => /push attempt 1\/3 failed:.*(?:fetch first|rejected)/s.test(line)), logs.join("\n"));
  assert.equal(logs.filter((line) => line.startsWith("[events-publication] healthy:")).length, 2);
  assert.equal(git(remote, "rev-parse", "main"), result.head);
  for (const sha of [local, competing]) git(remote, "merge-base", "--is-ancestor", sha, "main");
  assert.equal(JSON.parse(git(remote, "show", `main:${OUTPUT}`)).events[0].id, "fresh");
  assert.equal(git(remote, "show", `main:${SNAPSHOT}`), git(seed, "show", `HEAD:${SNAPSHOT}`));
  assert.equal(git(remote, "show", "main:src/data/south-bay/tech-companies.ts"), "export const companies = [];");
  assert.equal(git(remote, "show", "main:docs/qa/fact-check.md"), "Source-verified correction");
});

test("an expired lease with dirty code preserves every edit and reports safe recovery guidance", (t) => {
  const { checkout } = setup(t), root = dirname(checkout);
  put(checkout, "source.mjs", "export const valuable = 1;\n");
  commit(checkout, "source baseline");
  put(checkout, "source.mjs", "export const valuable = 2;\n");
  git(checkout, "add", "source.mjs");
  put(checkout, "source.mjs", "export const valuable = 3;\n");
  put(checkout, "untracked-test.mjs", "unfinished test\n");
  const before = git(checkout, "status", "--porcelain=v1");
  const lock = join(root, "repo-lock.sh");
  put(root, "repo-lock.sh", `#!/bin/sh
if [ "$1" = acquire ]; then
  echo "repo-lock: stealing stale lock from 'sbt-seo-sweep' (age 80m >= 45m)" >&2
fi
exit 0
`);
  chmodSync(lock, 0o755);
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./scheduled-refresh.mjs", import.meta.url)), "--force"], {
    encoding: "utf8", timeout: 10_000,
    env: { PATH: process.env.PATH, HOME: root, NODE_TEST_CONTEXT: process.env.NODE_TEST_CONTEXT,
      SBT_NOTIFICATION_TEST_DIR: join(root, "notifications"), SBT_SKIP_AGENT_ENSURE: "1",
      SBT_EVENTS_REPO_ROOT: checkout, SBT_REPO_LOCK_SCRIPT: lock,
      SBT_EVENTS_REFRESH_STATE: join(root, "heartbeat.json") },
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /Verify its process and lease ownership/);
  assert.doesNotMatch(result.stderr, /most likely its abandoned output|then restore them/);
  assert.equal(git(checkout, "status", "--porcelain=v1"), before);
  assert.equal(git(checkout, "show", ":source.mjs"), "export const valuable = 2;");
  assert.equal(readFileSync(join(checkout, "source.mjs"), "utf8"), "export const valuable = 3;\n");
  assert.equal(readFileSync(join(checkout, "untracked-test.mjs"), "utf8"), "unfinished test\n");
  assert.equal(existsSync(join(root, "heartbeat.json")), false);
});

test("overlapping event output takes the healthy remote correction", (t) => {
  const { remote, seed, checkout } = setup(t);
  put(seed, OUTPUT, output("editorial-correction"));
  commit(seed, "fact-check: correct event");
  git(seed, "push");
  const result = publishEventRefresh({ repoRoot: checkout, log() {} });
  assert.equal(result.pushed, true);
  assert.equal(JSON.parse(git(remote, "show", `main:${OUTPUT}`)).events[0].id, "editorial-correction");
});

test("a fresh refresh cannot publish the old cached iSing blurb", (t) => {
  const { remote, checkout } = setup(t);
  const prior = git(remote, "rev-parse", "main");
  const event = ISING_SOURCE_EVENT;
  const data = { ...output(event.id), events: [event] };
  put(checkout, OUTPUT, data);
  commit(checkout, "event refresh with older cached copy");
  assert.throws(() => publishEventRefresh({ repoRoot: checkout, log() {} }), /reviewed display copy regressed for scu-1f18f9ebffe82f96/);
  assert.equal(git(remote, "rev-parse", "main"), prior);

  const reviewed = ISING_REVIEWED_EVENT;
  assert.equal(finalizeReviewedEventCopy(checkout), 1);
  assert.equal(finalizeReviewedEventCopy(checkout), 0);
  commit(checkout, "apply reviewed event copy");
  assert.equal(publishEventRefresh({ repoRoot: checkout, log() {} }).pushed, true);
  assert.deepEqual(JSON.parse(git(remote, "show", "main:" + OUTPUT)).events, [reviewed]);
});

const MEDITATION_IDS = [
  "paloalto-68faeb383cbc052f00816109",
  ...["0", "1", "2", "3", "4", "6", "7", "8", "9", "a", "b", "c"].map((suffix) => "paloalto-6ac95b00a85a2c00337e759" + suffix),
];
const MEDITATION_INTRO = "Come and improve your mental and physical health in mindfulness meditation sessions led by Phuong Pham. ";
const MEDITATION_BIO = " Phuong is a Buddhist nun experienced in leading mindfulness meditation. See the library's event page to learn more about Phuong and find her videos on the library's YouTube channel.";
const MEDITATION_OUTRO = " Participants are encouraged to bring their own yoga mats and/or meditation cushions. Chairs are available for those who do not bring them." + MEDITATION_BIO;
const MEDITATION_REVIEWED_OUTRO = " Consider bringing a yoga mat, a meditation cushion, or both. If you bring neither, you can use a chair." + MEDITATION_BIO;
const MEDITATION_TIMING = "Each session includes 30 minutes of sitting meditation and 15 minutes of releasing meditation, followed by 15 minutes of group sharing and Q&A. ";
const MAHJONG_CACHED = "Learn Hong Kong style Mahjong, from what the tiles mean to how to build sets and win, whether beginner or seasoned.";
const MAHJONG_REVIEWED = "Learn what the tiles mean and how to build sets and win at Hong Kong-style Mahjong. Beginners and experienced players are welcome.";

function libraryEvents(description, blurb) {
  return [
    ...MEDITATION_IDS.map((id) => ({
      id, title: "Mindfulness Meditation", source: "Palo Alto City Library", description,
    })),
    {
      id: "sjpl-6a3dafd3c52cdc3600eceb79", title: "Mahjong Club", source: "San Jose Public Library", blurb,
    },
  ];
}

const reviewedLibraryEvents = libraryEvents(
  MEDITATION_INTRO + MEDITATION_TIMING + "People of all experience levels can attend without registering." + MEDITATION_REVIEWED_OUTRO,
  MAHJONG_REVIEWED,
);
const regressedLibraryEvents = libraryEvents(
  MEDITATION_INTRO + MEDITATION_TIMING + "It is open to all levels of experience, and no registration is required." + MEDITATION_OUTRO,
  MAHJONG_CACHED.replace("Hong Kong style", "Hong Kong-style"),
);

test("the first copy pass preserves the reviewed wording for all 14 library occurrences", () => {
  const rawEvents = libraryEvents(
    MEDITATION_INTRO
      + "Each session is 30 minutes of sitting meditation and 15 minutes of releasing meditation followed by 15 minutes of group sharing and Q&A. "
      + "It is open to all levels of experience and no registration is required." + MEDITATION_OUTRO,
    MAHJONG_CACHED,
  );
  assert.deepEqual(rawEvents.map(polishReviewedEventCopy), reviewedLibraryEvents);
  assert.deepEqual(reviewedLibraryEvents.map(polishReviewedEventCopy), reviewedLibraryEvents);
});

test("general publication blocks older library copy introduced by Git reconciliation", (t) => {
  const { remote, seed, checkout } = setup(t);
  const { id } = reviewedLibraryEvents[0];
  const data = { ...output(id), eventCount: reviewedLibraryEvents.length, events: regressedLibraryEvents };
  put(checkout, OUTPUT, data);
  put(checkout, "src/data/south-bay/around-town.json", { headlines: ["Local update"] });
  prepareEventData(checkout);
  assert.deepEqual(JSON.parse(readFileSync(join(checkout, OUTPUT))).events, reviewedLibraryEvents);
  const candidate = commit(checkout, "prepare evening data");

  let competing;
  const logs = [];
  assert.throws(() => publishDataRefresh({ repoRoot: checkout, log(line) {
    logs.push(line);
    if (!competing && line.includes("verified state=")) {
      put(seed, OUTPUT, data);
      put(seed, "README.md", "Competing source update\n");
      competing = commit(seed, "publish older library wording from another checkout");
      git(seed, "push");
    }
  } }), /reviewed display copy regressed for paloalto-68faeb383cbc052f00816109/);
  assert.ok(logs.some((line) => line.includes("verified state=merged-remote-with-local-data")));
  assert.equal(git(remote, "rev-parse", "main"), competing);
  assert.equal(spawnSync("git", ["-C", checkout, "merge-base", "--is-ancestor", candidate, "origin/main"]).status, 1);

  prepareEventData(checkout);
  commit(checkout, "restore reviewed copy on the reconciled feed");
  const audit = git(checkout, "show", "HEAD:" + AUDIT);
  assert.equal(publishDataRefresh({ repoRoot: checkout, log() {} }).pushed, true);
  assert.deepEqual(JSON.parse(git(remote, "show", "main:" + OUTPUT)).events, reviewedLibraryEvents);
  assert.equal(git(remote, "show", "main:README.md"), "Competing source update");
  assert.deepEqual(JSON.parse(git(remote, "show", "main:src/data/south-bay/around-town.json")), { headlines: ["Local update"] });
  assert.equal(git(remote, "show", "main:" + AUDIT), audit, "post-reconciliation audit is read-only");
});

test("general publication can keep event data on main and publish the other artifacts", (t) => {
  const { remote, seed, checkout } = setup(t);
  assert.throws(() => publishDataRefresh({ repoRoot: checkout, includeEvents: false, log() {} }),
    /event data changed despite a failed or skipped event refresh/);
  const publishedEvents = git(seed, "show", "HEAD:" + OUTPUT);
  put(checkout, OUTPUT, publishedEvents + "\n");
  put(checkout, "src/data/south-bay/around-town.json", { headlines: ["Local update"] });
  commit(checkout, "publish other data");
  assert.equal(publishDataRefresh({ repoRoot: checkout, includeEvents: false, log() {} }).pushed, true);
  assert.equal(git(remote, "show", "main:" + OUTPUT), publishedEvents);
});

test("an already-published no-op still verifies output health", (t) => {
  const { seed, checkout } = setup(t);
  publishEventRefresh({ repoRoot: checkout, log() {} });
  assert.equal(publishEventRefresh({ repoRoot: checkout, log() {} }).pushed, false);
  git(seed, "pull", "--ff-only");
  put(seed, OUTPUT, { ...output("broken"), eventCount: 99 });
  commit(seed, "invalid count fixture");
  git(seed, "push");
  git(checkout, "pull", "--ff-only");
  assert.throws(() => publishEventRefresh({ repoRoot: checkout, log() {} }), /eventCount 99 does not match 1 events/);
});

test("an unhealthy remote overlap after a rejected push fails the merged-output gate", (t) => {
  const { remote, seed, checkout, local } = setup(t);
  let competing;
  const logs = [];
  assert.throws(() => publishEventRefresh({ repoRoot: checkout, log(line) {
    logs.push(line);
    if (!competing && line.includes("verified state=")) {
      put(seed, OUTPUT, { ...output("remote-broken"), events: [], eventCount: 0 });
      competing = commit(seed, "competing incomplete data");
      git(seed, "push");
    }
  } }), /event publication blocked:.*contains no events/);
  assert.ok(logs.some((line) => /push attempt 1\/3 failed/.test(line)), logs.join("\n"));
  assert.equal(git(remote, "rev-parse", "main"), competing);
  const ancestry = spawnSync("git", ["-C", checkout, "merge-base", "--is-ancestor", local, "origin/main"]);
  assert.equal(ancestry.status, 1, "the rejected refresh must remain unpublished");
});

for (const field of ["output", "snapshot"]) {
  test(`publication retains the strict ${field} freshness ceiling`, (t) => {
    const { remote, checkout } = setup(t);
    const before = git(remote, "rev-parse", "main");
    const data = JSON.parse(readFileSync(join(checkout, OUTPUT), "utf8"));
    const stale = new Date(Date.now() - (field === "output" ? 2 : 9) * 3_600_000).toISOString();
    if (field === "output") data.generatedAt = stale;
    else data.inputSnapshots[0].timestamp = stale;
    put(checkout, OUTPUT, data);
    commit(checkout, "stale fixture");
    assert.throws(() => publishEventRefresh({ repoRoot: checkout, log() {} }), /event publication blocked:.*maximum (?:1|8)h/);
    assert.equal(git(remote, "rev-parse", "main"), before);
  });
}

test("publication stops after three competing-writer rejections", (t) => {
  const { remote, seed, checkout, local } = setup(t);
  let races = 0;
  assert.throws(() => publishEventRefresh({ repoRoot: checkout, log(line) {
    if (line.includes("verified state=")) {
      put(seed, "README.md", `competing update ${++races}\n`);
      commit(seed, "competing update");
      git(seed, "push");
    }
  } }), /after 3 attempts/);
  assert.equal(races, 3);
  assert.equal(git(remote, "rev-parse", "main"), git(seed, "rev-parse", "HEAD"));
  const ancestry = spawnSync("git", ["-C", checkout, "merge-base", "--is-ancestor", local, "origin/main"]);
  assert.equal(ancestry.status, 1);
});
