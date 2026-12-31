"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckSquare, Download, Film, Image as ImageIcon, Square, X } from "lucide-react";
import type { StoredMediaRecord } from "@/lib/db/dexie";
import {
  createBulkMediaZip,
  extractMediaBlobFromSessionZip,
  getSessionZip,
} from "@/lib/zip/extract-media";

export function MediaGrid({
  importId,
  items,
}: {
  importId: string;
  items: StoredMediaRecord[];
}) {
  const [typeFilter, setTypeFilter] = useState<"all" | "post" | "reel" | "story">("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeItem, setActiveItem] = useState<StoredMediaRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const hasSessionZip = typeof window !== "undefined" && Boolean(getSessionZip(importId));

  const filtered = useMemo(() => {
    const base =
      typeFilter === "all" ? [...items] : items.filter((i) => i.type === typeFilter);
    base.sort((a, b) => {
      const ta = a.takenAt ? new Date(a.takenAt).getTime() : 0;
      const tb = b.takenAt ? new Date(b.takenAt).getTime() : 0;
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });
    return base;
  }, [items, typeFilter, sortOrder]);

  useEffect(() => {
    let url: string | null = null;
    if (!activeItem) {
      setPreviewUrl(null);
      return;
    }
    extractMediaBlobFromSessionZip(importId, activeItem.filePath)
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
  }, [activeItem, importId]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDownload = async () => {
    const chosen = filtered.filter((i) => selected.has(i.id));
    if (chosen.length === 0) return;
    setDownloading(true);
    try {
      const zipBlob = await createBulkMediaZip(importId, chosen);
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `export-studio-media-${chosen.length}.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["all", "post", "reel", "story"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`sketch-btn px-3 py-1.5 text-xs capitalize ${
                typeFilter === t ? "bg-ink text-paper border-ink" : "bg-paper border-ink/20"
              }`}
            >
              {t === "all" ? `All (${items.length})` : t + "s"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Sort media by date"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
            className="sketch-input px-3 py-1.5 text-xs"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>

          <button
            type="button"
            disabled={selected.size === 0 || downloading}
            onClick={handleBulkDownload}
            className="sketch-btn bg-paper-elevated px-3 py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5 text-sketch-rose" />
            {downloading ? "Zipping..." : `Download ZIP (${selected.size})`}
          </button>
        </div>
      </div>

      {!hasSessionZip && (
        <p className="rounded-xl border border-dashed border-ink/35 bg-paper-muted/50 px-4 py-2.5 text-xs text-ink-soft">
          Metadata is loaded from IndexedDB. Re-select your original ZIP during this session to preview or extract the raw image/video bytes.
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="sketch-card-static p-12 text-center text-sm text-ink-soft">
          No media items found for this filter.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isSelected = selected.has(item.id);
            return (
              <article
                key={item.id}
                className={`sketch-card p-3 flex flex-col gap-3 ${
                  isSelected ? "ring-2 ring-sketch-rose" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveItem(item)}
                  className="relative flex aspect-square w-full items-center justify-center rounded-xl border-2 border-ink/80 bg-paper-muted overflow-hidden text-left group"
                >
                  <div className="crosshatch-bg absolute inset-0 opacity-40" />
                  <div className="relative z-10 flex flex-col items-center gap-2 text-ink-soft group-hover:scale-105 transition-transform">
                    {item.type === "reel" ? (
                      <Film className="h-9 w-9 text-sketch-violet" />
                    ) : (
                      <ImageIcon className="h-9 w-9 text-sketch-rose" />
                    )}
                    <span className="rounded-full border border-ink/30 bg-paper-elevated px-2.5 py-0.5 text-[10px] font-mono uppercase">
                      {item.type}
                    </span>
                  </div>
                </button>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink line-clamp-2">
                      {item.caption || "Untitled media"}
                    </p>
                    <p className="mt-1 text-[11px] font-mono text-ink-faint">
                      {item.takenAt ? item.takenAt.slice(0, 10) : "Unknown date"}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={isSelected ? "Deselect item" : "Select item"}
                    onClick={() => toggleSelect(item.id)}
                    className="shrink-0 p-1 text-ink hover:text-sketch-rose"
                  >
                    {isSelected ? (
                      <CheckSquare className="h-5 w-5 text-sketch-rose" />
                    ) : (
                      <Square className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Viewer */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Media item preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="sketch-card-static w-full max-w-lg p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full border border-ink/30 bg-paper-muted px-2.5 py-0.5 text-xs font-mono uppercase">
                {activeItem.type} · {activeItem.takenAt?.slice(0, 10) ?? "No date"}
              </span>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setActiveItem(null)}
                className="sketch-btn bg-paper-elevated p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex aspect-square max-h-80 w-full items-center justify-center rounded-xl border-2 border-ink bg-paper-muted overflow-hidden">
              {previewUrl ? (
                activeItem.type === "reel" ? (
                  <video src={previewUrl} controls className="h-full w-full object-contain" />
                ) : (
                  <img
                    src={previewUrl}
                    alt={activeItem.caption || `Exported ${activeItem.type}`}
                    className="h-full w-full object-contain"
                  />
                )
              ) : (
                <div className="p-6 text-center text-xs font-mono text-ink-soft space-y-2">
                  <ImageIcon className="mx-auto h-10 w-10 text-sketch-coral" />
                  <p>Preview unavailable for metadata-only / synthetic item.</p>
                  <p className="text-ink-faint break-all">{activeItem.filePath}</p>
                </div>
              )}
            </div>

            <p className="text-sm text-ink">{activeItem.caption || "No caption recorded in export."}</p>
          </div>
        </div>
      )}
    </div>
  );
}
