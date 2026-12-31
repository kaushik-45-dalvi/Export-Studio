/**
 * Local-first Instagram Personal Intelligence Engine.
 * Answers natural-language questions about the user's export purely in the browser
 * with ZERO network requests, ZERO AI API keys, and ZERO message-text inspection.
 */

import type { ActivityCounts, PostingStats } from "@/lib/parsers";
import type { CaptionInsights, HeatmapMatrix } from "@/lib/analytics/insights";

export interface IntelligenceContext {
  label: string;
  followers: number;
  following: number;
  mutuals: number;
  notFollowingBack: number;
  fans: number;
  posts: number;
  reels: number;
  stories: number;
  activity: ActivityCounts | null;
  postingStats: PostingStats | null;
  heatmap: HeatmapMatrix;
  captions: CaptionInsights;
  growthDelta?: { fromLabel: string; toLabel: string; diff: number } | null;
}

export const SUGGESTED_QUESTIONS = [
  "Which month was I most active?",
  "What content do I post most?",
  "Who doesn't follow me back?",
  "When is my peak posting time?",
  "What changed between my snapshots?",
  "What are my top hashtags?",
] as const;

export function answerArchiveQuestion(rawQuery: string, ctx: IntelligenceContext): string {
  const q = rawQuery.trim().toLowerCase();
  const totalMedia = ctx.posts + ctx.reels + ctx.stories;

  if (!q) {
    return `Ask anything about "${ctx.label}" — e.g. your peak month, follower ratio, top hashtags, or snapshot changes.`;
  }

  if (q.includes("month") || q.includes("most active") || q.includes("busiest")) {
    const months = ctx.postingStats?.byMonth ?? [];
    if (months.length === 0) {
      return "There are no dated posts, reels, or stories in this snapshot to calculate your busiest month.";
    }
    const best = [...months].sort((a, b) => b.count - a.count)[0]!;
    return `Your most active month in "${ctx.label}" was ${best.label} with ${best.count} item(s) published.`;
  }

  if (q.includes("type") || q.includes("content") || q.includes("format") || q.includes("post most")) {
    if (totalMedia === 0) return "No posts, reels, or stories were recorded in this snapshot.";
    const pairs = [
      { name: "Posts", count: ctx.posts },
      { name: "Reels", count: ctx.reels },
      { name: "Stories", count: ctx.stories },
    ].sort((a, b) => b.count - a.count);
    const top = pairs[0]!;
    const pct = Math.round((top.count / totalMedia) * 100);
    return `You post ${top.name} most (${top.count} of ${totalMedia} items, ${pct}%). Full split: ${ctx.posts} posts, ${ctx.reels} reels, ${ctx.stories} stories.`;
  }

  if (
    q.includes("not follow") ||
    q.includes("doesn't follow") ||
    q.includes("dont follow") ||
    q.includes("unfollow") ||
    (q.includes("follow") && q.includes("back")) ||
    q.includes("mutual") ||
    q.includes("fan")
  ) {
    const ratio = ctx.following > 0 ? Math.round((ctx.mutuals / ctx.following) * 100) : 0;
    return `In "${ctx.label}": ${ctx.notFollowingBack} account(s) don't follow you back, ${ctx.fans} fan(s) follow you without a follow-back, and ${ctx.mutuals} are mutual (${ratio}% follow-back rate).`;
  }

  if (q.includes("peak") || q.includes("time") || q.includes("hour") || q.includes("day") || q.includes("when")) {
    if (ctx.heatmap.maxCount === 0) {
      return "No dated media found to calculate your peak posting slot yet.";
    }
    return `Your peak posting window is ${ctx.heatmap.peakDay} around ${String(ctx.heatmap.peakHour).padStart(2, "0")}:00 UTC (${ctx.heatmap.maxCount} item(s) in that hour slot).`;
  }

  if (q.includes("change") || q.includes("growth") || q.includes("compare") || q.includes("snapshot")) {
    if (!ctx.growthDelta) {
      return "Import a second dated snapshot (or load Oct + Dec samples) to compare growth and unfollowers over time.";
    }
    const { fromLabel, toLabel, diff } = ctx.growthDelta;
    const sign = diff > 0 ? `+${diff}` : String(diff);
    return `Between "${fromLabel}" and "${toLabel}", your follower count changed by ${sign}. Open the Followers → Compare tab for exact unfollowers and new followers.`;
  }

  if (q.includes("hashtag") || q.includes("tag") || q.includes("caption")) {
    if (ctx.captions.topHashtags.length === 0) {
      return `Across ${ctx.captions.totalCaptioned} captioned item(s) (avg ${ctx.captions.avgLength} chars), no hashtags were detected.`;
    }
    const list = ctx.captions.topHashtags
      .slice(0, 5)
      .map((h) => `${h.tag} (×${h.count})`)
      .join(", ");
    return `Your top hashtags: ${list}. Average caption length: ${ctx.captions.avgLength} characters.`;
  }

  if (q.includes("message") || q.includes("dm") || q.includes("chat")) {
    const count = ctx.activity?.messagesCount ?? 0;
    const threads = ctx.activity?.messageThreads ?? 0;
    return `Export Studio counted ${count.toLocaleString()} message(s) across ${threads} thread(s). Message text is never parsed, displayed, or stored.`;
  }

  if (q.includes("like") || q.includes("comment") || q.includes("save") || q.includes("activity")) {
    return `Recorded activity in "${ctx.label}": ${ctx.activity?.likesGiven ?? 0} likes given, ${ctx.activity?.commentsMade ?? 0} comments made, and ${ctx.activity?.savedItems ?? 0} saved items.`;
  }

  return `Quick snapshot for "${ctx.label}": ${ctx.followers} followers, ${ctx.following} following, ${ctx.notFollowingBack} not following back, and ${totalMedia} media items. Try asking about your peak time, top hashtags, busiest month, or snapshot growth.`;
}

