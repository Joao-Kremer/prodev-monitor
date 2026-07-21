#!/usr/bin/env node
/**
 * ProdevMonitor — background usage fetcher.
 *
 * Spawned (detached) by the statusline whenever the usage cache goes stale.
 * Pulls the account's rate-limit windows from Anthropic's OAuth usage endpoint
 * — the same data `/usage` shows, including the per-model weekly counters that
 * statusline stdin doesn't carry — and caches the raw response for rendering.
 *
 * The OAuth token comes from Claude Code's own credential store (credentials
 * file, or the macOS keychain). It never leaves this process: only usage
 * percentages are written to the cache, with owner-only permissions.
 *
 * Always writes a stamped cache entry, even on failure (with a longer ttl),
 * so the statusline never spawn-storms a broken keychain or offline network.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { USAGE_CACHE_PATH, CREDENTIALS_PATH } from "./config.mjs";
import { extractToken } from "../lib/usage.mjs";

const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const ERROR_TTL_SECONDS = 600;

function tokenFromFile() {
  try {
    return extractToken(JSON.parse(readFileSync(CREDENTIALS_PATH, "utf8")));
  } catch {
    return null;
  }
}

function tokenFromKeychain() {
  if (process.platform !== "darwin") return null;
  try {
    const raw = execFileSync(
      "security",
      ["find-generic-password", "-s", "Claude Code-credentials", "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 3000 },
    );
    return extractToken(JSON.parse(raw.trim()));
  } catch {
    return null;
  }
}

function writeCache(entry) {
  try {
    writeFileSync(USAGE_CACHE_PATH, JSON.stringify(entry) + "\n", { mode: 0o600 });
  } catch {
    /* cache dir unwritable — next render just retries */
  }
}

async function main() {
  const now = Math.floor(Date.now() / 1000);
  const token = tokenFromFile() ?? tokenFromKeychain();
  if (!token) {
    writeCache({ fetched_at: now, ttl: ERROR_TTL_SECONDS, error: "no-oauth-token" });
    return;
  }
  try {
    const res = await fetch(USAGE_URL, {
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-beta": "oauth-2025-04-20",
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      writeCache({ fetched_at: now, ttl: ERROR_TTL_SECONDS, error: `http-${res.status}` });
      return;
    }
    writeCache({ fetched_at: now, response: await res.json() });
  } catch (e) {
    writeCache({ fetched_at: now, ttl: ERROR_TTL_SECONDS, error: e?.name || "fetch-failed" });
  }
}

main();
