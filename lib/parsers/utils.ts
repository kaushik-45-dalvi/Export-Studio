/**
 * Shared parser utilities.
 * Includes Instagram's Latin-1 encoded UTF-8 mojibake decoder,
 * prototype-pollution safe JSON parsing, hostname-checked URL parsing,
 * and CSV formula-injection sanitizer (SEC-FILE-06).
 */

export const PARSER_VERSION = "1.1.0";
const MAX_DECODE_LENGTH = 10_000;
const MAX_JSON_TEXT_LENGTH = 50 * 1024 * 1024; // 50 MB hard cap before JSON.parse
const IG_HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);

/**
 * Instagram JSON exports frequently store UTF-8 strings decoded as Latin-1 bytes.
 * This safely converts them back to proper UTF-8 when needed.
 */
export function decodeIgString(input: string | undefined): string {
  if (!input) return "";
  const capped = input.length > MAX_DECODE_LENGTH ? input.slice(0, MAX_DECODE_LENGTH) : input;
  try {
    if (!/[\u0080-\u00ff]/.test(capped)) return capped;
    const bytes = new Uint8Array(capped.length);
    for (let i = 0; i < capped.length; i++) {
      const code = capped.charCodeAt(i);
      if (code > 255) return capped;
      bytes[i] = code;
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return capped;
  }
}

export function isValidIgHandle(handle: string): boolean {
  return /^[a-zA-Z0-9._]{1,30}$/.test(handle);
}

export function normalizeUsername(raw: string | undefined, href?: string): string {
  let name = decodeIgString(raw).trim();
  if (!name && href) {
    try {
      const url = new URL(href);
      if (url.protocol === "https:" && IG_HOSTS.has(url.hostname.toLowerCase())) {
        const parts = url.pathname.split("/").filter(Boolean);
        const last = parts[parts.length - 1];
        if (last && last !== "_u") {
          name = last;
        }
      }
    } catch {
      // Ignore malformed or non-Instagram URLs
    }
  }
  const cleaned = name.replace(/^@/, "").toLowerCase().trim();
  if (!cleaned) return "";
  // Strip control chars; keep valid IG handles tight and safe
  return cleaned.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 64);
}

export function buildSafeProfileUrl(username: string): string {
  const clean = username.replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30);
  if (!clean) return "";
  return `https://www.instagram.com/${clean}/`;
}

export function toIsoDate(unixSecondsOrMs: number | undefined): string | null {
  if (typeof unixSecondsOrMs !== "number" || !Number.isFinite(unixSecondsOrMs) || unixSecondsOrMs <= 0) {
    return null;
  }
  const ms = unixSecondsOrMs > 1e12 ? unixSecondsOrMs : unixSecondsOrMs * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * SEC-FILE-06: Neutralize spreadsheet formula injection characters in CSV cells
 * (including leading-whitespace formula triggers and pipe DDE commands).
 */
export function sanitizeCsvCell(value: string): string {
  const trimmed = value ?? "";
  if (/^(\s*[=+\-@|]|[\t\r\n])/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Safely parses JSON while enforcing size limits and stripping prototype-pollution keys.
 */
export function safeJsonParse(rawText: string): { ok: true; data: unknown } | { ok: false; error: string } {
  if (typeof rawText !== "string") {
    return { ok: false, error: "JSON input must be text." };
  }
  if (rawText.length > MAX_JSON_TEXT_LENGTH) {
    return { ok: false, error: "JSON file exceeds the 50 MB safety limit." };
  }
  try {
    const data: unknown = JSON.parse(rawText, (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) {
        return undefined;
      }
      return value;
    });
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid JSON",
    };
  }
}
