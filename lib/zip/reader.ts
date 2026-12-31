/**
 * Safe ZIP validation & security helpers (SEC-FILE-01, SEC-FILE-02, SEC-FILE-03).
 */

export const ZIP_LIMITS = {
  MAX_FILE_SIZE_BYTES: 2 * 1024 * 1024 * 1024, // 2 GB (FR-IMP-01)
  MAX_ENTRY_COUNT: 200_000, // SEC-FILE-02
  MAX_SINGLE_ENTRY_BYTES: 250 * 1024 * 1024, // 250 MB per media file
  MAX_JSON_ENTRY_BYTES: 50 * 1024 * 1024, // 50 MB per JSON file
  MAX_TOTAL_JSON_BYTES: 200 * 1024 * 1024, // 200 MB RAM budget across all JSON metadata
  MAX_TOTAL_UNCOMPRESSED_BYTES: 4 * 1024 * 1024 * 1024, // 4 GB total
  MAX_COMPRESSION_RATIO: 200, // zip bomb guard
  MAX_PATH_LENGTH: 1024,
} as const;

export interface ZipSafetyResult {
  safe: boolean;
  reason?: string;
}

/**
 * Verify archive starts with a valid ZIP magic signature (PK\x03\x04, PK\x05\x06, or PK\x07\x08).
 */
export function hasZipMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false; // "PK"
  return (
    (bytes[2] === 0x03 && bytes[3] === 0x04) || // Local file header
    (bytes[2] === 0x05 && bytes[3] === 0x06) || // Empty archive EOCD
    (bytes[2] === 0x07 && bytes[3] === 0x08) // Spanned archive
  );
}

/**
 * SEC-FILE-01: Reject path traversal (including URL-encoded), absolute paths,
 * drive letters, UNC paths, control chars, null bytes, and excessively long paths.
 */
export function validateZipEntryPath(rawPath: string): ZipSafetyResult {
  if (!rawPath || typeof rawPath !== "string") {
    return { safe: false, reason: "Empty or invalid entry path." };
  }
  if (rawPath.length > ZIP_LIMITS.MAX_PATH_LENGTH) {
    return { safe: false, reason: "Entry path exceeds maximum allowed length." };
  }

  const candidates = [rawPath];
  let current = rawPath;
  for (let round = 0; round < 3; round++) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      candidates.push(decoded);
      current = decoded;
    } catch {
      return { safe: false, reason: "Malformed URL-encoded entry path rejected." };
    }
  }
  if (/%[0-9a-fA-F]{2}/.test(current)) {
    try {
      const extra = decodeURIComponent(current);
      if (extra !== current) {
        return { safe: false, reason: "Excessively nested URL-encoded path rejected." };
      }
    } catch {
      return { safe: false, reason: "Malformed URL-encoded entry path rejected." };
    }
  }

  for (const candidate of candidates) {
    if (/[\x00-\x1f\x7f]/.test(candidate)) {
      return { safe: false, reason: "Entry path contains invalid control characters." };
    }
    const normalized = candidate.replace(/\\/g, "/");
    if (
      normalized.startsWith("/") ||
      normalized.startsWith("//") ||
      /^[a-zA-Z]:/.test(normalized)
    ) {
      return { safe: false, reason: `Absolute path rejected: ${rawPath.slice(0, 80)}` };
    }
    const segments = normalized.split("/");
    if (segments.some((s) => s === "..")) {
      return { safe: false, reason: `Path traversal rejected: ${rawPath.slice(0, 80)}` };
    }
  }

  return { safe: true };
}

/**
 * SEC-FILE-02: Validate compression ratio and uncompressed size limits.
 */
export function validateZipEntrySizes(
  compressedSize: number,
  uncompressedSize: number,
  isJson = false
): ZipSafetyResult {
  if (
    !Number.isFinite(uncompressedSize) ||
    !Number.isFinite(compressedSize) ||
    uncompressedSize < 0 ||
    compressedSize < 0
  ) {
    return { safe: false, reason: "Invalid or negative entry size detected." };
  }
  const maxEntry = isJson ? ZIP_LIMITS.MAX_JSON_ENTRY_BYTES : ZIP_LIMITS.MAX_SINGLE_ENTRY_BYTES;
  if (uncompressedSize > maxEntry) {
    return {
      safe: false,
      reason: `Entry exceeds maximum allowed size (${Math.round(maxEntry / (1024 * 1024))} MB).`,
    };
  }
  if (compressedSize === 0 && uncompressedSize > 1024) {
    return {
      safe: false,
      reason: "Suspicious compression header detected (potential zip bomb).",
    };
  }
  if (compressedSize > 0 && uncompressedSize / compressedSize > ZIP_LIMITS.MAX_COMPRESSION_RATIO) {
    return {
      safe: false,
      reason: "Suspicious compression ratio detected (potential zip bomb).",
    };
  }
  return { safe: true };
}

export type ExportFormat = "json" | "html" | "unknown";

/**
 * FR-IMP-03: Detect whether the uploaded archive is a JSON export, HTML export, or invalid.
 */
export function detectExportFormat(paths: string[]): {
  format: ExportFormat;
  hasFollowers: boolean;
  hasFollowing: boolean;
  hasMedia: boolean;
} {
  const lower = paths.map((p) => p.replace(/\\/g, "/").toLowerCase());

  const hasJsonFollowers = lower.some(
    (p) =>
      /connections\/followers_and_following\/followers.*\.json$/.test(p) ||
      /(^|\/)followers_\d+\.json$/.test(p) ||
      /(^|\/)followers\.json$/.test(p)
  );
  const hasJsonFollowing = lower.some(
    (p) =>
      /connections\/followers_and_following\/following\.json$/.test(p) ||
      /(^|\/)following\.json$/.test(p)
  );
  const hasJsonMedia = lower.some(
    (p) =>
      /your_instagram_activity\/content\/(posts|reels|stories).*\.json$/.test(p) ||
      /content\/(posts|reels|stories).*\.json$/.test(p) ||
      /(^|\/)(posts_1|reels|stories)\.json$/.test(p)
  );

  const hasAnyJson = lower.some((p) => p.endsWith(".json"));
  const hasHtmlExport = lower.some(
    (p) =>
      p.endsWith(".html") &&
      (p.includes("followers") || p.includes("following") || p.includes("start_here.html"))
  );

  if (hasJsonFollowers || hasJsonFollowing || hasJsonMedia) {
    return {
      format: "json",
      hasFollowers: hasJsonFollowers,
      hasFollowing: hasJsonFollowing,
      hasMedia: hasJsonMedia,
    };
  }

  if (hasHtmlExport) {
    return { format: "html", hasFollowers: false, hasFollowing: false, hasMedia: false };
  }

  if (hasAnyJson) {
    return { format: "json", hasFollowers: false, hasFollowing: false, hasMedia: false };
  }

  return { format: "unknown", hasFollowers: false, hasFollowing: false, hasMedia: false };
}

const ALLOWED_MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "mp41",
  "mp42",
  "M4V ",
  "qt  ",
  "avc1",
  "dash",
  "MSNV",
]);

/**
 * SEC-FILE-03: Validate media file types strictly by magic bytes (never extension or SVG/HTML).
 */
export function detectMediaMimeByMagicBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: full 8-byte signature 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: 47 49 46 38 (37|39) 61
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  // MP4 / MOV: "ftyp" box at offset 4 with a recognized major brand
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(
      bytes[8] ?? 0,
      bytes[9] ?? 0,
      bytes[10] ?? 0,
      bytes[11] ?? 0
    );
    if (ALLOWED_MP4_BRANDS.has(brand)) {
      return "video/mp4";
    }
  }

  return null;
}

/**
 * Defense-in-depth URL check before rendering any external Instagram link.
 */
export function isSafeInstagramUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return (
      parsed.hostname === "www.instagram.com" ||
      parsed.hostname === "instagram.com" ||
      parsed.hostname === "m.instagram.com"
    );
  } catch {
    return false;
  }
}

/**
 * Format bytes nicely for UI display.
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
