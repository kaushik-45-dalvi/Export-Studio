import { z } from "zod";

/**
 * Zod schemas for Instagram JSON exports (NFR-MNT-02, SEC-FILE-04).
 * Unknown fields are ignored safely. Message text is never parsed.
 */

const MAX_LIST_ITEMS = 250_000;
const MAX_MEDIA_ITEMS = 100_000;

export const StringListItemSchema = z
  .object({
    href: z.string().max(1000).optional(),
    value: z.string().max(255).optional(),
    timestamp: z.number().finite().nonnegative().optional(),
  })
  .passthrough();

export const FollowerEntrySchema = z
  .object({
    title: z.string().max(255).optional(),
    media_list_data: z.array(z.unknown()).max(100).optional(),
    string_list_data: z.array(StringListItemSchema).min(1).max(100),
  })
  .passthrough();

export const FollowersFileSchema = z.union([
  z.array(FollowerEntrySchema).max(MAX_LIST_ITEMS),
  z
    .object({
      relationships_followers: z.array(FollowerEntrySchema).max(MAX_LIST_ITEMS),
    })
    .passthrough(),
]);

export const FollowingFileSchema = z.union([
  z
    .object({
      relationships_following: z.array(FollowerEntrySchema).max(MAX_LIST_ITEMS),
    })
    .passthrough(),
  z.array(FollowerEntrySchema).max(MAX_LIST_ITEMS),
]);

export const MediaItemSchema = z
  .object({
    uri: z.string().max(1000),
    creation_timestamp: z.number().finite().nonnegative().optional(),
    title: z.string().max(5000).optional(),
    media_metadata: z.record(z.unknown()).optional(),
  })
  .passthrough();

export const PostEntrySchema = z
  .object({
    media: z.array(MediaItemSchema).max(50).optional(),
    title: z.string().max(5000).optional(),
    creation_timestamp: z.number().finite().nonnegative().optional(),
  })
  .passthrough();

export const PostsFileSchema = z.array(PostEntrySchema).max(MAX_MEDIA_ITEMS);

export const ReelsFileSchema = z
  .object({
    ig_reels_media: z
      .array(
        z
          .object({
            media: z.array(MediaItemSchema).max(20).optional(),
          })
          .passthrough()
      )
      .max(MAX_MEDIA_ITEMS)
      .optional(),
  })
  .passthrough();

export const StoriesFileSchema = z
  .object({
    ig_stories: z.array(MediaItemSchema).max(MAX_MEDIA_ITEMS).optional(),
  })
  .passthrough();

export const LikedPostsFileSchema = z
  .object({
    likes_media_likes: z.array(FollowerEntrySchema).max(MAX_LIST_ITEMS).optional(),
  })
  .passthrough();

export const CommentsEntrySchema = z
  .object({
    string_map_data: z
      .record(
        z
          .object({
            value: z.string().max(2000).optional(),
            timestamp: z.number().finite().nonnegative().optional(),
          })
          .passthrough()
      )
      .optional(),
    media_list_data: z.array(z.unknown()).max(100).optional(),
  })
  .passthrough();

export const CommentsFileSchema = z.union([
  z.array(CommentsEntrySchema).max(MAX_LIST_ITEMS),
  z
    .object({
      comments_media_comments: z.array(CommentsEntrySchema).max(MAX_LIST_ITEMS).optional(),
    })
    .passthrough(),
]);

export const SavedPostsFileSchema = z
  .object({
    saved_saved_media: z.array(z.unknown()).max(MAX_LIST_ITEMS).optional(),
  })
  .passthrough();

/**
 * SEC-DATA-04: Message files are inspected for counts ONLY.
 * Content fields are stripped / ignored by schema.
 */
export const MessageThreadMetaSchema = z
  .object({
    participants: z
      .array(z.object({ name: z.string().max(255).optional() }).passthrough())
      .max(500)
      .optional(),
    messages: z
      .array(
        z
          .object({
            timestamp_ms: z.number().finite().nonnegative().optional(),
          })
          .strip()
      )
      .max(MAX_LIST_ITEMS)
      .optional(),
  })
  .strip();

export type FollowerEntry = z.infer<typeof FollowerEntrySchema>;
