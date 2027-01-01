/**
 * Strictly validated schemas & pure group analytics for Group Wrapped over P2P (Feature 2).
 * Only aggregate numeric stats + unrelated displayName & emoji are allowed on the wire.
 * Signaling NEVER carries these stats — only WebRTC DTLS data channels do.
 */

import { z } from "zod";
import { ARCHETYPE_CATALOG, type ArchetypeId } from "@/lib/archetypes";

export const MAX_GROUP_SIZE = 6;
export const ROOM_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_WIRE_MESSAGE_BYTES = 4096;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous chars
export const ROOM_CODE_LENGTH = 12;

export const AVATAR_EMOJIS = [
  "🔥", "🌙", "📸", "🎧", "⚡", "🎯", "🧠", "🚀", "☕", "🎬", "🎨", "🌊",
] as const;

const ARCHETYPE_IDS = ARCHETYPE_CATALOG.map((a) => a.id) as [ArchetypeId, ...ArchetypeId[]];

const SafeCount = z.number().int().min(0).max(100_000);

/**
 * Strict wire schema: ANY extra field, wrong type, control character, or oversized
 * array/string is rejected outright on both send and receive.
 */
export const GroupMemberStatsSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1)
      .max(20)
      .refine((v) => !/[\x00-\x1f\x7f<>]/.test(v), "Invalid characters in display name"),
    emoji: z
      .string()
      .trim()
      .min(1)
      .max(8)
      .refine((v) => !/[\x00-\x1f\x7f<>]/.test(v), "Invalid emoji"),
    totalPosts: SafeCount,
    postsByMonth: z.array(SafeCount).length(12),
    postsByWeekday: z.array(SafeCount).length(7),
    postsByHour: z.array(SafeCount).length(24),
    longestStreakDays: z.number().int().min(0).max(10_000),
    topEmoji: z.string().max(8).refine((v) => !/[\x00-\x1f\x7f<>]/.test(v), "Invalid topEmoji"),
    archetypeId: z.enum(ARCHETYPE_IDS),
  })
  .strict();

export type GroupMemberStats = z.infer<typeof GroupMemberStatsSchema>;

export const GroupWireMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stats"), stats: GroupMemberStatsSchema }).strict(),
  z.object({ type: z.literal("leave") }).strict(),
  z.object({ type: z.literal("lock"), locked: z.boolean() }).strict(),
]);

export type GroupWireMessage = z.infer<typeof GroupWireMessageSchema>;

/**
 * Validate and parse an incoming raw WebRTC data-channel payload safely.
 */
export function parseIncomingGroupMessage(raw: unknown): GroupWireMessage | null {
  if (typeof raw !== "string") return null;
  if (new TextEncoder().encode(raw).byteLength > MAX_WIRE_MESSAGE_BYTES) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = GroupWireMessageSchema.safeParse(decoded);
  return parsed.success ? parsed.data : null;
}

export function serializeGroupMessage(msg: GroupWireMessage): string {
  const checked = GroupWireMessageSchema.parse(msg);
  const encoded = JSON.stringify(checked);
  if (new TextEncoder().encode(encoded).byteLength > MAX_WIRE_MESSAGE_BYTES) {
    throw new Error("Group message exceeds maximum wire size.");
  }
  return encoded;
}

/**
 * Cryptographically random high-entropy room code (12 chars from 32-char alphabet = 60 bits entropy).
 */
export function generateRoomCode(length = ROOM_CODE_LENGTH): string {
  const safeLen = Math.max(10, Math.min(16, length));
  const bytes = new Uint8Array(safeLen);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < safeLen; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i]! % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Za-z0-9]{10,16}$/.test(code);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface GroupInsights {
  memberCount: number;
  totalGroupPosts: number;
  archetypeMix: Array<{ archetypeId: ArchetypeId; name: string; count: number }>;
  mostPosts: { displayName: string; emoji: string; totalPosts: number } | null;
  latestNightOwl: { displayName: string; emoji: string; latePct: number; peakHour: number } | null;
  longestStreak: { displayName: string; emoji: string; days: number } | null;
  mostActiveDay: { day: string; count: number };
  chemistryLabels: string[];
  awards: Array<{ award: string; winner: string; emoji: string; detail: string }>;
}

/**
 * Pure deterministic group insights computed identically on every peer's device.
 */
export function computeGroupInsights(members: GroupMemberStats[]): GroupInsights {
  if (members.length === 0) {
    return {
      memberCount: 0,
      totalGroupPosts: 0,
      archetypeMix: [],
      mostPosts: null,
      latestNightOwl: null,
      longestStreak: null,
      mostActiveDay: { day: "—", count: 0 },
      chemistryLabels: [],
      awards: [],
    };
  }

  // Deterministic ordering by displayName+emoji so every device renders the exact same tie-breaks
  const ordered = [...members].sort((a, b) =>
    a.displayName.localeCompare(b.displayName) || a.emoji.localeCompare(b.emoji)
  );

  const totalGroupPosts = ordered.reduce((s, m) => s + m.totalPosts, 0);

  // Archetype mix
  const archCounts = new Map<ArchetypeId, number>();
  for (const m of ordered) {
    archCounts.set(m.archetypeId, (archCounts.get(m.archetypeId) ?? 0) + 1);
  }
  const archetypeMix = Array.from(archCounts.entries())
    .map(([archetypeId, count]) => ({
      archetypeId,
      name: ARCHETYPE_CATALOG.find((a) => a.id === archetypeId)?.name ?? "Steady Chronicler",
      count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Who posts most
  const topPoster = [...ordered].sort(
    (a, b) => b.totalPosts - a.totalPosts || a.displayName.localeCompare(b.displayName)
  )[0]!;

  // Late-night share (22:00-03:59 UTC — matches Archetypes, Wrapped & Roasts exactly)
  const nightScores = ordered.map((m) => {
    const total = m.postsByHour.reduce((s, n) => s + n, 0);
    const late =
      (m.postsByHour[22] ?? 0) +
      (m.postsByHour[23] ?? 0) +
      (m.postsByHour[0] ?? 0) +
      (m.postsByHour[1] ?? 0) +
      (m.postsByHour[2] ?? 0) +
      (m.postsByHour[3] ?? 0);
    let peakHour = 0;
    let peakVal = -1;
    m.postsByHour.forEach((v, h) => {
      if (v > peakVal) {
        peakVal = v;
        peakHour = h;
      }
    });
    return {
      member: m,
      latePct: total > 0 ? Math.round((late / total) * 100) : 0,
      lateCount: late,
      peakHour,
    };
  });
  const nightOwl = [...nightScores].sort(
    (a, b) => b.latePct - a.latePct || b.lateCount - a.lateCount || a.member.displayName.localeCompare(b.member.displayName)
  )[0]!;

  // Longest streak
  const streakLeader = [...ordered].sort(
    (a, b) => b.longestStreakDays - a.longestStreakDays || a.displayName.localeCompare(b.displayName)
  )[0]!;

  // Group weekday totals
  const groupDays = new Array<number>(7).fill(0);
  for (const m of ordered) {
    m.postsByWeekday.forEach((c, idx) => {
      groupDays[idx] = (groupDays[idx] ?? 0) + c;
    });
  }
  let bestDayIdx = 0;
  let bestDayCount = 0;
  groupDays.forEach((c, idx) => {
    if (c > bestDayCount) {
      bestDayCount = c;
      bestDayIdx = idx;
    }
  });

  // Group chemistry labels
  const avgLate = Math.round(nightScores.reduce((s, n) => s + n.latePct, 0) / ordered.length);
  const groupHoursTotal = ordered.reduce((s, m) => s + m.postsByHour.reduce((hs, hv) => hs + hv, 0), 0);
  const groupWeekendTotal = ordered.reduce((s, m) => s + (m.postsByWeekday[0] ?? 0) + (m.postsByWeekday[6] ?? 0), 0);
  const weekendPct = groupHoursTotal > 0 ? Math.round((groupWeekendTotal / groupHoursTotal) * 100) : 0;

  const chemistryLabels: string[] = [];
  if (avgLate >= 35) chemistryLabels.push("Night Owl Squad");
  if (weekendPct >= 45) chemistryLabels.push("Weekend Collective");
  if (ordered.every((m) => m.longestStreakDays >= 3)) chemistryLabels.push("Streak Syndicate");
  if (archetypeMix.length === ordered.length && ordered.length >= 2) chemistryLabels.push("Zero Clones Crew");
  if (totalGroupPosts >= ordered.length * 10) chemistryLabels.push("High-Output Circle");
  if (chemistryLabels.length === 0) chemistryLabels.push("Balanced Crew");

  // Weekend winner
  const weekendWinner = [...ordered].sort((a, b) => {
    const wa = (a.postsByWeekday[0] ?? 0) + (a.postsByWeekday[6] ?? 0);
    const wb = (b.postsByWeekday[0] ?? 0) + (b.postsByWeekday[6] ?? 0);
    return wb - wa || a.displayName.localeCompare(b.displayName);
  })[0]!;
  const weekendWinnerCount = (weekendWinner.postsByWeekday[0] ?? 0) + (weekendWinner.postsByWeekday[6] ?? 0);

  const awards: GroupInsights["awards"] = [
    {
      award: "Most likely to post at 3am",
      winner: nightOwl.member.displayName,
      emoji: nightOwl.member.emoji,
      detail: `${nightOwl.latePct}% after-hours uploads`,
    },
    {
      award: "Most likely to drop the whole album",
      winner: topPoster.displayName,
      emoji: topPoster.emoji,
      detail: `${topPoster.totalPosts} total uploads`,
    },
    {
      award: "Most likely to keep the streak alive",
      winner: streakLeader.displayName,
      emoji: streakLeader.emoji,
      detail: `${streakLeader.longestStreakDays}-day longest streak`,
    },
    {
      award: "Most likely to own the weekend",
      winner: weekendWinner.displayName,
      emoji: weekendWinner.emoji,
      detail: `${weekendWinnerCount} Sat/Sun uploads`,
    },
  ];

  return {
    memberCount: ordered.length,
    totalGroupPosts,
    archetypeMix,
    mostPosts: {
      displayName: topPoster.displayName,
      emoji: topPoster.emoji,
      totalPosts: topPoster.totalPosts,
    },
    latestNightOwl: {
      displayName: nightOwl.member.displayName,
      emoji: nightOwl.member.emoji,
      latePct: nightOwl.latePct,
      peakHour: nightOwl.peakHour,
    },
    longestStreak: {
      displayName: streakLeader.displayName,
      emoji: streakLeader.emoji,
      days: streakLeader.longestStreakDays,
    },
    mostActiveDay: {
      day: bestDayCount > 0 ? WEEKDAYS[bestDayIdx] ?? "—" : "—",
      count: bestDayCount,
    },
    chemistryLabels: chemistryLabels.slice(0, 3),
    awards,
  };
}
