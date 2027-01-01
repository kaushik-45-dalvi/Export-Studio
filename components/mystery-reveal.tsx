"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FastForward,
  LayoutGrid,
  Pause,
  Play,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  ArchetypeCardView,
  exportCardNodeToPng,
  RoastCardView,
  ThrowbackCardView,
  type CardAspect,
} from "./studio-cards";
import { ArchetypeEmblem, RoastStampEmblem } from "./archetype-artwork";
import type { ArchetypeResult } from "@/lib/archetypes";
import type { RoastSelectionResult } from "@/lib/roasts";
import type { ThrowbackSummary } from "@/lib/throwback";
import { formatElapsedTime } from "@/lib/throwback";

export interface RevealData {
  yearLabel: string;
  totalPosts: number;
  busiestMonth: string;
  busiestMonthCount: number;
  peakDay: string;
  peakHour: string;
  longestStreakDays: number;
  topEmoji: string;
  rhythmLabel: string;
  archetype: ArchetypeResult;
  roastPlayful: RoastSelectionResult;
  roastSoft: RoastSelectionResult;
  throwback?: ThrowbackSummary;
  throwbackImageUrl?: string | null;
}

interface RevealStep {
  id: string;
  label: string;
  announce: string;
}

export function MysteryReveal({
  data,
  initialShowAll = false,
  onClose,
}: {
  data: RevealData;
  initialShowAll?: boolean;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [showAll, setShowAll] = useState(initialShowAll);
  const [soften, setSoften] = useState(false);
  const [aspect, setAspect] = useState<CardAspect>("9:16");
  const [hideHandle, setHideHandle] = useState(true);
  const [handle, setHandle] = useState("");
  const [includeThrowback, setIncludeThrowback] = useState(
    Boolean(data.throwback?.earliestPost)
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [downloading, setDownloading] = useState<"archetype" | "roast" | "throwback" | null>(null);

  const archetypeCardRef = useRef<HTMLDivElement | null>(null);
  const roastCardRef = useRef<HTMLDivElement | null>(null);
  const throwbackCardRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const activeRoast = soften ? data.roastSoft : data.roastPlayful;
  const earliestPost = data.throwback?.earliestPost ?? null;

  const steps: RevealStep[] = useMemo(() => {
    const base: RevealStep[] = [
      {
        id: "total",
        label: "Total Posts",
        announce: `Step 1: You published ${data.totalPosts} items in ${data.yearLabel}.`,
      },
      {
        id: "month",
        label: "Busiest Month",
        announce: `Step 2: Your busiest month was ${data.busiestMonth} with ${data.busiestMonthCount} uploads.`,
      },
      {
        id: "slot",
        label: "Busiest Day & Hour",
        announce: `Step 3: Peak upload slot was ${data.peakDay} at ${data.peakHour}.`,
      },
      {
        id: "streak",
        label: "Longest Streak",
        announce: `Step 4: Longest daily posting streak was ${data.longestStreakDays} consecutive days.`,
      },
      {
        id: "emoji",
        label: "Top Caption Emoji",
        announce: data.topEmoji
          ? `Step 5: Your most-used caption emoji was ${data.topEmoji}.`
          : "Step 5: No caption emojis detected in this snapshot.",
      },
      {
        id: "rhythm",
        label: "Posting Rhythm",
        announce: `Step 6: Your posting rhythm label is ${data.rhythmLabel}.`,
      },
      {
        id: "archetype",
        label: "Your Archetype",
        announce: `Step 7: Your archetype is ${data.archetype.name}. ${data.archetype.rarityLabel}.`,
      },
      {
        id: "roast",
        label: soften ? "Gentle Recap" : "Roast Card",
        announce: `Step 8: ${soften ? "Gentle summary" : "Roast card"} revealed.`,
      },
    ];
    if (includeThrowback && earliestPost) {
      base.push({
        id: "throwback",
        label: "First Post Ever (All-Time)",
        announce: `Step 9: First post ever throwback from ${earliestPost.takenAt?.slice(0, 10) ?? "unknown date"}.`,
      });
    }
    base.push({
      id: "final",
      label: "Download Cards",
      announce: "Final screen: Shareable archetype, roast, and throwback cards ready to download.",
    });
    return base;
  }, [data, soften, includeThrowback, earliestPost]);

  // Honor prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setAutoPlay(false);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Focus close button on mount for keyboard accessibility
  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  // Auto-advance every 3 seconds when enabled and not on final screen
  useEffect(() => {
    if (showAll || !autoPlay || reducedMotion) return;
    if (stepIdx >= steps.length - 1) return;
    const timer = window.setTimeout(() => {
      setStepIdx((i) => Math.min(steps.length - 1, i + 1));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [stepIdx, autoPlay, showAll, reducedMotion, steps.length]);

  // Keyboard shortcuts (use refs so listener stays attached across re-renders)
  const onCloseRef = useRef(onClose);
  const showAllRef = useRef(showAll);
  const stepsLenRef = useRef(steps.length);
  onCloseRef.current = onClose;
  showAllRef.current = showAll;
  stepsLenRef.current = steps.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (showAllRef.current) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIdx((i) => Math.min(stepsLenRef.current - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      } else if (e.key === " ") {
        e.preventDefault();
        setAutoPlay((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = steps[Math.min(stepIdx, steps.length - 1)]!;
  const safeHandleLabel = !hideHandle && handle.trim() ? `@${handle.trim()}` : undefined;

  const headlineStats = [
    { label: "Posts", value: data.totalPosts },
    { label: "Streak", value: `${data.longestStreakDays}d` },
    { label: "Peak", value: data.peakDay },
  ];

  const downloadCard = async (kind: "archetype" | "roast" | "throwback") => {
    setDownloading(kind);
    const ref =
      kind === "archetype"
        ? archetypeCardRef.current
        : kind === "roast"
        ? roastCardRef.current
        : throwbackCardRef.current;
    const slug = aspect === "9:16" ? "9x16" : "1x1";
    await exportCardNodeToPng(ref, `export-studio-${kind}-${slug}.png`);
    setDownloading(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mystery Reveal Wrapped"
      className="fixed inset-0 z-50 flex flex-col bg-paper text-ink overflow-y-auto"
    >
      {/* Screen-reader live region */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {showAll ? "Showing all reveal steps at once." : current.announce}
      </div>

      {/* Top Controls Bar */}
      <div className="sticky top-0 z-10 border-b border-ink/10 bg-paper/95 backdrop-blur-sm px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-ink-faint">
              {showAll ? "All Steps" : `${stepIdx + 1} / ${steps.length} · ${current.label}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!showAll && !reducedMotion && stepIdx < steps.length - 1 && (
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                aria-label={autoPlay ? "Pause auto-advance" : "Resume auto-advance"}
                className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/20"
              >
                {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {autoPlay ? "Pause" : "Play"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/20"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {showAll ? "Step-by-step" : "Show all at once"}
            </button>

            {!showAll && stepIdx < steps.length - 1 && (
              <button
                type="button"
                onClick={() => setStepIdx(steps.length - 1)}
                className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/20"
              >
                <FastForward className="h-3.5 w-3.5" />
                Skip
              </button>
            )}

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close reveal"
              className="sketch-btn bg-ink px-3 py-1.5 text-xs text-paper"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>

        {/* Progress bars */}
        {!showAll && (
          <div className="mx-auto max-w-5xl mt-3 flex gap-1" aria-hidden="true">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                onClick={() => setStepIdx(idx)}
                className={`h-1.5 flex-1 rounded-full ${
                  reducedMotion ? "" : "transition-colors"
                } ${idx <= stepIdx ? "bg-ink" : "bg-ink/15"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 flex flex-col">
        {showAll ? (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryTile title="01 · Total Posts" value={String(data.totalPosts)} detail={data.yearLabel} />
              <SummaryTile title="02 · Busiest Month" value={data.busiestMonth} detail={`${data.busiestMonthCount} uploads`} />
              <SummaryTile title="03 · Peak Slot" value={data.peakDay} detail={data.peakHour} />
              <SummaryTile title="04 · Longest Streak" value={`${data.longestStreakDays} days`} detail="Consecutive UTC days" />
              <SummaryTile title="05 · Top Caption Emoji" value={data.topEmoji || "—"} detail="From your own captions" />
              <SummaryTile title="06 · Posting Rhythm" value={data.rhythmLabel} detail="Derived from upload clock" />
            </div>

            <div className="sketch-card-static p-6 space-y-2">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-faint">
                07 · Archetype · {data.archetype.rarityLabel}
              </p>
              <h2 className="text-3xl font-bold tracking-tight">{data.archetype.name}</h2>
              <p className="text-sm text-ink-soft">{data.archetype.description}</p>
              <p className="text-xs font-mono text-ink-soft pt-1">
                How I got this: {data.archetype.howIGotThis} (Rule: {data.archetype.triggerRule})
              </p>
            </div>

            <FinalCardsSection
              data={data}
              activeRoast={activeRoast}
              soften={soften}
              setSoften={setSoften}
              aspect={aspect}
              setAspect={setAspect}
              hideHandle={hideHandle}
              setHideHandle={setHideHandle}
              handle={handle}
              setHandle={setHandle}
              safeHandleLabel={safeHandleLabel}
              includeThrowback={includeThrowback}
              setIncludeThrowback={setIncludeThrowback}
              headlineStats={headlineStats}
              archetypeCardRef={archetypeCardRef}
              roastCardRef={roastCardRef}
              throwbackCardRef={throwbackCardRef}
              downloading={downloading}
              onDownload={downloadCard}
            />
          </div>
        ) : current.id === "final" ? (
          <FinalCardsSection
            data={data}
            activeRoast={activeRoast}
            soften={soften}
            setSoften={setSoften}
            aspect={aspect}
            setAspect={setAspect}
            hideHandle={hideHandle}
            setHideHandle={setHideHandle}
            handle={handle}
            setHandle={setHandle}
            safeHandleLabel={safeHandleLabel}
            includeThrowback={includeThrowback}
            setIncludeThrowback={setIncludeThrowback}
            headlineStats={headlineStats}
            archetypeCardRef={archetypeCardRef}
            roastCardRef={roastCardRef}
            throwbackCardRef={throwbackCardRef}
            downloading={downloading}
            onDownload={downloadCard}
          />
        ) : (
          <div
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            role="region"
            aria-label={current.label}
            className={`my-auto flex flex-col items-center text-center space-y-6 cursor-pointer py-10 ${
              reducedMotion ? "" : "transition-all duration-300"
            }`}
          >
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-ink-faint">
              {current.label}
            </p>

            {current.id === "total" && (
              <>
                <p className="text-7xl sm:text-8xl font-bold font-mono tracking-tight">
                  {data.totalPosts.toLocaleString()}
                </p>
                <p className="text-lg text-ink-soft max-w-md">
                  uploads published across <strong>{data.yearLabel}</strong>.
                </p>
              </>
            )}

            {current.id === "month" && (
              <>
                <p className="text-6xl sm:text-8xl font-bold tracking-tight">{data.busiestMonth}</p>
                <p className="text-lg text-ink-soft max-w-md">
                  your busiest month with <strong>{data.busiestMonthCount}</strong> uploads.
                </p>
              </>
            )}

            {current.id === "slot" && (
              <>
                <p className="text-5xl sm:text-7xl font-bold tracking-tight">
                  {data.peakDay}
                  <span className="block font-mono text-3xl sm:text-4xl text-ink-soft mt-2">
                    {data.peakHour}
                  </span>
                </p>
                <p className="text-base text-ink-soft">Your signature upload window.</p>
              </>
            )}

            {current.id === "streak" && (
              <>
                <p className="text-7xl sm:text-8xl font-bold font-mono tracking-tight">
                  {data.longestStreakDays}
                  <span className="text-3xl sm:text-4xl font-normal text-ink-soft ml-2">days</span>
                </p>
                <p className="text-base text-ink-soft">Longest consecutive daily posting streak.</p>
              </>
            )}

            {current.id === "emoji" && (
              <>
                <p className="text-7xl sm:text-8xl" aria-hidden="true">
                  {data.topEmoji || "—"}
                </p>
                <p className="text-base text-ink-soft max-w-md">
                  {data.topEmoji
                    ? "Most-used emoji found across your own captions."
                    : "No emojis appeared in your captions — clean punctuation only."}
                </p>
              </>
            )}

            {current.id === "rhythm" && (
              <>
                <p className="text-4xl sm:text-6xl font-bold tracking-tight">{data.rhythmLabel}</p>
                <p className="text-base text-ink-soft">Your posting rhythm label from local UTC timestamps.</p>
              </>
            )}

            {current.id === "archetype" && (
              <div className="max-w-xl space-y-4">
                <div className="flex justify-center">
                  <ArchetypeEmblem id={data.archetype.id} className="w-28 h-28 text-ink" />
                </div>
                <span className="inline-block rounded-full border border-ink/20 bg-paper-muted px-3 py-1 font-mono text-xs">
                  {data.archetype.rarityLabel}
                </span>
                <h2 className="text-5xl sm:text-6xl font-bold tracking-tight">
                  {data.archetype.name}
                </h2>
                <p className="text-base text-ink-soft">{data.archetype.description}</p>
                <div className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/40 p-4 text-left text-xs font-mono text-ink-soft space-y-1">
                  <p className="text-ink font-semibold">How I got this</p>
                  <p>{data.archetype.howIGotThis}</p>
                  <p className="text-ink-faint">Rule triggered: {data.archetype.triggerRule}</p>
                </div>
              </div>
            )}

            {current.id === "roast" && (
              <div className="max-w-xl w-full space-y-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-center">
                  <RoastStampEmblem className="w-16 h-16" />
                </div>
                <div className="flex items-center justify-center gap-3">
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                    {soften ? "Gentle Recap" : "Your Roast Card"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSoften((v) => !v)}
                    className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {soften ? "Roast me" : "Soften it"}
                  </button>
                </div>
                <ul className="space-y-3 text-left">
                  {activeRoast.lines.map((line) => (
                    <li
                      key={line}
                      className="rounded-2xl border border-dashed border-ink/25 bg-paper-muted/40 px-5 py-4 text-base text-ink"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {current.id === "throwback" && earliestPost && (
              <div className="max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                <ThrowbackCardView
                  aspect="1:1"
                  mediaType={earliestPost.type}
                  dateLabel={earliestPost.takenAt?.slice(0, 10) ?? "Unknown date"}
                  elapsedLabel={formatElapsedTime(earliestPost.takenAt)}
                  caption={earliestPost.caption}
                  hideCaption={false}
                  handleLabel={safeHandleLabel}
                  imageUrl={data.throwbackImageUrl ?? null}
                />
              </div>
            )}

            <p className="text-xs font-mono text-ink-faint pt-4">
              Tap anywhere or press → to continue
            </p>
          </div>
        )}
      </div>

      {/* Bottom Step Navigation */}
      {!showAll && (
        <div className="border-t border-ink/10 bg-paper px-4 py-3 sm:px-8">
          <div className="mx-auto max-w-5xl flex items-center justify-between">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/20 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
            <span className="hidden sm:inline font-mono text-[11px] text-ink-faint">
              Keyboard: ← / → navigate · Space pause · Esc close
            </span>
            <button
              type="button"
              disabled={stepIdx >= steps.length - 1}
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="sketch-btn bg-ink px-4 py-2 text-xs text-paper disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryTile({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="sketch-card-static p-5 space-y-1">
      <p className="font-mono text-[11px] uppercase text-ink-faint">{title}</p>
      <p className="text-3xl font-bold font-mono tracking-tight">{value}</p>
      <p className="text-xs text-ink-soft">{detail}</p>
    </div>
  );
}

function FinalCardsSection({
  data,
  activeRoast,
  soften,
  setSoften,
  aspect,
  setAspect,
  hideHandle,
  setHideHandle,
  handle,
  setHandle,
  safeHandleLabel,
  includeThrowback,
  setIncludeThrowback,
  headlineStats,
  archetypeCardRef,
  roastCardRef,
  throwbackCardRef,
  downloading,
  onDownload,
}: {
  data: RevealData;
  activeRoast: RoastSelectionResult;
  soften: boolean;
  setSoften: (fn: (v: boolean) => boolean) => void;
  aspect: CardAspect;
  setAspect: (a: CardAspect) => void;
  hideHandle: boolean;
  setHideHandle: (fn: (v: boolean) => boolean) => void;
  handle: string;
  setHandle: (v: string) => void;
  safeHandleLabel: string | undefined;
  includeThrowback: boolean;
  setIncludeThrowback: (fn: (v: boolean) => boolean) => void;
  headlineStats: Array<{ label: string; value: string | number }>;
  archetypeCardRef: React.RefObject<HTMLDivElement>;
  roastCardRef: React.RefObject<HTMLDivElement>;
  throwbackCardRef: React.RefObject<HTMLDivElement>;
  downloading: "archetype" | "roast" | "throwback" | null;
  onDownload: (kind: "archetype" | "roast" | "throwback") => void;
}) {
  const earliestPost = data.throwback?.earliestPost ?? null;

  return (
    <div className="space-y-6">
      <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-ink-faint mr-1">Size</span>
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
            onClick={() => setSoften((v) => !v)}
            className="sketch-btn bg-paper px-3 py-1 text-xs border-ink/25"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {soften ? "Softened ON" : "Soften it"}
          </button>

          {earliestPost && (
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft ml-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeThrowback}
                onChange={() => setIncludeThrowback((v) => !v)}
                className="accent-ink"
              />
              Include First Post
            </label>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value.replace(/^@/, ""))}
            disabled={hideHandle}
            placeholder="yourhandle"
            aria-label="Your own username (optional)"
            className="sketch-input px-3 py-1 text-xs w-36 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => setHideHandle((v) => !v)}
            className="sketch-btn bg-paper px-3 py-1 text-xs border-ink/25"
          >
            {hideHandle ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hideHandle ? "Hidden" : "Shown"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 items-start justify-items-center">
        <div className="space-y-3 w-full flex flex-col items-center">
          <div ref={archetypeCardRef} className="w-full flex justify-center">
            <ArchetypeCardView
              aspect={aspect}
              yearLabel={data.yearLabel}
              archetype={data.archetype}
              headlineStats={headlineStats}
              roastLine={activeRoast.lines[0]}
              handleLabel={safeHandleLabel}
            />
          </div>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => onDownload("archetype")}
            className="sketch-btn bg-ink px-4 py-2 text-xs text-paper"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "archetype" ? "Saving..." : `Download Archetype (${aspect})`}
          </button>
        </div>

        <div className="space-y-3 w-full flex flex-col items-center">
          <div ref={roastCardRef} className="w-full flex justify-center">
            <RoastCardView
              aspect={aspect}
              yearLabel={data.yearLabel}
              archetypeName={data.archetype.name}
              lines={activeRoast.lines}
              softened={soften}
              handleLabel={safeHandleLabel}
            />
          </div>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => onDownload("roast")}
            className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "roast" ? "Saving..." : `Download Roast (${aspect})`}
          </button>
        </div>

        {includeThrowback && earliestPost && (
          <div className="space-y-3 w-full flex flex-col items-center">
            <div ref={throwbackCardRef} className="w-full flex justify-center">
              <ThrowbackCardView
                aspect={aspect}
                mediaType={earliestPost.type}
                dateLabel={earliestPost.takenAt?.slice(0, 10) ?? "Unknown date"}
                elapsedLabel={formatElapsedTime(earliestPost.takenAt)}
                caption={earliestPost.caption}
                hideCaption={false}
                handleLabel={safeHandleLabel}
                imageUrl={data.throwbackImageUrl ?? null}
              />
            </div>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => onDownload("throwback")}
              className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading === "throwback" ? "Saving..." : `Download Throwback (${aspect})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
