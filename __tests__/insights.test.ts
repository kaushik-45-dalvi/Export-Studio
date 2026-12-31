import { describe, expect, it } from "vitest";
import {
  buildReminderIcs,
  computeCaptionInsights,
  computeHealthScore,
  computePostingHeatmap,
  diffMediaBackups,
} from "@/lib/analytics/insights";

describe("Analytics & retention helpers", () => {
  it("computes Account Health Score cleanly within 0..100", () => {
    const res = computeHealthScore({
      followers: 120,
      following: 100,
      mutuals: 80,
      posts: 10,
      reels: 5,
      stories: 5,
    });
    expect(res.score).toBeGreaterThan(0);
    expect(res.score).toBeLessThanOrEqual(100);
    expect(res.followBackRatio).toBe(80);
    expect(res.takeaways.length).toBeGreaterThanOrEqual(2);
  });

  it("builds a 7x24 posting heatmap and detects the peak slot", () => {
    const matrix = computePostingHeatmap([
      { takenAt: "2026-10-04T15:10:00Z" }, // Sun 15:00
      { takenAt: "2026-10-04T15:45:00Z" }, // Sun 15:00
      { takenAt: "2026-10-05T09:00:00Z" }, // Mon 09:00
    ]);
    expect(matrix.grid).toHaveLength(7);
    expect(matrix.grid[0]).toHaveLength(24);
    expect(matrix.maxCount).toBe(2);
    expect(matrix.peakDay).toBe("Sun");
    expect(matrix.peakHour).toBe(15);
  });

  it("extracts top hashtags and average caption length", () => {
    const insights = computeCaptionInsights([
      { caption: "Morning run #fitness #morning" },
      { caption: "Coffee time #morning" },
      { caption: "" },
    ]);
    expect(insights.totalCaptioned).toBe(2);
    expect(insights.topHashtags[0]).toEqual({ tag: "#morning", count: 2 });
  });

  it("generates a valid .ics calendar reminder", () => {
    const ics = buildReminderIcs(30);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("Compare Instagram export in Export Studio");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("detects media items missing from a newer snapshot", () => {
    const earlier = [
      { id: "1", type: "post" as const, takenAt: null, caption: "A", filePath: "media/a.jpg" },
      { id: "2", type: "post" as const, takenAt: null, caption: "B", filePath: "media/b.jpg" },
    ];
    const later = [
      { id: "1", type: "post" as const, takenAt: null, caption: "A", filePath: "media/a.jpg" },
    ];
    const missing = diffMediaBackups(earlier, later);
    expect(missing.map((m) => m.filePath)).toEqual(["media/b.jpg"]);
  });
});
