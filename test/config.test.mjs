import { test } from "node:test";
import assert from "node:assert/strict";
import { statusLineConfig, isOurs } from "../scripts/config.mjs";

test("statusLineConfig builds the expected block", () => {
  const cfg = statusLineConfig("/x/prodev-monitor/statusline.mjs");
  assert.deepEqual(cfg, {
    type: "command",
    command: `node "/x/prodev-monitor/statusline.mjs"`,
    padding: 1,
    refreshInterval: 10,
  });
});

test("isOurs recognizes our statusline by path or plugin name", () => {
  assert.equal(isOurs({ command: `node "/a/prodev-monitor/statusline.mjs"` }), true);
  assert.equal(isOurs({ command: "node /a/ProdevMonitor/statusline.mjs" }), true);
  assert.equal(isOurs({ command: "node /a/prodevmonitor/nested/statusline.mjs" }), true);
  // exact-path match
  assert.equal(isOurs({ command: "node /custom/x.mjs" }, "/custom/x.mjs"), true);
});

test("isOurs rejects third-party or missing statuslines", () => {
  assert.equal(isOurs({ command: "node /other/ccstatusline.mjs" }), false);
  assert.equal(isOurs({ command: "starship prompt" }), false);
  assert.equal(isOurs(undefined), false);
  assert.equal(isOurs(null), false);
  assert.equal(isOurs({}), false);
  assert.equal(isOurs({ command: 42 }), false);
});
