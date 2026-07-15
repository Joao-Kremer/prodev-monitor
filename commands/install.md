---
description: Enable the ProdevMonitor statusline in your Claude Code settings
allowed-tools: Glob, Read, Edit, Write
---

ProdevMonitor auto-enables itself on session start via its SessionStart hook, so
most users never need this command. Run it to **force** the statusline on — e.g.
to re-enable it after `/prodev-monitor:uninstall`, or to switch from a different
statusLine.

Do this entirely with your own tools — **no bash, no plugin scripts** — so it
works in auto mode without any permission block. (`${CLAUDE_PLUGIN_ROOT}` does
not expand in slash commands, and shell variable expansion is blocked, so the
path must be discovered with Glob.)

Steps:

1. Find the installed statusline entry point with the **Glob** tool. Use the
   pattern `**/prodev-monitor/*/statusline.mjs` (searching from the user's home
   directory, or with `path` set to `<HOME>/.claude/plugins/cache`). This matches
   the plugin-cache copy like
   `~/.claude/plugins/cache/prodev/prodev-monitor/1.0.2/statusline.mjs`.
   - The `*/statusline.mjs` (single `*`) is deliberate — it must NOT match the
     internal `lib/statusline.mjs`; you want the top-level entry point.
   - If several versions match, pick the highest version number.
   - If nothing matches, tell the user the plugin isn't installed yet (run
     `/plugin install prodev-monitor@prodev` first) and stop.
   Call the resolved absolute path `PLUGIN_STATUSLINE`.
2. Derive the active Claude **config dir** from that path — it is the segment
   before `/plugins/`. E.g. for
   `/Users/x/.claude-work/plugins/cache/prodev/prodev-monitor/1.0.3/statusline.mjs`
   the config dir is `/Users/x/.claude-work`. Call it `CONFIG_DIR`. This matters:
   the user may run Claude with `CLAUDE_CONFIG_DIR` pointing at `~/.claude-work`
   (or anything), and the statusLine must go in the settings file that session
   actually reads — never assume `~/.claude`.
3. Read `CONFIG_DIR/settings.json`. If it does not exist, treat it as `{}`. If it
   exists but is not valid JSON, STOP and help the user fix it — never overwrite
   a broken-but-real config.
4. Non-destructively set the `statusLine` key (preserve every other key exactly):
   ```json
   "statusLine": {
     "type": "command",
     "command": "node \"PLUGIN_STATUSLINE\"",
     "padding": 1,
     "refreshInterval": 10
   }
   ```
   Replace `PLUGIN_STATUSLINE` with the real absolute path from step 1.
5. Read `CONFIG_DIR/.prodev-monitor.json` (treat as `{}` if absent) and, if it has
   `"optedOut": true`, remove that key and save — otherwise the SessionStart hook
   would keep the opt-out. Leave the file untouched if there was no opt-out.
6. Tell the user the statusline is enabled and will appear **below the prompt
   after your next reply** — the statusLine refreshes on each assistant message,
   so no restart is needed. If it doesn't show immediately, pressing `Shift+Tab`
   (toggle permission mode) forces a refresh.
