import { describe, expect, it } from "vitest";
import {
  buildMonthCalendarGrid,
  buildPostReminderIcs,
  buildWeekCalendarGrid,
  combineCaptionAndHashtags,
  combineDateKeyAndTime,
  extractHashtags,
  movePostIsoToDateKey,
  toDateKey,
} from "@/lib/creator/planner";
import { computePerformanceNotes } from "@/lib/creator/performance";
import {
  BUILT_IN_CAPTION_TEMPLATES,
  LAYOUT_PRESETS,
  STARTER_HASHTAG_COLLECTIONS,
} from "@/lib/creator/constants";
import { ALL_EMOJIS, EMOJI_CATEGORIES } from "@/lib/creator/emojis";
import type { MediaLike } from "@/lib/analytics/insights";

const SAMPLE_MEDIA: MediaLike[] = [
  { id: "1", type: "reel", takenAt: "2026-10-02T18:00:00Z", caption: "Kyoto rain #travel #reels", filePath: "r1.mp4" },
  { id: "2", type: "reel", takenAt: "2026-10-09T18:00:00Z", caption: "Street frame #travel #street", filePath: "r2.mp4" },
  { id: "3", type: "post", takenAt: "2026-10-16T12:00:00Z", caption: "Longer travel story reflecting on slow mornings and coffee #travel", filePath: "p1.jpg" },
  { id: "4", type: "story", takenAt: "2026-11-06T20:00:00Z", caption: "Evening sky #travel", filePath: "s1.jpg" },
];

describe("Creator Studio: Content Planner & Calendar helpers", () => {
  it("builds a 42-cell month grid and 7-cell week grid cleanly", () => {
    const month = buildMonthCalendarGrid(2027, 0); // Jan 2027
    expect(month).toHaveLength(42);
    expect(month.some((c) => c.dateKey === "2027-01-01" && c.inCurrentMonth)).toBe(true);
    expect(month.some((c) => c.dateKey === "2027-01-31" && c.inCurrentMonth)).toBe(true);

    const week = buildWeekCalendarGrid(new Date(2027, 0, 5));
    expect(week).toHaveLength(7);
    expect(week.some((c) => c.dateKey === "2027-01-05")).toBe(true);
  });

  it("reschedules posts while preserving local clock time", () => {
    const orig = combineDateKeyAndTime("2027-01-03", "14:30");
    const moved = movePostIsoToDateKey(orig, "2027-01-12");
    const d = new Date(moved);
    expect(toDateKey(d)).toBe("2027-01-12");
    expect(d.getHours()).toBe(14);
    expect(d.getMinutes()).toBe(30);
  });

  it("extracts unique lowercase hashtags and combines captions cleanly", () => {
    expect(extractHashtags("Sunset #Travel #reels #travel #35mm!")).toEqual([
      "#travel",
      "#reels",
      "#35mm",
    ]);
    expect(combineCaptionAndHashtags("Hello", "#one #two")).toBe("Hello\n\n#one #two");
    expect(combineCaptionAndHashtags("", "#only")).toBe("#only");
    expect(combineCaptionAndHashtags("Only caption", "")).toBe("Only caption");
  });

  it("escapes CRLF injection in .ics reminder files safely", () => {
    const ics = buildPostReminderIcs({
      id: "post_1",
      title: "Travel\r\nSUMMARY:FAKE",
      postType: "reel",
      caption: "Hello; world, test",
      hashtags: "#travel",
      scheduledAt: "2027-01-03T18:00:00.000Z",
    });
    expect(ics).not.toBeNull();
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("Hello\\; world\\, test");
    // Must not inject an extra raw SUMMARY:FAKE line
    expect(ics?.split("\r\n").filter((l) => l.startsWith("SUMMARY:"))).toHaveLength(1);
  });
});

describe("Creator Studio: Performance Notes & Constants", () => {
  it("computes accurate posting insights and honest disclaimers without fabricating likes", () => {
    const notes = computePerformanceNotes({
      media: SAMPLE_MEDIA,
      activity: { likesGiven: 55, commentsMade: 8, savedItems: 12, messageThreads: 2, messagesCount: 40 },
      postingStats: null,
    });
    expect(notes.mostActiveDay).toBe("Fri");
    expect(notes.mostActiveMonth).toBe("October");
    expect(notes.mostUsedFormat).toBe("Reels");
    expect(notes.avgPostsPerMonth).toBe(2); // 4 uploads across Oct-Nov 2026 (2 months)
    expect(notes.mostUsedHashtag).toBe("#travel");
    expect(notes.photoSharePct).toBe(50); // 1 post + 1 story = 2/4
    expect(notes.videoSharePct).toBe(50); // 2 reels = 2/4
    expect(notes.hasPerPostEngagement).toBe(false);
    expect(notes.timingDisclaimer.toLowerCase()).toContain("do not establish");
    expect(notes.engagementNote.toLowerCase()).toContain("do not include per-post likes");
    expect(notes.standoutPosts[0]?.id).toBe("3");
  });

  it("provides valid IG dimension presets, built-in templates, and starter hashtag collections", () => {
    expect(LAYOUT_PRESETS.map((p) => `${p.width}x${p.height}`)).toEqual([
      "1080x1080",
      "1080x1350",
      "1080x1920",
    ]);
    expect(BUILT_IN_CAPTION_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    expect(STARTER_HASHTAG_COLLECTIONS.length).toBeGreaterThanOrEqual(4);
  });

  it("exposes a comprehensive, deduplicated emoji catalog with searchable names", () => {
    expect(EMOJI_CATEGORIES.length).toBe(8);
    expect(ALL_EMOJIS.length).toBeGreaterThanOrEqual(250);
    expect(new Set(ALL_EMOJIS.map((x) => x.e)).size).toBe(ALL_EMOJIS.length);
    for (const cat of EMOJI_CATEGORIES) {
      const uniqueInCat = new Set(cat.items.map((x) => x.e)).size;
      expect(uniqueInCat).toBe(cat.items.length);
    }
    expect(ALL_EMOJIS.some((x) => x.e === "☕" && x.n.includes("coffee"))).toBe(true);
    expect(ALL_EMOJIS.some((x) => x.e === "📸" && x.n.includes("camera"))).toBe(true);
  });
});
