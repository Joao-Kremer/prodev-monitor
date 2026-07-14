#!/usr/bin/env node
/**
 * ProdevMonitor uninstaller — removes the `statusLine` key from
 * ~/.claude/settings.json, leaving everything else untouched.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const settingsPath = join(homedir(), ".claude", "settings.json");

if (!existsSync(settingsPath)) {
  console.log("Nothing to do — ~/.claude/settings.json does not exist.");
  process.exit(0);
}

let settings;
try {
  settings = JSON.parse(readFileSync(settingsPath, "utf8"));
} catch (e) {
  console.error(`✗ ~/.claude/settings.json is not valid JSON: ${e.message}`);
  process.exit(1);
}

if (settings.statusLine) {
  delete settings.statusLine;
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  console.log("✓ ProdevMonitor statusline removed from settings.json.");
} else {
  console.log("No statusLine configured — nothing to remove.");
}
