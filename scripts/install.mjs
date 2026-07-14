#!/usr/bin/env node
/**
 * ProdevMonitor installer.
 *
 * Enables the statusline by merging a `statusLine` block into the user's
 * ~/.claude/settings.json — non-destructively (every other key is kept).
 *
 * It resolves the path to statusline.mjs relative to itself, so it works no
 * matter where the plugin was installed (marketplace dir, cloned repo, etc.).
 * Idempotent: re-running just refreshes the command path.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const statuslinePath = resolve(here, "..", "statusline.mjs");

const settingsDir = join(homedir(), ".claude");
const settingsPath = join(settingsDir, "settings.json");

function loadSettings() {
  if (!existsSync(settingsPath)) return {};
  try {
    return JSON.parse(readFileSync(settingsPath, "utf8"));
  } catch (e) {
    console.error(
      `✗ ~/.claude/settings.json exists but is not valid JSON. Fix it and retry.\n  ${e.message}`,
    );
    process.exit(1);
  }
}

const settings = loadSettings();

settings.statusLine = {
  type: "command",
  command: `node ${statuslinePath}`,
  padding: 1,
  refreshInterval: 10,
};

if (!existsSync(settingsDir)) mkdirSync(settingsDir, { recursive: true });
writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");

console.log("✓ ProdevMonitor statusline enabled.");
console.log(`  script:   ${statuslinePath}`);
console.log(`  settings: ${settingsPath}`);
console.log("  Send a message (or restart the session) to see it below the prompt.");
