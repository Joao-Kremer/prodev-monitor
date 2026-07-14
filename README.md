# ProdevMonitor

> Elegant, minimal statusline for [Claude Code](https://claude.com/claude-code). The stuff that actually matters, always in view below your prompt.

```
⏻ Opus 4.8   ████████░░  82%   ·   ⟳ 3h12m   ·   12m active
```

## What it shows

| Element | Meaning |
| --- | --- |
| **⏻ Model** | Active model with version (`Opus 4.8`, `Sonnet 5`, …) |
| **▓ Context gauge** | How much of the context window is used, with a color that shifts as it fills |
| **⟳ Renewal** | Countdown until your 5-hour usage window resets (`renews in 3h12m`) |
| **⏱ Active** | Time elapsed in the current session |

The context bar is color-coded so you feel the pressure before you hit the wall:

- 🟢 **green** up to 70%
- 🟡 **yellow** 70–85%
- 🔴 **red** above 85%

It works with both the 200k and the 1M context windows.

## Why it's clean

Everything comes straight from the JSON Claude Code pipes into the statusline over stdin — `context_window.used_percentage`, `rate_limits.five_hour.resets_at`, `model`. **No transcript parsing, no dependencies, no build step.** Pure Node, sub-100ms execution, degrades gracefully on older Claude Code versions and missing fields.

## Install

### As a plugin (recommended)

```
/plugin marketplace add prodevcom/prodev-monitor
/plugin install prodev-monitor@prodev
/prodev-monitor:install
```

The last step enables the statusline by merging a `statusLine` block into your `~/.claude/settings.json` (non-destructively — every other setting is kept). Send a message or restart the session and it appears below the prompt.

To remove it later: `/prodev-monitor:uninstall`.

### Manual

Clone the repo and add this to `~/.claude/settings.json`, pointing `command` at your local `statusline.mjs`:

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

- The **⟳ renews** block only appears on **Pro/Max** sessions — Claude Code exposes `rate_limits` after the first reply. Elsewhere it hides silently instead of breaking.
- On older Claude Code builds without `context_window` in stdin, the gauge falls back to the coarse `exceeds_200k_tokens` flag.
- Colors use 24-bit truecolor ANSI. Modern terminals (iTerm2, Warp, VS Code) render them natively.

## Customize

It's all in [`statusline.mjs`](./statusline.mjs):

| Want to change… | Look at |
| --- | --- |
| Colors / palette | the `C` object at the top |
| Bar width | the `width` param in `bar()` |
| Color thresholds | `usageColor()` |
| Which blocks show | `build()` |

## Requirements

- Claude Code (any recent version)
- Node.js 18+ on your `PATH`

## License

MIT © [Marcelo Mussi](https://github.com/prodevcom)
