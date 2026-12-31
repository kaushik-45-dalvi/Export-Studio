"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Calendar, Clock, Film, Image as ImageIcon, Search, Upload, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { db, type StoredMediaRecord } from "@/lib/db/dexie";
import { buildTimeMachine } from "@/lib/analytics/studio";
import type { MediaLike } from "@/lib/analytics/insights";
import { extractMediaBlobFromSessionZip } from "@/lib/zip/extract-media";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function MemoriesPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), []) ?? [];
  const [selectedId, setSelectedId] = useState("");
  const [items, setItems] = useState<StoredMediaRecord[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [pickMonth, setPickMonth] = useState<number>(() => new Date().getUTCMonth());
  const [pickDay, setPickDay] = useState<number>(() => new Date().getUTCDate());
  const [activeItem, setActiveItem] = useState<MediaLike | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    db.media.where("importId").equals(selectedId).toArray().then(setItems);
  }, [selectedId]);

  useEffect(() => {
    let url: string | null = null;
    if (!activeItem || !selectedId) {
      setPreviewUrl(null);
      return;
    }
    extractMediaBlobFromSessionZip(selectedId, activeItem.filePath)
      .then((blob) => {
        if (blob) {
          url = URL.createObjectURL(blob);
          setPreviewUrl(url);
        } else {
          setPreviewUrl(null);
        }
      })
      .catch(() => setPreviewUrl(null));
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [activeItem, selectedId]);

  const machine = useMemo(
    () => buildTimeMachine(items, { month: pickMonth, day: pickDay }),
    [items, pickMonth, pickDay]
  );

  const filteredYears = useMemo(() => {
    const q = search.trim().toLowerCase();
    return machine.years
      .filter((yg) => selectedYear === "all" || String(yg.year) === selectedYear)
      .map((yg) => ({
        ...yg,
        items: q
          ? yg.items.filter(
              (m) =>
                m.caption.toLowerCase().includes(q) ||
                (m.takenAt ?? "").toLowerCase().includes(q) ||
                m.type.toLowerCase().includes(q)
            )
          : yg.items,
      }))
      .filter((yg) => yg.items.length > 0);
  }, [machine.years, selectedYear, search]);

  if (imports.length === 0) {
    return (
      <AppShell
        title="Memories"
        subtitle="Revisit old posts, first uploads, and year-by-year Instagram history."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Clock className="mx-auto h-10 w-10 text-ink-soft" />
          <h2 className="text-2xl font-bold">Your Time Machine is waiting</h2>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
            Import your Instagram JSON ZIP (or load a sample export) to jump back to old memories and your very first post.
          </p>
          <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
            <Upload className="h-4 w-4" />
            Open Import Studio
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Memories"
      subtitle="Instagram Time Machine — explore your throwbacks, first post, and full timeline privately."
    >
      <div className="space-y-8">
        {/* Snapshot selector */}
        <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor="memories-import" className="text-xs font-mono uppercase text-ink-soft">
              Snapshot
            </label>
            <select
              id="memories-import"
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

          <span className="text-xs font-mono text-ink-faint">
            {items.length} archived items across {machine.years.length} year(s)
          </span>
        </div>

        {/* FIRST POST SPOTLIGHT */}
        {machine.firstPost && (
          <section className="sketch-card-static p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-paper-muted px-3 py-1 text-[11px] font-mono uppercase tracking-[0.16em] text-ink">
                Day One · Oldest Memory
              </span>
              <h2 className="text-2xl font-bold tracking-tight">
                {machine.firstPost.takenAt?.slice(0, 10) ?? "Unknown date"}
              </h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                {machine.firstPost.caption || "Untitled first media item recorded in this export."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveItem(machine.firstPost)}
              className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper shrink-0 self-start sm:self-center"
            >
              Inspect Memory
            </button>
          </section>
        )}

        {/* ON THIS DAY TIME MACHINE */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-ink" />
                <h2 className="text-2xl font-bold tracking-tight">On This Day</h2>
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                {machine.matchMode === "exact_day"
                  ? `Showing exact memories from ${MONTHS[pickMonth]} ${pickDay}.`
                  : machine.matchMode === "same_month"
                  ? `No exact day match — showing all memories from ${MONTHS[pickMonth]}.`
                  : `No memories in ${MONTHS[pickMonth]} — showing your oldest throwbacks.`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Select memory month"
                value={pickMonth}
                onChange={(e) => setPickMonth(Number(e.target.value))}
                className="sketch-input px-3 py-1.5 text-xs"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select memory day"
                value={pickDay}
                onChange={(e) => setPickDay(Number(e.target.value))}
                className="sketch-input px-3 py-1.5 text-xs"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {machine.onThisDay.length === 0 ? (
            <div className="sketch-card-static p-8 text-center text-sm text-ink-soft">
              No dated media items found in this snapshot.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {machine.onThisDay.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveItem(m)}
                  className="sketch-card p-4 text-left space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-ink-faint">
                    <span className="uppercase">{m.type}</span>
                    <span>{m.takenAt?.slice(0, 10) ?? "—"}</span>
                  </div>
                  <p className="text-sm font-medium text-ink line-clamp-3">
                    {m.caption || "Untitled memory"}
                  </p>
                  <span className="text-[11px] font-mono text-ink-soft underline underline-offset-4">
                    View details
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* YEAR-BY-YEAR TIMELINE */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight">Year-by-Year Timeline</h2>
            <div className="relative flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search captions or dates..."
                aria-label="Search memories by caption or date"
                className="sketch-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs font-mono">
            <button
              type="button"
              onClick={() => setSelectedYear("all")}
              className={`rounded-full border px-3 py-1 transition-colors ${
                selectedYear === "all"
                  ? "bg-ink text-paper border-ink"
                  : "border-ink/15 text-ink-soft hover:border-ink/40"
              }`}
            >
              All Years
            </button>
            {machine.years.map((y) => (
              <button
                key={y.year}
                type="button"
                onClick={() => setSelectedYear(String(y.year))}
                className={`rounded-full border px-3 py-1 transition-colors ${
                  selectedYear === String(y.year)
                    ? "bg-ink text-paper border-ink"
                    : "border-ink/15 text-ink-soft hover:border-ink/40"
                }`}
              >
                {y.year} ({y.count})
              </button>
            ))}
          </div>

          {filteredYears.length === 0 ? (
            <div className="sketch-card-static p-10 text-center text-sm text-ink-soft">
              No memories match your search.
            </div>
          ) : (
            <div className="space-y-6">
              {filteredYears.map((yg) => (
                <div key={yg.year} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold font-mono">{yg.year}</h3>
                    <span className="text-xs font-mono text-ink-faint">{yg.items.length} item(s)</span>
                    <hr className="pencil-rule flex-1" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {yg.items.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveItem(m)}
                        className="sketch-card-static p-4 text-left hover:border-ink transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-ink-faint">
                          <span className="inline-flex items-center gap-1 uppercase">
                            {m.type === "reel" ? (
                              <Film className="h-3.5 w-3.5" />
                            ) : (
                              <ImageIcon className="h-3.5 w-3.5" />
                            )}
                            {m.type}
                          </span>
                          <span>{m.takenAt?.slice(0, 10) ?? "—"}</span>
                        </div>
                        <p className="text-sm text-ink line-clamp-2">
                          {m.caption || "Untitled memory"}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Modal preview */}
        {activeItem && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Memory details"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setActiveItem(null)}
          >
            <div
              className="sketch-card-static w-full max-w-lg p-5 space-y-4 bg-paper"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-ink/20 bg-paper-muted px-3 py-0.5 text-xs font-mono uppercase">
                  {activeItem.type} · {activeItem.takenAt?.slice(0, 10) ?? "No date"}
                </span>
                <button
                  type="button"
                  aria-label="Close memory preview"
                  onClick={() => setActiveItem(null)}
                  className="rounded-full border border-ink/20 p-1.5 hover:border-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex aspect-square max-h-80 w-full items-center justify-center rounded-xl border border-ink/15 bg-paper-muted overflow-hidden">
                {previewUrl ? (
                  activeItem.type === "reel" ? (
                    <video src={previewUrl} controls className="h-full w-full object-contain" />
                  ) : (
                    <img
                      src={previewUrl}
                      alt={activeItem.caption || `Archived ${activeItem.type}`}
                      className="h-full w-full object-contain"
                    />
                  )
                ) : (
                  <div className="p-6 text-center text-xs font-mono text-ink-soft space-y-2">
                    <ImageIcon className="mx-auto h-9 w-9 text-ink-faint" />
                    <p>Re-select your original ZIP during this session to preview raw image/video bytes.</p>
                    <p className="text-ink-faint break-all">{activeItem.filePath}</p>
                  </div>
                )}
              </div>

              <p className="text-sm text-ink leading-relaxed">
                {activeItem.caption || "No caption recorded in this export."}
              </p>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
