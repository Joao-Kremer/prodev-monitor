#!/usr/bin/env node
/**
 * ProdevMonitor — Claude Code statusline entry point.
 *
 * Reads the session JSON that Claude Code pipes in over stdin and writes one
 * rendered line to stdout. All rendering lives in ./lib/statusline.mjs so it
 * stays unit-testable; this file is just the thin I/O shell.
 *
 * No dependencies, no build step — pure Node for sub-100ms execution.
 */
import { build, paint, C } from "./lib/statusline.mjs";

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

async function main() {
  let data = {};
  try {
    const raw = await readStdin();
    if (raw && raw.trim()) data = JSON.parse(raw);
  } catch {
    /* malformed input — build() handles the empty object gracefully */
  }
  try {
    process.stdout.write(build(data));
  } catch {
    process.stdout.write(paint("ProdevMonitor", C.gold));
  }
}

main();
