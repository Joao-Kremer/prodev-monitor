/**
 * Shared configuration logic for ProdevMonitor's installer, uninstaller, and
 * the SessionStart auto-enable hook.
 *
 * Pure helpers (statusLineConfig, isOurs) are separated from filesystem I/O so
 * they can be unit-tested without touching the real home directory.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** Absolute path to this plugin's statusline entry point. */
export const STATUSLINE_PATH = resolve(here, "..", "statusline.mjs");

/**
 * Claude config dir. Respects CLAUDE_CONFIG_DIR (how Claude Code relocates its
 * config, e.g. ~/.claude-work) and only falls back to ~/.claude when it's unset.
 * Hardcoding ~/.claude here would make the hook write the statusLine into a dir
 * the running session never reads — so the bar would silently never appear.
 */
export const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR
  ? resolve(process.env.CLAUDE_CONFIG_DIR)
  : join(homedir(), ".claude");
export const SETTINGS_PATH = join(CLAUDE_DIR, "settings.json");
export const STATE_PATH = join(CLAUDE_DIR, ".prodev-monitor.json");
export const USAGE_CACHE_PATH = join(CLAUDE_DIR, ".prodev-monitor.usage.json");
export const CREDENTIALS_PATH = join(CLAUDE_DIR, ".credentials.json");

// --- pure helpers ----------------------------------------------------------

/** The statusLine block we write into settings.json. */
export function statusLineConfig(scriptPath = STATUSLINE_PATH) {
  return {
    type: "command",
    command: `node "${scriptPath}"`,
    padding: 1,
    refreshInterval: 10,
  };
}

/**
 * True if the given statusLine belongs to ProdevMonitor — either it points at
 * this exact script, or at any prodev-monitor/statusline.mjs (install location
 * can differ). Used so we never clobber a third-party statusline.
 */
export function isOurs(statusLine, scriptPath = STATUSLINE_PATH) {
  if (!statusLine || typeof statusLine.command !== "string") return false;
  const cmd = statusLine.command;
  return (
    cmd.includes(scriptPath) ||
    /prodev-?monitor[\\/](?:.*[\\/])?statusline\.mjs/i.test(cmd)
  );
}

// --- filesystem I/O --------------------------------------------------------

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(path, obj) {
  if (!existsSync(CLAUDE_DIR)) mkdirSync(CLAUDE_DIR, { recursive: true });
  writeFileSync(path, JSON.stringify(obj, null, 2) + "\n");
}

/**
 * Load settings.json. Throws with a clear message if the file exists but is
 * not valid JSON, so we never silently overwrite a user's broken-but-real
 * config (returns {} only when the file is absent).
 */
export function loadSettings() {
  if (!existsSync(SETTINGS_PATH)) return {};
  try {
    return JSON.parse(readFileSync(SETTINGS_PATH, "utf8"));
  } catch (e) {
    throw new Error(`~/.claude/settings.json is not valid JSON: ${e.message}`);
  }
}

export function saveSettings(settings) {
  writeJson(SETTINGS_PATH, settings);
}

export function loadState() {
  return readJson(STATE_PATH, {});
}

export function saveState(state) {
  writeJson(STATE_PATH, state);
}
