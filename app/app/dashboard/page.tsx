"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Image as ImageIcon,
  PenLine,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  db,
  type ImportRecord,
  type ScheduledPostRecord,
  type StoredMediaRecord,
} from "@/lib/db/dexie";
import { computePerformanceNotes } from "@/lib/creator/performance";
import type { ActivityCounts, PostingStats } from "@/lib/parsers";

const EMPTY_IMPORTS: ImportRecord[] = [];
const EMPTY_POSTS: ScheduledPostRecord[] = [];

export default function DashboardPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const scheduledPosts = useLiveQuery(() => db.scheduled_posts.orderBy("updatedAt").reverse().toArray(), [], EMPTY_POSTS);
  const savedCaptionsCount = useLiveQuery(() => db.saved_captions.count(), [], 0);

  const activeImport = imports[0];
  const [media, setMedia] = useState<StoredMediaRecord[]>([]);
  const [activity, setActivity] = useState<ActivityCounts | null>(null);
  const [postingStats, setPostingStats] = useState<PostingStats | null>(null);

  useEffect(() => {
    if (!activeImport) {
      setMedia([]);
      setActivity(null);
      setPostingStats(null);
      return;
    }
    Promise.all([
      db.media.where("importId").equals(activeImport.id).toArray(),
      db.stats_cache.where("importId").equals(activeImport.id).toArray(),
    ]).then(([m, stats]) => {
      setMedia(m);
      setActivity((stats.find((s) => s.key === "activity")?.value as ActivityCounts) ?? null);
      setPostingStats((stats.find((s) => s.key === "postingStats")?.value as PostingStats) ?? null);
    });
  }, [activeImport]);

  const notes = useMemo(
    () => computePerformanceNotes({ media, activity, postingStats }),
    [media, activity, postingStats]
  );

  const upcoming = useMemo(
    () =>
      scheduledPosts
        .filter((p) => p.status === "scheduled" && p.scheduledAt)
        .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""))
        .slice(0, 5),
    [scheduledPosts]
  );

  const draftCount = scheduledPosts.filter((p) => p.status === "draft").length;
  const scheduledCount = scheduledPosts.filter((p) => p.status === "scheduled").length;
  const publishedCount = scheduledPosts.filter((p) => p.status === "published").length;

  return (
    <AppShell
      title="Creator Dashboard"
      subtitle="Your local-first overview — account export insights, planned posts, and creator tools in one place."
    >
      <div className="space-y-8">
        {/* Quick KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Followers (latest ZIP)"
            value={activeImport ? activeImport.counts.followers.toLocaleString() : "—"}
            hint={activeImport ? activeImport.label : "No export loaded"}
          />
          <KpiCard
            label="Scheduled Posts"
            value={String(scheduledCount)}
            hint={`${draftCount} draft · ${publishedCount} published`}
          />
          <KpiCard
            label="Saved Captions"
            value={String(savedCaptionsCount)}
            hint="Stored in IndexedDB"
          />
          <KpiCard
            label="Most Used Format"
            value={notes.mostUsedFormat}
            hint={notes.totalUploads > 0 ? `${notes.photoSharePct}% photo · ${notes.videoSharePct}% video` : "Import ZIP to analyze"}
          />
        </div>

        {/* Quick Actions */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/app/import", label: "Import ZIP", desc: "Analyze an export locally", icon: Upload },
            { href: "/app/planner", label: "Schedule Post", desc: "Prepare media & reminders", icon: CalendarDays },
            { href: "/app/captions", label: "Caption Studio", desc: "Templates & hashtags", icon: PenLine },
            { href: "/app/media?tab=layout", label: "Layout Studio", desc: "Carousels & 9:16 covers", icon: ImageIcon },
          ].map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="sketch-card p-5 flex items-start justify-between gap-3 group"
            >
              <div className="space-y-1">
                <action.icon className="h-4 w-4 text-ink-soft" />
                <p className="font-bold text-sm">{action.label}</p>
                <p className="text-xs text-ink-soft">{action.desc}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-faint group-hover:text-ink transition-colors shrink-0" />
            </Link>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          {/* Performance Notes from Export */}
          <section className="sketch-card-static p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-ink" />
                <h2 className="text-xl font-bold tracking-tight">Your Posting Insights</h2>
              </div>
              <Link href="/app/stats" className="text-xs font-mono text-ink-soft underline underline-offset-4 hover:text-ink">
                Full Analytics →
              </Link>
            </div>

            {activeImport ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-ink/15 text-[11px] font-mono uppercase text-ink-faint">
                      <tr>
                        <th className="py-2 text-left">Insight</th>
                        <th className="py-2 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed divide-ink/15">
                      <tr><td className="py-2.5 text-ink-soft">Most active day</td><td className="py-2.5 text-right font-mono font-semibold">{notes.mostActiveDay}</td></tr>
                      <tr><td className="py-2.5 text-ink-soft">Most active month</td><td className="py-2.5 text-right font-mono font-semibold">{notes.mostActiveMonth}</td></tr>
                      <tr><td className="py-2.5 text-ink-soft">Most used format</td><td className="py-2.5 text-right font-mono font-semibold">{notes.mostUsedFormat}</td></tr>
                      <tr><td className="py-2.5 text-ink-soft">Average posts/month</td><td className="py-2.5 text-right font-mono font-semibold">{notes.avgPostsPerMonth}</td></tr>
                      <tr><td className="py-2.5 text-ink-soft">Most used hashtag</td><td className="py-2.5 text-right font-mono font-semibold">{notes.mostUsedHashtag}</td></tr>
                      <tr><td className="py-2.5 text-ink-soft">Historical peak hour</td><td className="py-2.5 text-right font-mono font-semibold">{notes.peakHourLabel}</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/40 p-3 text-[11px] text-ink-soft leading-relaxed">
                  {notes.timingDisclaimer}
                </p>
              </>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-ink-soft">
                  Import an Instagram JSON ZIP (or load a sample) to unlock historical posting insights.
                </p>
                <Link href="/app/import" className="sketch-btn bg-ink px-4 py-2 text-xs text-paper">
                  Import Export
                </Link>
              </div>
            )}
          </section>

          {/* Upcoming Content Planner Reminders */}
          <section className="sketch-card-static p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-ink" />
                <h2 className="text-xl font-bold tracking-tight">Upcoming Queue</h2>
              </div>
              <Link href="/app/planner" className="text-xs font-mono text-ink-soft underline underline-offset-4 hover:text-ink">
                Open Calendar →
              </Link>
            </div>

            {upcoming.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-ink-soft">
                  No scheduled posts yet. Prepare a post locally and get a manual publish reminder.
                </p>
                <Link href="/app/planner" className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25">
                  Create First Post
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-dashed divide-ink/15 text-sm">
                {upcoming.map((post) => (
                  <li key={post.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{post.title || "Untitled Post"}</p>
                      <p className="text-xs font-mono text-ink-faint">
                        {post.scheduledAt ? new Date(post.scheduledAt).toLocaleString() : "—"} · {post.postType}
                      </p>
                    </div>
                    <span className="rounded-full border border-ink/20 bg-paper-muted px-2.5 py-0.5 text-[10px] font-mono uppercase shrink-0">
                      {post.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="sketch-card-static p-4 space-y-1">
      <p className="text-[11px] font-mono uppercase text-ink-faint truncate">{label}</p>
      <p className="text-2xl sm:text-3xl font-bold font-mono tracking-tight">{value}</p>
      <p className="text-[11px] text-ink-soft truncate">{hint}</p>
    </div>
  );
}
