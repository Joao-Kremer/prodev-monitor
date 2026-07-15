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
 * On the very first install we print a one-time SessionStart notice so the user
 * knows how to see it — the statusLine re-renders after the next assistant reply,
 * so no restart is needed. Every other path stays silent, and any failure is
 * swallowed so a session is never disrupted.
 */
import {
  STATUSLINE_PATH,
  statusLineConfig,
  isOurs,
  loadSettings,
  saveSettings,
  loadState,
  saveState,
} from "./config.mjs";

/** Emit a one-time SessionStart context notice (valid hook JSON on stdout). */
function announceOnce() {
  const state = loadState();
  if (state.announced) return;
  state.announced = true;
  saveState(state);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "SessionStart",
        additionalContext:
          "ProdevMonitor just enabled its statusline in ~/.claude/settings.json. " +
          "Let the user know (briefly): it appears below the prompt after your next " +
          "reply — the statusLine refreshes on each assistant message, so NO restart " +
          "is needed. If it doesn't show, pressing Shift+Tab (toggle permission mode) " +
          "forces a refresh. Run /prodev-monitor:uninstall to remove it.",
      },
    })
  );
}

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

  // No statusLine configured → enable ProdevMonitor and announce it once.
  settings.statusLine = desired;
  saveSettings(settings);
  announceOnce();
} catch {
  // Broken settings.json or any I/O issue: fail silently, never block a session.
}

process.exit(0);
