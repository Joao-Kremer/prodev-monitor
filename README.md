# ProdevMonitor

> Elegant, minimal statusline for [Claude Code](https://claude.com/claude-code). The stuff that actually matters, always in view below your prompt.

```
⏻ Fable 5   ctx [██████▎   ] 63%   5h 7% ⟳4h30m   wk 63% ⟳2d4h   fable 8% ⟳2d4h
```

## What it shows

| Gauge | Meaning |
| --- | --- |
| **⏻ Model** | Active model with version (`Fable 5`, `Opus 4.8`, …) |
| **ctx** | Context window usage (tokens) — a smooth, sub-cell-precise bar; the "when do I compact?" signal |
| **5h** | Current 5-hour usage limit, with time until it renews (`⟳4h30m`) |
| **wk** | Weekly (7-day) usage limit across **all models**, with time until it renews (`⟳2d4h`) |
| **fable / opus / …** | Model-specific weekly limits — the same per-model counters `/usage` shows |

The context bar is color-coded so you feel the pressure before you hit the wall:

- 🟢 **green** up to 70%
- 🟡 **yellow** 70–85%
- 🔴 **red** above 85%

It renders with **sub-cell precision** — using partial block glyphs (`▏▎▍▌▋▊▉█`),
each of the 10 cells has 8 sub-levels, so the bar moves smoothly at roughly
every ~1.25% instead of jumping in fat 10% chunks. The exact number sits right
beside it. Works with both the 200k and the 1M context windows.

## Why it's clean

Almost everything comes straight from the JSON Claude Code pipes into the
statusline over stdin — `context_window.used_percentage`, `rate_limits.five_hour`,
`rate_limits.seven_day`, `model`. **No transcript parsing, no dependencies, no
build step.** Pure Node, sub-100ms execution, and it degrades gracefully on
older Claude Code versions and missing fields (values from the session JSON are
also sanitized before rendering, so nothing can inject escape sequences).

The one exception is the **per-model weekly counters** (`fable`, `opus`, …),
which stdin doesn't carry: a detached background fetcher
(`scripts/fetch-usage.mjs`) reads them from Anthropic's OAuth usage endpoint —
the same source `/usage` uses — and caches the result in
`~/.claude/.prodev-monitor.usage.json` (owner-only, usage percentages only;
the OAuth token never leaves the fetcher process). Rendering never waits on the
network: the line always draws from the cache, refreshed at most once a minute
(with a longer back-off after failures). Without credentials or offline, these
blocks simply hide.

## Install

```
/plugin marketplace add prodevcom/prodev-monitor
/plugin install prodev-monitor@prodev
```

That's it. A `SessionStart` hook adds a `statusLine` block to your
`~/.claude/settings.json` — non-destructively, and only if you don't already
have a statusLine of your own. The bar shows up **right after your next reply**
(the statusLine refreshes on each assistant message — no restart needed; if it
doesn't appear, `Shift+Tab` forces a refresh).

> **Why a hook and not the manifest?** Claude Code plugins can't register the
> main statusLine through their manifest (only `settings.json` can). The hook is
> the least-friction way to bridge that: install the plugin, the bar appears.

### Manual control

| Command | Effect |
| --- | --- |
| `/prodev-monitor:install` | Force-enable now, clear any opt-out |
| `/prodev-monitor:uninstall` | Remove the statusline and opt out of auto-enable |

Opting out is remembered (`~/.claude/.prodev-monitor.json`), so the hook won't
bring it back until you install again.

### Fully manual (no plugin)

Clone the repo and add this to `~/.claude/settings.json`, pointing `command` at
your local `statusline.mjs`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "node /absolute/path/to/prodev-monitor/statusline.mjs",
    "padding": 1,
    "refreshInterval": 10
  }
}
```

`refreshInterval` keeps the renewal countdown ticking even without new messages.

## Notes

- The **5h** and **wk** gauges only appear on **Pro/Max** sessions — Claude Code
  exposes `rate_limits` after the first reply. Elsewhere they hide silently and
  only `ctx` shows.
- On older Claude Code builds without `context_window` in stdin, the gauge falls
  back to the coarse `exceeds_200k_tokens` flag.
- Colors use 24-bit truecolor ANSI. Modern terminals (iTerm2, Warp, VS Code)
  render them natively.

## Customize

Rendering lives in [`lib/statusline.mjs`](./lib/statusline.mjs):

| Want to change… | Look at |
| --- | --- |
| Colors / palette | the `C` object and `TRACK_RGB` |
| Bar width | the `width` param in `bar()` |
| Color thresholds | `levelColor()` |
| Which blocks show | `build()` |

## Development

```
npm test              # run the full suite (Node's built-in test runner)
npm run test:coverage # with coverage
```

- **`lib/statusline.mjs`** — pure, side-effect-free rendering functions
- **`lib/usage.mjs`** — pure parsing/staleness helpers for the usage cache
- **`statusline.mjs`** — thin stdin→stdout entry point
- **`scripts/`** — installer, uninstaller, the auto-enable hook (shared logic
  in `scripts/config.mjs`), and the background usage fetcher
- **`test/`** — unit tests for rendering + integration tests that exercise the
  install/uninstall/hook flow against an isolated temp `HOME`

No dependencies. Requires **Node.js 18+**. CI runs the suite on Node 18/20/22.

## Requirements

- Claude Code (any recent version)
- Node.js 18+ on your `PATH`

## License

MIT © [Marcelo Mussi](https://github.com/prodevcom)
