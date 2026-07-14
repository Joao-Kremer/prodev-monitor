---
description: Enable the ProdevMonitor statusline in your Claude Code settings
---

ProdevMonitor auto-enables itself on session start, but this command forces it
on explicitly (and clears any previous opt-out). It merges a `statusLine` block
into `~/.claude/settings.json` non-destructively, pointing at this plugin's
script:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/install.mjs"`

After it runs, tell the user the statusline is active and will show up below the
prompt on the next message (or after restarting the session). If the command
printed an error about invalid JSON, help the user fix their settings.json.
