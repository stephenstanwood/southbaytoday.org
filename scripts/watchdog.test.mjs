import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

// Exercise the script's normal alert and cooldown paths in a private directory.
// The shell mocks both process samples, the clock, and Discord. No sleep or
// network call occurs and the launch agent's files are never opened.
const mocks = String.raw`
date() { printf '%s\n' 1797962117; }
sysctl() { printf '{ sec = %s, usec = 631591 }\n' "$BOOT_TIME"; }
sleep() { printf '%s\n' "$1" > wait; }
ps() { printf '%s\n' "$PROCESS_ROW"; }
pgrep() {
  [ "$*" = '-x SecurityAgent' ] || return 2
  local pids="$FIRST_PIDS"
  if [ -f wait ]; then pids="$LAST_PIDS"; fi
  [ -n "$pids" ] || return 1
  printf '%s\n' "$pids"
}
curl() {
  [ "$4" = "test-webhook" ] && [ "$7" = "-d" ] || return 2
  printf '%s\n' "$8" >> alert.json
}
source "$0"
`;

const script = readFileSync(new URL("./watchdog.sh", import.meta.url), "utf8")
  .replace('COOLDOWN_FILE="/tmp/sbs-watchdog-last-alert"', 'COOLDOWN_FILE="cooldown"')
  .replace('HITS_FILE="/tmp/sbs-watchdog-hits.tmp"', 'HITS_FILE="hits"');
const popup = /System popups detected:\*\*\n• SecurityAgent/;
const hung = /Hung SBS processes:\*\*\n• \*\*generate-events\*\*/;

const cases = [
  { name: "no prompt", first: "", wait: false },
  { name: "startup login agent exits", wait: true },
  { name: "a different startup agent replaces the first", last: "476", wait: true },
  { name: "startup prompt persists", last: "476\n475", wait: true, popup: true },
  { name: "prompt well after boot alerts immediately", boot: "1797961000", wait: false, popup: true },
  { name: "unknown boot time preserves the alert", boot: "unknown", wait: false, popup: true },
  { name: "hung job still alerts when the startup agent exits", process: true, wait: true, hung: true },
  { name: "persistent prompt and hung job share the existing cooldown", last: "475", process: true, wait: true, cooldown: "1797962116" },
];

for (const scenario of cases) {
  test(scenario.name, t => {
    const dir = mkdtempSync(join(tmpdir(), "sbt-watchdog-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));

    // Fail before executing if either production state path was not redirected.
    assert.doesNotMatch(script, /\/tmp\//);
    mkdirSync(join(dir, "scripts"));
    const path = join(dir, "scripts/watchdog.sh");
    writeFileSync(path, script);
    if (scenario.cooldown) writeFileSync(join(dir, "cooldown"), scenario.cooldown);

    const { status, stdout, stderr } = spawnSync("/bin/bash", ["-c", mocks, path], {
      cwd: dir,
      encoding: "utf8",
      timeout: 5000,
      env: {
        PATH: "/usr/bin:/bin",
        DISCORD_WEBHOOK: "test-webhook",
        BOOT_TIME: scenario.boot ?? "1797962046",
        PROCESS_ROW: scenario.process ? "123 16:00 /opt/homebrew/bin/node scripts/generate-events.mjs" : "",
        FIRST_PIDS: scenario.first ?? "475",
        LAST_PIDS: scenario.last ?? "",
      },
    });
    assert.equal(status, 0, stderr);
    const read = name => existsSync(join(dir, name)) ? readFileSync(join(dir, name), "utf8").trim() : "";
    assert.equal(read("wait"), scenario.wait ? "20" : "");
    const alert = read("alert.json");
    const sent = Boolean(scenario.popup || scenario.hung);
    assert.equal(Boolean(alert), sent);
    if (sent) {
      const { content } = JSON.parse(alert);
      assert.equal(popup.test(content), Boolean(scenario.popup), JSON.stringify(content));
      assert.equal(hung.test(content), Boolean(scenario.hung), JSON.stringify(content));
      assert.equal(read("cooldown"), "1797962117");
      assert.match(stdout, /alert sent/);
    } else if (scenario.cooldown) {
      assert.equal(read("cooldown"), scenario.cooldown);
      assert.match(stdout, /issues detected but suppressed \(cooldown\)/);
    } else {
      assert.equal(read("cooldown"), "");
      assert.match(stdout, /all clear/);
    }
  });
}
