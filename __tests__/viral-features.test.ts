import { describe, expect, it } from "vitest";
import {
  ARCHETYPE_CATALOG,
  computeDailyPostingStreak,
  evaluateArchetype,
  extractTopCaptionEmoji,
  type ArchetypeStatsInput,
} from "@/lib/archetypes";
import { hashRoastSeed, ROAST_TEMPLATES, selectRoastLines, type RoastStatsInput } from "@/lib/roasts";
import { buildThrowbackSummary, formatElapsedTime } from "@/lib/throwback";
import {
  computeGroupInsights,
  generateRoomCode,
  GroupMemberStatsSchema,
  isValidRoomCode,
  parseIncomingGroupMessage,
  serializeGroupMessage,
  type GroupMemberStats,
} from "@/lib/group/schema";
import type { MediaLike } from "@/lib/analytics/insights";

function baseArchetypeInput(overrides: Partial<ArchetypeStatsInput> = {}): ArchetypeStatsInput {
  return {
    totalPosts: 10,
    postsCount: 5,
    reelsCount: 3,
    storiesCount: 2,
    postsByMonth: [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1],
    postsByWeekday: [1, 2, 2, 2, 1, 1, 1],
    postsByHour: new Array<number>(24).fill(0).map((_, h) => (h >= 12 && h < 22 ? 1 : 0)),
    longestStreakDays: 2,
    avgCaptionLength: 40,
    likesGiven: 20,
    savedItems: 5,
    followers: 50,
    following: 50,
    mutuals: 25,
    topEmoji: "🔥",
    ...overrides,
  };
}

const BASE_ROAST_INPUT: RoastStatsInput = {
  totalPosts: 12,
  postsCount: 6,
  reelsCount: 4,
  storiesCount: 2,
  pctAfterMidnight: 42,
  pctEarlyMorning: 8,
  weekendPct: 33,
  busiestMonth: "Dec",
  busiestMonthCount: 4,
  peakHour: 23,
  peakDay: "Sun",
  longestStreakDays: 4,
  avgCaptionLength: 32,
  likesGiven: 90,
  savedItems: 22,
  commentsMade: 14,
  followers: 120,
  following: 100,
  mutualPct: 75,
  topEmoji: "📸",
};

describe("Feature 1: Archetype Engine", () => {
  it("defines at least 10 archetypes and returns built-in rarity threshold label", () => {
    expect(ARCHETYPE_CATALOG.length).toBeGreaterThanOrEqual(10);
    const res = evaluateArchetype(baseArchetypeInput());
    expect(res.rarityNote).toBe("based on built-in thresholds");
    expect(res.rarityLabel).toContain("based on built-in thresholds");
    expect(res.howIGotThis.length).toBeGreaterThan(10);
    expect(res.triggerRule.length).toBeGreaterThan(3);
  });

  it("matches specific archetypes deterministically from rule thresholds", () => {
    const streak = evaluateArchetype(baseArchetypeInput({ longestStreakDays: 9 }));
    expect(streak.id).toBe("streak_machine");
    expect(streak.rarity).toBe("Uncommon");

    const superStreak = evaluateArchetype(baseArchetypeInput({ longestStreakDays: 16 }));
    expect(superStreak.id).toBe("streak_machine");
    expect(superStreak.rarity).toBe("Rare");

    const midnightHours = new Array<number>(24).fill(0);
    midnightHours[23] = 4;
    midnightHours[1] = 3;
    midnightHours[14] = 3;
    expect(evaluateArchetype(baseArchetypeInput({ postsByHour: midnightHours })).id).toBe("midnight_poster");

    const earlyHours = new Array<number>(24).fill(0);
    earlyHours[6] = 5;
    earlyHours[15] = 5;
    expect(evaluateArchetype(baseArchetypeInput({ postsByHour: earlyHours })).id).toBe("early_bird");

    expect(evaluateArchetype(baseArchetypeInput({ avgCaptionLength: 120 })).id).toBe("caption_poet");
    expect(evaluateArchetype(baseArchetypeInput({ likesGiven: 200, totalPosts: 4 })).id).toBe("ghost_liker");
    expect(evaluateArchetype(baseArchetypeInput({ savedItems: 40, totalPosts: 10 })).id).toBe("quiet_archivist");
    expect(evaluateArchetype(baseArchetypeInput({ totalPosts: 10, postsCount: 3, reelsCount: 6, storiesCount: 1 })).id).toBe("reel_rocket");
    expect(evaluateArchetype(baseArchetypeInput({ totalPosts: 10, postsCount: 2, reelsCount: 1, storiesCount: 7 })).id).toBe("story_addict");
    expect(
      evaluateArchetype(baseArchetypeInput({ postsByWeekday: [4, 1, 1, 1, 1, 1, 3], totalPosts: 12, postsCount: 6, reelsCount: 3, storiesCount: 3 })).id
    ).toBe("weekend_warrior");
    expect(evaluateArchetype(baseArchetypeInput({ totalPosts: 10, postsCount: 8, reelsCount: 1, storiesCount: 1, avgCaptionLength: 20 })).id).toBe("photo_dump_duke");
    expect(evaluateArchetype(baseArchetypeInput({ totalPosts: 2, postsCount: 2, reelsCount: 0, storiesCount: 0, following: 20, mutuals: 16 })).id).toBe("circle_keeper");
    expect(evaluateArchetype(baseArchetypeInput({ totalPosts: 0, postsCount: 0, reelsCount: 0, storiesCount: 0, likesGiven: 0, savedItems: 0, following: 5, mutuals: 1 })).id).toBe("steady_chronicler");
  });

  it("computes daily consecutive UTC posting streak and deduplicates same-day posts", () => {
    const media: MediaLike[] = [
      { id: "1", type: "post", takenAt: "2026-12-01T10:00:00Z", caption: "a", filePath: "" },
      { id: "2", type: "story", takenAt: "2026-12-01T22:00:00Z", caption: "b", filePath: "" },
      { id: "3", type: "reel", takenAt: "2026-12-02T09:00:00Z", caption: "c", filePath: "" },
      { id: "4", type: "post", takenAt: "2026-12-03T12:00:00Z", caption: "d", filePath: "" },
      { id: "5", type: "post", takenAt: "2026-12-10T12:00:00Z", caption: "e", filePath: "" },
    ];
    expect(computeDailyPostingStreak(media)).toBe(3);
    expect(computeDailyPostingStreak([])).toBe(0);
  });

  it("extracts most-used emoji strictly from user's own captions", () => {
    const media: MediaLike[] = [
      { id: "1", type: "post", takenAt: "2026-12-01T10:00:00Z", caption: "Coffee ☕ morning", filePath: "" },
      { id: "2", type: "post", takenAt: "2026-12-02T10:00:00Z", caption: "More ☕ and 🔥", filePath: "" },
      { id: "3", type: "post", takenAt: "2026-12-03T10:00:00Z", caption: "Late night ☕", filePath: "" },
    ];
    expect(extractTopCaptionEmoji(media)).toBe("☕");
    expect(extractTopCaptionEmoji([])).toBe("");

    // Full variation-selector emoji sequences stay intact
    const hearts: MediaLike[] = [
      { id: "1", type: "post", takenAt: "2026-12-01T10:00:00Z", caption: "Love ❤️❤️", filePath: "" },
      { id: "2", type: "post", takenAt: "2026-12-02T10:00:00Z", caption: "More ❤️", filePath: "" },
    ];
    expect(extractTopCaptionEmoji(hearts)).toBe("❤️");
  });
});

describe("Feature 1: Roast Engine", () => {
  it("contains at least 40 template lines and passes sensitive-topic guardrails", () => {
    expect(ROAST_TEMPLATES.length).toBeGreaterThanOrEqual(40);
    const banned = /\b(fat|ugly|weight|body|disease|mental|depression|divorce|boyfriend|girlfriend|religion|church|mosque|temple|politics)\b/i;

    for (const tpl of ROAST_TEMPLATES) {
      const p = tpl.playful(BASE_ROAST_INPUT);
      const s = tpl.soft(BASE_ROAST_INPUT);
      expect(p).not.toMatch(banned);
      expect(s).not.toMatch(banned);
      expect(p).not.toContain("@");
      expect(s).not.toContain("@");
    }
  });

  it("selects 3 deterministic seeded lines and swaps gently with Soften it", () => {
    const r1 = selectRoastLines(BASE_ROAST_INPUT, { soften: false });
    const r2 = selectRoastLines(BASE_ROAST_INPUT, { soften: false });
    const soft = selectRoastLines(BASE_ROAST_INPUT, { soften: true });

    expect(hashRoastSeed(BASE_ROAST_INPUT)).toBe(r1.seed);
    expect(r1.lines).toHaveLength(3);
    expect(r1.lines).toEqual(r2.lines);
    expect(new Set(r1.templateIds).size).toBe(3);
    expect(soft.softened).toBe(true);
    expect(soft.templateIds).toEqual(r1.templateIds);
    expect(soft.lines).not.toEqual(r1.lines);
  });
});

describe("Feature 2: Group Wrapped Zod Validation & Pure Insights", () => {
  const validPeerA: GroupMemberStats = {
    displayName: "Owl Alpha",
    emoji: "🌙",
    totalPosts: 14,
    postsByMonth: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2],
    postsByWeekday: [4, 1, 1, 1, 1, 1, 5],
    postsByHour: new Array<number>(24).fill(0).map((_, h) => (h === 3 ? 6 : h === 23 ? 8 : 0)),
    longestStreakDays: 6,
    topEmoji: "🌙",
    archetypeId: "midnight_poster",
  };

  const validPeerB: GroupMemberStats = {
    displayName: "Reel Beta",
    emoji: "🎬",
    totalPosts: 22,
    postsByMonth: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1],
    postsByWeekday: [6, 2, 2, 2, 2, 2, 6],
    postsByHour: new Array<number>(24).fill(0).map((_, h) => (h === 15 ? 22 : 0)),
    longestStreakDays: 10,
    topEmoji: "🎬",
    archetypeId: "reel_rocket",
  };

  it("generates high-entropy alphanumeric room codes >= 10 chars", () => {
    const c1 = generateRoomCode();
    const c2 = generateRoomCode();
    expect(c1.length).toBeGreaterThanOrEqual(10);
    expect(isValidRoomCode(c1)).toBe(true);
    expect(c1).not.toBe(c2);
    expect(isValidRoomCode("short")).toBe(false);
    expect(isValidRoomCode("../../badcode")).toBe(false);
  });

  it("accepts strictly valid group messages and rejects extra fields, wrong types, or oversized payloads", () => {
    const wire = serializeGroupMessage({ type: "stats", stats: validPeerA });
    const parsed = parseIncomingGroupMessage(wire);
    expect(parsed?.type).toBe("stats");

    // Extra forbidden field (e.g. username / followers) must be rejected
    const withExtra = JSON.stringify({
      type: "stats",
      stats: { ...validPeerA, instagramHandle: "secret_user" },
    });
    expect(parseIncomingGroupMessage(withExtra)).toBeNull();

    // Display name > 20 chars or containing <script> rejected
    expect(GroupMemberStatsSchema.safeParse({ ...validPeerA, displayName: "A".repeat(25) }).success).toBe(false);
    expect(GroupMemberStatsSchema.safeParse({ ...validPeerA, displayName: "<img src=x>" }).success).toBe(false);

    // Wrong array length rejected
    expect(GroupMemberStatsSchema.safeParse({ ...validPeerA, postsByMonth: [1, 2, 3] }).success).toBe(false);

    // Oversized raw string (> 4096 bytes) rejected immediately
    expect(parseIncomingGroupMessage(JSON.stringify({ type: "stats", pad: "x".repeat(5000) }))).toBeNull();

    // Invalid JSON rejected
    expect(parseIncomingGroupMessage("{not-json")).toBeNull();
  });

  it("computes deterministic identical group insights regardless of peer order", () => {
    const ab = computeGroupInsights([validPeerA, validPeerB]);
    const ba = computeGroupInsights([validPeerB, validPeerA]);
    expect(ab).toEqual(ba);
    expect(ab.totalGroupPosts).toBe(36);
    expect(ab.mostPosts?.displayName).toBe("Reel Beta");
    expect(ab.latestNightOwl?.displayName).toBe("Owl Alpha");
    expect(ab.longestStreak?.displayName).toBe("Reel Beta");
    expect(ab.mostActiveDay.day).toBe("Sat");
    expect(ab.awards.length).toBeGreaterThanOrEqual(4);
    expect(ab.chemistryLabels.length).toBeGreaterThanOrEqual(1);
  });
});

describe("Feature 3: First Post Throwback", () => {
  it("finds earliest post, reel, and story plus mini timeline milestones", () => {
    const items: MediaLike[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `p_${idx}`,
      type: "post",
      takenAt: new Date(Date.UTC(2023 + Math.floor(idx / 6), (idx * 2) % 12, 10)).toISOString(),
      caption: `Post ${idx}`,
      filePath: `media/posts/p_${idx}.jpg`,
    }));
    items.push({
      id: "r_1",
      type: "reel",
      takenAt: "2024-03-01T12:00:00Z",
      caption: "First reel",
      filePath: "media/reels/r_1.mp4",
    });
    items.push({
      id: "s_1",
      type: "story",
      takenAt: "2024-04-05T18:00:00Z",
      caption: "First story",
      filePath: "media/stories/s_1.jpg",
    });

    const tb = buildThrowbackSummary(items);
    expect(tb.earliestPost?.id).toBe("p_0");
    expect(tb.earliestReel?.id).toBe("r_1");
    expect(tb.earliestStory?.id).toBe("s_1");
    expect(tb.timeline.map((t) => t.id)).toEqual(["first", "first_year", "milestone_10", "latest"]);

    const elapsed = formatElapsedTime("2023-01-10T00:00:00Z", new Date("2026-04-15T00:00:00Z"));
    expect(elapsed).toBe("3 years 3 months ago");
  });
});
