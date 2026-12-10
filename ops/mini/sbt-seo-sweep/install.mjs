#!/usr/bin/env node
// The weekly review runs as a Mini LaunchAgent with an ephemeral Codex worker.
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const job = "sbt-seo-sweep";
const args = process.argv.slice(2);
const root = join(homedir(), "Projects/stoa.works");
if (args.length === 1 && args[0] === "--check") {
  execFileSync("/bin/launchctl", ["print", `gui/${process.getuid()}/dev.stanwood.efficiency.${job}`], { stdio: "inherit" });
} else if (!args.length) {
  execFileSync("/usr/bin/python3", [join(root, "ops/automation-efficiency/install.py"), "--job", job], { stdio: "inherit" });
} else {
  console.error("Usage: node install.mjs [--check]. The launcher reads PROMPT.md on each run.");
  process.exitCode = args.length === 1 && args[0] === "--help" ? 0 : 64;
}
