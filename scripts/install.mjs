#!/usr/bin/env node
/**
 * ProdevMonitor installer — explicitly enables the statusline.
 *
 * Writes the statusLine block into ~/.claude/settings.json (non-destructively
 * for every other key) and clears any prior opt-out, so a later SessionStart
 * won't undo it. Idempotent: re-running just refreshes the command path.
 */
import {
  STATUSLINE_PATH,
  SETTINGS_PATH,
  statusLineConfig,
  loadSettings,
  saveSettings,
  loadState,
  saveState,
} from "./config.mjs";

let settings;
try {
  settings = loadSettings();
} catch (e) {
  console.error(`✗ ${e.message}\n  Fix the file and re-run.`);
  process.exit(1);
}

settings.statusLine = statusLineConfig();
saveSettings(settings);

// Clear opt-out so the auto-enable hook stays in sync.
const state = loadState();
if (state.optedOut) {
  delete state.optedOut;
  saveState(state);
}

console.log("✓ ProdevMonitor statusline enabled.");
console.log(`  script:   ${STATUSLINE_PATH}`);
console.log(`  settings: ${SETTINGS_PATH}`);
console.log("  Send a message (or restart the session) to see it below the prompt.");
