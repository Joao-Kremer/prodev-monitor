# Changelog

All notable changes to ProdevMonitor are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/), and the project adheres to
[Semantic Versioning](https://semver.org/).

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

[1.0.0]: https://github.com/prodevcom/prodev-monitor/releases/tag/v1.0.0
