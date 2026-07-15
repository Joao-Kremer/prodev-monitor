# Changelog

All notable changes to ProdevMonitor are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/), and the project adheres to
[Semantic Versioning](https://semver.org/).

## [1.0.4] - 2026-07-15

### Fixed

- **Plugin failed to load with "Duplicate hooks file detected".** The manifest
  declared `"hooks": "./hooks/hooks.json"`, but Claude Code already auto-loads the
  standard `hooks/hooks.json` — so it loaded twice and the plugin errored on load
  (`/reload-plugins` reported "1 error during load"). Removed the redundant
  manifest entry; `manifest.hooks` should only reference *additional* hook files.
  Added a manifest regression test to prevent this recurring.

## [1.0.3] - 2026-07-15

### Fixed

- **Statusline never appeared when Claude Code ran with a relocated config dir.**
  `config.mjs` hardcoded `~/.claude`, so on any session started with
  `CLAUDE_CONFIG_DIR` pointing elsewhere (e.g. `~/.claude-work`) the SessionStart
  hook wrote the `statusLine` into a directory that session never reads — the bar
  silently never showed up. The hook (and the `/install` + `/uninstall` commands)
  now resolve the config dir from `CLAUDE_CONFIG_DIR`, falling back to `~/.claude`
  only when it's unset. The plugin now works independently in every config dir,
  and can be installed in more than one.

## [1.0.2] - 2026-07-15

### Fixed

- **`/install` was still blocked in auto mode.** The 1.0.1 rewrite discovered the
  plugin path with `` !`echo "$CLAUDE_PLUGIN_ROOT"` ``, but Claude Code blocks any
  shell variable expansion (`simple_expansion`) inside a slash command's bash
  block, and `${CLAUDE_PLUGIN_ROOT}` does not expand in command markdown at all.
  The command now discovers `statusline.mjs` with the **Glob** tool — no bash, no
  variable expansion, no plugin-code execution — and edits `settings.json`
  directly, so it works in auto mode with no permission prompt.

### Changed

- Added a `description` to the marketplace manifest (resolves a validation
  warning and helps users understand the marketplace at a glance).

## [1.0.1] - 2026-07-15

### Fixed

- **`/install` and `/uninstall` failed in auto-accept mode.** The commands ran
  the plugin's `node` scripts inline (`` !`node scripts/install.mjs` ``), which
  the auto-mode permission classifier blocks as untrusted third-party code — so
  every user in auto mode hit an error. The commands now merge/remove the
  `statusLine` block by editing `~/.claude/settings.json` directly, with no
  plugin-code execution, so they work in auto mode without a security prompt.
- **Statusline appeared to "not install".** After the `SessionStart` hook writes
  the `statusLine`, it renders on the next assistant reply — no restart needed —
  but nothing told the user that. The hook now emits a one-time notice on first
  install explaining the bar shows up after the next message (or `Shift+Tab`).

## [1.0.0] - 2026-07-14

### Added

- Compact single-line Claude Code statusline with three color-coded gauges:
  - **ctx** — context window usage with sub-cell precision (partial block
    glyphs give ~1.25% resolution) plus the exact percentage.
  - **5h** — current 5-hour usage limit and time until it renews.
  - **wk** — weekly (7-day) usage limit and time until it renews.
- Model name with version derived from the model id (`Opus 4.8`, `Sonnet 5`).
- Color thresholds: green &lt; 70% ≤ yellow &lt; 85% ≤ red.
- Auto-enable on `SessionStart` via a hook that writes a `statusLine` block to
  `~/.claude/settings.json` — non-destructive, never overwrites a third-party
  statusLine, and respects a persisted opt-out.
- `/prodev-monitor:install` and `/prodev-monitor:uninstall` slash commands for
  manual control.
- Marketplace + plugin manifests for one-line installation.
- Input sanitization: values from the session JSON are stripped of control
  characters before rendering, preventing escape-sequence injection.
- Full test suite (rendering unit tests + install/uninstall/hook integration
  tests) on Node's built-in runner. CI on Node 18/20/22.

[1.0.4]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.4
[1.0.3]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.3
[1.0.2]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.2
[1.0.1]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.1
[1.0.0]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.0
