import {
  CommentsFileSchema,
  LikedPostsFileSchema,
  MessageThreadMetaSchema,
  SavedPostsFileSchema,
} from "@/lib/schemas/export";
import { decodeIgString, normalizeUsername, safeJsonParse } from "./utils";

export interface InteractionTally {
  likes: number;
  comments: number;
  messages: number;
  threads: number;
  lastActiveAt: string | null;
}

export function parseLikesCountJson(rawText: string): {
  count: number;
  byAccount: Record<string, number>;
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, byAccount: {}, error: json.error };
  const parsed = LikedPostsFileSchema.safeParse(json.data);
  if (!parsed.success) {
    return { count: 0, byAccount: {}, error: "Unexpected likes JSON structure." };
  }
  const items = parsed.data.likes_media_likes ?? [];
  const byAccount: Record<string, number> = {};
  for (const entry of items) {
    const first = entry.string_list_data[0];
    const handle = normalizeUsername(entry.title || first?.value, first?.href);
    if (handle) {
      byAccount[handle] = (byAccount[handle] ?? 0) + 1;
    }
  }
  return { count: items.length, byAccount };
}

export function parseCommentsCountJson(rawText: string): {
  count: number;
  byAccount: Record<string, number>;
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, byAccount: {}, error: json.error };
  const parsed = CommentsFileSchema.safeParse(json.data);
  if (!parsed.success) {
    return { count: 0, byAccount: {}, error: "Unexpected comments JSON structure." };
  }
  const entries = Array.isArray(parsed.data)
    ? parsed.data
    : parsed.data.comments_media_comments ?? [];

  const byAccount: Record<string, number> = {};
  for (const entry of entries) {
    // Only extract the target media owner handle — NEVER store comment text
    const owner = entry.string_map_data?.["Media Owner"]?.value;
    const handle = normalizeUsername(owner);
    if (handle) {
      byAccount[handle] = (byAccount[handle] ?? 0) + 1;
    }
  }
  return { count: entries.length, byAccount };
}

export function parseSavedCountJson(rawText: string): { count: number; error?: string } {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, error: json.error };
  const parsed = SavedPostsFileSchema.safeParse(json.data);
  if (!parsed.success) return { count: 0, error: "Unexpected saved JSON structure." };
  return { count: parsed.data.saved_saved_media?.length ?? 0 };
}

/**
 * SEC-DATA-04 & FR-STAT-04:
 * Counts messages in a thread WITHOUT parsing, returning, or storing any message text.
 */
export function parseMessageCountOnlyJson(rawText: string): {
  count: number;
  participants: string[];
  lastTimestampMs: number | null;
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, participants: [], lastTimestampMs: null, error: json.error };
  const parsed = MessageThreadMetaSchema.safeParse(json.data);
  if (!parsed.success) {
    return {
      count: 0,
      participants: [],
      lastTimestampMs: null,
      error: "Unexpected message thread JSON structure.",
    };
  }
  const messages = parsed.data.messages ?? [];
  let maxTs = 0;
  for (const m of messages) {
    if (typeof m.timestamp_ms === "number" && m.timestamp_ms > maxTs) {
      maxTs = m.timestamp_ms;
    }
  }
  const participants = (parsed.data.participants ?? [])
    .map((p) => decodeIgString(p.name).trim())
    .filter(Boolean)
    .slice(0, 10);

  return {
    count: messages.length,
    participants,
    lastTimestampMs: maxTs > 0 ? maxTs : null,
  };
}
