/**
 * First Post Throwback engine (Feature 3) + canvas EXIF/GPS stripper.
 * Pure client-side helpers reusing existing MediaLike objects from Dexie.
 */

import type { MediaLike } from "@/lib/analytics/insights";

export interface ThrowbackTimelineEvent {
  id: string;
  label: string;
  date: string; // YYYY-MM-DD
  detail: string;
}

export interface ThrowbackSummary {
  earliestPost: MediaLike | null;
  earliestReel: MediaLike | null;
  earliestStory: MediaLike | null;
  latestItem: MediaLike | null;
  totalDated: number;
  timeline: ThrowbackTimelineEvent[];
}

export function formatElapsedTime(isoDate: string | null, now: Date = new Date()): string {
  if (!isoDate) return "Unknown date";
  const then = new Date(isoDate);
  if (Number.isNaN(then.getTime())) return "Unknown date";
  if (then.getTime() > now.getTime()) return "Just now";

  let years = now.getUTCFullYear() - then.getUTCFullYear();
  let months = now.getUTCMonth() - then.getUTCMonth();
  let days = now.getUTCDate() - then.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthEnd;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years > 0) {
    const yLabel = `${years} ${years === 1 ? "year" : "years"}`;
    const mLabel = months > 0 ? ` ${months} ${months === 1 ? "month" : "months"}` : "";
    return `${yLabel}${mLabel} ago`;
  }
  if (months > 0) {
    return `${months} ${months === 1 ? "month" : "months"} ago`;
  }
  if (days > 0) {
    return `${days} ${days === 1 ? "day" : "days"} ago`;
  }
  return "Today";
}

function getDatedSorted(items: MediaLike[]): Array<{ item: MediaLike; date: Date }> {
  return items
    .map((item) => ({ item, date: item.takenAt ? new Date(item.takenAt) : null }))
    .filter((x): x is { item: MediaLike; date: Date } => Boolean(x.date && !Number.isNaN(x.date.getTime())))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Computes earliest post, earliest reel, earliest story, and mini timeline
 * (First post -> First year's count -> Milestone -> Latest post).
 */
export function buildThrowbackSummary(media: MediaLike[]): ThrowbackSummary {
  const datedAll = getDatedSorted(media);
  const datedPosts = datedAll.filter((x) => x.item.type === "post");
  const datedReels = datedAll.filter((x) => x.item.type === "reel");
  const datedStories = datedAll.filter((x) => x.item.type === "story");

  const earliestPost = datedPosts[0]?.item ?? null;
  const earliestReel = datedReels[0]?.item ?? null;
  const earliestStory = datedStories[0]?.item ?? null;
  const latestItem = datedAll[datedAll.length - 1]?.item ?? null;

  const anchorList = datedPosts.length > 0 ? datedPosts : datedAll;
  const timeline: ThrowbackTimelineEvent[] = [];

  if (anchorList.length > 0) {
    const first = anchorList[0]!;
    timeline.push({
      id: "first",
      label: datedPosts.length > 0 ? "First post" : "First upload",
      date: first.date.toISOString().slice(0, 10),
      detail: first.item.caption.slice(0, 60) || "Where it started",
    });

    // First 365 days count from the earliest upload date
    const firstYearEndMs = first.date.getTime() + 365 * 86_400_000;
    const firstYearCount = anchorList.filter((x) => x.date.getTime() <= firstYearEndMs).length;
    timeline.push({
      id: "first_year",
      label: "First year",
      date: String(first.date.getUTCFullYear()),
      detail: `${firstYearCount} ${datedPosts.length > 0 ? "post" : "upload"}${firstYearCount === 1 ? "" : "s"} in the first 12 months`,
    });

    // Milestone (100th if available, otherwise 50th / 25th / 10th / halfway when >= 3)
    const milestones = [100, 50, 25, 10];
    const hit = milestones.find((m) => anchorList.length >= m);
    if (hit) {
      const mItem = anchorList[hit - 1]!;
      timeline.push({
        id: `milestone_${hit}`,
        label: `${hit}th ${datedPosts.length > 0 ? "post" : "upload"}`,
        date: mItem.date.toISOString().slice(0, 10),
        detail: `Reached ${hit} total archived items`,
      });
    } else if (anchorList.length >= 3) {
      const midIdx = Math.floor(anchorList.length / 2);
      const midItem = anchorList[midIdx]!;
      timeline.push({
        id: "milestone_mid",
        label: `Upload #${midIdx + 1}`,
        date: midItem.date.toISOString().slice(0, 10),
        detail: "Halfway mark across this archive",
      });
    }

    const last = anchorList[anchorList.length - 1]!;
    if (last.item.id !== first.item.id) {
      timeline.push({
        id: "latest",
        label: datedPosts.length > 0 ? "Latest post" : "Latest upload",
        date: last.date.toISOString().slice(0, 10),
        detail: `${anchorList.length} total ${datedPosts.length > 0 ? "posts" : "uploads"} recorded`,
      });
    }
  }

  return {
    earliestPost,
    earliestReel,
    earliestStory,
    latestItem,
    totalDated: datedAll.length,
    timeline,
  };
}

/**
 * Redraws an image Blob onto a clean canvas and re-encodes as PNG,
 * stripping EXIF, GPS location, camera metadata, and embedded XMP chunks.
 */
export async function stripImageExifToCleanPng(blob: Blob): Promise<Blob | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (!blob.type.startsWith("image/")) return null;

  const srcUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = srcUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((clean) => resolve(clean), "image/png");
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}
