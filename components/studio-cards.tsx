"use client";

import { toPng } from "html-to-image";
import { SketchStudioLogo } from "./sketch-svg";
import {
  ArchetypeEmblem,
  GroupConstellationEmblem,
  RoastStampEmblem,
} from "./archetype-artwork";
import type { ArchetypeResult } from "@/lib/archetypes";
import type { GroupInsights } from "@/lib/group/schema";

export type CardAspect = "9:16" | "1:1";

export const CARD_SITE_URL = "https://export-studio.web.app";
const NON_AFFILIATION_FOOTER =
  "Not affiliated with Instagram or Meta · Zero uploads";

/**
 * Shared PNG export helper reusing html-to-image (canvas rasterization also strips
 * any source EXIF/location tags from embedded images).
 */
export async function exportCardNodeToPng(
  node: HTMLElement | null,
  filename: string
): Promise<boolean> {
  if (!node) return false;
  try {
    const dataUrl = await toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
    });
    const link = document.createElement("a");
    link.download = filename.endsWith(".png") ? filename : `${filename}.png`;
    link.href = dataUrl;
    link.click();
    return true;
  } catch {
    return false;
  }
}

function CardShell({
  aspect,
  kicker,
  handleLabel,
  children,
}: {
  aspect: CardAspect;
  kicker: string;
  handleLabel?: string;
  children: React.ReactNode;
}) {
  const isStory = aspect === "9:16";
  return (
    <div
      className={`w-full rounded-[24px] border-[1.5px] border-[#141414] bg-white text-[#141414] flex flex-col justify-between shadow-sm font-sans ${
        isStory
          ? "max-w-[330px] aspect-[9/16] p-6"
          : "max-w-[400px] aspect-square p-6"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SketchStudioLogo className="w-5 h-5" />
          <span className="font-bold text-xs tracking-tight">Export Studio</span>
        </div>
        <span className="rounded-full border border-[#141414]/20 px-2.5 py-0.5 text-[10px] font-mono text-[#525252] truncate max-w-[160px]">
          {handleLabel || kicker}
        </span>
      </div>

      {/* Body */}
      <div className="my-auto py-3 space-y-3">{children}</div>

      {/* Footer */}
      <div className="border-t border-dashed border-[#141414]/20 pt-2.5 space-y-0.5">
        <div className="flex items-center justify-between text-[9px] font-mono text-[#525252]">
          <span>Made with Export Studio</span>
          <span>export-studio.web.app</span>
        </div>
        <p className="text-[8px] font-mono text-[#737373] leading-tight">
          {NON_AFFILIATION_FOOTER}
        </p>
      </div>
    </div>
  );
}

function MiniCardStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[#141414]/15 bg-[#f7f7f7] p-2.5">
      <span className="block text-[9px] font-mono uppercase text-[#666666]">{label}</span>
      <span className="mt-0.5 block text-base font-bold font-mono text-[#141414] leading-tight">
        {typeof value === "number" ? value.toLocaleString() : value}
      </span>
    </div>
  );
}

export function ArchetypeCardView({
  aspect,
  yearLabel,
  archetype,
  headlineStats,
  roastLine,
  handleLabel,
}: {
  aspect: CardAspect;
  yearLabel: string;
  archetype: ArchetypeResult;
  headlineStats: Array<{ label: string; value: string | number }>;
  roastLine?: string;
  handleLabel?: string;
}) {
  return (
    <CardShell aspect={aspect} kicker={`${yearLabel} Wrapped`} handleLabel={handleLabel}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <span className="inline-block rounded-full border border-[#141414]/20 bg-[#fafafa] px-2.5 py-0.5 text-[9px] font-mono uppercase tracking-[0.14em] text-[#525252]">
            {archetype.rarity} · built-in thresholds
          </span>
          <h3 className="text-2xl font-bold tracking-tight leading-[1.08]">
            {archetype.name}
          </h3>
        </div>
        <ArchetypeEmblem
          id={archetype.id}
          lightBg
          className={aspect === "9:16" ? "w-16 h-16 shrink-0" : "w-14 h-14 shrink-0"}
        />
      </div>
      <p className="text-xs text-[#525252] leading-snug">{archetype.description}</p>

      <div className="grid grid-cols-3 gap-2">
        {headlineStats.slice(0, 3).map((st) => (
          <MiniCardStat key={st.label} label={st.label} value={st.value} />
        ))}
      </div>

      {roastLine && (
        <p className="rounded-xl border border-dashed border-[#141414]/20 bg-[#fafafa] p-2.5 text-[11px] leading-snug text-[#262626]">
          “{roastLine}”
        </p>
      )}
    </CardShell>
  );
}

export function RoastCardView({
  aspect,
  yearLabel,
  archetypeName,
  lines,
  softened,
  handleLabel,
}: {
  aspect: CardAspect;
  yearLabel: string;
  archetypeName: string;
  lines: string[];
  softened: boolean;
  handleLabel?: string;
}) {
  return (
    <CardShell
      aspect={aspect}
      kicker={softened ? "Gentle Recap" : "Roast Card"}
      handleLabel={handleLabel}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#e1306c] font-semibold">
            {yearLabel} · {archetypeName}
          </p>
          <h3 className="text-2xl font-bold tracking-tight leading-tight">
            {softened ? "The Honest Summary" : "My Account, Roasted"}
          </h3>
        </div>
        <RoastStampEmblem className="w-11 h-11 shrink-0" />
      </div>

      <ul className="space-y-2">
        {lines.slice(0, 3).map((line) => (
          <li
            key={line}
            className="rounded-xl border border-dashed border-[#141414]/20 bg-[#fafafa] px-3 py-2 text-[11px] leading-snug text-[#141414]"
          >
            {line}
          </li>
        ))}
      </ul>
    </CardShell>
  );
}

export function GroupCardView({
  aspect,
  roomCode,
  insights,
  members,
}: {
  aspect: CardAspect;
  roomCode: string;
  insights: GroupInsights;
  members: Array<{ displayName: string; emoji: string; totalPosts: number }>;
}) {
  return (
    <CardShell aspect={aspect} kicker={`Group · ${roomCode.slice(0, 6)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#e1306c] font-semibold">
            Group Wrapped · {insights.memberCount} Friends
          </p>
          <h3 className="text-2xl font-bold tracking-tight leading-tight">
            {insights.chemistryLabels[0] ?? "Balanced Crew"}
          </h3>
        </div>
        <GroupConstellationEmblem className="w-12 h-12 shrink-0" />
      </div>
      {insights.chemistryLabels.length > 1 && (
        <p className="text-[10px] font-mono text-[#525252]">
          {insights.chemistryLabels.slice(1).join(" · ")}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {members.slice(0, 6).map((m, idx) => (
          <span
            key={`${m.displayName}-${idx}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#141414]/15 bg-[#f7f7f7] px-2 py-0.5 text-[10px] font-medium"
          >
            <span>{m.emoji}</span>
            <span>{m.displayName}</span>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MiniCardStat label="Group Posts" value={insights.totalGroupPosts} />
        <MiniCardStat label="Peak Day" value={insights.mostActiveDay.day} />
      </div>

      {insights.awards.length > 0 && (
        <ul className="space-y-1 text-[10px] text-[#262626]">
          {insights.awards.slice(0, aspect === "9:16" ? 3 : 2).map((aw) => (
            <li
              key={aw.award}
              className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#141414]/15 bg-[#fafafa] px-2.5 py-1.5"
            >
              <span className="truncate text-[#525252]">{aw.award}</span>
              <span className="shrink-0 font-semibold">
                {aw.emoji} {aw.winner}
              </span>
            </li>
          ))}
        </ul>
      )}
    </CardShell>
  );
}

export function ThrowbackCardView({
  aspect,
  mediaType,
  dateLabel,
  elapsedLabel,
  caption,
  hideCaption,
  handleLabel,
  imageUrl,
}: {
  aspect: CardAspect;
  mediaType: "post" | "reel" | "story";
  dateLabel: string;
  elapsedLabel: string;
  caption: string;
  hideCaption: boolean;
  handleLabel?: string;
  imageUrl: string | null;
}) {
  return (
    <CardShell aspect={aspect} kicker={`First ${mediaType}`} handleLabel={handleLabel}>
      <div className="space-y-0.5">
        <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#e1306c] font-semibold">
          Where it started.
        </p>
        <h3 className="text-xl font-bold tracking-tight leading-tight">
          {dateLabel}{" "}
          <span className="block text-xs font-mono font-normal text-[#525252]">
            {elapsedLabel}
          </span>
        </h3>
      </div>

      {imageUrl ? (
        <div
          className={`w-full overflow-hidden rounded-xl border border-[#141414]/15 bg-[#f7f7f7] flex items-center justify-center ${
            aspect === "9:16" ? "max-h-56" : "max-h-36"
          }`}
        >
          <img
            src={imageUrl}
            alt={`First exported ${mediaType} from ${dateLabel}`}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#141414]/20 bg-[#fafafa] px-3 py-4 text-center text-[10px] font-mono text-[#666666]">
          Metadata-only throwback · {mediaType} from {dateLabel}
        </div>
      )}

      {!hideCaption && caption && (
        <p className="text-[11px] leading-snug text-[#262626] line-clamp-3">
          {caption}
        </p>
      )}
    </CardShell>
  );
}
