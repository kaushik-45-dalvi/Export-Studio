import { describe, expect, it } from "vitest";
import {
  parseCommentsCountJson,
  parseLikesCountJson,
  parseMessageCountOnlyJson,
} from "@/lib/parsers/activity";
import {
  buildTimeMachine,
  computeFriendshipScores,
  computePersonality,
  computeVibeCheck,
  computeWrappedSummary,
} from "@/lib/analytics/studio";
import type { MediaLike } from "@/lib/analytics/insights";

const SAMPLE_MEDIA: MediaLike[] = [
  { id: "1", type: "post", takenAt: "2024-12-31T20:00:00Z", caption: "First #dayone", filePath: "media/1.jpg" },
  { id: "2", type: "reel", takenAt: "2025-10-12T21:00:00Z", caption: "Autumn #monochrome", filePath: "media/2.mp4" },
  { id: "3", type: "reel", takenAt: "2026-10-15T22:00:00Z", caption: "Night reel #sketch", filePath: "media/3.mp4" },
  { id: "4", type: "story", takenAt: "2026-11-15T20:30:00Z", caption: "Late story", filePath: "media/4.jpg" },
  { id: "5", type: "post", takenAt: "2026-12-31T21:30:00Z", caption: "Year end #sketch #design", filePath: "media/5.jpg" },
  { id: "6", type: "reel", takenAt: "2026-12-10T23:00:00Z", caption: "Another reel #sketch", filePath: "media/6.mp4" },
];

describe("Extended privacy-safe interaction parsers", () => {
  it("counts likes per account safely", () => {
    const raw = JSON.stringify({
      likes_media_likes: [
        { title: "maya", string_list_data: [{ href: "https://instagram.com/maya", timestamp: 1700000000 }] },
        { title: "maya", string_list_data: [{ href: "https://instagram.com/maya", timestamp: 1700000100 }] },
        { title: "leo", string_list_data: [{ href: "https://instagram.com/leo", timestamp: 1700000200 }] },
      ],
    });
    const res = parseLikesCountJson(raw);
    expect(res.count).toBe(3);
    expect(res.byAccount).toEqual({ maya: 2, leo: 1 });
  });

  it("extracts comment target owners without leaking comment text", () => {
    const raw = JSON.stringify([
      {
        string_map_data: {
          Comment: { value: "PRIVATE SECRET COMMENT", timestamp: 1700000000 },
          "Media Owner": { value: "maya" },
        },
      },
    ]);
    const res = parseCommentsCountJson(raw);
    expect(res.count).toBe(1);
    expect(res.byAccount).toEqual({ maya: 1 });
    expect(JSON.stringify(res)).not.toContain("PRIVATE SECRET");
  });

  it("extracts DM participant names and counts without leaking message content", () => {
    const raw = JSON.stringify({
      participants: [{ name: "Owner" }, { name: "maya" }],
      messages: [
        { timestamp_ms: 1700000000000, content: "TOP SECRET DM TEXT" },
        { timestamp_ms: 1700000005000, content: "ANOTHER SECRET" },
      ],
    });
    const res = parseMessageCountOnlyJson(raw);
    expect(res.count).toBe(2);
    expect(res.participants).toEqual(["Owner", "maya"]);
    expect(res.lastTimestampMs).toBe(1700000005000);
    expect(JSON.stringify(res)).not.toContain("SECRET");
  });
});

describe("Discover, Memories & Wrapped engines", () => {
  it("computes a deterministic Instagram Personality with 4 bounded traits", () => {
    const p = computePersonality({
      followers: 120,
      following: 100,
      mutuals: 80,
      media: SAMPLE_MEDIA,
      activity: { likesGiven: 40, commentsMade: 10, savedItems: 5, messageThreads: 2, messagesCount: 60 },
    });
    expect(p.code).toMatch(/^[ND]-[MS]-[CO]-[BW]$/);
    expect(p.title.length).toBeGreaterThan(3);
    expect(p.traits).toHaveLength(4);
    for (const t of p.traits) {
      expect(t.rightPercent).toBeGreaterThanOrEqual(0);
      expect(t.rightPercent).toBeLessThanOrEqual(100);
    }
    expect(p.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it("ranks Friendship Score accurately from interactions and handles relationship-only fallback", () => {
    const followers = [
      { username: "maya", profileUrl: "https://www.instagram.com/maya/", followedAt: null },
      { username: "leo", profileUrl: "https://www.instagram.com/leo/", followedAt: null },
    ];
    const following = [...followers];
    const interactions = [
      { label: "maya", isHandle: true, likes: 20, comments: 5, messages: 120, threads: 1, lastActiveAt: null },
      { label: "leo", isHandle: true, likes: 5, comments: 0, messages: 10, threads: 1, lastActiveAt: null },
    ];

    const ranked = computeFriendshipScores(interactions, followers, following);
    expect(ranked.source).toBe("interactions");
    expect(ranked.items[0]?.displayName).toBe("maya");
    expect(ranked.items[0]?.score).toBe(100);
    expect(ranked.items[0]?.tier).toBe("Inner Circle");
    expect(ranked.items[0]?.profileUrl).toBe("https://www.instagram.com/maya/");

    const fallback = computeFriendshipScores([], followers, following);
    expect(fallback.source).toBe("relationships_only");
    expect(fallback.items).toHaveLength(2);
  });

  it("builds Time Machine with exact On This Day matches, first post, and year groups", () => {
    const tm = buildTimeMachine(SAMPLE_MEDIA, { month: 11, day: 31 }); // Dec 31
    expect(tm.matchMode).toBe("exact_day");
    expect(tm.onThisDay).toHaveLength(2);
    expect(tm.firstPost?.id).toBe("1");
    expect(tm.years.map((y) => y.year)).toEqual([2026, 2025, 2024]);

    const sameMonth = buildTimeMachine(SAMPLE_MEDIA, { month: 9, day: 2 }); // Oct (no day 2)
    expect(sameMonth.matchMode).toBe("same_month");
    expect(sameMonth.onThisDay.length).toBeGreaterThanOrEqual(1);
  });

  it("computes Wrapped yearly summary accurately", () => {
    const wrapped2026 = computeWrappedSummary({
      year: "2026",
      media: SAMPLE_MEDIA,
      activity: { likesGiven: 100, commentsMade: 20, savedItems: 15, messageThreads: 2, messagesCount: 90 },
      followers: 120,
      following: 100,
      mutuals: 75,
    });
    expect(wrapped2026.yearLabel).toBe("2026");
    expect(wrapped2026.totalMedia).toBe(4);
    expect(wrapped2026.topFormat).toBe("Reels");
    expect(wrapped2026.busiestMonth).toBe("Dec");
    expect(wrapped2026.longestMonthStreak).toBe(3); // Oct, Nov, Dec 2026
    expect(wrapped2026.mutualPct).toBe(75);
    expect(wrapped2026.topHashtags[0]).toEqual({ tag: "#sketch", count: 3 });
  });

  it("computes Gen-Z Vibe Check (Aura Score, Roasts, Green/Red Flags) with zero third-party usernames", () => {
    const vibe = computeVibeCheck({
      followers: 150,
      following: 120,
      mutuals: 90,
      notFollowingBack: 30,
      media: SAMPLE_MEDIA,
      activity: {
        likesGiven: 180,
        commentsMade: 24,
        savedItems: 42,
        messageThreads: 4,
        messagesCount: 160,
      },
      personalityTitle: "Nocturnal Reels Architect",
    });

    expect(vibe.auraScore).toBeGreaterThanOrEqual(120);
    expect(vibe.auraScore).toBeLessThanOrEqual(1000);
    expect(vibe.auraTier.length).toBeGreaterThan(3);
    expect(vibe.roasts.length).toBeGreaterThanOrEqual(1);
    expect(vibe.roasts.length).toBeLessThanOrEqual(3);
    expect(vibe.greenFlags.length).toBeGreaterThanOrEqual(1);
    expect(vibe.greenFlags.length).toBeLessThanOrEqual(3);
    expect(vibe.redFlags.length).toBeGreaterThanOrEqual(1);
    expect(vibe.redFlags.length).toBeLessThanOrEqual(3);
    expect(vibe.challengeText).toContain("https://export-studio.web.app");
    expect(vibe.challengeText).toContain(String(vibe.auraScore));
    expect(vibe.challengeText).toContain(vibe.auraTier);
    expect(vibe.challengeText).not.toContain("@");

    const minimal = computeVibeCheck({
      followers: 0,
      following: 0,
      mutuals: 0,
      notFollowingBack: 0,
      media: [],
      activity: null,
      personalityTitle: "Quiet Curator",
    });
    expect(minimal.auraScore).toBeGreaterThanOrEqual(120);
    expect(minimal.auraScore).toBeLessThanOrEqual(1000);
    expect(minimal.roasts.length).toBe(1);
    expect(minimal.greenFlags.length).toBe(1);
    expect(minimal.redFlags.length).toBe(1);
  });
});
