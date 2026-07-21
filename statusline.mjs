#!/usr/bin/env node
/**
 * ProdevMonitor — Claude Code statusline entry point.
 *
 * Reads the session JSON that Claude Code pipes in over stdin and writes one
 * rendered line to stdout. All rendering lives in ./lib/statusline.mjs so it
 * stays unit-testable; this file is just the thin I/O shell.
 *
 * Model-specific weekly limits (Fable, Opus, …) aren't part of the stdin
 * payload — they're read from a small cache kept fresh by a detached
 * background fetcher (./scripts/fetch-usage.mjs), so rendering never waits on
 * the network.
 *
 * No dependencies, no build step — pure Node for sub-100ms execution.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build, paint, C } from "./lib/statusline.mjs";
import { parseUsage, shouldRefresh } from "./lib/usage.mjs";
import { USAGE_CACHE_PATH } from "./scripts/config.mjs";

const FETCHER_PATH = fileURLToPath(new URL("./scripts/fetch-usage.mjs", import.meta.url));

/** Collect stdin, with a short timeout so we never hang the prompt. */
function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    setTimeout(() => resolve(data), 250);
  });
}

function readUsageCache() {
  try {
    return JSON.parse(readFileSync(USAGE_CACHE_PATH, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Kick off a detached background fetch when the cache is stale. The cache is
 * re-stamped optimistically first, so the frequent renders between spawn and
 * fetch completion don't each launch another fetcher.
 */
function refreshUsage(cache, nowSeconds) {
  if (!shouldRefresh(cache, nowSeconds)) return;
  try {
    writeFileSync(
      USAGE_CACHE_PATH,
      JSON.stringify({ ...(cache && typeof cache === "object" ? cache : {}), fetched_at: nowSeconds }) + "\n",
      { mode: 0o600 },
    );
  } catch {
    /* unwritable cache — still try the fetch below */
  }
  try {
    spawn(process.execPath, [FETCHER_PATH], { detached: true, stdio: "ignore" }).unref();
  } catch {
    /* spawn failure degrades to no model counters */
  }
}

async function main() {
  let data = {};
  try {
    const raw = await readStdin();
    if (raw && raw.trim()) data = JSON.parse(raw);
  } catch {
    /* malformed input — build() handles the empty object gracefully */
  }
  const cache = readUsageCache();
  try {
    process.stdout.write(build(data, undefined, parseUsage(cache?.response)));
  } catch {
    process.stdout.write(paint("ProdevMonitor", C.gold));
  }
  refreshUsage(cache, Math.floor(Date.now() / 1000));
}

main();
