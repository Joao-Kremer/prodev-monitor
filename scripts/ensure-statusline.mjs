#!/usr/bin/env node
/**
 * ProdevMonitor SessionStart hook — auto-enables the statusline on first run.
 *
 * Rules (deliberately conservative — it must never surprise the user):
 *   • If the user opted out (ran /prodev-monitor:uninstall), do nothing.
 *   • If a statusLine already exists and it's ours, refresh the path if the
 *     plugin moved; otherwise leave it alone.
 *   • If a statusLine exists that is NOT ours, never touch it.
 *   • Only when there is no statusLine at all do we install ours.
 *
 * Always exits 0 and stays silent so it can't disrupt a session.
 */
import {
  STATUSLINE_PATH,
  statusLineConfig,
  isOurs,
  loadSettings,
  saveSettings,
  loadState,
} from "./config.mjs";

try {
  const state = loadState();
  if (state.optedOut) process.exit(0); // user removed it — respect that

  const settings = loadSettings();
  const desired = statusLineConfig();

  if (settings.statusLine) {
    if (isOurs(settings.statusLine)) {
      // Keep the command path fresh if the plugin was reinstalled elsewhere.
      if (settings.statusLine.command !== desired.command) {
        settings.statusLine = desired;
        saveSettings(settings);
      }
    }
    // A statusLine that isn't ours stays untouched.
    process.exit(0);
  }

  // No statusLine configured → enable ProdevMonitor.
  settings.statusLine = desired;
  saveSettings(settings);
} catch {
  // Broken settings.json or any I/O issue: fail silently, never block a session.
}

process.exit(0);
