import { z } from "zod";

/**
 * Zod schemas for Instagram JSON exports (NFR-MNT-02, SEC-FILE-04).
 * Unknown fields are ignored safely. Message text is never parsed.
 */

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
    media_list_data: z.array(z.unknown()).optional(),
    string_list_data: z.array(StringListItemSchema).min(1),
  })
  .passthrough();

export const FollowersFileSchema = z.union([
  z.array(FollowerEntrySchema),
  z
    .object({
      relationships_followers: z.array(FollowerEntrySchema),
    })
    .passthrough(),
]);

export const FollowingFileSchema = z.union([
  z
    .object({
      relationships_following: z.array(FollowerEntrySchema),
    })
    .passthrough(),
  z.array(FollowerEntrySchema),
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
    media: z.array(MediaItemSchema).optional(),
    title: z.string().max(5000).optional(),
    creation_timestamp: z.number().finite().nonnegative().optional(),
  })
  .passthrough();

export const PostsFileSchema = z.array(PostEntrySchema);

export const ReelsFileSchema = z
  .object({
    ig_reels_media: z
      .array(
        z
          .object({
            media: z.array(MediaItemSchema).optional(),
          })
          .passthrough()
      )
      .optional(),
  })
  .passthrough();

export const StoriesFileSchema = z
  .object({
    ig_stories: z.array(MediaItemSchema).optional(),
  })
  .passthrough();

export const LikedPostsFileSchema = z
  .object({
    likes_media_likes: z.array(FollowerEntrySchema).optional(),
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
    media_list_data: z.array(z.unknown()).optional(),
  })
  .passthrough();

export const CommentsFileSchema = z.union([
  z.array(CommentsEntrySchema),
  z
    .object({
      comments_media_comments: z.array(CommentsEntrySchema).optional(),
    })
    .passthrough(),
]);

export const SavedPostsFileSchema = z
  .object({
    saved_saved_media: z.array(z.unknown()).optional(),
  })
  .passthrough();

/**
 * SEC-DATA-04: Message files are inspected for counts ONLY.
 * Content fields are stripped / ignored by schema.
 */
export const MessageThreadMetaSchema = z
  .object({
    participants: z.array(z.object({ name: z.string().optional() }).passthrough()).optional(),
    messages: z
      .array(
        z
          .object({
            timestamp_ms: z.number().finite().nonnegative().optional(),
          })
          .strip()
      )
      .optional(),
  })
  .strip();

export type FollowerEntry = z.infer<typeof FollowerEntrySchema>;
