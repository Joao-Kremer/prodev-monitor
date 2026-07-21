/**
 * ProdevMonitor — statusline rendering core.
 *
 * Pure, side-effect-free functions that turn Claude Code's session JSON into a
 * single ANSI-colored line. Kept separate from the CLI entry point so every
 * piece is unit-testable in isolation.
 *
 * Renders a compact monitor:
 *
 *   ⏻ Fable 5   ctx [██████▎   ] 63%   5h 7% ⟳4h30m   wk 63% ⟳2d4h   fable 8% ⟳2d4h
 *
 *   • ctx   — context window usage (tokens): a smooth, sub-cell-precise bar
 *   • 5h    — current 5-hour usage limit, with time until it renews
 *   • wk    — weekly (7-day) usage limit across all models
 *   • fable — model-specific weekly limits (Fable, Opus, …), from the cached
 *             usage API response (see lib/usage.mjs); one block per model
 *
 * Every field is optional: missing data degrades silently instead of throwing
 * (the 5h/wk blocks are Pro/Max only). No dependencies.
 */

// ---------------------------------------------------------------------------
// ANSI (truecolor). Dark, subtle, gold accents.
// ---------------------------------------------------------------------------
const ESC = "\x1b[";
export const RESET = `${ESC}0m`;

const fg = (r, g, b) => `${ESC}38;2;${r};${g};${b}m`;
const bg = (r, g, b) => `${ESC}48;2;${r};${g};${b}m`;

const TRACK_RGB = [70, 70, 78];

export const C = {
  gold: fg(212, 175, 55), // #D4AF37 — primary accent
  goldSoft: fg(168, 140, 66), // labels
  gray: fg(120, 120, 128), // reset times / separators
  track: fg(...TRACK_RGB), // bar brackets
  white: fg(226, 226, 232),
  green: fg(120, 200, 116),
  yellow: fg(224, 190, 90),
  red: fg(226, 104, 96),
};

const TRACK_BG = bg(...TRACK_RGB); // solid bar background

export const paint = (s, color) => `${color}${s}${RESET}`;

// ---------------------------------------------------------------------------
// Input safety
// ---------------------------------------------------------------------------

// C0 control chars (0x00-0x1f, includes ESC) plus DEL (0x7f). Built from a
// string so no raw control character ever appears in this source file.
const CONTROL_CHARS = new RegExp("[\\u0000-\\u001f\\u007f]", "g");

/**
 * Strip control characters (including ANSI escapes) from a string that came
 * from external JSON, so a crafted value can't inject escape sequences into
 * the rendered line. Non-strings collapse to "".
 */
export function sanitize(value) {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "");
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/** "claude-opus-4-8" + "Opus" -> "Opus 4.8". Falls back to "Claude". */
export function modelName(model) {
  if (!model || typeof model !== "object") return "Claude";
  const display = sanitize(model.display_name) || "Claude";
  const m = sanitize(model.id).match(/-(\d+)-(\d+)/);
  const version = m ? `${m[1]}.${m[2]}` : "";
  return version && !/\d/.test(display) ? `${display} ${version}` : display;
}

/** Seconds -> "2d4h" / "4h30m" / "12m" / "45s". */
export function fmtShort(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/**
 * Time until a unix-epoch (seconds) timestamp, as a short string.
 * Returns null for falsy/invalid input, "now" once the moment has passed.
 * `nowSeconds` is injectable to keep this deterministic under test.
 */
export function until(epochSeconds, nowSeconds = Math.floor(Date.now() / 1000)) {
  const target = Number(epochSeconds);
  if (!target || !Number.isFinite(target)) return null;
  const diff = target - nowSeconds;
  return diff <= 0 ? "now" : fmtShort(diff);
}

/** Color by fill: green < 70 ≤ yellow < 85 ≤ red. */
export function levelColor(pct) {
  if (pct >= 85) return C.red;
  if (pct >= 70) return C.yellow;
  return C.green;
}

// ---------------------------------------------------------------------------
// Bar
// ---------------------------------------------------------------------------

// Partial block glyphs: 1/8 .. 8/8 of a cell, for sub-cell smoothness.
const EIGHTHS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉", "█"];

/**
 * Bracketed gauge with sub-cell precision, e.g. [██████▎   ].
 * The whole interior sits on one solid track background, with the filled
 * portion painted over it — so it reads as exactly two tones (fill + track).
 */
export function bar(pct, width = 10) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const color = levelColor(clamped);
  // Resolve to eighths of a cell -> width*8 discrete levels of fill.
  const eighths = Math.round((clamped / 100) * width * 8);
  const full = Math.floor(eighths / 8);
  const rem = eighths % 8;

  let inner = "█".repeat(full);
  let cells = full;
  if (rem > 0 && full < width) {
    inner += EIGHTHS[rem]; // partial cell fills its left side; track shows through the rest
    cells += 1;
  }
  inner += " ".repeat(width - cells); // empty cells: spaces reveal the track bg

  const body = `${color}${TRACK_BG}${inner}${RESET}`;
  return `${paint("[", C.track)}${body}${paint("]", C.track)}`;
}

/** Context block with the bar: "ctx [██████▎   ] 63%". */
export function ctxGauge(pct) {
  const p = Math.round(pct);
  return [paint("ctx", C.goldSoft), bar(p), paint(`${p}%`, levelColor(p))].join(" ");
}

/** Usage limit as plain text — no bar: "5h 7% ⟳4h30m". */
export function limitText(label, pct, resetIn) {
  const p = Math.round(pct);
  const parts = [paint(label, C.goldSoft), paint(`${p}%`, levelColor(p))];
  if (resetIn) parts.push(paint(`⟳${resetIn}`, C.gray));
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Context usage: prefer the pre-computed field, fall back gracefully.
// ---------------------------------------------------------------------------

/** Context window usage as a percentage (0-100), or null if unknown. */
export function contextPercent(data) {
  const cw = data.context_window;
  if (cw && typeof cw === "object") {
    if (typeof cw.used_percentage === "number") return cw.used_percentage;
    const cu = cw.current_usage;
    if (cu && typeof cu === "object") {
      const used =
        (cu.input_tokens || 0) +
        (cu.cache_creation_input_tokens || 0) +
        (cu.cache_read_input_tokens || 0);
      const size = cw.context_window_size || 200000;
      return (used / size) * 100;
    }
  }
  return data.exceeds_200k_tokens ? 100 : null;
}

// ---------------------------------------------------------------------------
// Build the line
// ---------------------------------------------------------------------------

/**
 * Render the full statusline from Claude Code's session `data` object.
 * `nowSeconds` is injectable for deterministic renewal countdowns under test.
 * `usageWindows` carries model-specific weekly limits ({label, pct, resetsAt})
 * sourced from the cached OAuth usage response — stdin doesn't include them.
 */
export function build(data, nowSeconds, usageWindows) {
  const safe = data && typeof data === "object" ? data : {};
  const sep = paint("   ", C.gray);
  const parts = [];

  // Model
  parts.push(`${paint("⏻", C.gold)} ${paint(modelName(safe.model), C.white)}`);

  // Context gauge (tokens) — the one bar, the protagonist
  const ctx = contextPercent(safe);
  if (ctx !== null) parts.push(ctxGauge(ctx));

  // Usage limits (Pro/Max only; exposed after the 1st reply) — text, no bar
  const rl = safe.rate_limits && typeof safe.rate_limits === "object" ? safe.rate_limits : {};
  if (rl.five_hour && typeof rl.five_hour.used_percentage === "number") {
    parts.push(limitText("5h", rl.five_hour.used_percentage, until(rl.five_hour.resets_at, nowSeconds)));
  }
  if (rl.seven_day && typeof rl.seven_day.used_percentage === "number") {
    parts.push(limitText("wk", rl.seven_day.used_percentage, until(rl.seven_day.resets_at, nowSeconds)));
  }

  // Model-specific weekly windows (Fable, Opus, …) from the cached usage API
  if (Array.isArray(usageWindows)) {
    for (const w of usageWindows) {
      if (!w || typeof w !== "object" || typeof w.pct !== "number") continue;
      const label = sanitize(w.label);
      if (!label) continue;
      parts.push(limitText(label, w.pct, until(w.resetsAt, nowSeconds)));
    }
  }

  return parts.join(sep);
}
