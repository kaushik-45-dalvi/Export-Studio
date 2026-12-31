import { unzipSync } from "fflate";
import {
  detectExportFormat,
  hasZipMagicBytes,
  validateZipEntryPath,
  validateZipEntrySizes,
  ZIP_LIMITS,
} from "@/lib/zip/reader";
import { parseFollowersJson } from "@/lib/parsers/followers";
import { parseFollowingJson } from "@/lib/parsers/following";
import { parsePostsJson, parseReelsJson, parseStoriesJson } from "@/lib/parsers/media";
import {
  parseCommentsCountJson,
  parseLikesCountJson,
  parseMessageCountOnlyJson,
  parseSavedCountJson,
} from "@/lib/parsers/activity";
import {
  computePostingStats,
  PARSER_VERSION,
  type ActivityCounts,
  type InteractionEntry,
  type ParsedAccount,
  type ParsedExportResult,
  type ParsedMediaItem,
} from "@/lib/parsers";

export type ArchiveParseErrorCode =
  | "html_export"
  | "invalid_zip"
  | "security_limit"
  | "cancelled";

export type ArchiveParseOutcome =
  | { ok: true; data: ParsedExportResult }
  | { ok: false; code: ArchiveParseErrorCode; message: string };

export interface ParseArchiveOptions {
  fileName?: string;
  maxEntryCount?: number;
  maxParseTimeMs?: number;
  maxTotalJsonBytes?: number;
  isCancelled?: () => boolean;
  onProgress?: (stage: "validating" | "parsing" | "done", percent: number, detail: string) => void;
}

/**
 * Pure, testable Instagram ZIP archive parser used by both parse.worker.ts
 * and automated adversarial dummy-ZIP tests.
 *
 * Defenses enforced:
 * - ZIP magic-byte verification before unzipping
 * - Path traversal / absolute path / URL-encoded / control-char rejection
 * - Entry count limit, single-entry size limit, compression-ratio zip-bomb guard
 * - Post-decompression actual byteLength verification (defeats forged ZIP headers!)
 * - Hard total JSON memory budget (200 MB default)
 * - Processing time budget (60 s default)
 * - Fault isolation (one malformed JSON never crashes the whole import)
 * - Zero message/comment text retained
 */
export function parseInstagramZipBytes(
  buffer: Uint8Array,
  options: ParseArchiveOptions = {}
): ArchiveParseOutcome {
  const maxEntries = options.maxEntryCount ?? ZIP_LIMITS.MAX_ENTRY_COUNT;
  const maxParseTimeMs = options.maxParseTimeMs ?? 60_000;
  const maxTotalJsonBytes = options.maxTotalJsonBytes ?? ZIP_LIMITS.MAX_TOTAL_JSON_BYTES;
  const isCancelled = options.isCancelled ?? (() => false);
  const report = options.onProgress ?? (() => undefined);

  if (buffer.byteLength > ZIP_LIMITS.MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      code: "security_limit",
      message: "File exceeds the 2 GB maximum upload limit.",
    };
  }

  if (!hasZipMagicBytes(buffer)) {
    return {
      ok: false,
      code: "invalid_zip",
      message: "This file does not appear to be a valid ZIP archive.",
    };
  }

  if (isCancelled()) {
    return { ok: false, code: "cancelled", message: "Import cancelled. No data was saved." };
  }

  report("validating", 32, "Checking archive safety and export format...");

  const allPaths: string[] = [];
  let entryCount = 0;
  let headerTotalUncompressed = 0;
  const skippedFiles: Array<{ path: string; reason: string }> = [];
  let unzipped: Record<string, Uint8Array>;

  try {
    unzipped = unzipSync(buffer, {
      filter(entry) {
        entryCount++;
        if (entryCount > maxEntries) {
          throw new Error(`SECURITY_LIMIT: Archive contains too many entries (max ${maxEntries.toLocaleString()}).`);
        }

        const pathCheck = validateZipEntryPath(entry.name);
        if (!pathCheck.safe) {
          throw new Error(`SECURITY_LIMIT: ${pathCheck.reason}`);
        }

        allPaths.push(entry.name);

        const isJson = entry.name.toLowerCase().endsWith(".json");
        if (!isJson) return false;

        const sizeCheck = validateZipEntrySizes(entry.size, entry.originalSize, true);
        if (!sizeCheck.safe) {
          // Reject obvious zip bombs immediately instead of letting decompression continue
          if (sizeCheck.reason?.includes("zip bomb")) {
            throw new Error(`SECURITY_LIMIT: ${sizeCheck.reason}`);
          }
          skippedFiles.push({ path: entry.name, reason: sizeCheck.reason ?? "Skipped for safety" });
          return false;
        }

        headerTotalUncompressed += entry.originalSize;
        if (headerTotalUncompressed > maxTotalJsonBytes) {
          throw new Error("SECURITY_LIMIT: Total uncompressed JSON size exceeds the safety budget.");
        }
        return true;
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read ZIP archive.";
    const isSecurity = message.startsWith("SECURITY_LIMIT:");
    return {
      ok: false,
      code: isSecurity ? "security_limit" : "invalid_zip",
      message: isSecurity
        ? message.replace("SECURITY_LIMIT: ", "")
        : "Could not open this ZIP file. Make sure it is a valid, uncorrupted Instagram export.",
    };
  }

  if (isCancelled()) {
    return { ok: false, code: "cancelled", message: "Import cancelled. No data was saved." };
  }

  // Post-decompression actual byteLength check — defeats forged header originalSize=0 attacks!
  let actualTotalJsonBytes = 0;
  const safeJsonEntries: Array<[string, Uint8Array]> = [];
  for (const [rawPath, bytes] of Object.entries(unzipped)) {
    const pathCheck = validateZipEntryPath(rawPath);
    if (!pathCheck.safe) {
      return {
        ok: false,
        code: "security_limit",
        message: pathCheck.reason ?? "Unsafe archive entry rejected.",
      };
    }
    if (bytes.byteLength > ZIP_LIMITS.MAX_JSON_ENTRY_BYTES) {
      skippedFiles.push({
        path: rawPath,
        reason: "Decompressed JSON entry exceeded 50 MB safety limit.",
      });
      continue;
    }
    actualTotalJsonBytes += bytes.byteLength;
    if (actualTotalJsonBytes > maxTotalJsonBytes) {
      return {
        ok: false,
        code: "security_limit",
        message: "Decompressed JSON exceeded the memory safety budget.",
      };
    }
    safeJsonEntries.push([rawPath, bytes]);
  }

  const detected = detectExportFormat(allPaths);
  if (detected.format === "html") {
    return {
      ok: false,
      code: "html_export",
      message:
        "This looks like an HTML Instagram export. Please request a new export from Accounts Center and choose JSON format instead of HTML.",
    };
  }
  if (detected.format === "unknown") {
    return {
      ok: false,
      code: "invalid_zip",
      message:
        "We could not find Instagram JSON export folders inside this ZIP. Make sure you upload the original ZIP downloaded in JSON format.",
    };
  }

  report("parsing", 62, `Parsing ${safeJsonEntries.length} JSON files...`);

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const followersMap = new Map<string, ParsedAccount>();
  const followingMap = new Map<string, ParsedAccount>();
  const media: ParsedMediaItem[] = [];
  const activity: ActivityCounts = {
    likesGiven: 0,
    commentsMade: 0,
    savedItems: 0,
    messageThreads: 0,
    messagesCount: 0,
  };

  const interactionsMap = new Map<string, InteractionEntry>();
  const bumpInteraction = (
    rawKey: string,
    isHandle: boolean,
    delta: { likes?: number; comments?: number; messages?: number; threads?: number; lastTsMs?: number | null }
  ) => {
    const key = rawKey.trim().toLowerCase();
    if (!key) return;
    const existing = interactionsMap.get(key) ?? {
      label: isHandle ? key : rawKey.trim().slice(0, 80),
      isHandle,
      likes: 0,
      comments: 0,
      messages: 0,
      threads: 0,
      lastActiveAt: null,
    };
    existing.likes += delta.likes ?? 0;
    existing.comments += delta.comments ?? 0;
    existing.messages += delta.messages ?? 0;
    existing.threads += delta.threads ?? 0;
    if (isHandle) existing.isHandle = true;
    if (delta.lastTsMs && delta.lastTsMs > 0) {
      const iso = new Date(delta.lastTsMs).toISOString();
      if (!existing.lastActiveAt || iso > existing.lastActiveAt) {
        existing.lastActiveAt = iso;
      }
    }
    interactionsMap.set(key, existing);
  };

  const threadRecords: Array<{ participants: string[]; count: number; lastTsMs: number | null }> = [];
  const parseStartMs = Date.now();

  for (let i = 0; i < safeJsonEntries.length; i++) {
    if (Date.now() - parseStartMs > maxParseTimeMs) {
      return {
        ok: false,
        code: "security_limit",
        message: "Import timed out after 60 seconds for safety. Try a smaller export or close heavy tabs.",
      };
    }
    if (isCancelled()) {
      return { ok: false, code: "cancelled", message: "Import cancelled. No data was saved." };
    }

    const [rawPath, bytes] = safeJsonEntries[i]!;
    const lower = rawPath.replace(/\\/g, "/").toLowerCase();

    if (i % 10 === 0) {
      const pct = 62 + Math.round((i / Math.max(1, safeJsonEntries.length)) * 30);
      report("parsing", Math.min(94, pct), `Parsing ${rawPath.split("/").pop() ?? rawPath}...`);
    }

    const text = decoder.decode(bytes);

    if (/followers_\d+\.json$/.test(lower) || /(^|\/)followers\.json$/.test(lower)) {
      const res = parseFollowersJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else res.accounts.forEach((a) => followersMap.set(a.username, a));
    } else if (
      /(^|\/)following\.json$/.test(lower) &&
      !lower.includes("hashtag") &&
      !lower.includes("close_friends")
    ) {
      const res = parseFollowingJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else res.accounts.forEach((a) => followingMap.set(a.username, a));
    } else if (/posts_\d+\.json$/.test(lower) || /(^|\/)posts\.json$/.test(lower)) {
      const res = parsePostsJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else media.push(...res.items);
    } else if (/reels\.json$/.test(lower)) {
      const res = parseReelsJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else media.push(...res.items);
    } else if (/stories\.json$/.test(lower)) {
      const res = parseStoriesJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else media.push(...res.items);
    } else if (/liked_posts\.json$/.test(lower)) {
      const res = parseLikesCountJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else {
        activity.likesGiven += res.count;
        for (const [handle, likes] of Object.entries(res.byAccount)) {
          bumpInteraction(handle, true, { likes });
        }
      }
    } else if (/comments.*\.json$/.test(lower)) {
      const res = parseCommentsCountJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else {
        activity.commentsMade += res.count;
        for (const [handle, comments] of Object.entries(res.byAccount)) {
          bumpInteraction(handle, true, { comments });
        }
      }
    } else if (/saved_posts\.json$/.test(lower)) {
      const res = parseSavedCountJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else activity.savedItems += res.count;
    } else if (
      /messages\/(inbox|e2ee_cutover|archived_threads|message_requests)\/.*\/message_\d+\.json$/.test(lower)
    ) {
      // SEC-DATA-04: Counts & participant labels only — message text is never parsed or retained!
      const res = parseMessageCountOnlyJson(text);
      if (res.error) skippedFiles.push({ path: rawPath, reason: res.error });
      else {
        activity.messageThreads += 1;
        activity.messagesCount += res.count;
        if (res.participants.length > 0 && res.participants.length <= 2) {
          threadRecords.push({
            participants: res.participants,
            count: res.count,
            lastTsMs: res.lastTimestampMs,
          });
        }
      }
    }
  }

  // Exclude the most frequent participant across 2+ 1:1 threads (the account owner)
  let ownerNameLower = "";
  if (threadRecords.length >= 2) {
    const freq = new Map<string, number>();
    for (const tr of threadRecords) {
      const unique = new Set(tr.participants.map((p) => p.toLowerCase()));
      unique.forEach((name) => freq.set(name, (freq.get(name) ?? 0) + 1));
    }
    const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted[0] && sorted[0][1] >= 2 && (!sorted[1] || sorted[0][1] > sorted[1][1])) {
      ownerNameLower = sorted[0][0];
    }
  }

  for (const tr of threadRecords) {
    const others = tr.participants.filter((p) => p.toLowerCase() !== ownerNameLower);
    for (const person of others) {
      const isHandle = /^[a-zA-Z0-9._]{1,30}$/.test(person);
      bumpInteraction(person, isHandle, {
        messages: tr.count,
        threads: 1,
        lastTsMs: tr.lastTsMs,
      });
    }
  }

  const interactions = Array.from(interactionsMap.values())
    .sort(
      (a, b) =>
        b.likes * 2 + b.comments * 4 + b.messages * 0.25 -
        (a.likes * 2 + a.comments * 4 + a.messages * 0.25)
    )
    .slice(0, 250);

  report("done", 100, "Done! Preparing your insights...");

  return {
    ok: true,
    data: {
      parserVersion: PARSER_VERSION,
      followers: Array.from(followersMap.values()),
      following: Array.from(followingMap.values()),
      media,
      activity,
      postingStats: computePostingStats(media),
      interactions,
      skippedFiles,
      exportCreatedAt: new Date().toISOString(),
    },
  };
}
