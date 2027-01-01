"use client";

import { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import {
  AlignCenter,
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Download,
  Grid3X3,
  ImagePlus,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { LAYOUT_PRESETS, MAX_DRAFT_MEDIA_BYTES, MAX_DRAFT_MEDIA_ITEMS } from "@/lib/creator/constants";
import { detectMediaMimeByMagicBytes } from "@/lib/zip/reader";
import {
  getLayoutTheme,
  LAYOUT_THEMES,
  renderSlideToPngBlob,
  type LayoutSlideConfig,
  type LayoutThemeId,
} from "@/lib/creator/layout";

function makeSlide(idx: number): LayoutSlideConfig {
  return {
    id: `slide_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    kicker: idx === 1 ? "01 · Hook" : `0${idx}`,
    title: idx === 1 ? "Write a sharp headline people save" : `Slide ${idx} key takeaway`,
    subtitle: "Add a supporting line, drop a photo, and export at crisp Instagram dimensions.",
    themeId: idx % 2 === 0 ? "graphite" : "paper",
    textAlign: "left",
    textPosition: "center",
    titleSize: 72,
    imageUrl: null,
    zoom: 1,
    panX: 0,
    panY: 0,
    overlayScrim: 0.38,
  };
}

export function LayoutStudio() {
  const [presetId, setPresetId] = useState<"square" | "portrait" | "story">("portrait");
  const [slides, setSlides] = useState<LayoutSlideConfig[]>(() => [makeSlide(1)]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [showSlideNumbers, setShowSlideNumbers] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const preset = LAYOUT_PRESETS.find((p) => p.id === presetId) ?? LAYOUT_PRESETS[1]!;
  const activeSlide = slides[Math.min(activeIdx, slides.length - 1)]!;
  const theme = getLayoutTheme(activeSlide.themeId);

  const updateActive = (patch: Partial<LayoutSlideConfig>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeIdx ? { ...s, ...patch } : s))
    );
  };

  const addSlide = () => {
    if (slides.length >= MAX_DRAFT_MEDIA_ITEMS) return;
    const next = [...slides, makeSlide(slides.length + 1)];
    setSlides(next);
    setActiveIdx(next.length - 1);
  };

  const removeSlide = (idx: number) => {
    if (slides.length <= 1) return;
    const removed = slides[idx];
    if (removed?.imageUrl) URL.revokeObjectURL(removed.imageUrl);
    const next = slides.filter((_, i) => i !== idx);
    setSlides(next);
    setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
  };

  const moveSlide = (dir: -1 | 1) => {
    const target = activeIdx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const tmp = next[activeIdx]!;
    next[activeIdx] = next[target]!;
    next[target] = tmp;
    setSlides(next);
    setActiveIdx(target);
  };

  const handleImagePick = async (file: File | undefined) => {
    if (!file) return;
    setNotice(null);
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setNotice("Choose a JPEG, PNG, WebP, or GIF image file (SVG not allowed).");
      return;
    }
    if (file.size > MAX_DRAFT_MEDIA_BYTES) {
      setNotice("Image exceeds 100 MB safety limit.");
      return;
    }
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const detectedMime = detectMediaMimeByMagicBytes(header);
    if (!detectedMime || !detectedMime.startsWith("image/")) {
      setNotice("File content does not match a valid JPEG, PNG, WebP, or GIF image.");
      return;
    }
    if (activeSlide.imageUrl) {
      URL.revokeObjectURL(activeSlide.imageUrl);
      objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== activeSlide.imageUrl);
    }
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    updateActive({ imageUrl: url, zoom: 1, panX: 0, panY: 0 });
  };

  const downloadCurrentPng = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const badge =
        showSlideNumbers && slides.length > 1
          ? `${activeIdx + 1} / ${slides.length}`
          : undefined;
      const blob = await renderSlideToPngBlob(activeSlide, preset, badge);
      if (!blob) {
        setNotice("Could not render slide in this browser.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `export-studio-${preset.id}-${preset.width}x${preset.height}-slide-${activeIdx + 1}.png`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${preset.width}×${preset.height} EXIF-free PNG.`);
    } finally {
      setExporting(false);
    }
  };

  const downloadCarouselZip = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const outFiles: Record<string, Uint8Array> = {};
      for (let i = 0; i < slides.length; i++) {
        const badge = showSlideNumbers && slides.length > 1 ? `${i + 1} / ${slides.length}` : undefined;
        const blob = await renderSlideToPngBlob(slides[i]!, preset, badge);
        if (blob) {
          outFiles[`slide_${String(i + 1).padStart(2, "0")}_${preset.width}x${preset.height}.png`] =
            new Uint8Array(await blob.arrayBuffer());
        }
      }
      const zipped = zipSync(outFiles, { level: 0 });
      const zipBlob = new Blob([new Uint8Array(zipped)], { type: "application/zip" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `export-studio-carousel-${slides.length}-slides-${preset.id}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded ${slides.length}-slide carousel ZIP (${preset.width}×${preset.height}).`);
    } finally {
      setExporting(false);
    }
  };

  const aspectClass =
    preset.id === "square"
      ? "aspect-square max-w-[380px]"
      : preset.id === "portrait"
      ? "aspect-[4/5] max-w-[360px]"
      : "aspect-[9/16] max-w-[300px]";

  const fg = activeSlide.imageUrl && activeSlide.overlayScrim >= 0.2 ? "#ffffff" : theme.fg;
  const muted = activeSlide.imageUrl && activeSlide.overlayScrim >= 0.2 ? "rgba(255,255,255,0.82)" : theme.muted;

  return (
    <div className="space-y-6">
      {/* Top Format & Slide Strip */}
      <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {LAYOUT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPresetId(p.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-mono transition-colors ${
                presetId === p.id
                  ? "bg-ink text-paper border-ink"
                  : "border-ink/20 text-ink-soft hover:border-ink"
              }`}
            >
              {p.label} ({p.ratio} · {p.width}×{p.height})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSafeZone((v) => !v)}
            className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Safe Zone {showSafeZone ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            disabled={slides.length >= MAX_DRAFT_MEDIA_ITEMS}
            onClick={addSlide}
            className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Slide ({slides.length}/{MAX_DRAFT_MEDIA_ITEMS})
          </button>
        </div>
      </div>

      {/* Carousel slide strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-ink-faint mr-1">
          <Layers className="h-3.5 w-3.5" />
          Slides
        </span>
        {slides.map((s, idx) => (
          <div key={s.id} className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-full border px-3 py-1 text-xs font-mono transition-colors ${
                idx === activeIdx
                  ? "bg-ink text-paper border-ink"
                  : "border-ink/20 text-ink-soft hover:border-ink"
              }`}
            >
              Slide {idx + 1}
            </button>
            {slides.length > 1 && idx === activeIdx && (
              <button
                type="button"
                aria-label={`Remove slide ${idx + 1}`}
                onClick={() => removeSlide(idx)}
                className="rounded-full border border-ink/20 p-1 text-ink-faint hover:text-ink"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
        {slides.length > 1 && (
          <div className="flex items-center gap-1 ml-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => moveSlide(-1)}
              aria-label="Move slide left"
              className="rounded-full border border-ink/20 p-1 disabled:opacity-30"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={activeIdx === slides.length - 1}
              onClick={() => moveSlide(1)}
              aria-label="Move slide right"
              className="rounded-full border border-ink/20 p-1 disabled:opacity-30"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-ink/20 bg-paper-muted/50 px-4 py-2.5 text-xs font-mono text-ink">
          {notice}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_420px] items-start">
        {/* Controls */}
        <div className="sketch-card-static p-6 space-y-5">
          {/* Theme swatches */}
          <div className="space-y-2">
            <span className="text-xs font-mono uppercase tracking-wider text-ink-faint block">
              Template Theme
            </span>
            <div className="flex flex-wrap gap-2">
              {LAYOUT_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateActive({ themeId: t.id as LayoutThemeId })}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                    activeSlide.themeId === t.id
                      ? "border-ink bg-paper-muted font-semibold"
                      : "border-ink/20 text-ink-soft hover:border-ink/50"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.bg }}
                  />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Image picker & crop/zoom/pan */}
          <div className="space-y-3 border-t border-dashed border-ink/15 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-ink-faint">
                Background Image (Crop &amp; Pan)
              </span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => handleImagePick(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {activeSlide.imageUrl ? "Replace Photo" : "Upload Photo"}
                </button>
                {activeSlide.imageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSlide.imageUrl) {
                        URL.revokeObjectURL(activeSlide.imageUrl);
                        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== activeSlide.imageUrl);
                      }
                      updateActive({ imageUrl: null });
                    }}
                    className="rounded-full border border-ink/20 p-1.5 text-ink-faint hover:text-ink"
                    aria-label="Remove background photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {activeSlide.imageUrl && (
              <div className="grid gap-3 sm:grid-cols-2 text-xs font-mono">
                <label className="space-y-1">
                  <span className="text-ink-faint">Zoom ({activeSlide.zoom.toFixed(2)}×)</span>
                  <input
                    type="range"
                    min={1}
                    max={2.4}
                    step={0.05}
                    value={activeSlide.zoom}
                    onChange={(e) => updateActive({ zoom: Number(e.target.value) })}
                    className="w-full accent-ink"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-faint">Text Dimmer ({Math.round(activeSlide.overlayScrim * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={0.75}
                    step={0.05}
                    value={activeSlide.overlayScrim}
                    onChange={(e) => updateActive({ overlayScrim: Number(e.target.value) })}
                    className="w-full accent-ink"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-faint">Pan Horizontal ({activeSlide.panX})</span>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={activeSlide.panX}
                    onChange={(e) => updateActive({ panX: Number(e.target.value) })}
                    className="w-full accent-ink"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-faint">Pan Vertical ({activeSlide.panY})</span>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={activeSlide.panY}
                    onChange={(e) => updateActive({ panY: Number(e.target.value) })}
                    className="w-full accent-ink"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Text overlays */}
          <div className="space-y-3 border-t border-dashed border-ink/15 pt-4">
            <label className="block space-y-1">
              <span className="text-xs font-mono uppercase text-ink-faint">Kicker / Tag</span>
              <input
                type="text"
                value={activeSlide.kicker}
                maxLength={40}
                onChange={(e) => updateActive({ kicker: e.target.value })}
                className="sketch-input w-full px-3 py-1.5 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-mono uppercase text-ink-faint">Headline</span>
              <textarea
                rows={2}
                value={activeSlide.title}
                maxLength={140}
                onChange={(e) => updateActive({ title: e.target.value })}
                className="sketch-input w-full rounded-2xl px-3.5 py-2 text-sm resize-y"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-mono uppercase text-ink-faint">Subtitle</span>
              <textarea
                rows={2}
                value={activeSlide.subtitle}
                maxLength={220}
                onChange={(e) => updateActive({ subtitle: e.target.value })}
                className="sketch-input w-full rounded-2xl px-3.5 py-2 text-sm resize-y"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-3 pt-1">
              <div className="space-y-1">
                <span className="text-[11px] font-mono uppercase text-ink-faint block">Align</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    aria-label="Align left"
                    onClick={() => updateActive({ textAlign: "left" })}
                    className={`rounded-lg border p-2 ${activeSlide.textAlign === "left" ? "bg-ink text-paper border-ink" : "border-ink/20"}`}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Align center"
                    onClick={() => updateActive({ textAlign: "center" })}
                    className={`rounded-lg border p-2 ${activeSlide.textAlign === "center" ? "bg-ink text-paper border-ink" : "border-ink/20"}`}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-mono uppercase text-ink-faint block">Position</span>
                <select
                  aria-label="Vertical text position"
                  value={activeSlide.textPosition}
                  onChange={(e) => updateActive({ textPosition: e.target.value as "top" | "center" | "bottom" })}
                  className="sketch-input w-full px-2.5 py-1.5 text-xs"
                >
                  <option value="top">Top</option>
                  <option value="center">Center</option>
                  <option value="bottom">Bottom</option>
                </select>
              </div>

              <label className="space-y-1">
                <span className="text-[11px] font-mono uppercase text-ink-faint block">
                  Size ({activeSlide.titleSize}px)
                </span>
                <input
                  type="range"
                  min={44}
                  max={108}
                  step={2}
                  value={activeSlide.titleSize}
                  onChange={(e) => updateActive({ titleSize: Number(e.target.value) })}
                  className="w-full accent-ink mt-2"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-ink-soft pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showSlideNumbers}
                onChange={(e) => setShowSlideNumbers(e.target.checked)}
                className="accent-ink"
              />
              Show slide counter badge on carousels (e.g. 1 / {slides.length})
            </label>
          </div>

          {/* Export buttons */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-dashed border-ink/15">
            <button
              type="button"
              disabled={exporting}
              onClick={downloadCurrentPng}
              className="sketch-btn bg-ink px-5 py-2.5 text-xs text-paper"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? "Rendering..." : `Download PNG (${preset.width}×${preset.height})`}
            </button>
            {slides.length > 1 && (
              <button
                type="button"
                disabled={exporting}
                onClick={downloadCarouselZip}
                className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/25"
              >
                <Download className="h-3.5 w-3.5" />
                Download Carousel ZIP ({slides.length})
              </button>
            )}
          </div>
        </div>

        {/* Live scaled preview */}
        <div className="flex flex-col items-center gap-3">
          <div
            className={`relative w-full overflow-hidden rounded-2xl border border-ink/25 shadow-sm ${aspectClass}`}
            style={{ backgroundColor: theme.bg }}
          >
            {theme.id === "blueprint" && (
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(15,23,42,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.08) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />
            )}

            {activeSlide.imageUrl && (
              <img
                src={activeSlide.imageUrl}
                alt="Slide background preview"
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  transform: `scale(${activeSlide.zoom}) translate(${activeSlide.panX * 0.4}%, ${activeSlide.panY * 0.4}%)`,
                }}
              />
            )}

            {activeSlide.imageUrl && activeSlide.overlayScrim > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ backgroundColor: `rgba(10,10,12,${activeSlide.overlayScrim})` }}
              />
            )}

            {showSafeZone && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[8%] border border-dashed border-ink/30 rounded-lg"
              />
            )}

            {showSlideNumbers && slides.length > 1 && (
              <span
                className="absolute right-4 top-4 text-[10px] font-mono font-semibold"
                style={{ color: muted }}
              >
                {activeIdx + 1} / {slides.length}
              </span>
            )}

            <div
              className={`absolute inset-x-6 flex flex-col gap-2 ${
                activeSlide.textPosition === "top"
                  ? "top-12"
                  : activeSlide.textPosition === "bottom"
                  ? "bottom-12"
                  : "top-1/2 -translate-y-1/2"
              } ${activeSlide.textAlign === "center" ? "text-center items-center" : "text-left items-start"}`}
            >
              {activeSlide.kicker && (
                <span
                  className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em]"
                  style={{ color: activeSlide.imageUrl && activeSlide.overlayScrim >= 0.2 ? "#fda4af" : theme.accent }}
                >
                  {activeSlide.kicker}
                </span>
              )}
              <p
                className="font-bold tracking-tight leading-[1.08] break-words max-w-full"
                style={{
                  color: fg,
                  fontSize: `${Math.max(16, Math.round(activeSlide.titleSize * 0.34))}px`,
                }}
              >
                {activeSlide.title || "Untitled Slide"}
              </p>
              {activeSlide.subtitle && (
                <p className="text-xs leading-snug break-words max-w-full" style={{ color: muted }}>
                  {activeSlide.subtitle}
                </p>
              )}
            </div>

            <span
              className="absolute bottom-3 left-5 text-[9px] font-mono"
              style={{ color: muted }}
            >
              Made with Export Studio
            </span>
          </div>

          <p className="text-[11px] font-mono text-ink-faint text-center">
            Preview scaled · Exports crisp {preset.width}×{preset.height}px EXIF-free PNG directly in your browser.
          </p>
        </div>
      </div>
    </div>
  );
}
