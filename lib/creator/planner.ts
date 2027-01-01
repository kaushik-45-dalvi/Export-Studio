/**
 * Pure Content Planner & Calendar helpers (zero network calls).
 * Supports month/week grids, hashtag extraction, caption formatting,
 * safe RFC-5545 .ics reminder generation, and ZIP bundle export.
 */

import { strToU8, zipSync } from "fflate";
import type { ScheduledPostRecord } from "@/lib/db/dexie";

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isoToDateKey(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return toDateKey(d);
}

export function combineDateKeyAndTime(dateKey: string, timeHHMM: string): string {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const [hhStr, mmStr] = timeHHMM.split(":");
  const y = Number(yStr) || new Date().getFullYear();
  const m = (Number(mStr) || 1) - 1;
  const d = Number(dStr) || 1;
  const hh = Number(hhStr);
  const mm = Number(mmStr);
  const dt = new Date(
    y,
    m,
    d,
    Number.isFinite(hh) ? Math.max(0, Math.min(23, hh)) : 18,
    Number.isFinite(mm) ? Math.max(0, Math.min(59, mm)) : 0,
    0,
    0
  );
  return dt.toISOString();
}

export function movePostIsoToDateKey(currentIso: string | null, newDateKey: string): string {
  if (currentIso) {
    const old = new Date(currentIso);
    if (!Number.isNaN(old.getTime())) {
      const hh = String(old.getHours()).padStart(2, "0");
      const mm = String(old.getMinutes()).padStart(2, "0");
      return combineDateKeyAndTime(newDateKey, `${hh}:${mm}`);
    }
  }
  return combineDateKeyAndTime(newDateKey, "18:00");
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Generates a 6-row × 7-col (42 cell) Monday-or-Sunday month matrix (Sunday-first).
 */
export function buildMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const todayKey = toDateKey(new Date());
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay();
  const startDate = new Date(year, monthIndex, 1 - startOffset);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    cells.push({
      dateKey: toDateKey(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: toDateKey(d) === todayKey,
    });
  }
  return cells;
}

/**
 * Generates a 7-day week strip containing `anchorDate` (Sunday-first).
 */
export function buildWeekCalendarGrid(anchorDate: Date): CalendarCell[] {
  const todayKey = toDateKey(new Date());
  const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - anchorDate.getDay());
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({
      dateKey: toDateKey(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === anchorDate.getMonth(),
      isToday: toDateKey(d) === todayKey,
    });
  }
  return cells;
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]+/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase())));
}

export function combineCaptionAndHashtags(caption: string, hashtags: string): string {
  const c = caption.trim();
  const h = hashtags.trim();
  if (!c) return h;
  if (!h) return c;
  return `${c}\n\n${h}`;
}

/**
 * Sanitize RFC-5545 text fields to prevent CRLF / property injection in .ics files.
 */
function escapeIcsText(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, "\\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\\\\n/g, "\\n")
    .slice(0, 600);
}

/**
 * Builds a downloadable .ics reminder for a single scheduled post (manual IG publishing only).
 */
export function buildPostReminderIcs(post: Pick<ScheduledPostRecord, "id" | "title" | "postType" | "caption" | "hashtags" | "scheduledAt">): string | null {
  if (!post.scheduledAt) return null;
  const start = new Date(post.scheduledAt);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + 15 * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const summary = escapeIcsText(`Post manually on Instagram: ${post.title || post.postType.toUpperCase()}`);
  const desc = escapeIcsText(
    `Type: ${post.postType}\n\n${combineCaptionAndHashtags(post.caption, post.hashtags)}\n\nPrepared locally in Export Studio — open Instagram to publish manually.`
  );

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Export Studio//Content Planner//EN",
    "BEGIN:VEVENT",
    `UID:${post.id.replace(/[^a-zA-Z0-9_-]/g, "")}@export-studio.local`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/**
 * Creates a clean local ZIP bundle containing the post's media files + caption.txt.
 */
export async function buildPostDownloadBundle(post: ScheduledPostRecord): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};
  const fullCaption = combineCaptionAndHashtags(post.caption, post.hashtags);

  files["caption.txt"] = strToU8(
    `${post.title ? `${post.title}\n` : ""}Type: ${post.postType}\nScheduled: ${post.scheduledAt ?? "Draft"}\n\n${fullCaption}\n`
  );

  for (let i = 0; i < post.mediaItems.length; i++) {
    const item = post.mediaItems[i]!;
    const safeName = item.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || `media_${i + 1}`;
    const bytes = new Uint8Array(await item.blob.arrayBuffer());
    files[`${String(i + 1).padStart(2, "0")}_${safeName}`] = bytes;
  }

  const zipped = zipSync(files, { level: 0 });
  return new Blob([new Uint8Array(zipped)], { type: "application/zip" });
}
