import { PostsFileSchema, ReelsFileSchema, StoriesFileSchema } from "@/lib/schemas/export";
import { decodeIgString, safeJsonParse, toIsoDate } from "./utils";

export type MediaType = "post" | "reel" | "story";

export interface ParsedMediaItem {
  id: string;
  type: MediaType;
  takenAt: string | null;
  caption: string;
  filePath: string;
}

function makeMediaId(type: MediaType, filePath: string, index: number): string {
  return `${type}_${index}_${filePath.replace(/[^a-zA-Z0-9]/g, "_").slice(-32)}`;
}

export function parsePostsJson(rawText: string): {
  items: ParsedMediaItem[];
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { items: [], error: `Malformed JSON: ${json.error}` };

  const parsed = PostsFileSchema.safeParse(json.data);
  if (!parsed.success) return { items: [], error: "Unexpected posts JSON structure." };

  const items: ParsedMediaItem[] = [];
  parsed.data.forEach((post, postIdx) => {
    const list = post.media ?? [];
    list.forEach((media, mIdx) => {
      const caption = decodeIgString(media.title || post.title || "").slice(0, 2000);
      const takenAt = toIsoDate(media.creation_timestamp ?? post.creation_timestamp);
      items.push({
        id: makeMediaId("post", media.uri, postIdx * 100 + mIdx),
        type: "post",
        takenAt,
        caption,
        filePath: media.uri.replace(/\\/g, "/"),
      });
    });
  });

  return { items };
}

export function parseReelsJson(rawText: string): {
  items: ParsedMediaItem[];
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { items: [], error: `Malformed JSON: ${json.error}` };

  const parsed = ReelsFileSchema.safeParse(json.data);
  if (!parsed.success) return { items: [], error: "Unexpected reels JSON structure." };

  const items: ParsedMediaItem[] = [];
  (parsed.data.ig_reels_media ?? []).forEach((group, gIdx) => {
    (group.media ?? []).forEach((media, mIdx) => {
      items.push({
        id: makeMediaId("reel", media.uri, gIdx * 100 + mIdx),
        type: "reel",
        takenAt: toIsoDate(media.creation_timestamp),
        caption: decodeIgString(media.title || "").slice(0, 2000),
        filePath: media.uri.replace(/\\/g, "/"),
      });
    });
  });

  return { items };
}

export function parseStoriesJson(rawText: string): {
  items: ParsedMediaItem[];
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) return { items: [], error: `Malformed JSON: ${json.error}` };

  const parsed = StoriesFileSchema.safeParse(json.data);
  if (!parsed.success) return { items: [], error: "Unexpected stories JSON structure." };

  const items: ParsedMediaItem[] = [];
  (parsed.data.ig_stories ?? []).forEach((media, idx) => {
    items.push({
      id: makeMediaId("story", media.uri, idx),
      type: "story",
      takenAt: toIsoDate(media.creation_timestamp),
      caption: decodeIgString(media.title || "").slice(0, 2000),
      filePath: media.uri.replace(/\\/g, "/"),
    });
  });

  return { items };
}
