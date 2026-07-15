---
description: Remove the ProdevMonitor statusline and stop it auto-enabling
allowed-tools: Read, Edit, Write
---

Disable ProdevMonitor. Do this WITHOUT executing any plugin scripts — edit the
settings files directly with your own tools, so it works even in auto-accept
mode.

Steps:

1. Read `~/.claude/settings.json` (treat as `{}` if absent; if it exists but is
   invalid JSON, STOP and help the user fix it).
2. Inspect the `statusLine` key. Only remove it if it belongs to ProdevMonitor —
   i.e. its `command` string points at a `prodev-monitor/.../statusline.mjs` path
   (or `statusline.mjs` under this plugin). If a **different** statusLine is set,
   leave it completely untouched and tell the user you left their statusLine
   alone. If there is no statusLine, there is nothing to remove.
3. Read `~/.claude/.prodev-monitor.json` (treat as `{}` if absent), set
   `"optedOut": true`, and save it. This is what stops the SessionStart hook from
   re-enabling the statusline.
4. Confirm to the user that the statusline was removed and auto-enable is off, and
   mention they can run `/prodev-monitor:install` to bring it back.
