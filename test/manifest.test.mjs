import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));

// Regression guard: Claude Code auto-loads hooks/hooks.json. Declaring that same
// file in manifest.hooks makes it load twice and fails plugin load with
// "Duplicate hooks file detected". manifest.hooks must only point at ADDITIONAL
// hook files — so with just the standard one, it must be absent entirely.
test("plugin.json does not re-declare the auto-loaded hooks/hooks.json", () => {
  assert.ok(existsSync(join(ROOT, "hooks", "hooks.json")), "hooks/hooks.json should exist (auto-loaded)");
  if (manifest.hooks) {
    assert.doesNotMatch(
      JSON.stringify(manifest.hooks),
      /hooks\/hooks\.json/,
      "manifest.hooks must not reference the auto-loaded hooks/hooks.json"
    );
  }
});

test("plugin.json and package.json versions stay in sync", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.equal(manifest.version, pkg.version);
});
