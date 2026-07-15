import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts");

let home;

// Run a plugin script with HOME pointed at an isolated temp dir, so the real
// ~/.claude is never touched by these tests. CLAUDE_CONFIG_DIR is stripped by
// default (so it can't leak in from the runner's environment); pass it back via
// extraEnv to exercise the config-dir-relocation path.
function run(script, extraEnv = {}) {
  const env = { ...process.env, HOME: home };
  delete env.CLAUDE_CONFIG_DIR;
  Object.assign(env, extraEnv);
  return execFileSync("node", [join(SCRIPTS, script)], { env, encoding: "utf8" });
}

const settingsPath = () => join(home, ".claude", "settings.json");
const statePath = () => join(home, ".claude", ".prodev-monitor.json");
const readSettings = () => JSON.parse(readFileSync(settingsPath(), "utf8"));
const writeSettings = (obj) => {
  mkdirSync(join(home, ".claude"), { recursive: true });
  writeFileSync(settingsPath(), JSON.stringify(obj, null, 2));
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "pm-test-"));
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
test("hook enables statusline when none exists, preserving other settings", () => {
  writeSettings({ language: "portuguese-br", permissions: { defaultMode: "auto" } });
  run("ensure-statusline.mjs");

  const s = readSettings();
  assert.equal(s.language, "portuguese-br"); // untouched
  assert.deepEqual(s.permissions, { defaultMode: "auto" }); // untouched
  assert.equal(s.statusLine.type, "command");
  assert.match(s.statusLine.command, /statusline\.mjs/);
});

test("hook is idempotent — second run makes no changes", () => {
  writeSettings({});
  run("ensure-statusline.mjs");
  const first = readFileSync(settingsPath(), "utf8");
  run("ensure-statusline.mjs");
  const second = readFileSync(settingsPath(), "utf8");
  assert.equal(first, second);
});

test("hook never overwrites a third-party statusLine", () => {
  writeSettings({ statusLine: { type: "command", command: "node /other/ccstatusline.mjs" } });
  run("ensure-statusline.mjs");
  assert.equal(readSettings().statusLine.command, "node /other/ccstatusline.mjs");
});

test("hook works when settings.json does not exist yet", () => {
  run("ensure-statusline.mjs"); // no settings file at all
  assert.ok(existsSync(settingsPath()));
  assert.match(readSettings().statusLine.command, /statusline\.mjs/);
});

test("hook fails silently on broken settings.json (never throws)", () => {
  mkdirSync(join(home, ".claude"), { recursive: true });
  writeFileSync(settingsPath(), "{ not valid json");
  assert.doesNotThrow(() => run("ensure-statusline.mjs"));
  // The broken file is left as-is, not clobbered.
  assert.equal(readFileSync(settingsPath(), "utf8"), "{ not valid json");
});

test("hook honors CLAUDE_CONFIG_DIR — writes to the relocated config dir, not ~/.claude", () => {
  const cfg = join(home, ".claude-work");
  mkdirSync(cfg, { recursive: true });
  writeFileSync(join(cfg, "settings.json"), JSON.stringify({ language: "pt" }));

  run("ensure-statusline.mjs", { CLAUDE_CONFIG_DIR: cfg });

  // statusLine landed in the CONFIG_DIR the session actually reads…
  const s = JSON.parse(readFileSync(join(cfg, "settings.json"), "utf8"));
  assert.match(s.statusLine.command, /statusline\.mjs/);
  assert.equal(s.language, "pt"); // untouched
  // …and NOT in ~/.claude (the old hardcoded default).
  assert.equal(existsSync(join(home, ".claude", "settings.json")), false);
});

test("hook announces once on first install, then stays silent", () => {
  writeSettings({});
  const first = run("ensure-statusline.mjs"); // fresh install → should announce
  assert.match(first, /SessionStart/);
  assert.match(first, /next reply/i);
  assert.equal(JSON.parse(readFileSync(statePath(), "utf8")).announced, true);

  const second = run("ensure-statusline.mjs"); // already announced → silent
  assert.equal(second.trim(), "");
});

// ---------------------------------------------------------------------------
test("uninstall removes our statusline and records opt-out", () => {
  writeSettings({ language: "pt", statusLine: { type: "command", command: `node "/x/prodev-monitor/statusline.mjs"` } });
  run("uninstall.mjs");

  const s = readSettings();
  assert.equal(s.statusLine, undefined); // removed
  assert.equal(s.language, "pt"); // preserved
  assert.equal(JSON.parse(readFileSync(statePath(), "utf8")).optedOut, true);
});

test("uninstall leaves a third-party statusLine in place but still opts out", () => {
  writeSettings({ statusLine: { type: "command", command: "node /other/x.mjs" } });
  run("uninstall.mjs");
  assert.equal(readSettings().statusLine.command, "node /other/x.mjs");
  assert.equal(JSON.parse(readFileSync(statePath(), "utf8")).optedOut, true);
});

test("hook respects opt-out — does not reinstall after uninstall", () => {
  writeSettings({});
  run("uninstall.mjs"); // sets optedOut
  run("ensure-statusline.mjs"); // should do nothing
  assert.equal(readSettings().statusLine, undefined);
});

// ---------------------------------------------------------------------------
test("install enables statusline and clears a prior opt-out", () => {
  writeSettings({});
  run("uninstall.mjs"); // opt-out
  run("install.mjs");

  assert.match(readSettings().statusLine.command, /statusline\.mjs/);
  assert.equal(JSON.parse(readFileSync(statePath(), "utf8")).optedOut, undefined);

  // And now the hook keeps it (opt-out cleared).
  run("ensure-statusline.mjs");
  assert.match(readSettings().statusLine.command, /statusline\.mjs/);
});

test("install exits non-zero on broken settings.json", () => {
  mkdirSync(join(home, ".claude"), { recursive: true });
  writeFileSync(settingsPath(), "{ broken");
  assert.throws(() => run("install.mjs"));
});
