import {
  CommentsFileSchema,
  LikedPostsFileSchema,
  MessageThreadMetaSchema,
  SavedPostsFileSchema,
} from "@/lib/schemas/export";
import { safeJsonParse } from "./utils";

export function parseLikesCountJson(rawText: string): { count: number; error?: string } {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, error: json.error };
  const parsed = LikedPostsFileSchema.safeParse(json.data);
  if (!parsed.success) return { count: 0, error: "Unexpected likes JSON structure." };
  return { count: parsed.data.likes_media_likes?.length ?? 0 };
}

export function parseCommentsCountJson(rawText: string): { count: number; error?: string } {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, error: json.error };
  const parsed = CommentsFileSchema.safeParse(json.data);
  if (!parsed.success) return { count: 0, error: "Unexpected comments JSON structure." };
  if (Array.isArray(parsed.data)) {
    return { count: parsed.data.length };
  }
  return { count: parsed.data.comments_media_comments?.length ?? 0 };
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
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { count: 0, error: json.error };
  const parsed = MessageThreadMetaSchema.safeParse(json.data);
  if (!parsed.success) return { count: 0, error: "Unexpected message thread JSON structure." };
  return { count: parsed.data.messages?.length ?? 0 };
}
