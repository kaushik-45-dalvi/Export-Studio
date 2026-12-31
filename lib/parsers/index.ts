import type { ParsedAccount } from "./followers";
import type { ParsedMediaItem } from "./media";
import { PARSER_VERSION } from "./utils";

export { PARSER_VERSION };
export type { ParsedAccount, ParsedMediaItem };

export interface ActivityCounts {
  likesGiven: number;
  commentsMade: number;
  savedItems: number;
  messageThreads: number;
  messagesCount: number; // Counts only — message text is never parsed (SEC-DATA-04)
}

export interface PostingStats {
  byMonth: Array<{ label: string; count: number }>;
  byWeekday: Array<{ label: string; count: number }>;
  byHour: Array<{ label: string; count: number }>;
}

export interface InteractionEntry {
  label: string; // handle or DM participant label (stored strictly locally in IndexedDB)
  isHandle: boolean; // true if valid IG username handle suitable for profile link
  likes: number;
  comments: number;
  messages: number;
  threads: number;
  lastActiveAt: string | null;
}

export interface ParsedExportResult {
  parserVersion: string;
  followers: ParsedAccount[];
  following: ParsedAccount[];
  media: ParsedMediaItem[];
  activity: ActivityCounts;
  postingStats: PostingStats;
  interactions: InteractionEntry[];
  skippedFiles: Array<{ path: string; reason: string }>;
  exportCreatedAt: string | null;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function computePostingStats(media: ParsedMediaItem[]): PostingStats {
  const monthMap = new Map<string, number>();
  const weekdayCounts = new Array(7).fill(0) as number[];
  const hourCounts = new Array(24).fill(0) as number[];

  for (const item of media) {
    if (!item.takenAt) continue;
    const d = new Date(item.takenAt);
    if (Number.isNaN(d.getTime())) continue;

    const monthKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    monthMap.set(monthKey, (monthMap.get(monthKey) ?? 0) + 1);
    weekdayCounts[d.getUTCDay()] = (weekdayCounts[d.getUTCDay()] ?? 0) + 1;
    hourCounts[d.getUTCHours()] = (hourCounts[d.getUTCHours()] ?? 0) + 1;
  }

  const sortedMonths = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, count]) => {
      const [year, month] = key.split("-");
      const mIdx = Math.max(0, Math.min(11, Number(month) - 1));
      return { label: `${MONTHS[mIdx]} '${year?.slice(-2)}`, count };
    });

  return {
    byMonth: sortedMonths,
    byWeekday: WEEKDAYS.map((label, i) => ({ label, count: weekdayCounts[i] ?? 0 })),
    byHour: hourCounts.map((count, i) => ({
      label: `${String(i).padStart(2, "0")}:00`,
      count,
    })),
  };
}
