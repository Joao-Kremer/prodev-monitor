#!/usr/bin/env node
/**
 * ProdevMonitor — Claude Code statusline
 *
 * Renders a clean, single-line monitor below the Claude Code prompt:
 *
 *   ⏻ Opus 4.8   ████████░░  82%   ⟳ 3h12m   ·  12m active
 *
 * Data comes from the JSON that Claude Code pipes into the statusLine
 * command via stdin. Everything is defensive: missing fields degrade
 * gracefully instead of throwing, so it works across Claude Code versions.
 *
 * No dependencies, no build step — pure Node for sub-100ms execution.
 */

// ---------------------------------------------------------------------------
// ANSI helpers (truecolor). Dark, subtle, gold accents — Marcelo's palette.
// ---------------------------------------------------------------------------
const ESC = "\x1b[";
const RESET = `${ESC}0m`;
const BOLD = `${ESC}1m`;
const DIM = `${ESC}2m`;

const rgb = (r, g, b) => `${ESC}38;2;${r};${g};${b}m`;

const C = {
  gold: rgb(212, 175, 55), // #D4AF37 — accent
  goldSoft: rgb(180, 148, 58),
  gray: rgb(120, 120, 128), // labels / separators
  grayDim: rgb(78, 78, 86), // empty bar track
  white: rgb(224, 224, 230),
  green: rgb(126, 200, 120),
  yellow: rgb(224, 190, 90),
  red: rgb(224, 108, 100),
};

const paint = (s, color) => `${color}${s}${RESET}`;

// ---------------------------------------------------------------------------
// Read stdin (the session JSON)
// ---------------------------------------------------------------------------
function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    // Fallback: if nothing arrives quickly, resolve empty.
    setTimeout(() => resolve(data), 250);
  });
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

/** Pretty model name: "claude-opus-4-8" + "Opus" -> "Opus 4.8". */
function modelName(model) {
  if (!model) return "Claude";
  const display = model.display_name || "Claude";
  const id = model.id || "";
  // Extract a version like "4-8" -> "4.8" from the id.
  const m = id.match(/-(\d+)-(\d+)/);
  const version = m ? `${m[1]}.${m[2]}` : "";
  // Avoid duplicating a version already present in display_name.
  if (version && !/\d/.test(display)) return `${display} ${version}`;
  return display;
}

/** Compact duration from milliseconds: 3720000 -> "1h2m", 45000 -> "45s". */
function fmtDuration(ms) {
  if (!ms || ms < 0) return null;
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h${m.toString().padStart(1, "0")}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/** Seconds-until from a unix-epoch (seconds) timestamp -> "3h12m". */
function fmtUntil(epochSeconds) {
  if (!epochSeconds) return null;
  const nowS = Math.floor(Date.now() / 1000);
  const diff = epochSeconds - nowS;
  if (diff <= 0) return "now";
  return fmtDuration(diff * 1000);
}

/** Pick a color for the context bar based on how full it is. */
function usageColor(pct) {
  if (pct >= 85) return C.red;
  if (pct >= 70) return C.yellow;
  return C.green;
}

/** Render a gauge like ████████░░ with color driven by fill level. */
function bar(pct, width = 10) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.round((clamped / 100) * width);
  const empty = width - filled;
  const color = usageColor(clamped);
  const fill = paint("█".repeat(filled), color);
  const track = paint("░".repeat(empty), C.grayDim);
  return `${fill}${track}`;
}

// ---------------------------------------------------------------------------
// Context usage: prefer the pre-computed field, fall back gracefully.
// ---------------------------------------------------------------------------
function contextPercent(data) {
  const cw = data.context_window;
  if (cw) {
    if (typeof cw.used_percentage === "number") {
      return Math.round(cw.used_percentage);
    }
    const cu = cw.current_usage;
    const size = cw.context_window_size || 200000;
    if (cu) {
      const used =
        (cu.input_tokens || 0) +
        (cu.cache_creation_input_tokens || 0) +
        (cu.cache_read_input_tokens || 0);
      return Math.round((used / size) * 100);
    }
  }
  // Legacy fallback: only the coarse 200k flag is available.
  if (data.exceeds_200k_tokens) return 100;
  return null;
}

// ---------------------------------------------------------------------------
// Build the line
// ---------------------------------------------------------------------------
function build(data) {
  const sep = paint("  ·  ", C.gray);
  const parts = [];

  // Model
  const name = modelName(data.model);
  parts.push(`${paint("⏻", C.gold)} ${paint(name, C.white)}`);

  // Context gauge
  const pct = contextPercent(data);
  if (pct !== null) {
    const gauge = bar(pct);
    const label = paint(`${pct}%`, usageColor(pct));
    parts.push(`${gauge} ${label}`);
  }

  // Rate-limit renewal (Pro/Max sessions expose this after the 1st reply)
  const rl = data.rate_limits && data.rate_limits.five_hour;
  const until = rl && fmtUntil(rl.resets_at);
  if (until) {
    parts.push(`${paint("⟳", C.goldSoft)} ${paint(until, C.gray)}`);
  }

  // Active session time (subtle, at the tail)
  const active = data.cost && fmtDuration(data.cost.total_duration_ms);
  if (active) {
    parts.push(paint(`${active} active`, C.gray));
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
    // Malformed input — render a minimal, non-crashing line.
  }
  try {
    process.stdout.write(build(data));
  } catch {
    process.stdout.write(paint("ProdevMonitor", C.gold));
  }
})();
