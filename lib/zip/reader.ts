/**
 * Safe ZIP validation & streaming helpers (SEC-FILE-01, SEC-FILE-02, SEC-FILE-03).
 */

export const ZIP_LIMITS = {
  MAX_FILE_SIZE_BYTES: 2 * 1024 * 1024 * 1024, // 2 GB (FR-IMP-01)
  MAX_ENTRY_COUNT: 200_000, // SEC-FILE-02
  MAX_SINGLE_ENTRY_BYTES: 250 * 1024 * 1024, // 250 MB per file
  MAX_JSON_ENTRY_BYTES: 50 * 1024 * 1024, // 50 MB per JSON file
  MAX_TOTAL_UNCOMPRESSED_BYTES: 4 * 1024 * 1024 * 1024, // 4 GB total
  MAX_COMPRESSION_RATIO: 200, // zip bomb guard
} as const;

export interface ZipSafetyResult {
  safe: boolean;
  reason?: string;
}

/**
 * SEC-FILE-01: Reject path traversal, absolute paths, drive letters, and null bytes.
 */
export function validateZipEntryPath(rawPath: string): ZipSafetyResult {
  if (!rawPath || typeof rawPath !== "string") {
    return { safe: false, reason: "Empty or invalid entry path." };
  }
  if (rawPath.includes("\0")) {
    return { safe: false, reason: "Entry path contains null byte." };
  }
  const normalized = rawPath.replace(/\\/g, "/");
  if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) {
    return { safe: false, reason: `Absolute path rejected: ${rawPath}` };
  }
  const segments = normalized.split("/");
  if (segments.some((s) => s === "..")) {
    return { safe: false, reason: `Path traversal rejected: ${rawPath}` };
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
  if (uncompressedSize < 0 || compressedSize < 0) {
    return { safe: false, reason: "Negative entry size detected." };
  }
  const maxEntry = isJson ? ZIP_LIMITS.MAX_JSON_ENTRY_BYTES : ZIP_LIMITS.MAX_SINGLE_ENTRY_BYTES;
  if (uncompressedSize > maxEntry) {
    return {
      safe: false,
      reason: `Entry exceeds maximum allowed size (${Math.round(maxEntry / (1024 * 1024))} MB).`,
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

  const hasJsonFollowers = lower.some((p) =>
    /connections\/followers_and_following\/followers.*\.json$/.test(p) ||
    /(^|\/)followers_\d+\.json$/.test(p) ||
    /(^|\/)followers\.json$/.test(p)
  );
  const hasJsonFollowing = lower.some((p) =>
    /connections\/followers_and_following\/following\.json$/.test(p) ||
    /(^|\/)following\.json$/.test(p)
  );
  const hasJsonMedia = lower.some((p) =>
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

/**
 * SEC-FILE-03: Validate media file types by magic bytes, not extension.
 */
export function detectMediaMimeByMagicBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  // GIF: 47 49 46 38
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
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
  // MP4 / MOV (ftyp box at offset 4)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return "video/mp4";
  }

  return null;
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
