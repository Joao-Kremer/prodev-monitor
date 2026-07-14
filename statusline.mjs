#!/usr/bin/env node
/**
 * ProdevMonitor — Claude Code statusline
 *
 * A compact, single-line monitor rendered below the Claude Code prompt:
 *
 *   ⏻ Opus 4.8   ctx ▰▰▰▱▱ 63%   5h ▰▱▱▱▱ 7% ⟳4h30m   wk ▰▰▰▱▱ 63% ⟳2d4h
 *
 * Three gauges, all color-coded by fill level:
 *   • ctx — context window usage (tokens), the "when do I compact?" signal
 *   • 5h  — current 5-hour usage limit, with time until it renews
 *   • wk  — weekly (7-day) usage limit, with time until it renews
 *
 * Everything comes from the JSON Claude Code pipes in over stdin. Missing
 * fields degrade silently (the 5h/wk blocks are Pro/Max only), so it never
 * throws. No dependencies, no build step — pure Node for <100ms execution.
 */

// ---------------------------------------------------------------------------
// ANSI (truecolor). Dark, subtle, gold accents — Marcelo's palette.
// ---------------------------------------------------------------------------
const ESC = "\x1b[";
const RESET = `${ESC}0m`;

const rgb = (r, g, b) => `${ESC}38;2;${r};${g};${b}m`;

const C = {
  gold: rgb(212, 175, 55), // #D4AF37 — primary accent
  goldSoft: rgb(168, 140, 66), // labels
  gray: rgb(120, 120, 128), // reset times / separators
  track: rgb(70, 70, 78), // empty bar cells
  white: rgb(226, 226, 232),
  green: rgb(120, 200, 116),
  yellow: rgb(224, 190, 90),
  red: rgb(226, 104, 96),
};

const paint = (s, color) => `${color}${s}${RESET}`;

// ---------------------------------------------------------------------------
// stdin (session JSON)
// ---------------------------------------------------------------------------
function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => resolve(data));
    setTimeout(() => resolve(data), 250);
  });
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/** "claude-opus-4-8" + "Opus" -> "Opus 4.8". */
function modelName(model) {
  if (!model) return "Claude";
  const display = model.display_name || "Claude";
  const m = (model.id || "").match(/-(\d+)-(\d+)/);
  const version = m ? `${m[1]}.${m[2]}` : "";
  return version && !/\d/.test(display) ? `${display} ${version}` : display;
}

/** Seconds -> "2d4h" / "4h30m" / "12m" / "45s". */
function fmtShort(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/** Time until a unix-epoch (seconds) timestamp. */
function until(epochSeconds) {
  if (!epochSeconds) return null;
  const diff = epochSeconds - Math.floor(Date.now() / 1000);
  return diff <= 0 ? "now" : fmtShort(diff);
}

/** Color by fill: green < 70 ≤ yellow < 85 ≤ red. */
function levelColor(pct) {
  if (pct >= 85) return C.red;
  if (pct >= 70) return C.yellow;
  return C.green;
}

/** Mini gauge: ▰▰▰▱▱ (5 cells), colored by fill level. */
function bar(pct, width = 5) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.round((clamped / 100) * width);
  const fill = paint("▰".repeat(filled), levelColor(clamped));
  const track = paint("▱".repeat(width - filled), C.track);
  return `${fill}${track}`;
}

/** One labelled gauge, e.g. "5h ▰▱▱▱▱ 7% ⟳4h30m". */
function gauge(label, pct, resetIn) {
  const p = Math.round(pct);
  const parts = [
    paint(label, C.goldSoft),
    bar(p),
    paint(`${p}%`, levelColor(p)),
  ];
  if (resetIn) parts.push(paint(`⟳${resetIn}`, C.gray));
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Context usage: prefer pre-computed field, fall back gracefully.
// ---------------------------------------------------------------------------
function contextPercent(data) {
  const cw = data.context_window;
  if (cw) {
    if (typeof cw.used_percentage === "number") return cw.used_percentage;
    const cu = cw.current_usage;
    if (cu) {
      const used =
        (cu.input_tokens || 0) +
        (cu.cache_creation_input_tokens || 0) +
        (cu.cache_read_input_tokens || 0);
      return (used / (cw.context_window_size || 200000)) * 100;
    }
  }
  return data.exceeds_200k_tokens ? 100 : null;
}

// ---------------------------------------------------------------------------
// Build the line
// ---------------------------------------------------------------------------
function build(data) {
  const sep = paint("   ", C.gray);
  const parts = [];

  // Model
  parts.push(`${paint("⏻", C.gold)} ${paint(modelName(data.model), C.white)}`);

  // Context gauge (tokens)
  const ctx = contextPercent(data);
  if (ctx !== null) parts.push(gauge("ctx", ctx, null));

  // Usage limits (Pro/Max only; exposed after the 1st reply)
  const rl = data.rate_limits || {};
  if (rl.five_hour && typeof rl.five_hour.used_percentage === "number") {
    parts.push(gauge("5h", rl.five_hour.used_percentage, until(rl.five_hour.resets_at)));
  }
  if (rl.seven_day && typeof rl.seven_day.used_percentage === "number") {
    parts.push(gauge("wk", rl.seven_day.used_percentage, until(rl.seven_day.resets_at)));
  }

  return parts.join(sep);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  let data = {};
  try {
    const raw = await readStdin();
    if (raw && raw.trim()) data = JSON.parse(raw);
  } catch {
    /* malformed input — render a minimal line below */
  }
  try {
    process.stdout.write(build(data));
  } catch {
    process.stdout.write(paint("ProdevMonitor", C.gold));
  }
})();
