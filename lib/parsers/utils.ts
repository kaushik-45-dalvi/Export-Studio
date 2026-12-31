/**
 * Shared parser utilities.
 * Includes Instagram's famous Latin-1 encoded UTF-8 mojibake decoder
 * and CSV formula-injection sanitizer (SEC-FILE-06).
 */

export const PARSER_VERSION = "1.0.0";

/**
 * Instagram JSON exports frequently store UTF-8 strings decoded as Latin-1 bytes.
 * This safely converts them back to proper UTF-8 when needed.
 */
export function decodeIgString(input: string | undefined): string {
  if (!input) return "";
  try {
    // Only attempt latin-1 -> utf-8 repair if string contains high latin-1 chars
    if (!/[\u0080-\u00ff]/.test(input)) return input;
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code > 255) return input; // already proper unicode
      bytes[i] = code;
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return input;
  }
}

export function normalizeUsername(raw: string | undefined, href?: string): string {
  let name = decodeIgString(raw).trim();
  if (!name && href) {
    try {
      const url = new URL(href);
      const parts = url.pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1];
      if (last && last !== "_u") {
        name = last;
      }
    } catch {
      // Ignore malformed URLs
    }
  }
  return name.replace(/^@/, "").toLowerCase();
}

export function buildSafeProfileUrl(username: string): string {
  const clean = username.replace(/[^a-zA-Z0-9._]/g, "");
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
 * SEC-FILE-06: Neutralize spreadsheet formula injection characters in CSV cells.
 */
export function sanitizeCsvCell(value: string): string {
  const trimmed = value ?? "";
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Safely parses JSON while stripping prototype-pollution keys (__proto__, constructor, prototype).
 */
export function safeJsonParse(rawText: string): { ok: true; data: unknown } | { ok: false; error: string } {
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
