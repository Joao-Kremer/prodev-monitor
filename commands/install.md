---
description: Enable the ProdevMonitor statusline in your Claude Code settings
allowed-tools: Bash(echo:*), Read, Edit, Write
---

ProdevMonitor auto-enables itself on session start via its SessionStart hook, so
most users never need this command. Run it to **force** the statusline on — for
example to re-enable it after `/prodev-monitor:uninstall`, or if you already had
a different statusLine and want to switch.

Do this WITHOUT executing any plugin scripts — edit the settings file directly
with your own tools, so it works even in auto-accept mode.

Plugin location (resolve the absolute path):

!`echo "$CLAUDE_PLUGIN_ROOT"`

Steps:

1. Read `~/.claude/settings.json`. If it does not exist, treat it as `{}`. If it
   exists but is not valid JSON, STOP and help the user fix it — never overwrite
   a broken-but-real config.
2. Non-destructively set the `statusLine` key (preserve every other key exactly),
   using the plugin path from above:
   ```json
   "statusLine": {
     "type": "command",
     "command": "node \"<CLAUDE_PLUGIN_ROOT>/statusline.mjs\"",
     "padding": 1,
     "refreshInterval": 10
   }
   ```
   Replace `<CLAUDE_PLUGIN_ROOT>` with the real absolute path echoed above.
3. Read `~/.claude/.prodev-monitor.json` (treat as `{}` if absent) and, if it has
   `"optedOut": true`, remove that key and save — otherwise the SessionStart hook
   would keep the opt-out. Leave the file untouched if there was no opt-out.
4. Tell the user the statusline is enabled and will appear **below the prompt
   after your next reply** — the statusLine refreshes on each assistant message,
   so no restart is needed. If it doesn't show immediately, pressing `Shift+Tab`
   (toggle permission mode) forces a refresh.
