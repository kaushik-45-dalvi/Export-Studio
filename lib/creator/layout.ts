/**
 * Pure Canvas Layout Renderer (Layout Studio).
 * Produces exact Instagram dimensions (1080x1080, 1080x1350, 1080x1920)
 * with crop/zoom/pan, template themes, text overlays, and automatic EXIF/GPS stripping.
 */

import type { LayoutPreset } from "./constants";

export type LayoutThemeId = "paper" | "graphite" | "warm" | "rose_glow" | "blueprint";

export interface LayoutTheme {
  id: LayoutThemeId;
  label: string;
  bg: string;
  fg: string;
  muted: string;
  accent: string;
}

export const LAYOUT_THEMES: ReadonlyArray<LayoutTheme> = [
  { id: "paper", label: "Pure Paper", bg: "#ffffff", fg: "#141414", muted: "#6b6b6b", accent: "#e1306c" },
  { id: "graphite", label: "Graphite", bg: "#111113", fg: "#f5f5f5", muted: "#a1a1aa", accent: "#f472b6" },
  { id: "warm", label: "Warm Linen", bg: "#f7f3ed", fg: "#1f1c18", muted: "#6f675d", accent: "#d95d39" },
  { id: "rose_glow", label: "Soft Blush", bg: "#fff5f7", fg: "#1a1114", muted: "#75525e", accent: "#e1306c" },
  { id: "blueprint", label: "Grid Sheet", bg: "#f4f7fb", fg: "#0f172a", muted: "#475569", accent: "#2563eb" },
];

export interface LayoutSlideConfig {
  id: string;
  title: string;
  subtitle: string;
  kicker: string;
  themeId: LayoutThemeId;
  textAlign: "left" | "center";
  textPosition: "top" | "center" | "bottom";
  titleSize: number; // 40..120
  imageUrl: string | null;
  zoom: number; // 1..2.5
  panX: number; // -50..50
  panY: number; // -50..50
  overlayScrim: number; // 0..0.75
}

export function getLayoutTheme(id: LayoutThemeId): LayoutTheme {
  return LAYOUT_THEMES.find((t) => t.id === id) ?? LAYOUT_THEMES[0]!;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

/**
 * Renders a single layout slide to an offscreen <canvas> at exact pixel dimensions
 * and returns a clean EXIF-free PNG Blob.
 */
export async function renderSlideToPngBlob(
  slide: LayoutSlideConfig,
  preset: LayoutPreset,
  slideBadge?: string
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const { width, height } = preset;
  const theme = getLayoutTheme(slide.themeId);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Base fill
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid for Grid Sheet theme
  if (theme.id === "blueprint") {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.06)";
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 72) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  // Optional cropped / zoomed / panned image
  let hasImage = false;
  if (slide.imageUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image load failed"));
        el.src = slide.imageUrl!;
      });
      const baseScale = Math.max(width / Math.max(1, img.naturalWidth), height / Math.max(1, img.naturalHeight));
      const scale = baseScale * Math.max(1, Math.min(2.5, slide.zoom));
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const maxShiftX = (drawW - width) / 2;
      const maxShiftY = (drawH - height) / 2;
      const offsetX = (width - drawW) / 2 + (slide.panX / 50) * maxShiftX;
      const offsetY = (height - drawH) / 2 + (slide.panY / 50) * maxShiftY;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      hasImage = true;
    } catch {
      hasImage = false;
    }
  }

  // Scrim overlay for crisp text legibility on photos
  if (hasImage && slide.overlayScrim > 0) {
    ctx.fillStyle = `rgba(10, 10, 12, ${Math.max(0, Math.min(0.75, slide.overlayScrim))})`;
    ctx.fillRect(0, 0, width, height);
  }

  const fg = hasImage && slide.overlayScrim >= 0.2 ? "#ffffff" : theme.fg;
  const muted = hasImage && slide.overlayScrim >= 0.2 ? "rgba(255,255,255,0.82)" : theme.muted;

  const pad = preset.id === "story" ? 96 : 84;
  const maxTextWidth = width - pad * 2;
  const alignX = slide.textAlign === "center" ? width / 2 : pad;
  ctx.textAlign = slide.textAlign;
  ctx.textBaseline = "top";

  // Top frame hairline & optional slide badge
  if (slideBadge) {
    ctx.font = "600 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = muted;
    ctx.textAlign = "right";
    ctx.fillText(slideBadge, width - pad, pad * 0.85);
    ctx.textAlign = slide.textAlign;
  }

  // Measure block height to position top / center / bottom accurately
  const kickerHeight = slide.kicker.trim() ? 48 : 0;
  ctx.font = `700 ${slide.titleSize}px system-ui, -apple-system, sans-serif`;
  const titleLines = wrapLines(ctx, slide.title.trim() || "Untitled Slide", maxTextWidth, 5);
  const titleLineH = Math.round(slide.titleSize * 1.12);
  const titleBlockH = titleLines.length * titleLineH;

  ctx.font = "400 36px system-ui, -apple-system, sans-serif";
  const subLines = slide.subtitle.trim() ? wrapLines(ctx, slide.subtitle.trim(), maxTextWidth, 4) : [];
  const subBlockH = subLines.length > 0 ? 24 + subLines.length * 48 : 0;
  const totalH = kickerHeight + titleBlockH + subBlockH;

  let cursorY =
    slide.textPosition === "top"
      ? pad * 1.7
      : slide.textPosition === "bottom"
      ? height - pad * 1.4 - totalH
      : Math.round((height - totalH) / 2);

  if (slide.kicker.trim()) {
    ctx.font = "600 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = hasImage && slide.overlayScrim >= 0.2 ? "#fda4af" : theme.accent;
    ctx.fillText(slide.kicker.trim().toUpperCase(), alignX, cursorY);
    cursorY += kickerHeight;
  }

  ctx.font = `700 ${slide.titleSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = fg;
  for (const ln of titleLines) {
    ctx.fillText(ln, alignX, cursorY);
    cursorY += titleLineH;
  }

  if (subLines.length > 0) {
    cursorY += 24;
    ctx.font = "400 36px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = muted;
    for (const ln of subLines) {
      ctx.fillText(ln, alignX, cursorY);
      cursorY += 48;
    }
  }

  // Subtle footer watermark
  ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = muted;
  ctx.textAlign = "left";
  ctx.fillText("Made with Export Studio", pad, height - pad * 0.72);

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
