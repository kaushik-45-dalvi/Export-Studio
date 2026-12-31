"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Download, Eye, EyeOff, ShieldCheck } from "lucide-react";
import type { MediaLike } from "@/lib/analytics/insights";
import {
  buildThrowbackSummary,
  formatElapsedTime,
  stripImageExifToCleanPng,
} from "@/lib/throwback";
import { extractMediaBlobFromSessionZip } from "@/lib/zip/extract-media";
import {
  exportCardNodeToPng,
  ThrowbackCardView,
  type CardAspect,
} from "./studio-cards";

type ThrowbackTab = "post" | "reel" | "story";

export function ThrowbackStudio({
  importId,
  media,
}: {
  importId: string;
  media: MediaLike[];
}) {
  const summary = useMemo(() => buildThrowbackSummary(media), [media]);
  const [tab, setTab] = useState<ThrowbackTab>("post");
  const [aspect, setAspect] = useState<CardAspect>("9:16");
  const [hideCaption, setHideCaption] = useState(false);
  const [hideHandle, setHideHandle] = useState(true);
  const [handle, setHandle] = useState("");
  const [cleanImageUrl, setCleanImageUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Pick first available tab if default "post" doesn't exist
  useEffect(() => {
    if (tab === "post" && !summary.earliestPost) {
      if (summary.earliestReel) setTab("reel");
      else if (summary.earliestStory) setTab("story");
    }
  }, [tab, summary]);

  const activeItem =
    tab === "post"
      ? summary.earliestPost
      : tab === "reel"
      ? summary.earliestReel
      : summary.earliestStory;

  // Load media bytes locally from session ZIP and strip EXIF/location via canvas
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setCleanImageUrl(null);

    if (!activeItem || !importId) return;

    extractMediaBlobFromSessionZip(importId, activeItem.filePath)
      .then(async (blob) => {
        if (!blob || cancelled) return;
        if (blob.type.startsWith("image/")) {
          const stripped = await stripImageExifToCleanPng(blob);
          if (stripped && !cancelled) {
            url = URL.createObjectURL(stripped);
            setCleanImageUrl(url);
          }
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [activeItem, importId]);

  if (!summary.earliestPost && !summary.earliestReel && !summary.earliestStory) {
    return null;
  }

  const handleDownload = async () => {
    setDownloading(true);
    await exportCardNodeToPng(
      cardRef.current,
      `export-studio-throwback-${tab}-${aspect === "9:16" ? "9x16" : "1x1"}.png`
    );
    setDownloading(false);
  };

  const tabs: Array<{ id: ThrowbackTab; label: string; available: boolean }> = [
    { id: "post", label: "Earliest Post", available: Boolean(summary.earliestPost) },
    { id: "reel", label: "Earliest Reel", available: Boolean(summary.earliestReel) },
    { id: "story", label: "Earliest Story", available: Boolean(summary.earliestStory) },
  ];

  const dateLabel = activeItem?.takenAt?.slice(0, 10) ?? "Unknown date";
  const elapsedLabel = formatElapsedTime(activeItem?.takenAt ?? null);
  const safeHandleLabel = !hideHandle && handle.trim() ? `@${handle.trim()}` : undefined;

  return (
    <section className="sketch-card-static p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full border border-ink/20 bg-paper-muted px-3 py-1 text-[11px] font-mono uppercase tracking-[0.16em] text-ink">
            First Post Throwback
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
            Where it started
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-ink-soft">
            Loaded locally from your export. EXIF &amp; GPS location tags are stripped when exporting PNG cards.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={!t.available}
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-mono transition-colors disabled:opacity-35 ${
                tab === t.id
                  ? "bg-ink text-paper border-ink"
                  : "border-ink/20 text-ink-soft hover:border-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mini timeline */}
      {summary.timeline.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {summary.timeline.map((evt) => (
            <div
              key={evt.id}
              className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/35 p-3.5 space-y-1"
            >
              <span className="text-[10px] font-mono uppercase tracking-wider text-ink-faint">
                {evt.label}
              </span>
              <p className="text-lg font-bold font-mono text-ink">{evt.date}</p>
              <p className="text-xs text-ink-soft line-clamp-2">{evt.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Privacy reminder */}
      <div
        role="note"
        className="rounded-xl border border-ink/20 bg-paper-muted/45 p-4 flex items-start gap-3 text-xs text-ink-soft"
      >
        <AlertTriangle className="h-4 w-4 text-ink shrink-0 mt-0.5" />
        <p>
          <strong className="text-ink">Blur faces reminder:</strong> Before posting any throwback photo, check whether other people appear in it — they did not consent to being shared. Exported PNGs are re-rendered via canvas to strip EXIF and location metadata.
        </p>
      </div>

      {/* Preview & controls */}
      {activeItem && (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase text-ink-faint">Selected {tab}</p>
              <h3 className="text-xl font-bold">
                {dateLabel}{" "}
                <span className="font-mono text-sm font-normal text-ink-soft">
                  ({elapsedLabel})
                </span>
              </h3>
              <p className="text-sm text-ink-soft leading-relaxed">
                {hideCaption
                  ? "Caption hidden for privacy."
                  : activeItem.caption || "No caption recorded in this export."}
              </p>
              {!cleanImageUrl && (
                <p className="text-xs font-mono text-ink-faint pt-1">
                  Media bytes missing from current session ZIP — showing caption and date fallback.
                </p>
              )}
            </div>

            {/* Privacy toggles */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setHideCaption((v) => !v)}
                className="sketch-btn bg-paper px-3.5 py-2 text-xs border-ink/25"
              >
                {hideCaption ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {hideCaption ? "Caption Hidden" : "Hide Caption"}
              </button>

              <button
                type="button"
                onClick={() => setHideHandle((v) => !v)}
                className="sketch-btn bg-paper px-3.5 py-2 text-xs border-ink/25"
              >
                {hideHandle ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {hideHandle ? "Username Hidden" : "Hide Username"}
              </button>

              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/^@/, ""))}
                disabled={hideHandle}
                placeholder="yourhandle"
                aria-label="Your own username for throwback card"
                className="sketch-input px-3 py-1.5 text-xs w-36 disabled:opacity-50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono uppercase text-ink-faint">Size</span>
              {(["9:16", "1:1"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setAspect(sz)}
                  className={`rounded-full border px-3 py-1 text-xs font-mono ${
                    aspect === sz
                      ? "bg-ink text-paper border-ink"
                      : "border-ink/20 text-ink-soft hover:border-ink"
                  }`}
                >
                  {sz}
                </button>
              ))}
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="sketch-btn bg-ink px-4 py-2 text-xs text-paper ml-auto sm:ml-2"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading ? "Rendering PNG..." : `Download Throwback (${aspect})`}
              </button>
            </div>

            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-ink-faint">
              <ShieldCheck className="h-3.5 w-3.5" />
              EXIF &amp; GPS stripped locally on export
            </p>
          </div>

          <div className="flex justify-center">
            <div ref={cardRef} className="w-full flex justify-center">
              <ThrowbackCardView
                aspect={aspect}
                mediaType={activeItem.type}
                dateLabel={dateLabel}
                elapsedLabel={elapsedLabel}
                caption={activeItem.caption}
                hideCaption={hideCaption}
                handleLabel={safeHandleLabel}
                imageUrl={cleanImageUrl}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
