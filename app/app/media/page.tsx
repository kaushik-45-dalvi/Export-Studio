"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertCircle, Image as ImageIcon, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MediaGrid } from "@/components/media-grid";
import { LayoutStudio } from "@/components/layout-studio";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { db, type ImportRecord, type StoredMediaRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import { diffMediaBackups } from "@/lib/analytics/insights";

export default function MediaPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [studioTab, setStudioTab] = useState<"browser" | "layout">("browser");
  const [items, setItems] = useState<StoredMediaRecord[]>([]);
  const [earlierItems, setEarlierItems] = useState<StoredMediaRecord[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("tab") === "layout") {
      setStudioTab("layout");
    }
  }, []);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    db.media.where("importId").equals(selectedId).toArray().then(setItems);

    const idx = imports.findIndex((i) => i.id === selectedId);
    const earlier = idx >= 0 ? imports[idx + 1] : undefined;
    if (earlier) {
      db.media.where("importId").equals(earlier.id).toArray().then(setEarlierItems);
    } else {
      setEarlierItems([]);
    }
  }, [selectedId, imports]);

  const missingFromLatest = useMemo(
    () => (earlierItems.length > 0 ? diffMediaBackups(earlierItems, items) : []),
    [earlierItems, items]
  );

  return (
    <AppShell
      title="Media Studio"
      subtitle="Browse your exported ZIP media or build carousels, Story layouts, and Reel covers in exact Instagram dimensions."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStudioTab("browser")}
            className={`sketch-btn px-4 py-2 text-xs ${
              studioTab === "browser" ? "bg-ink text-paper border-ink" : "bg-paper border-ink/20"
            }`}
          >
            ZIP Media Browser ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setStudioTab("layout")}
            className={`sketch-btn px-4 py-2 text-xs ${
              studioTab === "layout" ? "bg-ink text-paper border-ink" : "bg-paper border-ink/20"
            }`}
          >
            Layout Studio (Carousel &amp; 9:16)
          </button>
        </div>

        {studioTab === "layout" ? (
          <LayoutStudio />
        ) : imports.length === 0 ? (
          <div className="sketch-card-static p-10 text-center space-y-4">
            <ImageIcon className="mx-auto h-10 w-10 text-ink-soft" />
            <h2 className="text-2xl font-bold">No media imported yet</h2>
            <p className="text-sm text-ink-soft">
              Import an Instagram JSON export ZIP to browse your own posts, reels, and stories — or switch to Layout Studio to design new slides without an export.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
                <Upload className="h-4 w-4" />
                Import an Export
              </Link>
              <button
                type="button"
                onClick={() => setStudioTab("layout")}
                className="sketch-btn bg-paper px-5 py-2.5 text-sm border-ink/25"
              >
                Open Layout Studio
              </button>
            </div>
          </div>
        ) : (
          <>
            <DisclaimerBanner text="Please save only your own content and respect others' rights in tagged or reposted material." />

            <div className="sketch-card-static p-4 flex flex-wrap items-center gap-3">
              <label htmlFor="media-import" className="text-xs font-mono uppercase text-ink-soft">
                Snapshot
              </label>
              <select
                id="media-import"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="sketch-input px-3 py-1.5 text-sm"
              >
                {imports.map((imp) => (
                  <option key={imp.id} value={imp.id}>
                    {imp.label} ({imp.counts.posts + imp.counts.reels + imp.counts.stories} items)
                  </option>
                ))}
              </select>
            </div>

            {missingFromLatest.length > 0 && (
              <div className="sketch-card-static border-ink/30 bg-paper-muted/50 p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-ink shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-ink-soft">
                  <p className="font-semibold text-ink">
                    Media Backup Diff: {missingFromLatest.length} item(s) from the previous snapshot are missing here
                  </p>
                  <p>
                    These posts, reels, or stories may have been archived or deleted since your earlier export.
                  </p>
                </div>
              </div>
            )}

            <MediaGrid importId={selectedId} items={items} />
          </>
        )}
      </div>
    </AppShell>
  );
}
