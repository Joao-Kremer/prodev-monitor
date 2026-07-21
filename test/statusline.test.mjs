import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sanitize,
  modelName,
  fmtShort,
  until,
  levelColor,
  bar,
  ctxGauge,
  limitText,
  contextPercent,
  build,
  C,
  RESET,
} from "../lib/statusline.mjs";

// Strip ANSI so we can assert on the visible text a user actually sees.
const ESC = String.fromCharCode(27);
const stripAnsi = (s) => s.replaceAll(new RegExp(`${ESC}\\[[0-9;]*m`, "g"), "");

// Count visible bar cells (everything between the brackets).
const barCells = (pct, width) => {
  const visible = stripAnsi(bar(pct, width));
  return visible.slice(1, -1); // drop "[" and "]"
};

// ---------------------------------------------------------------------------
test("sanitize strips control characters and ANSI escapes", () => {
  const BELL = String.fromCharCode(7);
  const DEL = String.fromCharCode(127);
  assert.equal(sanitize("plain"), "plain");
  assert.equal(sanitize(`${ESC}[31mred${ESC}[0m`), "[31mred[0m"); // ESC removed, text kept
  assert.equal(sanitize(`a${BELL}b${DEL}cd`), "abcd");
  assert.equal(sanitize(42), "");
  assert.equal(sanitize(null), "");
  assert.equal(sanitize(undefined), "");
});

// ---------------------------------------------------------------------------
test("modelName derives a friendly name with version", () => {
  assert.equal(modelName({ id: "claude-opus-4-8", display_name: "Opus" }), "Opus 4.8");
  assert.equal(modelName({ id: "claude-sonnet-5-0", display_name: "Sonnet" }), "Sonnet 5.0");
  // display already has a digit -> don't append a version
  assert.equal(modelName({ id: "claude-opus-4-8", display_name: "Opus 4.8" }), "Opus 4.8");
  // no id -> just the display name
  assert.equal(modelName({ display_name: "Haiku" }), "Haiku");
  // nothing -> safe default
  assert.equal(modelName(undefined), "Claude");
  assert.equal(modelName(null), "Claude");
  assert.equal(modelName({}), "Claude");
});

test("modelName sanitizes injected escape sequences", () => {
  const evil = { id: "x", display_name: `${ESC}[31mHACK` };
  assert.equal(modelName(evil).includes(ESC), false);
  assert.equal(modelName(evil), "[31mHACK");
});

// ---------------------------------------------------------------------------
test("fmtShort formats across units", () => {
  assert.equal(fmtShort(45), "45s");
  assert.equal(fmtShort(12 * 60), "12m");
  assert.equal(fmtShort(4 * 3600 + 30 * 60), "4h30m");
  assert.equal(fmtShort(3600 + 5 * 60), "1h05m"); // minutes zero-padded
  assert.equal(fmtShort(2 * 86400 + 4 * 3600), "2d4h");
  assert.equal(fmtShort(0), "0s");
  assert.equal(fmtShort(-100), "0s"); // never negative
  assert.equal(fmtShort("nonsense"), "0s");
});

// ---------------------------------------------------------------------------
test("until computes remaining time deterministically", () => {
  const now = 1_000_000;
  assert.equal(until(now + 4 * 3600 + 30 * 60, now), "4h30m");
  assert.equal(until(now + 2 * 86400 + 4 * 3600, now), "2d4h");
  assert.equal(until(now, now), "now"); // exactly at reset
  assert.equal(until(now - 10, now), "now"); // already passed
  assert.equal(until(0, now), null);
  assert.equal(until(undefined, now), null);
  assert.equal(until(NaN, now), null);
});

// ---------------------------------------------------------------------------
test("levelColor crosses thresholds at 70 and 85", () => {
  assert.equal(levelColor(0), C.green);
  assert.equal(levelColor(69.9), C.green);
  assert.equal(levelColor(70), C.yellow);
  assert.equal(levelColor(84.9), C.yellow);
  assert.equal(levelColor(85), C.red);
  assert.equal(levelColor(100), C.red);
});

// ---------------------------------------------------------------------------
test("bar always renders exactly `width` visible cells", () => {
  for (const pct of [0, 1, 5, 33, 50, 63, 66, 85, 99, 100]) {
    for (const width of [8, 10, 12]) {
      assert.equal(
        [...barCells(pct, width)].length,
        width,
        `pct=${pct} width=${width} should have ${width} cells`,
      );
    }
  }
});

test("bar shows a partial glyph for small non-zero usage (never blank)", () => {
  const cells = barCells(1, 10);
  assert.notEqual(cells[0], " ", "1% should show at least a sliver, not blank");
});

test("bar is empty at 0% and full at 100%", () => {
  assert.equal(barCells(0, 10), " ".repeat(10));
  assert.equal(barCells(100, 10), "█".repeat(10));
});

test("bar clamps out-of-range input", () => {
  assert.equal(barCells(-50, 10), " ".repeat(10));
  assert.equal(barCells(999, 10), "█".repeat(10));
  assert.equal(barCells("bad", 10), " ".repeat(10));
});

test("bar fill is monotonic in usage", () => {
  const fillCount = (pct) => [...barCells(pct, 10)].filter((c) => c !== " ").length;
  let prev = -1;
  for (let pct = 0; pct <= 100; pct += 1) {
    const n = fillCount(pct);
    assert.ok(n >= prev, `fill decreased at ${pct}%`);
    prev = n;
  }
});

// ---------------------------------------------------------------------------
test("ctxGauge rounds and labels", () => {
  const visible = stripAnsi(ctxGauge(62.6));
  assert.match(visible, /^ctx \[.{10}\] 63%$/);
});

test("limitText omits reset when absent", () => {
  assert.equal(stripAnsi(limitText("5h", 7, "4h30m")), "5h 7% ⟳4h30m");
  assert.equal(stripAnsi(limitText("wk", 63, null)), "wk 63%");
});

// ---------------------------------------------------------------------------
test("contextPercent prefers used_percentage", () => {
  assert.equal(contextPercent({ context_window: { used_percentage: 42 } }), 42);
});

test("contextPercent falls back to current_usage tokens", () => {
  const pct = contextPercent({
    context_window: {
      context_window_size: 200000,
      current_usage: {
        input_tokens: 10000,
        cache_creation_input_tokens: 5000,
        cache_read_input_tokens: 5000,
      },
    },
  });
  assert.equal(pct, 10); // 20000 / 200000
});

test("contextPercent falls back to the 200k flag, else null", () => {
  assert.equal(contextPercent({ exceeds_200k_tokens: true }), 100);
  assert.equal(contextPercent({}), null);
  assert.equal(contextPercent({ context_window: {} }), null);
});

// ---------------------------------------------------------------------------
test("build renders model + context + both limits", () => {
  const now = 1_000_000;
  const line = stripAnsi(
    build(
      {
        model: { id: "claude-opus-4-8", display_name: "Opus" },
        context_window: { used_percentage: 63, context_window_size: 1_000_000 },
        rate_limits: {
          five_hour: { used_percentage: 7, resets_at: now + 4 * 3600 + 30 * 60 },
          seven_day: { used_percentage: 63, resets_at: now + 2 * 86400 + 4 * 3600 },
        },
      },
      now,
    ),
  );
  assert.match(line, /⏻ Opus 4\.8/);
  assert.match(line, /ctx \[.{10}\] 63%/);
  assert.match(line, /5h 7% ⟳4h30m/);
  assert.match(line, /wk 63% ⟳2d4h/);
});

test("build appends model usage windows after the stdin limits", () => {
  const now = 1_000_000;
  const line = stripAnsi(
    build(
      {
        model: { id: "claude-fable-5", display_name: "Fable 5" },
        context_window: { used_percentage: 40, context_window_size: 1_000_000 },
        rate_limits: {
          five_hour: { used_percentage: 61, resets_at: now + 3600 },
          seven_day: { used_percentage: 25, resets_at: now + 2 * 86400 },
        },
      },
      now,
      [
        { label: "fable", pct: 3, resetsAt: now + 2 * 86400 },
        { label: "opus", pct: 12, resetsAt: null },
      ],
    ),
  );
  assert.match(line, /wk 25% ⟳2d0h {3}fable 3% ⟳2d0h {3}opus 12%$/);
});

test("build ignores an empty or invalid usage windows argument", () => {
  for (const windows of [undefined, null, [], "bad", [{ label: "x" }]]) {
    const line = stripAnsi(build({ model: { display_name: "Fable 5" } }, 0, windows));
    assert.equal(line, "⏻ Fable 5");
  }
});

test("build degrades to just model + ctx without rate limits", () => {
  const line = stripAnsi(
    build({
      model: { id: "claude-opus-4-8", display_name: "Opus" },
      context_window: { used_percentage: 34, context_window_size: 1_000_000 },
    }),
  );
  assert.match(line, /⏻ Opus 4\.8/);
  assert.match(line, /ctx \[.{10}\] 34%/);
  assert.doesNotMatch(line, /5h|wk/);
});

test("build never throws on empty, null, or garbage input", () => {
  for (const input of [undefined, null, {}, 42, "string", [], { model: 5 }]) {
    assert.doesNotThrow(() => build(input));
  }
  const line = stripAnsi(build({}));
  assert.match(line, /⏻ Claude/); // safe default, no crash
});

test("build output is always terminated with a reset (no color bleed)", () => {
  const line = build({ model: { display_name: "Opus" } });
  assert.ok(line.endsWith(RESET), "line should end with an ANSI reset");
});
