---
description: Remove the ProdevMonitor statusline from your Claude Code settings
---

Run the ProdevMonitor uninstaller, which removes the `statusLine` key from
`~/.claude/settings.json` while leaving every other setting intact:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/uninstall.mjs"`

Confirm to the user that the statusline was removed.
