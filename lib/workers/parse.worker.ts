/// <reference lib="webworker" />

import { unzipSync } from "fflate";
import {
  detectExportFormat,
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

export type WorkerInMessage =
  | { type: "parse"; file: File }
  | { type: "cancel" };

export type WorkerOutMessage =
  | {
      type: "progress";
      stage: "reading" | "validating" | "parsing" | "done";
      percent: number;
      detail: string;
    }
  | { type: "result"; data: ParsedExportResult }
  | { type: "error"; code: "html_export" | "invalid_zip" | "security_limit" | "cancelled"; message: string };

let cancelled = false;

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === "cancel") {
    cancelled = true;
    return;
  }

  if (msg.type !== "parse") return;
  cancelled = false;

  const file = msg.file;
  if (file.size > ZIP_LIMITS.MAX_FILE_SIZE_BYTES) {
    self.postMessage({
      type: "error",
      code: "security_limit",
      message: "File exceeds the 2 GB maximum upload limit.",
    } satisfies WorkerOutMessage);
    return;
  }

  try {
    self.postMessage({
      type: "progress",
      stage: "reading",
      percent: 12,
      detail: `Reading ${file.name} locally in memory...`,
    } satisfies WorkerOutMessage);

    const buffer = new Uint8Array(await file.arrayBuffer());
    if (cancelled) {
      self.postMessage({
        type: "error",
        code: "cancelled",
        message: "Import cancelled. No data was saved.",
      } satisfies WorkerOutMessage);
      return;
    }

    self.postMessage({
      type: "progress",
      stage: "validating",
      percent: 32,
      detail: "Checking archive safety and export format...",
    } satisfies WorkerOutMessage);

    const jsonEntries: Record<string, Uint8Array> = {};
    const allPaths: string[] = [];
    let entryCount = 0;
    let totalUncompressed = 0;
    const skippedFiles: Array<{ path: string; reason: string }> = [];

    // Filter unzip to ONLY extract JSON metadata files so huge video/image blobs don't eat RAM
    const unzipped = unzipSync(buffer, {
      filter(entry) {
        entryCount++;
        if (entryCount > ZIP_LIMITS.MAX_ENTRY_COUNT) {
          throw new Error("SECURITY_LIMIT: Archive contains too many entries (max 200,000).");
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
          skippedFiles.push({ path: entry.name, reason: sizeCheck.reason ?? "Skipped for safety" });
          return false;
        }

        totalUncompressed += entry.originalSize;
        if (totalUncompressed > ZIP_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
          throw new Error("SECURITY_LIMIT: Total uncompressed size exceeds safety limit.");
        }
        return true;
      },
    });

    Object.assign(jsonEntries, unzipped);

    if (cancelled) {
      self.postMessage({
        type: "error",
        code: "cancelled",
        message: "Import cancelled. No data was saved.",
      } satisfies WorkerOutMessage);
      return;
    }

    const detected = detectExportFormat(allPaths);
    if (detected.format === "html") {
      self.postMessage({
        type: "error",
        code: "html_export",
        message:
          "This looks like an HTML Instagram export. Please request a new export from Accounts Center and choose JSON format instead of HTML.",
      } satisfies WorkerOutMessage);
      return;
    }
    if (detected.format === "unknown") {
      self.postMessage({
        type: "error",
        code: "invalid_zip",
        message:
          "We could not find Instagram JSON export folders inside this ZIP. Make sure you upload the original ZIP downloaded in JSON format.",
      } satisfies WorkerOutMessage);
      return;
    }

    self.postMessage({
      type: "progress",
      stage: "parsing",
      percent: 62,
      detail: `Parsing ${Object.keys(jsonEntries).length} JSON files...`,
    } satisfies WorkerOutMessage);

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
        label: isHandle ? key : rawKey.trim(),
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

    // Track 1:1 thread participants across message files to avoid counting the account owner
    const threadRecords: Array<{ participants: string[]; count: number; lastTsMs: number | null }> = [];

    const parseStartMs = Date.now();
    const MAX_PARSE_TIME_MS = 60_000;
    const entries = Object.entries(jsonEntries);
    for (let i = 0; i < entries.length; i++) {
      if (Date.now() - parseStartMs > MAX_PARSE_TIME_MS) {
        self.postMessage({
          type: "error",
          code: "security_limit",
          message: "Import timed out after 60 seconds for safety. Try a smaller export or close other heavy tabs.",
        } satisfies WorkerOutMessage);
        return;
      }
      if (cancelled) {
        self.postMessage({
          type: "error",
          code: "cancelled",
          message: "Import cancelled. No data was saved.",
        } satisfies WorkerOutMessage);
        return;
      }

      const [rawPath, bytes] = entries[i]!;
      const lower = rawPath.replace(/\\/g, "/").toLowerCase();

      if (i % 10 === 0) {
        const pct = 62 + Math.round((i / Math.max(1, entries.length)) * 30);
        self.postMessage({
          type: "progress",
          stage: "parsing",
          percent: Math.min(94, pct),
          detail: `Parsing ${rawPath.split("/").pop() ?? rawPath}...`,
        } satisfies WorkerOutMessage);
      }

      const text = decoder.decode(bytes);

      if (/followers_\d+\.json$/.test(lower) || /(^|\/)followers\.json$/.test(lower)) {
        const res = parseFollowersJson(text);
        if (res.error) {
          skippedFiles.push({ path: rawPath, reason: res.error });
        } else {
          res.accounts.forEach((a) => followersMap.set(a.username, a));
        }
      } else if (
        /(^|\/)following\.json$/.test(lower) &&
        !lower.includes("hashtag") &&
        !lower.includes("close_friends")
      ) {
        const res = parseFollowingJson(text);
        if (res.error) {
          skippedFiles.push({ path: rawPath, reason: res.error });
        } else {
          res.accounts.forEach((a) => followingMap.set(a.username, a));
        }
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
        if (!res.error) {
          activity.commentsMade += res.count;
          for (const [handle, comments] of Object.entries(res.byAccount)) {
            bumpInteraction(handle, true, { comments });
          }
        }
      } else if (/saved_posts\.json$/.test(lower)) {
        const res = parseSavedCountJson(text);
        if (!res.error) activity.savedItems += res.count;
      } else if (/messages\/(inbox|e2ee_cutover|archived_threads|message_requests)\/.*\/message_\d+\.json$/.test(lower)) {
        // SEC-DATA-04: Counts only — message text is never parsed or retained!
        const res = parseMessageCountOnlyJson(text);
        if (!res.error) {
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

    // Identify the most common participant name across multiple DM threads as the owner & exclude it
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
      const targetList = others.length > 0 ? others : [];
      for (const person of targetList) {
        const isHandle = /^[a-zA-Z0-9._]{1,30}$/.test(person);
        bumpInteraction(person, isHandle, {
          messages: tr.count,
          threads: 1,
          lastTsMs: tr.lastTsMs,
        });
      }
    }

    // Cap stored interaction entries for memory safety
    const interactions = Array.from(interactionsMap.values())
      .sort(
        (a, b) =>
          b.likes * 2 + b.comments * 4 + b.messages * 0.25 -
          (a.likes * 2 + a.comments * 4 + a.messages * 0.25)
      )
      .slice(0, 250);

    const postingStats = computePostingStats(media);
    const result: ParsedExportResult = {
      parserVersion: PARSER_VERSION,
      followers: Array.from(followersMap.values()),
      following: Array.from(followingMap.values()),
      media,
      activity,
      postingStats,
      interactions,
      skippedFiles,
      exportCreatedAt: new Date().toISOString(),
    };

    self.postMessage({
      type: "progress",
      stage: "done",
      percent: 100,
      detail: "Done! Preparing your insights...",
    } satisfies WorkerOutMessage);

    self.postMessage({ type: "result", data: result } satisfies WorkerOutMessage);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read ZIP archive.";
    const isSecurity = message.startsWith("SECURITY_LIMIT:");
    self.postMessage({
      type: "error",
      code: isSecurity ? "security_limit" : "invalid_zip",
      message: isSecurity
        ? message.replace("SECURITY_LIMIT: ", "")
        : `Could not open this ZIP file (${message}). Make sure it is a valid, uncorrupted Instagram export.`,
    } satisfies WorkerOutMessage);
  }
};
