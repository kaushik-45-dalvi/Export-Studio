import { describe, expect, it } from "vitest";
import { answerArchiveQuestion, type IntelligenceContext } from "@/lib/analytics/intelligence";

const MOCK_CTX: IntelligenceContext = {
  label: "Dec 2026",
  followers: 120,
  following: 100,
  mutuals: 80,
  notFollowingBack: 20,
  fans: 40,
  posts: 12,
  reels: 6,
  stories: 2,
  activity: { likesGiven: 200, commentsMade: 40, savedItems: 30, messageThreads: 3, messagesCount: 150 },
  postingStats: {
    byMonth: [
      { label: "Oct '26", count: 4 },
      { label: "Dec '26", count: 9 },
    ],
    byWeekday: [],
    byHour: [],
  },
  heatmap: { days: ["Sun"], grid: [], maxCount: 3, peakDay: "Sun", peakHour: 18 },
  captions: { totalCaptioned: 10, avgLength: 42, topHashtags: [{ tag: "#design", count: 5 }] },
  growthDelta: { fromLabel: "Oct 2026", toLabel: "Dec 2026", diff: 12 },
};

describe("Local Personal Intelligence Engine", () => {
  it("answers busiest month, content type, follower ratio, peak time, and growth", () => {
    expect(answerArchiveQuestion("Which month was I most active?", MOCK_CTX)).toContain("Dec '26");
    expect(answerArchiveQuestion("What content do I post most?", MOCK_CTX)).toContain("Posts");
    expect(answerArchiveQuestion("Who doesn't follow me back?", MOCK_CTX)).toContain("20 account(s)");
    expect(answerArchiveQuestion("When is my peak posting time?", MOCK_CTX)).toContain("Sun around 18:00 UTC");
    expect(answerArchiveQuestion("What changed between my snapshots?", MOCK_CTX)).toContain("+12");
    expect(answerArchiveQuestion("What are my top hashtags?", MOCK_CTX)).toContain("#design");
    expect(answerArchiveQuestion("How many messages?", MOCK_CTX)).toContain("never parsed");
  });
});
