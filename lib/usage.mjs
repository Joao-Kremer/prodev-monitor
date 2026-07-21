/**
 * ProdevMonitor — model-specific usage windows.
 *
 * Claude Code's statusline stdin only carries the account-wide `five_hour` and
 * `seven_day` limits. The per-model weekly counters shown by `/usage` (Fable,
 * Opus, …) come from Anthropic's OAuth usage endpoint instead; a background
 * fetcher caches that response and these pure helpers parse it for rendering.
 */
import { sanitize } from "./statusline.mjs";

/** Seconds a cached usage response stays fresh before a background refetch. */
export const CACHE_TTL_SECONDS = 60;

/** Windows already rendered from statusline stdin, or not model usage at all. */
const SKIPPED_KEYS = new Set(["five_hour", "seven_day", "seven_day_oauth_apps"]);

/** `resets_at` may be epoch seconds or an ISO string; normalize to epoch seconds. */
function toEpochSeconds(value) {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return ms / 1000;
  }
  return null;
}

/**
 * Normalize an OAuth usage response into model windows for the statusline:
 * [{ label, pct, resetsAt }]. Only model-specific weekly limits survive —
 * account-wide limits already arrive fresher via stdin. Sources, newer wins:
 * legacy `seven_day_<model>` keys, then `limits[]` entries of kind
 * "weekly_scoped" (how the API reports Fable/Opus weekly counters today).
 * Garbage collapses to an empty list, never a throw.
 */
export function parseUsage(response) {
  if (!response || typeof response !== "object" || Array.isArray(response)) return [];
  const byLabel = new Map();
  for (const [key, value] of Object.entries(response)) {
    if (SKIPPED_KEYS.has(key) || !key.startsWith("seven_day_")) continue;
    if (!value || typeof value !== "object") continue;
    const pct = typeof value.utilization === "number" ? value.utilization : value.used_percentage;
    if (typeof pct !== "number" || !Number.isFinite(pct)) continue;
    const label = sanitize(key.slice("seven_day_".length));
    byLabel.set(label, { label, pct, resetsAt: toEpochSeconds(value.resets_at) });
  }
  if (Array.isArray(response.limits)) {
    for (const limit of response.limits) {
      if (!limit || typeof limit !== "object" || limit.kind !== "weekly_scoped") continue;
      if (typeof limit.percent !== "number" || !Number.isFinite(limit.percent)) continue;
      const label = sanitize(limit.scope?.model?.display_name).toLowerCase();
      if (!label) continue;
      byLabel.set(label, { label, pct: limit.percent, resetsAt: toEpochSeconds(limit.resets_at) });
    }
  }
  return [...byLabel.values()];
}

/**
 * True when the cache file is missing, unstamped, or older than the TTL.
 * A cache entry may carry its own `ttl` (the fetcher backs off after failures
 * so a broken keychain/API isn't hammered every render cycle).
 */
export function shouldRefresh(cache, nowSeconds) {
  if (!cache || typeof cache !== "object") return true;
  const fetchedAt = Number(cache.fetched_at);
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return true;
  const ttl = Number(cache.ttl) > 0 ? Number(cache.ttl) : CACHE_TTL_SECONDS;
  return nowSeconds - fetchedAt > ttl;
}

/** Pull the OAuth access token out of Claude Code's credentials JSON. */
export function extractToken(credentials) {
  const token = credentials?.claudeAiOauth?.accessToken;
  return typeof token === "string" && token ? token : null;
}
