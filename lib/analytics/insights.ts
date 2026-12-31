/**
 * Pure local analytics helpers:
 * - Account Health & Loyalty Score
 * - 7x24 Posting Heatmap
 * - Caption & Hashtag Studio (own content only)
 * - 30-day .ics calendar reminder generator
 * - Media backup diff across snapshots
 */

export interface MediaLike {
  id: string;
  type: "post" | "reel" | "story";
  takenAt: string | null;
  caption: string;
  filePath: string;
}

export interface HealthScoreResult {
  score: number; // 0..100
  followBackRatio: number; // %
  postingCount: number;
  label: string;
  takeaways: string[];
}

export function computeHealthScore(params: {
  followers: number;
  following: number;
  mutuals: number;
  posts: number;
  reels: number;
  stories: number;
}): HealthScoreResult {
  const { followers, following, mutuals, posts, reels, stories } = params;
  const followBackRatio = following > 0 ? Math.min(100, Math.round((mutuals / following) * 100)) : 0;
  const followerRatioScore =
    following > 0 ? Math.min(40, Math.round((followers / Math.max(1, following)) * 30)) : 20;
  const mutualScore = Math.round((followBackRatio / 100) * 35);
  const postingCount = posts + reels + stories;
  const activityScore = Math.min(25, Math.round((postingCount / 15) * 25));
  const score = Math.max(0, Math.min(100, followerRatioScore + mutualScore + activityScore));

  let label = "Getting started";
  if (score >= 80) label = "Thriving circle";
  else if (score >= 60) label = "Healthy balance";
  else if (score >= 40) label = "Growing archive";

  const takeaways: string[] = [];
  takeaways.push(`${followBackRatio}% of accounts you follow follow you back.`);
  if (followers >= following && followers > 0) {
    takeaways.push("You have more followers than accounts you follow.");
  } else if (following > followers) {
    takeaways.push(`You follow ${following - followers} more accounts than follow you.`);
  }
  if (postingCount > 0) {
    const dominant =
      posts >= reels && posts >= stories
        ? "Posts"
        : reels >= stories
        ? "Reels"
        : "Stories";
    takeaways.push(`Your most frequent format in this export is ${dominant}.`);
  }

  return { score, followBackRatio, postingCount, label, takeaways };
}

export interface HeatmapMatrix {
  days: string[];
  grid: number[][]; // 7 rows (Sun..Sat) x 24 cols (0..23 UTC)
  maxCount: number;
  peakDay: string;
  peakHour: number;
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function computePostingHeatmap(media: Array<{ takenAt: string | null }>): HeatmapMatrix {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  let maxCount = 0;
  let peakDayIdx = 0;
  let peakHour = 12;

  for (const item of media) {
    if (!item.takenAt) continue;
    const d = new Date(item.takenAt);
    if (Number.isNaN(d.getTime())) continue;
    const day = d.getUTCDay();
    const hour = d.getUTCHours();
    const val = (grid[day]![hour] ?? 0) + 1;
    grid[day]![hour] = val;
    if (val > maxCount) {
      maxCount = val;
      peakDayIdx = day;
      peakHour = hour;
    }
  }

  return {
    days: DAY_LABELS,
    grid,
    maxCount,
    peakDay: DAY_LABELS[peakDayIdx] ?? "Sun",
    peakHour,
  };
}

export interface CaptionInsights {
  totalCaptioned: number;
  avgLength: number;
  topHashtags: Array<{ tag: string; count: number }>;
}

export function computeCaptionInsights(media: Array<{ caption: string }>): CaptionInsights {
  const tagCounts = new Map<string, number>();
  let totalChars = 0;
  let totalCaptioned = 0;

  for (const item of media) {
    const text = (item.caption ?? "").trim();
    if (!text) continue;
    totalCaptioned++;
    totalChars += text.length;

    const matches = text.match(/#[a-zA-Z0-9_]+/g) ?? [];
    for (const raw of matches) {
      const tag = raw.toLowerCase();
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  const topHashtags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  return {
    totalCaptioned,
    avgLength: totalCaptioned > 0 ? Math.round(totalChars / totalCaptioned) : 0,
    topHashtags,
  };
}

/**
 * Generates a downloadable .ics calendar event reminding the user to compare exports in N days.
 */
export function buildReminderIcs(daysFromNow = 30): string {
  const start = new Date(Date.now() + daysFromNow * 86400_000);
  const end = new Date(start.getTime() + 30 * 60_000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Export Studio//Local Reminder//EN",
    "BEGIN:VEVENT",
    `UID:export-studio-${Date.now()}@local`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    "SUMMARY:Compare Instagram export in Export Studio",
    "DESCRIPTION:Request a fresh JSON export from Instagram Accounts Center and compare it locally to spot unfollowers and growth.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/**
 * Finds media items present in an earlier export that are missing from a newer export.
 */
export function diffMediaBackups(
  earlier: MediaLike[],
  later: MediaLike[]
): MediaLike[] {
  const laterPaths = new Set(later.map((m) => m.filePath.replace(/\\/g, "/")));
  return earlier.filter((m) => !laterPaths.has(m.filePath.replace(/\\/g, "/")));
}
