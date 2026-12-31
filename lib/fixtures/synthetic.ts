import { strToU8, zipSync } from "fflate";

const BASE_TIME = Math.floor(new Date("2026-10-15T12:00:00Z").getTime() / 1000);

function makeEntry(username: string, daysAgo: number) {
  return {
    title: "",
    media_list_data: [],
    string_list_data: [
      {
        href: `https://www.instagram.com/${username}`,
        value: username,
        timestamp: BASE_TIME - daysAgo * 86400,
      },
    ],
  };
}

/**
 * Generates a realistic synthetic Instagram JSON export ZIP completely in memory.
 * Allows users to test the full Import → Insights → Compare → Share flow in one click!
 */
export function createSyntheticExportZip(variant: "earlier" | "later" = "later"): File {
  const mutuals = [
    "sketchbook.maya",
    "filmgrain.leo",
    "coffee.and.lines",
    "studio.nina",
    "analog.arjun",
    "ceramic.sora",
    "ink.and.paper",
    "sunset.walks",
    "urban.notebook",
    "vinyl.tuesday",
    "rooftop.chai",
    "minimal.kiran",
    "botanical.zoe",
    "pixel.to.print",
  ];

  const fans =
    variant === "earlier"
      ? ["lofi.sketcher", "pastel.doodles", "early.supporter"]
      : ["lofi.sketcher", "pastel.doodles", "early.supporter", "new.illustrator", "paper.lanterns"];

  const unfollowedInLater = ["ghost.account", "brand.promo.bot", "silent.watcher"];
  const followersList =
    variant === "earlier"
      ? [...mutuals, ...fans, ...unfollowedInLater]
      : [...mutuals, ...fans];

  const notFollowingBack = [
    "museum.of.design",
    "typo.archive",
    "architecture.daily",
    "lens.journal",
    "print.makers",
  ];

  const followingList = [...mutuals, ...notFollowingBack];

  const posts = [
    { uri: "media/posts/202610/sketch_01.jpg", caption: "Morning graphite study at the window ☕", daysAgo: 4 },
    { uri: "media/posts/202610/sketch_02.jpg", caption: "Color pencil sunset palette inspired by 35mm film", daysAgo: 11 },
    { uri: "media/posts/202609/sketch_03.jpg", caption: "Weekend sketchbook flip-through #inktober", daysAgo: 28 },
    { uri: "media/posts/202609/sketch_04.jpg", caption: "Crosshatching practice on warm cotton paper", daysAgo: 41 },
    { uri: "media/posts/202608/sketch_05.jpg", caption: "Corner café architecture lines", daysAgo: 62 },
    { uri: "media/posts/202607/sketch_06.jpg", caption: "Tiny polaroid frames from the coastal trip", daysAgo: 95 },
  ];

  const reels = [
    { uri: "media/reels/202610/reel_01.mp4", caption: "15-second ink wash timelapse", daysAgo: 9 },
    { uri: "media/reels/202608/reel_02.mp4", caption: "Packing my travel sketchbook", daysAgo: 54 },
  ];

  const stories = [
    { uri: "media/stories/202610/story_01.jpg", caption: "Desk setup before sunset", daysAgo: 2 },
    { uri: "media/stories/202610/story_02.jpg", caption: "Testing new coral pencil", daysAgo: 6 },
    { uri: "media/stories/202609/story_03.jpg", caption: "Paper grain close-up", daysAgo: 18 },
  ];

  const zipFiles: Record<string, Uint8Array> = {
    "connections/followers_and_following/followers_1.json": strToU8(
      JSON.stringify(followersList.map((u, i) => makeEntry(u, i * 5 + 3)), null, 2)
    ),
    "connections/followers_and_following/following.json": strToU8(
      JSON.stringify(
        {
          relationships_following: followingList.map((u, i) => makeEntry(u, i * 6 + 7)),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/content/posts_1.json": strToU8(
      JSON.stringify(
        posts.map((p) => ({
          title: p.caption,
          creation_timestamp: BASE_TIME - p.daysAgo * 86400,
          media: [
            {
              uri: p.uri,
              creation_timestamp: BASE_TIME - p.daysAgo * 86400,
              title: p.caption,
            },
          ],
        })),
        null,
        2
      )
    ),
    "your_instagram_activity/content/reels.json": strToU8(
      JSON.stringify(
        {
          ig_reels_media: reels.map((r) => ({
            media: [
              {
                uri: r.uri,
                creation_timestamp: BASE_TIME - r.daysAgo * 86400,
                title: r.caption,
              },
            ],
          })),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/content/stories.json": strToU8(
      JSON.stringify(
        {
          ig_stories: stories.map((s) => ({
            uri: s.uri,
            creation_timestamp: BASE_TIME - s.daysAgo * 86400,
            title: s.caption,
          })),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/likes/liked_posts.json": strToU8(
      JSON.stringify(
        {
          likes_media_likes: Array.from({ length: 142 }, (_, i) =>
            makeEntry(`creator_${i}`, i + 1)
          ),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/comments/post_comments_1.json": strToU8(
      JSON.stringify(
        Array.from({ length: 38 }, (_, i) => ({
          string_map_data: {
            Comment: { value: "Nice!", timestamp: BASE_TIME - i * 86400 },
          },
        })),
        null,
        2
      )
    ),
    "your_instagram_activity/saved/saved_posts.json": strToU8(
      JSON.stringify(
        {
          saved_saved_media: Array.from({ length: 64 }, (_, i) => ({ title: `Saved ${i}` })),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/messages/inbox/thread_demo/message_1.json": strToU8(
      JSON.stringify(
        {
          participants: [{ name: "Demo User" }, { name: "Friend" }],
          messages: Array.from({ length: 215 }, (_, i) => ({
            sender_name: "Demo",
            timestamp_ms: (BASE_TIME - i * 3600) * 1000,
            content: "Private text that the parser strictly ignores",
          })),
        },
        null,
        2
      )
    ),
  };

  const bytes = zipSync(zipFiles, { level: 6 });
  const name =
    variant === "earlier"
      ? "sample_ig_export_oct_2026.zip"
      : "sample_ig_export_dec_2026.zip";
  return new File([bytes], name, { type: "application/zip" });
}
