"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Share2, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ShareCardPreview } from "@/components/share-card-preview";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { ShareSiteButton } from "@/components/share-site-button";
import { db, type ImportRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import type { PostingStats } from "@/lib/parsers";

export default function SharePage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [peakDay, setPeakDay] = useState("—");

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  const active = imports.find((i) => i.id === selectedId) ?? imports[0];

  useEffect(() => {
    if (!active) return;
    db.stats_cache
      .where("[importId+key]")
      .equals([active.id, "postingStats"])
      .first()
      .then((row) => {
        const stats = row?.value as PostingStats | undefined;
        if (!stats?.byWeekday?.length) {
          setPeakDay("—");
          return;
        }
        const best = [...stats.byWeekday].sort((a, b) => b.count - a.count)[0];
        setPeakDay(best && best.count > 0 ? best.label : "—");
      });
  }, [active]);

  if (!active) {
    return (
      <AppShell
        title="Share Card Builder"
        subtitle="Create clean sketchbook summary PNGs without any third-party usernames."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Share2 className="mx-auto h-10 w-10 text-sketch-amber" />
          <h2 className="text-2xl font-bold">Import an export first</h2>
          <p className="text-sm text-ink-soft">
            Once your snapshot is parsed, you can generate and download PNG summary cards right here.
          </p>
          <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
            <Upload className="h-4 w-4" />
            Import an Export
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Share Card Builder"
      subtitle="Rendered locally in your browser. Zero third-party usernames, photos, or message text."
    >
      <div className="space-y-6">
        <ShareCardPreview
          label={active.label}
          followers={active.counts.followers}
          following={active.counts.following}
          posts={active.counts.posts}
          reels={active.counts.reels}
          stories={active.counts.stories}
          likesGiven={active.counts.likesGiven}
          peakDay={peakDay}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/15 bg-paper-muted/40 p-4">
          <div className="text-xs text-ink-soft">
            <p className="font-semibold text-ink">Want the full 6-slide yearly recap?</p>
            <p className="mt-0.5">Open Wrapped for 9:16 Instagram Story cards &amp; your archetype.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/app/wrapped" className="sketch-btn bg-ink px-4 py-2 text-xs text-paper">
              Open Wrapped
            </Link>
            <ShareSiteButton label="Share Export Studio" className="py-2 text-xs" />
          </div>
        </div>

        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}
