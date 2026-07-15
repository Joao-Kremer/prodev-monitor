---
description: Remove the ProdevMonitor statusline and stop it auto-enabling
allowed-tools: Glob, Read, Edit, Write
---

Disable ProdevMonitor. Do this entirely with your own tools — **no bash, no
plugin scripts** — so it works even in auto-accept mode.

Steps:

1. Find the active Claude **config dir**. Use the **Glob** tool with the pattern
   `**/prodev-monitor/*/statusline.mjs` (searching from the user's home dir, or
   with `path` set to `<HOME>/.claude/plugins/cache` and `<HOME>/.claude-work/plugins/cache`).
   The config dir is the segment before `/plugins/` in the match — e.g.
   `/Users/x/.claude-work`. Call it `CONFIG_DIR`. The user may relocate Claude's
   config via `CLAUDE_CONFIG_DIR`, so never assume `~/.claude`. If nothing matches,
   fall back to `~/.claude`.
2. Read `CONFIG_DIR/settings.json` (treat as `{}` if absent; if it exists but is
   invalid JSON, STOP and help the user fix it).
3. Inspect the `statusLine` key. Only remove it if it belongs to ProdevMonitor —
   i.e. its `command` string points at a `prodev-monitor/.../statusline.mjs` path.
   If a **different** statusLine is set, leave it completely untouched and tell the
   user you left their statusLine alone. If there is no statusLine, nothing to remove.
4. Read `CONFIG_DIR/.prodev-monitor.json` (treat as `{}` if absent), set
   `"optedOut": true`, and save it. This is what stops the SessionStart hook from
   re-enabling the statusline.
5. Confirm to the user that the statusline was removed and auto-enable is off, and
   mention they can run `/prodev-monitor:install` to bring it back.
