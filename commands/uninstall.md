---
description: Remove the ProdevMonitor statusline and stop it auto-enabling
---

Run the ProdevMonitor uninstaller. It removes ProdevMonitor's `statusLine` from
`~/.claude/settings.json` (leaving a third-party statusLine untouched) and
records an opt-out so the SessionStart hook won't re-enable it:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/uninstall.mjs"`

Confirm to the user that the statusline was removed and auto-enable is off, and
mention they can run `/prodev-monitor:install` to bring it back.
