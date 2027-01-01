"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { BarChart3, CalendarPlus, Hash, Lock, MessageSquareText, Printer, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatChart } from "@/components/stat-chart";
import { db, type ImportRecord, type StoredMediaRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import {
  buildReminderIcs,
  computeCaptionInsights,
  computeHealthScore,
  computePostingHeatmap,
} from "@/lib/analytics/insights";
import { computePerformanceNotes } from "@/lib/creator/performance";
import { answerArchiveQuestion, SUGGESTED_QUESTIONS } from "@/lib/analytics/intelligence";
import { computeRelationships } from "@/lib/compare/followers";
import type { ActivityCounts, PostingStats } from "@/lib/parsers";

export default function StatsPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [postingStats, setPostingStats] = useState<PostingStats | null>(null);
  const [activity, setActivity] = useState<ActivityCounts | null>(null);
  const [mediaItems, setMediaItems] = useState<StoredMediaRecord[]>([]);
  const [mutualCount, setMutualCount] = useState(0);
  const [notBackCount, setNotBackCount] = useState(0);
  const [fansCount, setFansCount] = useState(0);
  const [intelQuery, setIntelQuery] = useState("");
  const [intelAnswer, setIntelAnswer] = useState<string | null>(null);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      db.stats_cache.where("importId").equals(selectedId).toArray(),
      db.media.where("importId").equals(selectedId).toArray(),
      db.followers.where("importId").equals(selectedId).toArray(),
      db.following.where("importId").equals(selectedId).toArray(),
    ]).then(([rows, mediaRows, f1, f2]) => {
      const ps = rows.find((r) => r.key === "postingStats");
      const act = rows.find((r) => r.key === "activity");
      setPostingStats((ps?.value as PostingStats) ?? null);
      setActivity((act?.value as ActivityCounts) ?? null);
      setMediaItems(mediaRows);
      const rel = computeRelationships(
        f1.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt })),
        f2.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
      );
      setMutualCount(rel.mutuals.length);
      setNotBackCount(rel.notFollowingBack.length);
      setFansCount(rel.fans.length);
    });
  }, [selectedId]);

  const activeImport = imports.find((i) => i.id === selectedId) ?? imports[0];

  const health = useMemo(() => {
    if (!activeImport) return null;
    return computeHealthScore({
      followers: activeImport.counts.followers,
      following: activeImport.counts.following,
      mutuals: mutualCount,
      posts: activeImport.counts.posts,
      reels: activeImport.counts.reels,
      stories: activeImport.counts.stories,
    });
  }, [activeImport, mutualCount]);

  const heatmap = useMemo(() => computePostingHeatmap(mediaItems), [mediaItems]);
  const captions = useMemo(() => computeCaptionInsights(mediaItems), [mediaItems]);
  const perfNotes = useMemo(
    () => computePerformanceNotes({ media: mediaItems, activity, postingStats }),
    [mediaItems, activity, postingStats]
  );

  const handleDownloadReminder = () => {
    const ics = buildReminderIcs(30);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "export-studio-30d-reminder.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAsk = (question: string) => {
    if (!activeImport) return;
    setIntelQuery(question);
    const oldest = imports[imports.length - 1];
    const newest = imports[0];
    const growthDelta =
      imports.length > 1 && oldest && newest
        ? {
            fromLabel: oldest.label,
            toLabel: newest.label,
            diff: newest.counts.followers - oldest.counts.followers,
          }
        : null;

    setIntelAnswer(
      answerArchiveQuestion(question, {
        label: activeImport.label,
        followers: activeImport.counts.followers,
        following: activeImport.counts.following,
        mutuals: mutualCount,
        notFollowingBack: notBackCount,
        fans: fansCount,
        posts: activeImport.counts.posts,
        reels: activeImport.counts.reels,
        stories: activeImport.counts.stories,
        activity,
        postingStats,
        heatmap,
        captions,
        growthDelta,
      })
    );
  };

  if (imports.length === 0) {
    return (
      <AppShell
        title="Activity Stats"
        subtitle="Posting patterns, health score, 7×24 heatmap, hashtags, and growth over time."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <BarChart3 className="mx-auto h-10 w-10 text-ink-soft" />
          <h2 className="text-2xl font-bold">No stats yet</h2>
          <p className="text-sm text-ink-soft">
            Import an Instagram JSON export to generate your health score, heatmap, and posting charts.
          </p>
          <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
            <Upload className="h-4 w-4" />
            Import an Export
          </Link>
        </div>
      </AppShell>
    );
  }

  const growthData = [...imports]
    .reverse()
    .map((imp) => ({ label: imp.label, count: imp.counts.followers }));

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = health ? circumference * (1 - health.score / 100) : circumference;

  return (
    <AppShell
      title="Activity Stats"
      subtitle="Every chart includes a text summary, accessible data table, and clean PDF print view."
    >
      <div className="space-y-6">
        {/* Controls bar */}
        <div className="no-print sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor="stats-import" className="text-xs font-mono uppercase text-ink-soft">
              Snapshot
            </label>
            <select
              id="stats-import"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="sketch-input px-3 py-1.5 text-sm"
            >
              {imports.map((imp) => (
                <option key={imp.id} value={imp.id}>
                  {imp.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadReminder}
              className="sketch-btn bg-paper px-3.5 py-1.5 text-xs border-ink/25"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              30-Day Reminder (.ics)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="sketch-btn bg-ink px-3.5 py-1.5 text-xs text-paper"
            >
              <Printer className="h-3.5 w-3.5" />
              Save PDF Report
            </button>
          </div>
        </div>

        {/* Performance Notes from Instagram Export */}
        <section className="sketch-card-static p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Performance Notes</h2>
              <p className="text-xs text-ink-soft mt-0.5">
                Historical patterns computed locally from your imported archive.
              </p>
            </div>
            <Link
              href="/app/captions"
              className="no-print sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
            >
              Open Caption Studio
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-ink/15 text-[11px] font-mono uppercase text-ink-faint">
                <tr>
                  <th className="py-2 text-left">Insight</th>
                  <th className="py-2 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-ink/15">
                <tr><td className="py-2 text-ink-soft">Most active day</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.mostActiveDay}</td></tr>
                <tr><td className="py-2 text-ink-soft">Most active month</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.mostActiveMonth}</td></tr>
                <tr><td className="py-2 text-ink-soft">Most used format</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.mostUsedFormat}</td></tr>
                <tr><td className="py-2 text-ink-soft">Average posts/month</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.avgPostsPerMonth}</td></tr>
                <tr><td className="py-2 text-ink-soft">Most used hashtag</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.mostUsedHashtag}</td></tr>
                <tr><td className="py-2 text-ink-soft">Photo vs. Video split</td><td className="py-2 text-right font-mono font-semibold">{perfNotes.photoSharePct}% photo · {perfNotes.videoSharePct}% video</td></tr>
              </tbody>
            </table>
          </div>

          <p className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/40 p-3 text-[11px] text-ink-soft leading-relaxed">
            <strong>Note:</strong> {perfNotes.timingDisclaimer} {perfNotes.engagementNote}
          </p>

          {perfNotes.standoutPosts.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">
                Standout Archived Items (by caption depth)
              </p>
              <div className="grid gap-2.5 md:grid-cols-3">
                {perfNotes.standoutPosts.map((sp) => (
                  <div key={sp.id} className="rounded-xl border border-ink/15 bg-paper p-3 text-xs space-y-1">
                    <div className="flex justify-between font-mono text-[10px] text-ink-faint uppercase">
                      <span>{sp.type}</span>
                      <span>{sp.date}</span>
                    </div>
                    <p className="text-ink line-clamp-2">{sp.caption}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Local Personal Intelligence Engine */}
        <section className="no-print sketch-card-static p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-ink" />
              <h2 className="text-lg font-bold tracking-tight">Ask your archive</h2>
            </div>
            <span className="text-[11px] font-mono text-ink-faint">100% local · no AI upload</span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(intelQuery);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={intelQuery}
              onChange={(e) => setIntelQuery(e.target.value)}
              placeholder="Ask about your peak month, unfollowers, top hashtags..."
              className="sketch-input flex-1 px-4 py-2 text-sm"
            />
            <button type="submit" className="sketch-btn bg-ink px-5 py-2 text-sm text-paper shrink-0">
              Ask
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAsk(q)}
                className="rounded-full border border-ink/15 bg-paper px-3 py-1 text-[11px] text-ink-soft hover:border-ink hover:text-ink transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          {intelAnswer && (
            <div className="rounded-xl border border-ink/15 bg-paper-muted/60 px-4 py-3 text-sm text-ink leading-relaxed">
              {intelAnswer}
            </div>
          )}
        </section>

        {/* Account Health & Loyalty Score */}
        {health && (
          <section className="sketch-card-static p-6 grid gap-6 md:grid-cols-[auto_1fr] items-center">
            <div className="relative flex h-28 w-28 items-center justify-center mx-auto md:mx-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="var(--rule-color)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="var(--ink-primary)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold font-mono">{health.score}</span>
                <span className="text-[10px] font-mono text-ink-faint">/ 100</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">
                  Account Health Score
                </h2>
                <span className="rounded-full border border-ink/20 bg-paper-muted px-2.5 py-0.5 text-[11px] font-mono text-ink-soft">
                  {health.label}
                </span>
              </div>
              <ul className="space-y-1 text-sm text-ink-soft list-disc list-inside">
                {health.takeaways.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-mono text-ink-faint">
                <Lock className="h-3 w-3" />
                Message text is never parsed — counts only.
              </p>
            </div>
          </section>
        )}

        {/* Activity count cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Likes Given", value: activity?.likesGiven ?? 0 },
            { label: "Comments Made", value: activity?.commentsMade ?? 0 },
            { label: "Saved Items", value: activity?.savedItems ?? 0 },
            { label: "Messages (count only)", value: activity?.messagesCount ?? 0 },
          ].map((item) => (
            <div key={item.label} className="sketch-card-static p-4">
              <span className="text-[11px] font-mono uppercase text-ink-faint">{item.label}</span>
              <p className="mt-1 text-3xl font-bold font-mono tracking-tight text-ink">
                {item.value.toLocaleString()}
              </p>
            </div>
          ))}
        </div>

        {/* 7x24 Posting Heatmap */}
        <section className="sketch-card-static p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold tracking-tight">7×24 Posting Heatmap</h3>
              <p className="mt-1 text-xs text-ink-soft">
                Darker squares show your busiest days and hours (UTC). Peak:{" "}
                <strong className="text-ink">
                  {heatmap.maxCount > 0
                    ? `${heatmap.peakDay} at ${String(heatmap.peakHour).padStart(2, "0")}:00`
                    : "No dated posts yet"}
                </strong>
              </p>
            </div>
            <span className="text-[11px] font-mono text-ink-faint">00:00 → 23:00</span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[540px] space-y-1">
              {heatmap.grid.map((row, dayIdx) => (
                <div key={heatmap.days[dayIdx]} className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                  <span className="text-[10px] font-mono text-ink-faint">{heatmap.days[dayIdx]}</span>
                  {row.map((count, hourIdx) => {
                    const ratio = heatmap.maxCount > 0 ? count / heatmap.maxCount : 0;
                    const opacity = count === 0 ? 0.06 : Math.max(0.24, ratio);
                    return (
                      <div
                        key={hourIdx}
                        title={`${heatmap.days[dayIdx]} ${String(hourIdx).padStart(2, "0")}:00 — ${count} item(s)`}
                        className="aspect-square rounded-[3px] bg-ink transition-opacity"
                        style={{ opacity }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Caption & Hashtag Studio */}
        <section className="sketch-card-static p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-ink-soft" />
              <h3 className="text-xl font-bold tracking-tight">Caption &amp; Hashtag Insights</h3>
            </div>
            <span className="text-xs font-mono text-ink-faint">
              {captions.totalCaptioned} captioned · avg {captions.avgLength} chars
            </span>
          </div>

          {captions.topHashtags.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No hashtags detected in your own captions for this snapshot.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {captions.topHashtags.map((h) => (
                <span
                  key={h.tag}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-paper-muted px-3 py-1 text-xs font-mono"
                >
                  <span className="font-semibold text-ink">{h.tag}</span>
                  <span className="text-ink-faint">×{h.count}</span>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <StatChart
            title="Posting by Month"
            summary="Number of posts, reels, and stories published per month."
            data={postingStats?.byMonth ?? []}
            color="#141414"
          />
          <StatChart
            title="Posting by Weekday"
            summary="Which days of the week you post most frequently (UTC)."
            data={postingStats?.byWeekday ?? []}
            color="#52525b"
          />
        </div>

        <StatChart
          title="Posting by Hour (UTC)"
          summary="Distribution of posting times across the 24-hour clock."
          data={postingStats?.byHour ?? []}
          color="#27272a"
        />

        {growthData.length > 1 && (
          <StatChart
            title="Follower Growth Across Snapshots"
            summary="Total follower count recorded in each imported export."
            data={growthData}
            color="#141414"
          />
        )}
      </div>
    </AppShell>
  );
}
