/**
 * Performance Notes engine derived strictly from the user's imported Instagram export.
 * Careful, honest wording: NEVER claims historical posting times guarantee reach.
 * Never fabricates per-post like/view counts when absent from the JSON export.
 */

import { computeCaptionInsights, computePostingHeatmap, type MediaLike } from "@/lib/analytics/insights";
import type { ActivityCounts, PostingStats } from "@/lib/parsers";

export interface PerformanceNotesResult {
  mostActiveDay: string;
  mostActiveMonth: string;
  mostUsedFormat: string;
  avgPostsPerMonth: number;
  mostUsedHashtag: string;
  photoSharePct: number;
  videoSharePct: number;
  totalUploads: number;
  totalLikesGiven: number;
  totalSaved: number;
  topHashtags: Array<{ tag: string; count: number }>;
  peakHourLabel: string;
  hasPerPostEngagement: boolean;
  engagementNote: string;
  timingDisclaimer: string;
  standoutPosts: Array<{
    id: string;
    type: MediaLike["type"];
    date: string;
    caption: string;
    reason: string;
  }>;
  monthlyCadence: Array<{ label: string; count: number }>;
}

export function computePerformanceNotes(params: {
  media: MediaLike[];
  activity: ActivityCounts | null;
  postingStats: PostingStats | null;
}): PerformanceNotesResult {
  const { media, activity, postingStats } = params;
  const totalUploads = media.length;
  const postsCount = media.filter((m) => m.type === "post").length;
  const reelsCount = media.filter((m) => m.type === "reel").length;
  const storiesCount = media.filter((m) => m.type === "story").length;

  const photoItems = postsCount + storiesCount;
  const photoSharePct = totalUploads > 0 ? Math.round((photoItems / totalUploads) * 100) : 0;
  const videoSharePct = totalUploads > 0 ? Math.max(0, 100 - photoSharePct) : 0;

  let mostUsedFormat = "—";
  if (totalUploads > 0) {
    const ranked = [
      { label: "Posts", count: postsCount },
      { label: "Reels", count: reelsCount },
      { label: "Stories", count: storiesCount },
    ].sort((a, b) => b.count - a.count);
    mostUsedFormat = ranked[0]!.label;
  }

  const heatmap = computePostingHeatmap(media);
  const captions = computeCaptionInsights(media);

  // Active month & monthly average across active span (unique YYYY-MM keys)
  const monthBuckets = new Map<string, number>();
  const monthNameBuckets = new Map<string, number>();
  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  let minIdx = Infinity;
  let maxIdx = -Infinity;

  for (const item of media) {
    if (!item.takenAt) continue;
    const d = new Date(item.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    monthBuckets.set(key, (monthBuckets.get(key) ?? 0) + 1);
    const mName = MONTH_NAMES[m]!;
    monthNameBuckets.set(mName, (monthNameBuckets.get(mName) ?? 0) + 1);
    const absIdx = y * 12 + m;
    if (absIdx < minIdx) minIdx = absIdx;
    if (absIdx > maxIdx) maxIdx = absIdx;
  }

  let mostActiveMonth = "—";
  let mostActiveMonthCount = 0;
  monthNameBuckets.forEach((count, name) => {
    if (count > mostActiveMonthCount) {
      mostActiveMonthCount = count;
      mostActiveMonth = name;
    }
  });

  const spanMonths =
    Number.isFinite(minIdx) && Number.isFinite(maxIdx)
      ? Math.max(1, maxIdx - minIdx + 1)
      : 0;
  const avgPostsPerMonth =
    spanMonths > 0 ? Math.round((totalUploads / spanMonths) * 10) / 10 : 0;

  // Standout historical posts (honest: standard IG JSON exports omit per-post likes/reach,
  // so highlight longest-captioned / most hashtag-rich archived items clearly labeled as such)
  const standoutPosts = [...media]
    .filter((m) => m.caption.trim().length > 0)
    .sort((a, b) => b.caption.trim().length - a.caption.trim().length)
    .slice(0, 3)
    .map((m) => ({
      id: m.id,
      type: m.type,
      date: m.takenAt?.slice(0, 10) ?? "Unknown date",
      caption: m.caption.trim().slice(0, 120),
      reason: `Rich caption (${m.caption.trim().length} chars) — no per-post like counts in export`,
    }));

  const monthlyCadence =
    postingStats?.byMonth ??
    Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, count]) => ({ label, count }));

  return {
    mostActiveDay: heatmap.maxCount > 0 ? heatmap.peakDay : "—",
    mostActiveMonth,
    mostUsedFormat,
    avgPostsPerMonth,
    mostUsedHashtag: captions.topHashtags[0]?.tag ?? "—",
    photoSharePct,
    videoSharePct,
    totalUploads,
    totalLikesGiven: activity?.likesGiven ?? 0,
    totalSaved: activity?.savedItems ?? 0,
    topHashtags: captions.topHashtags.slice(0, 8),
    peakHourLabel:
      heatmap.maxCount > 0
        ? `${String(heatmap.peakHour).padStart(2, "0")}:00 UTC`
        : "—",
    hasPerPostEngagement: false,
    engagementNote:
      "Standard Instagram JSON exports do not include per-post likes, views, or reach. Activity totals above show your own likes given and saved items; standout items below are ranked by caption depth.",
    timingDisclaimer:
      "Historical posting times reflect when you previously published — they do not establish the best time to post for maximum reach.",
    standoutPosts,
    monthlyCadence,
  };
}
