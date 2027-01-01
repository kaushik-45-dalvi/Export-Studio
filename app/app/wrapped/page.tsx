"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { toPng } from "html-to-image";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Layers,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { MysteryReveal, type RevealData } from "@/components/mystery-reveal";
import { ShareSiteButton } from "@/components/share-site-button";
import { SketchStudioLogo } from "@/components/sketch-svg";
import { ArchetypeEmblem } from "@/components/archetype-artwork";
import { db, type ImportRecord, type StoredMediaRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import { computeRelationships } from "@/lib/compare/followers";
import {
  computeVibeCheck,
  computeWrappedSummary,
  getAvailableMediaYears,
} from "@/lib/analytics/studio";
import {
  buildArchetypeStatsInput,
  evaluateArchetype,
  getPostingRhythmLabel,
} from "@/lib/archetypes";
import { selectRoastLines, type RoastStatsInput } from "@/lib/roasts";
import { buildThrowbackSummary, stripImageExifToCleanPng } from "@/lib/throwback";
import { extractMediaBlobFromSessionZip } from "@/lib/zip/extract-media";
import type { ActivityCounts } from "@/lib/parsers";
import type { ParsedAccount } from "@/lib/parsers/followers";

const SLIDES = [
  { id: "cover", num: "01 / 06", title: "Your Wrapped" },
  { id: "output", num: "02 / 06", title: "Total Output" },
  { id: "rhythm", num: "03 / 06", title: "Peak Rhythm" },
  { id: "personality", num: "04 / 06", title: "Your Archetype" },
  { id: "circle", num: "05 / 06", title: "Circle & Activity" },
  { id: "summary", num: "06 / 06", title: "Full Recap" },
] as const;

export default function WrappedPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [year, setYear] = useState<string>("all");
  const [slideIdx, setSlideIdx] = useState(0);
  const [handle, setHandle] = useState("");
  const [hideHandle, setHideHandle] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [copiedAura, setCopiedAura] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [revealShowAll, setRevealShowAll] = useState(false);
  const [throwbackImageUrl, setThrowbackImageUrl] = useState<string | null>(null);

  const [media, setMedia] = useState<StoredMediaRecord[]>([]);
  const [followers, setFollowers] = useState<ParsedAccount[]>([]);
  const [following, setFollowing] = useState<ParsedAccount[]>([]);
  const [activity, setActivity] = useState<ActivityCounts | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  // Auto-open Mystery Reveal when arriving from Import Studio via ?reveal=1
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined" || autoOpenedRef.current || imports.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("reveal") === "1" && media.length + followers.length + following.length > 0) {
      autoOpenedRef.current = true;
      setRevealShowAll(false);
      setRevealOpen(true);
    }
  }, [imports.length, media.length, followers.length, following.length]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      db.media.where("importId").equals(selectedId).toArray(),
      db.followers.where("importId").equals(selectedId).toArray(),
      db.following.where("importId").equals(selectedId).toArray(),
      db.stats_cache.where("importId").equals(selectedId).toArray(),
    ]).then(([mediaRows, f1, f2, statsRows]) => {
      setMedia(mediaRows);
      const yrs = getAvailableMediaYears(mediaRows);
      setYear((prev) => {
        if (prev === "all") return yrs[0] ?? "all";
        return yrs.includes(prev) ? prev : yrs[0] ?? "all";
      });
      setFollowers(
        f1.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
      );
      setFollowing(
        f2.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
      );
      const act = statsRows.find((r) => r.key === "activity");
      setActivity((act?.value as ActivityCounts) ?? null);
    });
  }, [selectedId]);

  // Keyboard arrow navigation between story slides (paused while Mystery Reveal dialog is open)
  useEffect(() => {
    if (revealOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") setSlideIdx((i) => (i + 1) % SLIDES.length);
      if (e.key === "ArrowLeft") setSlideIdx((i) => (i - 1 + SLIDES.length) % SLIDES.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealOpen]);

  const rel = useMemo(() => computeRelationships(followers, following), [followers, following]);

  const wrapped = useMemo(
    () =>
      computeWrappedSummary({
        year,
        media,
        activity,
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
      }),
    [year, media, activity, followers.length, following.length, rel.mutuals.length]
  );

  const scopedMedia = useMemo(
    () => (year === "all" ? media : media.filter((m) => m.takenAt?.startsWith(year))),
    [media, year]
  );

  const archetypeInput = useMemo(
    () =>
      buildArchetypeStatsInput({
        media: scopedMedia,
        activity,
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
        avgCaptionLength: wrapped.avgCaptionLength,
      }),
    [scopedMedia, activity, followers.length, following.length, rel.mutuals.length, wrapped.avgCaptionLength]
  );

  const archetype = useMemo(() => evaluateArchetype(archetypeInput), [archetypeInput]);
  const throwback = useMemo(() => buildThrowbackSummary(media), [media]);

  // Preload EXIF-stripped earliest post image for the optional reveal throwback step
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setThrowbackImageUrl(null);
    const earliest = throwback.earliestPost;
    if (!earliest || !selectedId) return;
    extractMediaBlobFromSessionZip(selectedId, earliest.filePath)
      .then(async (blob) => {
        if (!blob || cancelled || !blob.type.startsWith("image/")) return;
        const clean = await stripImageExifToCleanPng(blob);
        if (clean && !cancelled) {
          url = URL.createObjectURL(clean);
          setThrowbackImageUrl(url);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [throwback.earliestPost, selectedId]);

  const revealData: RevealData = useMemo(() => {
    const totalHours = archetypeInput.postsByHour.reduce((s, n) => s + n, 0);
    const lateCount =
      (archetypeInput.postsByHour[0] ?? 0) +
      (archetypeInput.postsByHour[1] ?? 0) +
      (archetypeInput.postsByHour[2] ?? 0) +
      (archetypeInput.postsByHour[3] ?? 0) +
      (archetypeInput.postsByHour[22] ?? 0) +
      (archetypeInput.postsByHour[23] ?? 0);
    const earlyCount =
      (archetypeInput.postsByHour[5] ?? 0) +
      (archetypeInput.postsByHour[6] ?? 0) +
      (archetypeInput.postsByHour[7] ?? 0) +
      (archetypeInput.postsByHour[8] ?? 0) +
      (archetypeInput.postsByHour[9] ?? 0) +
      (archetypeInput.postsByHour[10] ?? 0);
    const weekendCount =
      (archetypeInput.postsByWeekday[0] ?? 0) + (archetypeInput.postsByWeekday[6] ?? 0);
    const peakHourNum = Number.parseInt(wrapped.peakHour, 10) || 0;

    const roastStats: RoastStatsInput = {
      totalPosts: archetypeInput.totalPosts,
      postsCount: archetypeInput.postsCount,
      reelsCount: archetypeInput.reelsCount,
      storiesCount: archetypeInput.storiesCount,
      pctAfterMidnight: totalHours > 0 ? Math.round((lateCount / totalHours) * 100) : 0,
      pctEarlyMorning: totalHours > 0 ? Math.round((earlyCount / totalHours) * 100) : 0,
      weekendPct: totalHours > 0 ? Math.round((weekendCount / totalHours) * 100) : 0,
      busiestMonth: wrapped.busiestMonth,
      busiestMonthCount: wrapped.busiestMonthCount,
      peakHour: peakHourNum,
      peakDay: wrapped.peakDay,
      longestStreakDays: archetypeInput.longestStreakDays,
      avgCaptionLength: wrapped.avgCaptionLength,
      likesGiven: wrapped.likesGiven,
      savedItems: wrapped.savedItems,
      commentsMade: wrapped.commentsMade,
      followers: wrapped.followers,
      following: wrapped.following,
      mutualPct: wrapped.mutualPct,
      topEmoji: archetypeInput.topEmoji,
    };

    return {
      yearLabel: wrapped.yearLabel,
      totalPosts: archetypeInput.totalPosts,
      busiestMonth: wrapped.busiestMonth,
      busiestMonthCount: wrapped.busiestMonthCount,
      peakDay: wrapped.peakDay,
      peakHour: wrapped.peakHour,
      longestStreakDays: archetypeInput.longestStreakDays,
      topEmoji: archetypeInput.topEmoji,
      rhythmLabel: getPostingRhythmLabel(archetypeInput.postsByHour, archetypeInput.postsByWeekday),
      archetype,
      roastPlayful: selectRoastLines(roastStats, { soften: false }),
      roastSoft: selectRoastLines(roastStats, { soften: true }),
      throwback,
      throwbackImageUrl,
    };
  }, [archetypeInput, wrapped, archetype, throwback, throwbackImageUrl]);

  const vibe = useMemo(
    () =>
      computeVibeCheck({
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
        notFollowingBack: rel.notFollowingBack.length,
        media: scopedMedia,
        activity,
        personalityTitle: wrapped.personality.title,
      }),
    [
      followers.length,
      following.length,
      rel.mutuals.length,
      rel.notFollowingBack.length,
      scopedMedia,
      activity,
      wrapped.personality.title,
    ]
  );

  const handleCopyAura = async () => {
    try {
      await navigator.clipboard.writeText(vibe.challengeText);
      setCopiedAura(true);
      window.setTimeout(() => setCopiedAura(false), 2200);
    } catch {
      // Clipboard blocked or unavailable; ignore gracefully.
    }
  };

  const handleDownloadSlide = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = `export-studio-wrapped-${wrapped.yearLabel.toLowerCase().replace(/\s+/g, "-")}-${slideIdx + 1}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  if (imports.length === 0) {
    return (
      <AppShell
        title="Wrapped"
        subtitle="Yearly Instagram recap deck and shareable 9:16 Story cards."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Layers className="mx-auto h-10 w-10 text-ink-soft" />
          <h2 className="text-2xl font-bold">Ready for your Wrapped?</h2>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
            Import your Instagram JSON ZIP (or load a sample export) to build your 6-slide yearly Story deck with zero third-party usernames.
          </p>
          <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
            <Upload className="h-4 w-4" />
            Open Import Studio
          </Link>
        </div>
      </AppShell>
    );
  }

  const slide = SLIDES[slideIdx]!;

  return (
    <AppShell
      title="Wrapped"
      subtitle="Yearly statistics turned into crisp 9:16 Instagram Story cards — zero third-party usernames ever."
    >
      <div className="space-y-8">
        {/* Mystery Reveal Launch Banner + Group Wrapped Shortcut */}
        <div className="sketch-card-static p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
              Mystery Reveal · {wrapped.yearLabel}
            </p>
            <h2 className="text-xl font-bold tracking-tight">
              {archetype.name}{" "}
              <span className="font-mono text-xs font-normal text-ink-soft">
                ({archetype.rarity} · built-in thresholds)
              </span>
            </h2>
            <p className="text-xs text-ink-soft">
              Launch the 8-step animated reveal with your archetype, seeded roast card, optional first-post throwback, and 9:16 / 1:1 PNG downloads.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setRevealShowAll(false);
                setRevealOpen(true);
              }}
              className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper"
            >
              Reveal my year
            </button>
            <button
              type="button"
              onClick={() => {
                setRevealShowAll(true);
                setRevealOpen(true);
              }}
              className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/25"
            >
              Show all at once
            </button>
            <Link
              href="/app/group"
              className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/25"
            >
              Start a group
            </Link>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start">
          {/* Controls */}
          <div className="sketch-card-static p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label htmlFor="wrapped-import" className="text-xs font-mono uppercase text-ink-soft">
                  Snapshot
                </label>
                <select
                  id="wrapped-import"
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
              <Link href="/app/share" className="text-xs font-mono text-ink-soft underline underline-offset-4 hover:text-ink">
                Classic square cards →
              </Link>
            </div>

            {/* Year selector */}
            <div className="space-y-2">
              <span className="text-xs font-mono uppercase tracking-wider text-ink-faint block">
                Year
              </span>
              <div className="flex flex-wrap gap-2">
                {wrapped.availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setYear(yr);
                      setSlideIdx(0);
                    }}
                    className={`rounded-full border px-4 py-1.5 text-xs font-mono font-semibold transition-colors ${
                      year === yr
                        ? "bg-ink text-paper border-ink"
                        : "border-ink/20 text-ink-soft hover:border-ink"
                    }`}
                  >
                    {yr}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setYear("all");
                    setSlideIdx(0);
                  }}
                  className={`rounded-full border px-4 py-1.5 text-xs font-mono font-semibold transition-colors ${
                    year === "all"
                      ? "bg-ink text-paper border-ink"
                      : "border-ink/20 text-ink-soft hover:border-ink"
                  }`}
                >
                  All Time
                </button>
              </div>
            </div>

            {/* Slide Picker */}
            <div className="space-y-2">
              <span className="text-xs font-mono uppercase tracking-wider text-ink-faint block">
                Story Slide (or use ← / → keys)
              </span>
              <div className="flex items-center justify-between rounded-xl border border-ink/15 bg-paper-muted/40 px-3 py-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setSlideIdx((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
                  className="p-1.5 rounded-full hover:bg-paper"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono">
                  {slide.num} · {slide.title}
                </span>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlideIdx((i) => (i + 1) % SLIDES.length)}
                  className="p-1.5 rounded-full hover:bg-paper"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-1.5 pt-1">
                {SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Jump to slide ${idx + 1}: ${s.title}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      idx === slideIdx ? "bg-ink" : "bg-ink/15 hover:bg-ink/35"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Privacy handle toggle */}
            <div className="space-y-2">
              <label htmlFor="wrapped-handle" className="text-xs font-mono uppercase tracking-wider text-ink-faint block">
                Your own handle (optional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="wrapped-handle"
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace(/^@/, ""))}
                  placeholder="yourhandle"
                  disabled={hideHandle}
                  className="sketch-input flex-1 px-4 py-2 text-sm disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setHideHandle((v) => !v)}
                  className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25 shrink-0"
                >
                  {hideHandle ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {hideHandle ? "Hidden" : "Visible"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadSlide}
              disabled={downloading}
              className="sketch-btn w-full bg-ink py-3 text-sm text-paper"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Rendering PNG..." : `Download Slide ${slideIdx + 1} (9:16 PNG)`}
            </button>
          </div>

          {/* 9:16 Story Card Preview (always crisp pure white with dark ink for clean IG Stories) */}
          <div className="flex justify-center">
            <div
              ref={cardRef}
              className="w-full max-w-[320px] aspect-[9/16] rounded-[26px] border-[1.5px] border-[#141414] bg-white p-6 text-[#141414] flex flex-col justify-between shadow-sm"
            >
              {/* Story progress bars */}
              <div className="space-y-4">
                <div className="flex gap-1">
                  {SLIDES.map((s, idx) => (
                    <span
                      key={s.id}
                      className={`h-1 flex-1 rounded-full ${
                        idx <= slideIdx ? "bg-[#141414]" : "bg-[#141414]/15"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <SketchStudioLogo className="w-6 h-6" />
                    <span className="font-bold text-xs tracking-tight">Export Studio</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#6e6e6e]">
                    {wrapped.yearLabel}
                  </span>
                </div>
              </div>

              {/* Dynamic slide content */}
              <div className="my-auto py-6 space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e1306c] font-semibold">
                  {slide.num} · {slide.title}
                </p>

                {slide.id === "cover" && (
                  <>
                    <div className="flex justify-center pb-1">
                      <ArchetypeEmblem id={archetype.id} lightBg className="w-20 h-20" />
                    </div>
                    <h3 className="text-4xl font-bold tracking-tight leading-[1.05]">
                      {wrapped.yearLabel}{" "}
                      <span className="text-[#6e6e6e]">Wrapped.</span>
                    </h3>
                    <p className="text-sm text-[#6e6e6e] leading-relaxed">
                      A private snapshot of your posting rhythm, formats, and archetype — 0 bytes uploaded.
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#141414]/20 bg-[#fafafa] px-3 py-1 font-mono text-[11px] font-semibold text-[#141414]">
                      <span>Aura {vibe.auraScore}/1000</span>
                      <span className="text-[#6e6e6e]">· {vibe.auraTier}</span>
                    </div>
                    <p className="font-mono text-xs pt-1 text-[#141414]">
                      {!hideHandle && handle ? `@${handle}` : "Private Archive"}
                    </p>
                  </>
                )}

                {slide.id === "output" && (
                  <>
                    <p className="text-6xl font-bold font-mono tracking-tight">
                      {wrapped.totalMedia}
                    </p>
                    <p className="text-sm text-[#6e6e6e]">
                      items published in {wrapped.yearLabel}. Top format:{" "}
                      <strong className="text-[#141414]">
                        {wrapped.topFormat} ({wrapped.topFormatPct}%)
                      </strong>
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-2 text-center font-mono">
                      <MiniStat label="Posts" value={wrapped.posts} />
                      <MiniStat label="Reels" value={wrapped.reels} />
                      <MiniStat label="Stories" value={wrapped.stories} />
                    </div>
                  </>
                )}

                {slide.id === "rhythm" && (
                  <>
                    <p className="text-4xl font-bold tracking-tight leading-tight">
                      {wrapped.peakDay}
                      <span className="block text-2xl font-mono text-[#6e6e6e] mt-1">
                        {wrapped.peakHour}
                      </span>
                    </p>
                    <div className="space-y-2 pt-2 text-xs text-[#6e6e6e] border-t border-dashed border-[#141414]/20">
                      <p>
                        Busiest month:{" "}
                        <strong className="text-[#141414]">
                          {wrapped.busiestMonth} ({wrapped.busiestMonthCount})
                        </strong>
                      </p>
                      <p>
                        Active streak:{" "}
                        <strong className="text-[#141414]">
                          {wrapped.longestMonthStreak} consecutive month(s)
                        </strong>
                      </p>
                    </div>
                  </>
                )}

                {slide.id === "personality" && (
                  <>
                    <div className="flex items-center gap-3">
                      <ArchetypeEmblem id={archetype.id} lightBg className="w-16 h-16 shrink-0" />
                      <span className="inline-block rounded-full border border-[#141414]/20 px-3 py-1 font-mono text-[10px]">
                        {archetype.rarity} · built-in
                      </span>
                    </div>
                    <h3 className="text-3xl font-bold tracking-tight leading-tight">
                      {archetype.name}
                    </h3>
                    <p className="text-sm text-[#6e6e6e] leading-relaxed">
                      {archetype.description}
                    </p>
                    <p className="text-[10px] font-mono text-[#6e6e6e] border-t border-dashed border-[#141414]/20 pt-2">
                      {archetype.howIGotThis}
                    </p>
                  </>
                )}

                {slide.id === "circle" && (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <MiniStat label="Followers*" value={wrapped.followers} />
                      <MiniStat label="Mutual Rate*" value={`${wrapped.mutualPct}%`} />
                      <MiniStat label="Likes Given*" value={wrapped.likesGiven} />
                      <MiniStat label="Saved Items*" value={wrapped.savedItems} />
                    </div>
                    <p className="text-[9px] font-mono text-[#6e6e6e]">
                      *Full export snapshot totals (Meta JSON omits per-year likes/saves).
                    </p>
                    {wrapped.topHashtags.length > 0 && (
                      <p className="text-[11px] font-mono text-[#6e6e6e] pt-1">
                        Top {wrapped.yearLabel} tags: {wrapped.topHashtags.slice(0, 3).map((t) => t.tag).join(" ")}
                      </p>
                    )}
                  </>
                )}

                {slide.id === "summary" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-2xl font-bold tracking-tight">
                        {!hideHandle && handle ? `@${handle}` : `${wrapped.yearLabel} Recap`}
                      </h3>
                      <ArchetypeEmblem id={archetype.id} lightBg className="w-12 h-12 shrink-0" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <MiniStat label="Aura" value={`${vibe.auraScore}/1000`} />
                      <MiniStat label="Media" value={wrapped.totalMedia} />
                      <MiniStat label="Followers*" value={wrapped.followers} />
                      <MiniStat label="Top Format" value={wrapped.topFormat} />
                    </div>
                    <p className="text-[11px] font-mono text-[#6e6e6e]">
                      {vibe.auraTier} · {archetype.name}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-dashed border-[#141414]/25 pt-3 text-[10px] font-mono text-[#6e6e6e]">
                <span>0 B uploaded</span>
                <span>export-studio.web.app</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/15 bg-paper-muted/40 p-4">
          <div className="text-xs text-ink-soft">
            <p className="font-semibold text-ink">Share your Wrapped & Aura Score</p>
            <p className="mt-0.5">
              Aura {vibe.auraScore}/1000 ({vibe.auraTier}) — zero logins, zero third-party usernames.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAura}
              className="sketch-btn bg-ink px-4 py-2 text-xs text-paper"
            >
              {copiedAura ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedAura ? "Copied Aura Challenge" : "Copy Aura Challenge"}
            </button>
            <ShareSiteButton label="Share Export Studio" className="py-2 text-xs" />
          </div>
        </div>

        <DisclaimerBanner />
      </div>

      {revealOpen && (
        <MysteryReveal
          data={revealData}
          initialShowAll={revealShowAll}
          onClose={() => setRevealOpen(false)}
        />
      )}
    </AppShell>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[#141414]/15 bg-[#fafafa] p-2.5">
      <span className="block text-[9px] font-mono uppercase text-[#6e6e6e]">{label}</span>
      <span className="mt-0.5 block text-lg font-bold font-mono text-[#141414]">
        {typeof value === "number" ? value.toLocaleString() : value}
      </span>
    </div>
  );
}
