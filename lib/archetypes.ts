/**
 * Deterministic Archetype Engine (Feature 1 & reused in Feature 2 Group Wrapped).
 * Pure functions over the user's own aggregate stats. Zero AI, zero network calls.
 * Rarity labels use fixed built-in thresholds (never fabricated global percentages).
 */

import type { ActivityCounts } from "@/lib/parsers";
import type { MediaLike } from "@/lib/analytics/insights";

export type ArchetypeId =
  | "midnight_poster"
  | "story_addict"
  | "ghost_liker"
  | "weekend_warrior"
  | "streak_machine"
  | "quiet_archivist"
  | "caption_poet"
  | "reel_rocket"
  | "photo_dump_duke"
  | "early_bird"
  | "circle_keeper"
  | "steady_chronicler";

export type RarityTier = "Common" | "Uncommon" | "Rare";

export interface ArchetypeStatsInput {
  totalPosts: number;
  postsCount: number;
  reelsCount: number;
  storiesCount: number;
  postsByMonth: number[]; // length 12
  postsByWeekday: number[]; // length 7 (Sun=0..Sat=6)
  postsByHour: number[]; // length 24 (UTC)
  longestStreakDays: number;
  avgCaptionLength: number;
  likesGiven: number;
  savedItems: number;
  followers: number;
  following: number;
  mutuals: number;
  topEmoji: string;
}

export interface ArchetypeResult {
  id: ArchetypeId;
  name: string;
  description: string;
  triggerRule: string;
  howIGotThis: string;
  rarity: RarityTier;
  rarityLabel: string; // e.g. "Rarity: Rare (based on built-in thresholds)"
  rarityNote: "based on built-in thresholds";
}

export const ARCHETYPE_CATALOG: ReadonlyArray<{
  id: ArchetypeId;
  name: string;
  description: string;
  rarity: RarityTier;
}> = [
  {
    id: "midnight_poster",
    name: "Midnight Poster",
    description: "You save your finest uploads for after the world goes quiet.",
    rarity: "Uncommon",
  },
  {
    id: "story_addict",
    name: "Story Addict",
    description: "Ephemeral moments beat permanent grids every single time.",
    rarity: "Common",
  },
  {
    id: "ghost_liker",
    name: "Ghost Liker",
    description: "Rarely posts, quietly keeps everyone else's engagement alive.",
    rarity: "Uncommon",
  },
  {
    id: "weekend_warrior",
    name: "Weekend Warrior",
    description: "Silent all week, unstoppable once Friday evening rolls in.",
    rarity: "Common",
  },
  {
    id: "streak_machine",
    name: "Streak Machine",
    description: "Consistency is your superpower — the calendar barely catches a break.",
    rarity: "Rare",
  },
  {
    id: "quiet_archivist",
    name: "Quiet Archivist",
    description: "Your saved folder is basically a private museum you swear you'll revisit.",
    rarity: "Uncommon",
  },
  {
    id: "caption_poet",
    name: "Caption Poet",
    description: "Every image comes with a mini essay worth reading twice.",
    rarity: "Rare",
  },
  {
    id: "reel_rocket",
    name: "Reel Rocket",
    description: "Motion first, cuts tight, built for the vertical timeline.",
    rarity: "Uncommon",
  },
  {
    id: "photo_dump_duke",
    name: "Photo Dump Duke",
    description: "Still frames, crisp captions, zero overthinking required.",
    rarity: "Common",
  },
  {
    id: "early_bird",
    name: "Early Bird",
    description: "Posting before noon while everyone else is still hitting snooze.",
    rarity: "Rare",
  },
  {
    id: "circle_keeper",
    name: "Circle Keeper",
    description: "Small crowd, high reciprocity — real friends over raw reach.",
    rarity: "Common",
  },
  {
    id: "steady_chronicler",
    name: "Steady Chronicler",
    description: "Balanced pace, mixed formats, keeping an honest archive over time.",
    rarity: "Common",
  },
];

const RARITY_NOTE = "based on built-in thresholds" as const;

export function getArchetypeById(id: ArchetypeId) {
  return ARCHETYPE_CATALOG.find((a) => a.id === id) ?? ARCHETYPE_CATALOG[ARCHETYPE_CATALOG.length - 1]!;
}

/**
 * Longest consecutive-day posting streak across UTC calendar dates.
 */
export function computeDailyPostingStreak(media: MediaLike[]): number {
  const dayNumbers = new Set<number>();
  for (const item of media) {
    if (!item.takenAt) continue;
    const d = new Date(item.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    const dayIdx = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86_400_000);
    dayNumbers.add(dayIdx);
  }
  if (dayNumbers.size === 0) return 0;

  const sorted = Array.from(dayNumbers).sort((a, b) => a - b);
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1]! + 1) {
      current++;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }
  return longest;
}

/**
 * Extract the single most-used emoji strictly from the user's own captions.
 */
export function extractTopCaptionEmoji(media: MediaLike[]): string {
  const counts = new Map<string, number>();
  // Match full Unicode emoji sequences including variation selectors & ZWJ clusters
  let regex: RegExp;
  try {
    regex = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
  } catch {
    return "";
  }

  for (const item of media) {
    if (!item.caption) continue;
    const matches = item.caption.match(regex);
    if (!matches) continue;
    for (const em of matches) {
      counts.set(em, (counts.get(em) ?? 0) + 1);
    }
  }

  let best = "";
  let bestCount = 0;
  counts.forEach((c, emoji) => {
    if (c > bestCount) {
      bestCount = c;
      best = emoji;
    }
  });
  return best;
}

/**
 * Build normalized 12-month, 7-weekday, 24-hour posting arrays (UTC).
 */
export function computePostingDistributions(media: MediaLike[]): {
  postsByMonth: number[];
  postsByWeekday: number[];
  postsByHour: number[];
} {
  const postsByMonth = new Array<number>(12).fill(0);
  const postsByWeekday = new Array<number>(7).fill(0);
  const postsByHour = new Array<number>(24).fill(0);

  for (const item of media) {
    if (!item.takenAt) continue;
    const d = new Date(item.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    postsByMonth[d.getUTCMonth()] = (postsByMonth[d.getUTCMonth()] ?? 0) + 1;
    postsByWeekday[d.getUTCDay()] = (postsByWeekday[d.getUTCDay()] ?? 0) + 1;
    postsByHour[d.getUTCHours()] = (postsByHour[d.getUTCHours()] ?? 0) + 1;
  }

  return { postsByMonth, postsByWeekday, postsByHour };
}

export function getPostingRhythmLabel(postsByHour: number[], postsByWeekday: number[]): string {
  const totalHour = postsByHour.reduce((s, n) => s + n, 0);
  if (totalHour === 0) return "Quiet Observer";

  const lateNight = (postsByHour[22] ?? 0) + (postsByHour[23] ?? 0) + (postsByHour[0] ?? 0) + (postsByHour[1] ?? 0) + (postsByHour[2] ?? 0) + (postsByHour[3] ?? 0);
  const early = (postsByHour[5] ?? 0) + (postsByHour[6] ?? 0) + (postsByHour[7] ?? 0) + (postsByHour[8] ?? 0) + (postsByHour[9] ?? 0) + (postsByHour[10] ?? 0);
  const weekend = (postsByWeekday[0] ?? 0) + (postsByWeekday[6] ?? 0);

  if (lateNight / totalHour >= 0.4) return "Late-Night Sprinter";
  if (early / totalHour >= 0.4) return "Sunrise Scheduler";
  if (weekend / totalHour >= 0.5) return "Weekend Dropper";
  return "Even-Tempo Creator";
}

export function buildArchetypeStatsInput(params: {
  media: MediaLike[];
  activity: ActivityCounts | null;
  followers: number;
  following: number;
  mutuals: number;
  avgCaptionLength: number;
}): ArchetypeStatsInput {
  const { media, activity, followers, following, mutuals, avgCaptionLength } = params;
  const dist = computePostingDistributions(media);
  const postsCount = media.filter((m) => m.type === "post").length;
  const reelsCount = media.filter((m) => m.type === "reel").length;
  const storiesCount = media.filter((m) => m.type === "story").length;

  return {
    totalPosts: media.length,
    postsCount,
    reelsCount,
    storiesCount,
    postsByMonth: dist.postsByMonth,
    postsByWeekday: dist.postsByWeekday,
    postsByHour: dist.postsByHour,
    longestStreakDays: computeDailyPostingStreak(media),
    avgCaptionLength,
    likesGiven: activity?.likesGiven ?? 0,
    savedItems: activity?.savedItems ?? 0,
    followers,
    following,
    mutuals,
    topEmoji: extractTopCaptionEmoji(media),
  };
}

function makeResult(
  id: ArchetypeId,
  triggerRule: string,
  howIGotThis: string,
  rarityOverride?: RarityTier
): ArchetypeResult {
  const meta = getArchetypeById(id);
  const rarity = rarityOverride ?? meta.rarity;
  return {
    id: meta.id,
    name: meta.name,
    description: meta.description,
    triggerRule,
    howIGotThis,
    rarity,
    rarityLabel: `Rarity: ${rarity} (${RARITY_NOTE})`,
    rarityNote: RARITY_NOTE,
  };
}

/**
 * Deterministic rule evaluator returning one of 12 archetypes with transparent math.
 */
export function evaluateArchetype(stats: ArchetypeStatsInput): ArchetypeResult {
  const datedTotal = stats.postsByHour.reduce((s, n) => s + n, 0);
  const totalMedia = Math.max(0, stats.totalPosts);

  const lateHours =
    (stats.postsByHour[22] ?? 0) +
    (stats.postsByHour[23] ?? 0) +
    (stats.postsByHour[0] ?? 0) +
    (stats.postsByHour[1] ?? 0) +
    (stats.postsByHour[2] ?? 0) +
    (stats.postsByHour[3] ?? 0);
  const earlyHours =
    (stats.postsByHour[5] ?? 0) +
    (stats.postsByHour[6] ?? 0) +
    (stats.postsByHour[7] ?? 0) +
    (stats.postsByHour[8] ?? 0) +
    (stats.postsByHour[9] ?? 0) +
    (stats.postsByHour[10] ?? 0);
  const weekendCount = (stats.postsByWeekday[0] ?? 0) + (stats.postsByWeekday[6] ?? 0);

  const latePct = datedTotal > 0 ? Math.round((lateHours / datedTotal) * 100) : 0;
  const earlyPct = datedTotal > 0 ? Math.round((earlyHours / datedTotal) * 100) : 0;
  const weekendPct = datedTotal > 0 ? Math.round((weekendCount / datedTotal) * 100) : 0;
  const storyPct = totalMedia > 0 ? Math.round((stats.storiesCount / totalMedia) * 100) : 0;
  const reelPct = totalMedia > 0 ? Math.round((stats.reelsCount / totalMedia) * 100) : 0;
  const postPct = totalMedia > 0 ? Math.round((stats.postsCount / totalMedia) * 100) : 0;
  const mutualPct = stats.following > 0 ? Math.round((stats.mutuals / stats.following) * 100) : 0;

  // Ordered from most distinctive Rare/Uncommon thresholds to broader Common ones
  if (stats.longestStreakDays >= 7) {
    return makeResult(
      "streak_machine",
      "longestStreakDays >= 7",
      `You stayed active for ${stats.longestStreakDays} consecutive days without dropping the streak.`,
      stats.longestStreakDays >= 14 ? "Rare" : "Uncommon"
    );
  }

  if (datedTotal >= 3 && latePct >= 35) {
    return makeResult(
      "midnight_poster",
      "lateNightShare (22:00-03:59 UTC) >= 35%",
      `${lateHours} of ${datedTotal} dated uploads (${latePct}%) landed between 22:00 and 03:59 UTC.`,
      latePct >= 60 ? "Rare" : "Uncommon"
    );
  }

  if (datedTotal >= 3 && earlyPct >= 35) {
    return makeResult(
      "early_bird",
      "earlyMorningShare (05:00-10:59 UTC) >= 35%",
      `${earlyHours} of ${datedTotal} dated uploads (${earlyPct}%) landed between 05:00 and 10:59 UTC.`,
      "Rare"
    );
  }

  if (totalMedia >= 2 && stats.avgCaptionLength >= 90) {
    return makeResult(
      "caption_poet",
      "avgCaptionLength >= 90 characters",
      `Your captions average ${stats.avgCaptionLength} characters — well into storyteller territory.`,
      "Rare"
    );
  }

  if (stats.likesGiven >= 25 && (totalMedia <= 5 || stats.likesGiven / Math.max(1, totalMedia) >= 12)) {
    return makeResult(
      "ghost_liker",
      "likesGiven >= 25 and likes-to-posts ratio >= 12 (or <= 5 posts)",
      `You gave ${stats.likesGiven.toLocaleString()} likes while publishing ${totalMedia} items.`,
      "Uncommon"
    );
  }

  if (stats.savedItems >= 20 && stats.savedItems >= totalMedia * 2) {
    return makeResult(
      "quiet_archivist",
      "savedItems >= 20 and >= 2x total uploads",
      `You saved ${stats.savedItems.toLocaleString()} items compared to ${totalMedia} uploads.`,
      "Uncommon"
    );
  }

  if (stats.reelsCount >= 2 && reelPct >= 40) {
    return makeResult(
      "reel_rocket",
      "reels >= 2 and reelShare >= 40%",
      `${stats.reelsCount} of ${totalMedia} uploads (${reelPct}%) are Reels.`,
      "Uncommon"
    );
  }

  if (stats.storiesCount >= 3 && storyPct >= 50) {
    return makeResult(
      "story_addict",
      "stories >= 3 and storyShare >= 50%",
      `${stats.storiesCount} of ${totalMedia} uploads (${storyPct}%) are Stories.`,
      "Common"
    );
  }

  if (datedTotal >= 3 && weekendPct >= 50) {
    return makeResult(
      "weekend_warrior",
      "weekendShare (Sat/Sun) >= 50%",
      `${weekendCount} of ${datedTotal} dated uploads (${weekendPct}%) happened on Saturday or Sunday.`,
      "Common"
    );
  }

  if (stats.postsCount >= 3 && postPct >= 65 && stats.avgCaptionLength < 60) {
    return makeResult(
      "photo_dump_duke",
      "posts >= 3, postShare >= 65%, avgCaptionLength < 60",
      `${stats.postsCount} of ${totalMedia} uploads (${postPct}%) are still posts with crisp ${stats.avgCaptionLength}-char captions.`,
      "Common"
    );
  }

  if (stats.following >= 10 && mutualPct >= 70) {
    return makeResult(
      "circle_keeper",
      "following >= 10 and mutualPct >= 70%",
      `${stats.mutuals} of ${stats.following} accounts you follow (${mutualPct}%) follow you back.`,
      "Common"
    );
  }

  return makeResult(
    "steady_chronicler",
    "balanced default across built-in rules",
    `${totalMedia} uploads, ${stats.likesGiven.toLocaleString()} likes given, and a ${stats.longestStreakDays}-day longest streak keep things evenly balanced.`,
    "Common"
  );
}
