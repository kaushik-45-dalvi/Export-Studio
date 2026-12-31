import { strToU8, zipSync } from "fflate";

const BASE_TIME = Math.floor(new Date("2026-12-20T18:30:00Z").getTime() / 1000);

function unixFromIso(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}

function makeEntry(username: string, daysAgo: number) {
  return {
    title: username,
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
 * Generates a realistic multi-year synthetic Instagram JSON export ZIP completely in memory.
 * Powers 1-click Demo Mode across Wrapped, Time Machine, Personality, Friendship Score & Stats.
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
    variant === "earlier" ? [...mutuals, ...fans, ...unfollowedInLater] : [...mutuals, ...fans];

  const notFollowingBack = [
    "museum.of.design",
    "typo.archive",
    "architecture.daily",
    "lens.journal",
    "print.makers",
  ];

  const followingList = [...mutuals, ...notFollowingBack];

  const posts = [
    { uri: "media/posts/202612/sketch_01.jpg", caption: "Midnight graphite study by the window #sketch #monochrome", date: "2026-12-18T21:15:00Z" },
    { uri: "media/posts/202611/sketch_02.jpg", caption: "Architectural lines after rain #architecture #design", date: "2026-11-22T19:40:00Z" },
    { uri: "media/posts/202610/sketch_03.jpg", caption: "Weekend sketchbook flip-through #inktober #sketch", date: "2026-10-14T20:05:00Z" },
    { uri: "media/posts/202609/sketch_04.jpg", caption: "Crosshatching practice on heavy cotton paper #sketch #paper", date: "2026-09-09T18:20:00Z" },
    { uri: "media/posts/202608/sketch_05.jpg", caption: "Corner café geometry lines #minimal #design", date: "2026-08-17T10:15:00Z" },
    { uri: "media/posts/202512/archive_2025_01.jpg", caption: "Last December rooftop lights #throwback #2025 #minimal", date: "2025-12-31T20:30:00Z" },
    { uri: "media/posts/202507/archive_2025_02.jpg", caption: "Coastal film frames from July #35mm #travel", date: "2025-07-12T17:45:00Z" },
    { uri: "media/posts/202412/first_post_2024.jpg", caption: "Very first post on this archive #dayone #sketch", date: "2024-12-31T18:00:00Z" },
  ];

  const reels = [
    { uri: "media/reels/202612/reel_01.mp4", caption: "15-second ink wash timelapse #timelapse #reels", date: "2026-12-08T21:50:00Z" },
    { uri: "media/reels/202610/reel_02.mp4", caption: "Packing my travel sketchbook #minimal #reels", date: "2026-10-25T19:10:00Z" },
    { uri: "media/reels/202607/reel_03.mp4", caption: "Late-night desk reset #studio #setup", date: "2026-07-19T22:00:00Z" },
    { uri: "media/reels/202510/reel_2025.mp4", caption: "Autumn walk reel in B&W #monochrome", date: "2025-10-12T18:45:00Z" },
  ];

  const stories = [
    { uri: "media/stories/202612/story_01.jpg", caption: "Desk setup before midnight", date: "2026-12-27T21:30:00Z" },
    { uri: "media/stories/202612/story_02.jpg", caption: "Testing new 4B charcoal pencil", date: "2026-12-21T20:10:00Z" },
    { uri: "media/stories/202611/story_03.jpg", caption: "Paper grain close-up", date: "2026-11-11T19:00:00Z" },
  ];

  // Weighted likes across mutual accounts for realistic Friendship Score ranking
  const likeTargets: string[] = [
    ...Array<string>(28).fill("sketchbook.maya"),
    ...Array<string>(22).fill("filmgrain.leo"),
    ...Array<string>(19).fill("studio.nina"),
    ...Array<string>(15).fill("analog.arjun"),
    ...Array<string>(12).fill("ink.and.paper"),
    ...Array<string>(9).fill("rooftop.chai"),
    ...Array<string>(7).fill("ceramic.sora"),
    ...Array<string>(6).fill("minimal.kiran"),
    ...Array<string>(5).fill("vinyl.tuesday"),
    ...Array<string>(4).fill("botanical.zoe"),
    ...Array<string>(3).fill("museum.of.design"),
    ...Array<string>(12).fill("coffee.and.lines"),
  ];

  const commentOwners = [
    "sketchbook.maya",
    "sketchbook.maya",
    "sketchbook.maya",
    "sketchbook.maya",
    "sketchbook.maya",
    "filmgrain.leo",
    "filmgrain.leo",
    "filmgrain.leo",
    "studio.nina",
    "studio.nina",
    "analog.arjun",
    "ink.and.paper",
    "rooftop.chai",
    "coffee.and.lines",
  ];

  const makeThread = (friend: string, count: number, daysAgo: number) =>
    strToU8(
      JSON.stringify(
        {
          participants: [{ name: "Demo Owner" }, { name: friend }],
          messages: Array.from({ length: count }, (_, i) => ({
            sender_name: i % 2 === 0 ? "Demo Owner" : friend,
            timestamp_ms: (BASE_TIME - daysAgo * 86400 - i * 1800) * 1000,
            content: "Private text that the parser strictly ignores",
          })),
        },
        null,
        2
      )
    );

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
          creation_timestamp: unixFromIso(p.date),
          media: [
            {
              uri: p.uri,
              creation_timestamp: unixFromIso(p.date),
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
                creation_timestamp: unixFromIso(r.date),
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
            creation_timestamp: unixFromIso(s.date),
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
          likes_media_likes: likeTargets.map((u, i) => makeEntry(u, i + 1)),
        },
        null,
        2
      )
    ),
    "your_instagram_activity/comments/post_comments_1.json": strToU8(
      JSON.stringify(
        commentOwners.map((owner, i) => ({
          string_map_data: {
            Comment: { value: "Private comment text ignored", timestamp: BASE_TIME - i * 86400 },
            "Media Owner": { value: owner },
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
    "your_instagram_activity/messages/inbox/sketchbook_maya/message_1.json": makeThread("sketchbook.maya", 142, 1),
    "your_instagram_activity/messages/inbox/filmgrain_leo/message_1.json": makeThread("filmgrain.leo", 96, 3),
    "your_instagram_activity/messages/inbox/studio_nina/message_1.json": makeThread("studio.nina", 58, 7),
    "your_instagram_activity/messages/inbox/rooftop_chai/message_1.json": makeThread("rooftop.chai", 34, 12),
  };

  const bytes = zipSync(zipFiles, { level: 6 });
  const name =
    variant === "earlier"
      ? "sample_ig_export_oct_2026.zip"
      : "sample_ig_export_dec_2026.zip";
  return new File([bytes], name, { type: "application/zip" });
}
