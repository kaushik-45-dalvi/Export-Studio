"use client";

import Dexie, { type EntityTable } from "dexie";
import type { ActivityCounts, InteractionEntry, ParsedExportResult, PostingStats } from "@/lib/parsers";

export interface ImportRecord {
  id: string;
  label: string;
  importedAt: string;
  exportCreatedAt: string | null;
  parserVersion: string;
  fileSizeBytes: number;
  counts: {
    followers: number;
    following: number;
    posts: number;
    reels: number;
    stories: number;
    likesGiven: number;
    commentsMade: number;
    savedItems: number;
    messagesCount: number;
    messageThreads: number;
  };
  skippedFiles: Array<{ path: string; reason: string }>;
}

export interface StoredAccountRecord {
  pk?: number;
  importId: string;
  username: string;
  profileUrl: string;
  followedAt: string | null;
}

export interface StoredMediaRecord {
  pk?: number;
  importId: string;
  id: string;
  type: "post" | "reel" | "story";
  takenAt: string | null;
  caption: string;
  filePath: string;
}

export interface StatsCacheRecord {
  pk?: number;
  importId: string;
  key: string;
  value: PostingStats | ActivityCounts | InteractionEntry[];
}

export interface SettingRecord {
  key: string;
  value: string;
}

export interface LicenseRecord {
  key: string;
  token: string;
  plan: "free" | "pro";
  expiresAt: string | null;
}

export type AccountTagType = "keep" | "close" | "brand" | "review";

export interface AccountTagRecord {
  username: string;
  tag: AccountTagType;
  updatedAt: string;
}

export interface ProfileRecord {
  id: string;
  name: string;
  createdAt: string;
}

export type ScheduledPostType = "reel" | "story" | "carousel" | "image";
export type ScheduledPostStatus = "draft" | "scheduled" | "published";

export interface DraftMediaBlob {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
}

export interface ScheduledPostRecord {
  id: string;
  title: string;
  caption: string;
  hashtags: string;
  postType: ScheduledPostType;
  status: ScheduledPostStatus;
  scheduledAt: string | null; // ISO timestamp
  publishedAt: string | null; // ISO timestamp
  mediaItems: DraftMediaBlob[];
  notes: string;
  reminderSent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedCaptionRecord {
  id: string;
  title: string;
  body: string;
  category: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HashtagCollectionRecord {
  id: string;
  name: string;
  tags: string[];
  updatedAt: string;
}

export interface CaptionTemplateRecord {
  id: string;
  name: string;
  category: string;
  body: string;
  updatedAt: string;
}

class ExportStudioDB extends Dexie {
  imports!: EntityTable<ImportRecord, "id">;
  followers!: EntityTable<StoredAccountRecord, "pk">;
  following!: EntityTable<StoredAccountRecord, "pk">;
  media!: EntityTable<StoredMediaRecord, "pk">;
  stats_cache!: EntityTable<StatsCacheRecord, "pk">;
  settings!: EntityTable<SettingRecord, "key">;
  license!: EntityTable<LicenseRecord, "key">;
  account_tags!: EntityTable<AccountTagRecord, "username">;
  profiles!: EntityTable<ProfileRecord, "id">;
  scheduled_posts!: EntityTable<ScheduledPostRecord, "id">;
  saved_captions!: EntityTable<SavedCaptionRecord, "id">;
  hashtag_collections!: EntityTable<HashtagCollectionRecord, "id">;
  caption_templates!: EntityTable<CaptionTemplateRecord, "id">;

  constructor() {
    super("export-studio-local-db");
    this.version(1).stores({
      imports: "id, importedAt, label",
      followers: "++pk, importId, username, [importId+username]",
      following: "++pk, importId, username, [importId+username]",
      media: "++pk, importId, type, takenAt, id",
      stats_cache: "++pk, importId, key, [importId+key]",
      settings: "key",
      license: "key",
    });
    this.version(2).stores({
      imports: "id, importedAt, label",
      followers: "++pk, importId, username, [importId+username]",
      following: "++pk, importId, username, [importId+username]",
      media: "++pk, importId, type, takenAt, id",
      stats_cache: "++pk, importId, key, [importId+key]",
      settings: "key",
      license: "key",
      account_tags: "username, tag, updatedAt",
      profiles: "id, name, createdAt",
    });
    this.version(3).stores({
      imports: "id, importedAt, label",
      followers: "++pk, importId, username, [importId+username]",
      following: "++pk, importId, username, [importId+username]",
      media: "++pk, importId, type, takenAt, id",
      stats_cache: "++pk, importId, key, [importId+key]",
      settings: "key",
      license: "key",
      account_tags: "username, tag, updatedAt",
      profiles: "id, name, createdAt",
      scheduled_posts: "id, scheduledAt, status, postType, updatedAt",
      saved_captions: "id, isFavorite, category, updatedAt",
      hashtag_collections: "id, name, updatedAt",
      caption_templates: "id, name, category, updatedAt",
    });
  }
}

export const db = new ExportStudioDB();

export async function saveImportToDB(
  id: string,
  label: string,
  fileSizeBytes: number,
  parsed: ParsedExportResult
): Promise<ImportRecord> {
  const posts = parsed.media.filter((m) => m.type === "post").length;
  const reels = parsed.media.filter((m) => m.type === "reel").length;
  const stories = parsed.media.filter((m) => m.type === "story").length;

  const record: ImportRecord = {
    id,
    label: label.trim() || `Import ${new Date().toLocaleDateString()}`,
    importedAt: new Date().toISOString(),
    exportCreatedAt: parsed.exportCreatedAt,
    parserVersion: parsed.parserVersion,
    fileSizeBytes,
    counts: {
      followers: parsed.followers.length,
      following: parsed.following.length,
      posts,
      reels,
      stories,
      likesGiven: parsed.activity.likesGiven,
      commentsMade: parsed.activity.commentsMade,
      savedItems: parsed.activity.savedItems,
      messagesCount: parsed.activity.messagesCount,
      messageThreads: parsed.activity.messageThreads,
    },
    skippedFiles: parsed.skippedFiles,
  };

  await db.transaction(
    "rw",
    [db.imports, db.followers, db.following, db.media, db.stats_cache],
    async () => {
      await db.imports.put(record);
      if (parsed.followers.length > 0) {
        await db.followers.bulkAdd(
          parsed.followers.map((a) => ({
            importId: id,
            username: a.username,
            profileUrl: a.profileUrl,
            followedAt: a.followedAt,
          }))
        );
      }
      if (parsed.following.length > 0) {
        await db.following.bulkAdd(
          parsed.following.map((a) => ({
            importId: id,
            username: a.username,
            profileUrl: a.profileUrl,
            followedAt: a.followedAt,
          }))
        );
      }
      if (parsed.media.length > 0) {
        await db.media.bulkAdd(
          parsed.media.map((m) => ({
            importId: id,
            id: m.id,
            type: m.type,
            takenAt: m.takenAt,
            caption: m.caption,
            filePath: m.filePath,
          }))
        );
      }
      await db.stats_cache.bulkAdd([
        { importId: id, key: "postingStats", value: parsed.postingStats },
        { importId: id, key: "activity", value: parsed.activity },
        { importId: id, key: "interactions", value: parsed.interactions },
      ]);
    }
  );

  return record;
}

export async function deleteImportFromDB(importId: string): Promise<void> {
  await db.transaction(
    "rw",
    [db.imports, db.followers, db.following, db.media, db.stats_cache],
    async () => {
      await db.imports.delete(importId);
      await db.followers.where("importId").equals(importId).delete();
      await db.following.where("importId").equals(importId).delete();
      await db.media.where("importId").equals(importId).delete();
      await db.stats_cache.where("importId").equals(importId).delete();
    }
  );
}

/**
 * SEC-DATA-05: Clears IndexedDB, Cache Storage, and session storage.
 */
export async function deleteAllLocalData(): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.imports,
      db.followers,
      db.following,
      db.media,
      db.stats_cache,
      db.settings,
      db.license,
      db.account_tags,
      db.profiles,
      db.scheduled_posts,
      db.saved_captions,
      db.hashtag_collections,
      db.caption_templates,
    ],
    async () => {
      await db.imports.clear();
      await db.followers.clear();
      await db.following.clear();
      await db.media.clear();
      await db.stats_cache.clear();
      await db.settings.clear();
      await db.license.clear();
      await db.account_tags.clear();
      await db.profiles.clear();
      await db.scheduled_posts.clear();
      await db.saved_captions.clear();
      await db.hashtag_collections.clear();
      await db.caption_templates.clear();
    }
  );

  if (typeof window !== "undefined" && "caches" in window) {
    const keys = await window.caches.keys();
    await Promise.all(keys.map((k) => window.caches.delete(k)));
  }

  if (typeof window !== "undefined" && window.sessionStorage) {
    window.sessionStorage.clear();
  }
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem("export-studio-recent-emojis");
  }
}
