#!/usr/bin/env node
/**
 * ProdevMonitor uninstaller — disables the statusline and opts out of
 * auto-enable, so the SessionStart hook won't bring it back.
 *
 * Only removes the statusLine if it's ours; a third-party statusLine is left
 * untouched. Every other setting is preserved.
 */
import {
  isOurs,
  loadSettings,
  saveSettings,
  loadState,
  saveState,
} from "./config.mjs";

let settings;
try {
  settings = loadSettings();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}

if (isOurs(settings.statusLine)) {
  delete settings.statusLine;
  saveSettings(settings);
  console.log("✓ ProdevMonitor statusline removed from settings.json.");
} else if (settings.statusLine) {
  console.log("• A non-ProdevMonitor statusLine is set — leaving it untouched.");
} else {
  console.log("• No statusLine configured — nothing to remove.");
}

// Remember the opt-out so the auto-enable hook won't reinstall it.
const state = loadState();
state.optedOut = true;
saveState(state);
console.log("  Auto-enable disabled. Run /prodev-monitor:install to bring it back.");
