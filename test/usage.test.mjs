import { test } from "node:test";
import assert from "node:assert/strict";
import { parseUsage, shouldRefresh, extractToken } from "../lib/usage.mjs";

// ---------------------------------------------------------------------------
test("parseUsage extracts model-specific weekly windows", () => {
  const windows = parseUsage({
    five_hour: { utilization: 61, resets_at: 1784667600 },
    seven_day: { utilization: 25, resets_at: 1784966400 },
    seven_day_fable: { utilization: 3, resets_at: 1784966400 },
    seven_day_opus: { utilization: 12, resets_at: 1784966400 },
  });
  assert.deepEqual(windows, [
    { label: "fable", pct: 3, resetsAt: 1784966400 },
    { label: "opus", pct: 12, resetsAt: 1784966400 },
  ]);
});

test("parseUsage skips five_hour, seven_day, and oauth_apps windows", () => {
  const windows = parseUsage({
    five_hour: { utilization: 61, resets_at: 1784667600 },
    seven_day: { utilization: 25, resets_at: 1784966400 },
    seven_day_oauth_apps: { utilization: 5, resets_at: 1784966400 },
  });
  assert.deepEqual(windows, []);
});

test("parseUsage accepts used_percentage as an alias for utilization", () => {
  const windows = parseUsage({
    seven_day_opus: { used_percentage: 40, resets_at: 1784966400 },
  });
  assert.deepEqual(windows, [{ label: "opus", pct: 40, resetsAt: 1784966400 }]);
});

test("parseUsage converts ISO resets_at to epoch seconds", () => {
  const windows = parseUsage({
    seven_day_fable: { utilization: 7, resets_at: "2026-07-25T00:00:00Z" },
  });
  assert.equal(windows[0].resetsAt, Date.parse("2026-07-25T00:00:00Z") / 1000);
});

test("parseUsage tolerates missing or invalid resets_at", () => {
  const windows = parseUsage({
    seven_day_fable: { utilization: 7, resets_at: "garbage" },
  });
  assert.deepEqual(windows, [{ label: "fable", pct: 7, resetsAt: null }]);
});

test("parseUsage drops windows without a numeric percentage", () => {
  const windows = parseUsage({
    seven_day_fable: { resets_at: 1784966400 },
    seven_day_opus: { utilization: "high" },
  });
  assert.deepEqual(windows, []);
});

test("parseUsage reads model-scoped windows from the limits array", () => {
  const windows = parseUsage({
    seven_day_opus: null,
    limits: [
      { kind: "session", group: "session", percent: 80, resets_at: "2026-07-21T21:00:00Z" },
      { kind: "weekly_all", group: "weekly", percent: 27, resets_at: "2026-07-25T08:00:00Z" },
      {
        kind: "weekly_scoped",
        group: "weekly",
        percent: 8,
        resets_at: "2026-07-25T08:00:00Z",
        scope: { model: { id: null, display_name: "Fable" } },
      },
    ],
  });
  assert.deepEqual(windows, [
    { label: "fable", pct: 8, resetsAt: Date.parse("2026-07-25T08:00:00Z") / 1000 },
  ]);
});

test("parseUsage skips scoped limits without a model name or percent", () => {
  const windows = parseUsage({
    limits: [
      { kind: "weekly_scoped", group: "weekly", percent: 5, scope: { model: null, surface: "web" } },
      { kind: "weekly_scoped", group: "weekly", scope: { model: { display_name: "Fable" } } },
      "garbage",
      null,
    ],
  });
  assert.deepEqual(windows, []);
});

test("parseUsage prefers a limits entry over a seven_day_* window with the same label", () => {
  const windows = parseUsage({
    seven_day_fable: { utilization: 3, resets_at: 1784966400 },
    limits: [
      {
        kind: "weekly_scoped",
        group: "weekly",
        percent: 8,
        resets_at: 1784966400,
        scope: { model: { display_name: "Fable" } },
      },
    ],
  });
  assert.deepEqual(windows, [{ label: "fable", pct: 8, resetsAt: 1784966400 }]);
});

test("parseUsage never throws on garbage input", () => {
  for (const input of [undefined, null, 42, "x", [], { seven_day_fable: 5 }]) {
    assert.deepEqual(parseUsage(input), []);
  }
});

test("parseUsage sanitizes label derived from hostile keys", () => {
  const ESC = String.fromCharCode(27);
  const windows = parseUsage({
    [`seven_day_${ESC}[31mevil`]: { utilization: 1, resets_at: 1784966400 },
  });
  assert.equal(windows[0].label.includes(ESC), false);
});

// ---------------------------------------------------------------------------
test("shouldRefresh is true without a cache or fetched_at", () => {
  assert.equal(shouldRefresh(null, 1000), true);
  assert.equal(shouldRefresh({}, 1000), true);
});

test("shouldRefresh is false within the TTL and true after it", () => {
  const now = 10_000;
  assert.equal(shouldRefresh({ fetched_at: now - 30 }, now), false);
  assert.equal(shouldRefresh({ fetched_at: now - 61 }, now), true);
});

test("shouldRefresh honors a per-cache ttl override", () => {
  const now = 10_000;
  assert.equal(shouldRefresh({ fetched_at: now - 300, ttl: 600 }, now), false);
  assert.equal(shouldRefresh({ fetched_at: now - 601, ttl: 600 }, now), true);
});

// ---------------------------------------------------------------------------
test("extractToken reads the Claude Code OAuth access token", () => {
  const token = extractToken({ claudeAiOauth: { accessToken: "sk-ant-oat-xyz" } });
  assert.equal(token, "sk-ant-oat-xyz");
});

test("extractToken returns null when absent", () => {
  assert.equal(extractToken({}), null);
  assert.equal(extractToken(null), null);
  assert.equal(extractToken({ claudeAiOauth: {} }), null);
});
