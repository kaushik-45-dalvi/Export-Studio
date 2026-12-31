/**
 * Pure local analytics engine for the 5 flagship Export Studio experiences:
 * 1. Instagram Wrapped (yearly & all-time summary)
 * 2. Instagram Personality (data-driven archetype + 4 trait axes)
 * 3. Friendship Score (most-interacted-with accounts, strictly local)
 * 4. Instagram Time Machine (On This Day, First Post, Year-by-Year timeline)
 * 5. Shareable Cards data (aggregate only — zero third-party usernames)
 */

import type { ActivityCounts, InteractionEntry } from "@/lib/parsers";
import type { ParsedAccount } from "@/lib/parsers/followers";
import { buildSafeProfileUrl } from "@/lib/parsers/utils";
import {
  computeCaptionInsights,
  computePostingHeatmap,
  type CaptionInsights,
  type MediaLike,
} from "./insights";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface PersonalityTrait {
  key: string;
  leftLabel: string;
  rightLabel: string;
  rightPercent: number; // 0..100 toward rightLabel
}

export interface PersonalityResult {
  code: string;
  title: string;
  tagline: string;
  summary: string;
  traits: PersonalityTrait[];
  reasons: string[];
}

export function computePersonality(params: {
  followers: number;
  following: number;
  mutuals: number;
  media: MediaLike[];
  activity: ActivityCounts | null;
}): PersonalityResult {
  const { followers, following, mutuals, media, activity } = params;
  const posts = media.filter((m) => m.type === "post").length;
  const reels = media.filter((m) => m.type === "reel").length;
  const stories = media.filter((m) => m.type === "story").length;
  const totalMedia = media.length;

  const heatmap = computePostingHeatmap(media);
  const captions = computeCaptionInsights(media);

  // Axis 1: Early Bird (05-16 UTC) vs Night Owl (17-04 UTC)
  let lateCount = 0;
  let datedCount = 0;
  for (const m of media) {
    if (!m.takenAt) continue;
    const d = new Date(m.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    datedCount++;
    const h = d.getUTCHours();
    if (h >= 17 || h < 5) lateCount++;
  }
  const nightScore = datedCount > 0 ? Math.round((lateCount / datedCount) * 100) : 50;
  const isNight = nightScore >= 50;

  // Axis 2: Static Curator (Posts) vs Motion Maker (Reels & Stories)
  const motionCount = reels + stories;
  const motionScore = totalMedia > 0 ? Math.round((motionCount / totalMedia) * 100) : 40;
  const isMotion = motionScore >= 50;

  // Axis 3: Quiet Observer (high likes/saves vs posts) vs Active Creator
  const likes = activity?.likesGiven ?? 0;
  const creatorRatio = totalMedia > 0 ? totalMedia / Math.max(1, totalMedia + likes / 18) : 0.25;
  const creatorScore = Math.max(10, Math.min(95, Math.round(creatorRatio * 100)));
  const isCreator = creatorScore >= 50;

  // Axis 4: Broadcaster vs Circle Builder (mutual ratio)
  const mutualRatio = following > 0 ? Math.round((mutuals / following) * 100) : followers > 0 ? 70 : 50;
  const circleScore = Math.max(5, Math.min(100, mutualRatio));
  const isCircle = circleScore >= 60;

  const code = `${isNight ? "N" : "D"}-${isMotion ? "M" : "S"}-${isCreator ? "C" : "O"}-${isCircle ? "B" : "W"}`;

  let title = "The Archive Curator";
  let tagline = "Measured, intentional, and selective with what stays.";
  let summary =
    "You treat your profile like a gallery — keeping a thoughtful balance between sharing and observing.";

  if (isNight && isMotion && isCreator) {
    title = "The Midnight Director";
    tagline = "After-hours energy with reels and stories leading the way.";
    summary =
      "Your posting peaks later in the day and leans heavily into dynamic formats like reels and stories.";
  } else if (isNight && !isMotion && isCircle) {
    title = "The After-Hours Confidant";
    tagline = "Close-knit circle, quiet late-night dispatches.";
    summary =
      "You favor a tight mutual circle and classic posts over chasing noisy broad reach.";
  } else if (!isNight && isMotion && isCircle) {
    title = "The Golden-Hour Regular";
    tagline = "Consistent daylight drops for a loyal inner circle.";
    summary =
      "Your audience knows when to expect you, and most accounts you follow are right back in your corner.";
  } else if (!isCreator && isCircle) {
    title = "The Loyal Supporter";
    tagline = "First to like, always keeping real friends close.";
    summary =
      "You give far more engagement than you demand — fueling your mutual circle quietly from the sidelines.";
  } else if (isCreator && !isCircle) {
    title = "The Signal Broadcaster";
    tagline = "Publishing with reach and momentum ahead of reciprocity.";
    summary =
      "You share steadily and follow a wider mix of inspiration, creators, and publications.";
  } else if (!isNight && !isMotion && isCreator) {
    title = "The Daylight Storyteller";
    tagline = "Clean grid aesthetics crafted in broad daylight.";
    summary =
      "You prefer lasting still posts over fleeting stories, building a calm and cohesive archive.";
  } else if (isNight && !isCreator) {
    title = "The Quiet Observer";
    tagline = "Sharp eye, light footprint, always catching the best drops.";
    summary =
      "You spend more energy curating likes and saves than posting constantly — quality over noise.";
  }

  const reasons: string[] = [];
  if (datedCount > 0) {
    reasons.push(
      `Peak posting slot is ${heatmap.peakDay} at ${String(heatmap.peakHour).padStart(2, "0")}:00 UTC (${nightScore}% late-day activity).`
    );
  }
  if (totalMedia > 0) {
    reasons.push(
      `Format mix: ${posts} posts, ${reels} reels, ${stories} stories (${motionScore}% dynamic video/stories).`
    );
  }
  reasons.push(
    `Follow-back rate: ${circleScore}% mutuals (${mutuals} of ${following} following).`
  );
  if (captions.totalCaptioned > 0) {
    reasons.push(
      captions.avgLength >= 60
        ? `Average caption is ${captions.avgLength} characters — leaning storyteller.`
        : `Average caption is ${captions.avgLength} characters — crisp and minimalist.`
    );
  }

  return {
    code,
    title,
    tagline,
    summary,
    traits: [
      { key: "clock", leftLabel: "Daylight", rightLabel: "Night Owl", rightPercent: nightScore },
      { key: "format", leftLabel: "Still Grid", rightLabel: "Motion", rightPercent: motionScore },
      { key: "output", leftLabel: "Observer", rightLabel: "Creator", rightPercent: creatorScore },
      { key: "circle", leftLabel: "Wide Net", rightLabel: "Inner Circle", rightPercent: circleScore },
    ],
    reasons,
  };
}

export interface FriendshipItem {
  key: string;
  displayName: string;
  profileUrl: string | null;
  likes: number;
  comments: number;
  messages: number;
  threads: number;
  isMutual: boolean;
  isFollower: boolean;
  isFollowing: boolean;
  rawScore: number;
  score: number; // normalized 0..100
  lastActiveAt: string | null;
  tier: "Inner Circle" | "Close" | "Active" | "Connected";
}

export interface FriendshipResult {
  items: FriendshipItem[];
  source: "interactions" | "relationships_only";
  totalSignals: number;
}

export function computeFriendshipScores(
  interactions: InteractionEntry[],
  followers: ParsedAccount[],
  following: ParsedAccount[]
): FriendshipResult {
  const followerSet = new Set(followers.map((a) => a.username.toLowerCase()));
  const followingSet = new Set(following.map((a) => a.username.toLowerCase()));

  const merged = new Map<
    string,
    {
      displayName: string;
      isHandle: boolean;
      likes: number;
      comments: number;
      messages: number;
      threads: number;
      lastActiveAt: string | null;
    }
  >();

  let totalSignals = 0;
  for (const entry of interactions) {
    const key = entry.label.trim().toLowerCase();
    if (!key) continue;
    totalSignals += entry.likes + entry.comments + entry.messages;
    merged.set(key, {
      displayName: entry.label,
      isHandle: entry.isHandle,
      likes: entry.likes,
      comments: entry.comments,
      messages: entry.messages,
      threads: entry.threads,
      lastActiveAt: entry.lastActiveAt,
    });
  }

  const hasInteractions = totalSignals > 0;

  // Include mutuals so users still get a meaningful list even when likes/DM JSONs are absent
  if (!hasInteractions) {
    for (const acc of following) {
      if (followerSet.has(acc.username.toLowerCase()) && !merged.has(acc.username.toLowerCase())) {
        merged.set(acc.username.toLowerCase(), {
          displayName: acc.username,
          isHandle: true,
          likes: 0,
          comments: 0,
          messages: 0,
          threads: 0,
          lastActiveAt: acc.followedAt,
        });
      }
    }
  }

  const scored: Array<Omit<FriendshipItem, "score" | "tier">> = [];

  merged.forEach((val, key) => {
    const isFollower = followerSet.has(key);
    const isFollowing = followingSet.has(key);
    const isMutual = isFollower && isFollowing;

    const rawScore = hasInteractions
      ? val.likes * 2 +
        val.comments * 4 +
        Math.min(val.messages, 600) * 0.3 +
        (isMutual ? 18 : isFollower || isFollowing ? 6 : 0)
      : isMutual
      ? 100
      : 50;

    const safeHandle = val.isHandle && /^[a-zA-Z0-9._]{1,30}$/.test(val.displayName);

    scored.push({
      key,
      displayName: val.displayName,
      profileUrl: safeHandle ? buildSafeProfileUrl(val.displayName) : null,
      likes: val.likes,
      comments: val.comments,
      messages: val.messages,
      threads: val.threads,
      isMutual,
      isFollower,
      isFollowing,
      rawScore: Math.round(rawScore * 10) / 10,
      lastActiveAt: val.lastActiveAt,
    });
  });

  scored.sort((a, b) => b.rawScore - a.rawScore || a.displayName.localeCompare(b.displayName));
  const topScore = scored[0]?.rawScore ?? 1;

  const items: FriendshipItem[] = scored.slice(0, 40).map((item, idx) => {
    const score = hasInteractions
      ? Math.max(8, Math.min(100, Math.round((item.rawScore / Math.max(1, topScore)) * 100)))
      : 100;
    const tier: FriendshipItem["tier"] = !hasInteractions
      ? "Connected"
      : idx < 3 || score >= 80
      ? "Inner Circle"
      : score >= 50
      ? "Close"
      : score >= 25
      ? "Active"
      : "Connected";
    return { ...item, score, tier };
  });

  return {
    items,
    source: hasInteractions ? "interactions" : "relationships_only",
    totalSignals,
  };
}

export interface TimeMachineResult {
  onThisDay: MediaLike[];
  matchMode: "exact_day" | "same_month" | "oldest";
  firstPost: MediaLike | null;
  years: Array<{ year: number; count: number; items: MediaLike[] }>;
}

export function buildTimeMachine(media: MediaLike[], targetMonthDay?: { month: number; day: number }): TimeMachineResult {
  const now = new Date();
  const month = targetMonthDay?.month ?? now.getUTCMonth();
  const day = targetMonthDay?.day ?? now.getUTCDate();

  const dated = media
    .map((item) => ({ item, date: item.takenAt ? new Date(item.takenAt) : null }))
    .filter((x): x is { item: MediaLike; date: Date } => Boolean(x.date && !Number.isNaN(x.date.getTime())));

  dated.sort((a, b) => a.date.getTime() - b.date.getTime());
  const firstPost = dated[0]?.item ?? null;

  let onThisDay = dated
    .filter((x) => x.date.getUTCMonth() === month && x.date.getUTCDate() === day)
    .map((x) => x.item)
    .reverse();

  let matchMode: TimeMachineResult["matchMode"] = "exact_day";

  if (onThisDay.length === 0) {
    onThisDay = dated
      .filter((x) => x.date.getUTCMonth() === month)
      .map((x) => x.item)
      .reverse();
    matchMode = "same_month";
  }

  if (onThisDay.length === 0) {
    onThisDay = dated.slice(0, 6).map((x) => x.item);
    matchMode = "oldest";
  }

  const yearMap = new Map<number, MediaLike[]>();
  for (const x of [...dated].reverse()) {
    const y = x.date.getUTCFullYear();
    const list = yearMap.get(y) ?? [];
    list.push(x.item);
    yearMap.set(y, list);
  }

  const years = Array.from(yearMap.entries())
    .sort(([a], [b]) => b - a)
    .map(([year, items]) => ({ year, count: items.length, items }));

  return { onThisDay, matchMode, firstPost, years };
}

export interface WrappedSummary {
  yearLabel: string;
  availableYears: string[];
  totalMedia: number;
  posts: number;
  reels: number;
  stories: number;
  topFormat: string;
  topFormatPct: number;
  busiestMonth: string;
  busiestMonthCount: number;
  peakDay: string;
  peakHour: string;
  longestMonthStreak: number;
  topHashtags: Array<{ tag: string; count: number }>;
  avgCaptionLength: number;
  followers: number;
  following: number;
  mutualPct: number;
  likesGiven: number;
  commentsMade: number;
  savedItems: number;
  messagesCount: number;
  personality: PersonalityResult;
  captions: CaptionInsights;
}

export function getAvailableMediaYears(media: MediaLike[]): string[] {
  const years = new Set<string>();
  for (const m of media) {
    if (!m.takenAt) continue;
    const d = new Date(m.takenAt);
    if (!Number.isNaN(d.getTime())) {
      years.add(String(d.getUTCFullYear()));
    }
  }
  return Array.from(years).sort((a, b) => Number(b) - Number(a));
}

export function computeWrappedSummary(params: {
  year: string; // e.g. "2026" or "all"
  media: MediaLike[];
  activity: ActivityCounts | null;
  followers: number;
  following: number;
  mutuals: number;
}): WrappedSummary {
  const { year, media, activity, followers, following, mutuals } = params;
  const availableYears = getAvailableMediaYears(media);

  const scopedMedia =
    year === "all"
      ? media
      : media.filter((m) => {
          if (!m.takenAt) return false;
          const d = new Date(m.takenAt);
          return !Number.isNaN(d.getTime()) && String(d.getUTCFullYear()) === year;
        });

  const posts = scopedMedia.filter((m) => m.type === "post").length;
  const reels = scopedMedia.filter((m) => m.type === "reel").length;
  const stories = scopedMedia.filter((m) => m.type === "story").length;
  const totalMedia = scopedMedia.length;

  const formatSorted = [
    { name: "Posts", count: posts },
    { name: "Reels", count: reels },
    { name: "Stories", count: stories },
  ].sort((a, b) => b.count - a.count);
  const topFormat = totalMedia > 0 ? formatSorted[0]!.name : "—";
  const topFormatPct = totalMedia > 0 ? Math.round((formatSorted[0]!.count / totalMedia) * 100) : 0;

  // Monthly activity & longest consecutive-month streak
  const monthKeyCounts = new Map<string, number>();
  const weekdayCounts = new Array<number>(7).fill(0);
  const hourCounts = new Array<number>(24).fill(0);
  const monthIndices = new Set<number>();

  for (const m of scopedMedia) {
    if (!m.takenAt) continue;
    const d = new Date(m.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    const mIdx = d.getUTCMonth();
    const y = d.getUTCFullYear();
    const key = year === "all" ? `${MONTHS[mIdx]} '${String(y).slice(-2)}` : MONTHS[mIdx]!;
    monthKeyCounts.set(key, (monthKeyCounts.get(key) ?? 0) + 1);
    weekdayCounts[d.getUTCDay()] = (weekdayCounts[d.getUTCDay()] ?? 0) + 1;
    hourCounts[d.getUTCHours()] = (hourCounts[d.getUTCHours()] ?? 0) + 1;
    monthIndices.add(y * 12 + mIdx);
  }

  let busiestMonth = "—";
  let busiestMonthCount = 0;
  monthKeyCounts.forEach((count, label) => {
    if (count > busiestMonthCount) {
      busiestMonthCount = count;
      busiestMonth = label;
    }
  });

  const sortedMonths = Array.from(monthIndices).sort((a, b) => a - b);
  let longestMonthStreak = 0;
  let currStreak = 0;
  let prev = -999;
  for (const val of sortedMonths) {
    if (val === prev + 1) currStreak++;
    else currStreak = 1;
    if (currStreak > longestMonthStreak) longestMonthStreak = currStreak;
    prev = val;
  }

  let peakDayIdx = 0;
  let peakDayCount = 0;
  weekdayCounts.forEach((c, idx) => {
    if (c > peakDayCount) {
      peakDayCount = c;
      peakDayIdx = idx;
    }
  });

  let peakHourIdx = 0;
  let peakHourCount = 0;
  hourCounts.forEach((c, idx) => {
    if (c > peakHourCount) {
      peakHourCount = c;
      peakHourIdx = idx;
    }
  });

  const captions = computeCaptionInsights(scopedMedia);
  const mutualPct = following > 0 ? Math.round((mutuals / following) * 100) : 0;
  const personality = computePersonality({
    followers,
    following,
    mutuals,
    media: scopedMedia,
    activity,
  });

  return {
    yearLabel: year === "all" ? "All Time" : year,
    availableYears,
    totalMedia,
    posts,
    reels,
    stories,
    topFormat,
    topFormatPct,
    busiestMonth,
    busiestMonthCount,
    peakDay: peakDayCount > 0 ? WEEKDAYS[peakDayIdx] ?? "—" : "—",
    peakHour: peakHourCount > 0 ? `${String(peakHourIdx).padStart(2, "0")}:00 UTC` : "—",
    longestMonthStreak,
    topHashtags: captions.topHashtags.slice(0, 5),
    avgCaptionLength: captions.avgLength,
    followers,
    following,
    mutualPct,
    likesGiven: activity?.likesGiven ?? 0,
    commentsMade: activity?.commentsMade ?? 0,
    savedItems: activity?.savedItems ?? 0,
    messagesCount: activity?.messagesCount ?? 0,
    personality,
    captions,
  };
}

export interface VibeCheckResult {
  auraScore: number; // 0..1000
  auraTier: string;
  roasts: string[];
  greenFlags: string[];
  redFlags: string[];
  challengeText: string;
}

/**
 * Gen-Z viral local vibe check: Aura Score, witty data-backed roasts,
 * Green Flags & Red Flags — 100% client-side, zero third-party usernames.
 */
export function computeVibeCheck(params: {
  followers: number;
  following: number;
  mutuals: number;
  notFollowingBack: number;
  media: MediaLike[];
  activity: ActivityCounts | null;
  personalityTitle: string;
}): VibeCheckResult {
  const { followers, following, mutuals, notFollowingBack, media, activity, personalityTitle } = params;
  const posts = media.filter((m) => m.type === "post").length;
  const reels = media.filter((m) => m.type === "reel").length;
  const stories = media.filter((m) => m.type === "story").length;
  const totalMedia = media.length;
  const likes = activity?.likesGiven ?? 0;
  const saved = activity?.savedItems ?? 0;
  const msgs = activity?.messagesCount ?? 0;

  const mutualPct = following > 0 ? Math.round((mutuals / following) * 100) : 50;
  const heatmap = computePostingHeatmap(media);
  const captions = computeCaptionInsights(media);

  // Aura Score (0..1000) — fun weighted composite of real signals
  const ratioBoost = following > 0 ? Math.min(350, Math.round((followers / Math.max(1, following)) * 240)) : 200;
  const mutualBoost = Math.round((mutualPct / 100) * 320);
  const outputBoost = Math.min(200, totalMedia * 12);
  const engagementBoost = Math.min(130, Math.round((likes + saved) / 4));
  const auraScore = Math.max(120, Math.min(1000, ratioBoost + mutualBoost + outputBoost + engagementBoost));

  const auraTier =
    auraScore >= 850
      ? "Main Character Energy"
      : auraScore >= 680
      ? "Low-Key Icon"
      : auraScore >= 500
      ? "Solid Vibe"
      : auraScore >= 320
      ? "Quiet Lurker"
      : "Rebuilding Era";

  const roasts: string[] = [];
  if (notFollowingBack > 0) {
    roasts.push(
      `Following ${notFollowingBack} account(s) that left you on delivered. Time to declutter?`
    );
  }
  if (likes > Math.max(20, totalMedia * 6)) {
    roasts.push(
      `${likes} likes given vs ${totalMedia} posts — professional supporter, part-time creator.`
    );
  }
  if (heatmap.maxCount > 0 && (heatmap.peakHour >= 21 || heatmap.peakHour < 5)) {
    roasts.push(
      `Peak posting hour is ${String(heatmap.peakHour).padStart(2, "0")}:00 UTC. Sleep schedule is officially a myth.`
    );
  }
  if (saved > Math.max(15, totalMedia * 2)) {
    roasts.push(
      `${saved} saved posts sitting in the vault like you're actually going to try those recipes.`
    );
  }
  if (captions.avgLength > 0 && captions.avgLength < 25) {
    roasts.push(`Avg caption is ${captions.avgLength} chars. Man of mystery or ran out of words?`);
  }
  if (roasts.length === 0) {
    roasts.push("Honestly too balanced to roast properly. Either disciplined or hiding something.");
  }

  const greenFlags: string[] = [];
  if (mutualPct >= 65) greenFlags.push(`${mutualPct}% mutual follow-back — real ones only.`);
  if (followers >= following && followers > 0) greenFlags.push("More followers than following (clean ratio).");
  if (totalMedia >= 5) greenFlags.push(`Actually posts (${totalMedia} items) instead of just lurking.`);
  if (msgs >= 50) greenFlags.push("Keeps real conversations alive in DMs (counts only, zero text read).");
  if (greenFlags.length === 0) greenFlags.push("Zero shady logins — respects own privacy.");

  const redFlags: string[] = [];
  if (notFollowingBack >= 5) redFlags.push(`${notFollowingBack} one-sided follows still lingering.`);
  if (following > followers && following > 0) redFlags.push(`Following ${following - followers} more than follow back.`);
  if (heatmap.maxCount > 0 && (heatmap.peakHour >= 22 || heatmap.peakHour < 4)) {
    redFlags.push(`Late-night posting spike (${String(heatmap.peakHour).padStart(2, "0")}:00 UTC).`);
  }
  if (reels === 0 && totalMedia > 0) redFlags.push("Zero reels posted — holding onto classic grid life.");
  if (stories === 0 && totalMedia > 0) redFlags.push("Zero stories archived — mysterious energy.");
  if (redFlags.length === 0) redFlags.push("Suspiciously clean stats. Are you even scrolling?");

  const challengeText = `My Instagram Aura is ${auraScore}/1000 (${auraTier}) — "${personalityTitle}". Checked privately with 0 bytes uploaded. Beat my score on https://export-studio.web.app`;

  return {
    auraScore,
    auraTier,
    roasts: roasts.slice(0, 3),
    greenFlags: greenFlags.slice(0, 3),
    redFlags: redFlags.slice(0, 3),
    challengeText,
  };
}
