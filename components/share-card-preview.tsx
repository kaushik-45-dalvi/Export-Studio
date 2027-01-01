"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { ChevronLeft, ChevronRight, Download, Eye, EyeOff } from "lucide-react";
import { SketchStudioLogo } from "./sketch-svg";

export type CardTemplate = "snapshot" | "year" | "pattern" | "story";

const STORY_SLIDES = [
  { id: "circle", kicker: "01 / 05", title: "Your Circle" },
  { id: "output", kicker: "02 / 05", title: "Total Output" },
  { id: "rhythm", kicker: "03 / 05", title: "Peak Rhythm" },
  { id: "likes", kicker: "04 / 05", title: "Activity Pulse" },
  { id: "recap", kicker: "05 / 05", title: "Full Recap" },
] as const;

export function ShareCardPreview({
  label,
  followers,
  following,
  posts,
  reels,
  stories,
  likesGiven,
  peakDay,
}: {
  label: string;
  followers: number;
  following: number;
  posts: number;
  reels: number;
  stories: number;
  likesGiven: number;
  peakDay: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [template, setTemplate] = useState<CardTemplate>("snapshot");
  const [storyIdx, setStoryIdx] = useState(0);
  const [username, setUsername] = useState("");
  const [hideHandle, setHideHandle] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download =
        template === "story"
          ? `export-studio-story-${storyIdx + 1}.png`
          : `export-studio-${template}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const isStory = template === "story";
  const currentSlide = STORY_SLIDES[storyIdx]!;
  const ratio = following > 0 ? Math.round((followers / following) * 100) / 100 : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_400px] items-start">
      {/* Controls */}
      <div className="sketch-card-static p-6 space-y-5">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Customize your card</h2>
          <p className="text-xs text-ink-soft mt-1">
            Share cards show aggregate stats for your own account only — never third-party usernames, photos, or messages.
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-ink-faint">
            Template
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: "snapshot", label: "Snapshot" },
                { id: "year", label: "Year Summary" },
                { id: "pattern", label: "Pattern" },
                { id: "story", label: "9:16 Wrapped" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTemplate(t.id)}
                className={`rounded-full border px-3 py-2 text-xs font-medium transition-colors ${
                  template === t.id
                    ? "bg-ink text-paper border-ink"
                    : "border-ink/20 bg-paper text-ink-soft hover:border-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {isStory && (
          <div className="flex items-center justify-between rounded-xl border border-ink/15 bg-paper-muted/50 px-3 py-2">
            <button
              type="button"
              aria-label="Previous story slide"
              onClick={() => setStoryIdx((i) => (i - 1 + STORY_SLIDES.length) % STORY_SLIDES.length)}
              className="p-1.5 rounded-full hover:bg-paper"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono">
              Slide {storyIdx + 1} / {STORY_SLIDES.length} · {currentSlide.title}
            </span>
            <button
              type="button"
              aria-label="Next story slide"
              onClick={() => setStoryIdx((i) => (i + 1) % STORY_SLIDES.length)}
              className="p-1.5 rounded-full hover:bg-paper"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="share-handle" className="text-xs font-mono uppercase tracking-wider text-ink-faint block">
            Your own handle (optional)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="share-handle"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/^@/, ""))}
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
          onClick={handleDownload}
          disabled={downloading}
          className="sketch-btn w-full bg-ink py-3 text-sm text-paper"
        >
          <Download className="h-4 w-4" />
          {downloading ? "Rendering PNG..." : isStory ? "Download 9:16 Story PNG" : "Download PNG Card"}
        </button>
      </div>

      {/* Live Card Preview */}
      <div className="flex justify-center">
        <div
          ref={cardRef}
          className={`w-full rounded-[22px] border-[1.5px] border-[#141414] bg-white p-6 text-[#141414] flex flex-col justify-between ${
            isStory ? "max-w-[300px] aspect-[9/16]" : "max-w-[380px]"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SketchStudioLogo className="w-6 h-6" />
              <span className="font-bold text-sm tracking-tight">Export Studio</span>
            </div>
            <span className="rounded-full border border-[#141414]/20 px-2.5 py-0.5 text-[10px] font-mono text-[#6e6e6e]">
              {isStory ? currentSlide.kicker : label}
            </span>
          </div>

          {isStory ? (
            <div className="my-auto py-8 space-y-4">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#6e6e6e]">
                {currentSlide.title}
              </p>
              {currentSlide.id === "circle" && (
                <>
                  <p className="text-6xl font-bold font-mono tracking-tight">
                    {followers.toLocaleString()}
                  </p>
                  <p className="text-sm text-[#6e6e6e]">
                    followers recorded · {ratio}× follower/following ratio
                  </p>
                </>
              )}
              {currentSlide.id === "output" && (
                <>
                  <p className="text-6xl font-bold font-mono tracking-tight">
                    {(posts + reels + stories).toLocaleString()}
                  </p>
                  <p className="text-sm text-[#6e6e6e]">
                    {posts} posts · {reels} reels · {stories} stories archived
                  </p>
                </>
              )}
              {currentSlide.id === "rhythm" && (
                <>
                  <p className="text-6xl font-bold tracking-tight">
                    {peakDay || "—"}
                  </p>
                  <p className="text-sm text-[#6e6e6e]">
                    was my most active posting day in this snapshot
                  </p>
                </>
              )}
              {currentSlide.id === "likes" && (
                <>
                  <p className="text-6xl font-bold font-mono tracking-tight">
                    {likesGiven.toLocaleString()}
                  </p>
                  <p className="text-sm text-[#6e6e6e]">
                    likes given across the export window
                  </p>
                </>
              )}
              {currentSlide.id === "recap" && (
                <div className="grid grid-cols-2 gap-3">
                  <CardStat label="Followers" value={followers.toLocaleString()} />
                  <CardStat label="Following" value={following.toLocaleString()} />
                  <CardStat label="Media" value={(posts + reels + stories).toLocaleString()} />
                  <CardStat label="Peak Day" value={peakDay || "—"} />
                </div>
              )}
              <p className="text-xs font-mono text-[#6e6e6e] pt-2">
                {!hideHandle && username ? `@${username}` : label}
              </p>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <p className="text-[11px] font-mono uppercase tracking-widest text-[#6e6e6e]">
                  {template === "snapshot"
                    ? "Follower Snapshot"
                    : template === "year"
                    ? "Year Summary"
                    : "Posting Pattern"}
                </p>
                <h3 className="mt-1 text-3xl font-bold tracking-tight leading-tight">
                  {!hideHandle && username ? `@${username}` : "My Export Snapshot"}
                </h3>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                {template === "snapshot" && (
                  <>
                    <CardStat label="Followers" value={followers.toLocaleString()} />
                    <CardStat label="Following" value={following.toLocaleString()} />
                    <CardStat label="Total Posts" value={posts.toLocaleString()} />
                    <CardStat label="Stories" value={stories.toLocaleString()} />
                  </>
                )}
                {template === "year" && (
                  <>
                    <CardStat label="Posts Shared" value={posts.toLocaleString()} />
                    <CardStat label="Reels Made" value={reels.toLocaleString()} />
                    <CardStat label="Stories Posted" value={stories.toLocaleString()} />
                    <CardStat label="Likes Given" value={likesGiven.toLocaleString()} />
                  </>
                )}
                {template === "pattern" && (
                  <>
                    <CardStat label="Peak Day" value={peakDay || "—"} />
                    <CardStat label="Media Items" value={(posts + reels + stories).toLocaleString()} />
                    <CardStat label="Posts" value={posts.toLocaleString()} />
                    <CardStat label="Reels" value={reels.toLocaleString()} />
                  </>
                )}
              </div>
            </>
          )}

          <div className="mt-6 space-y-0.5 border-t border-dashed border-[#141414]/25 pt-3 font-mono text-[#6e6e6e]">
            <div className="flex items-center justify-between text-[10px]">
              <span>Made with Export Studio</span>
              <span>export-studio.web.app</span>
            </div>
            <p className="text-[8px] leading-tight">
              Not affiliated with Instagram or Meta · 0 bytes uploaded
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CardStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#141414]/20 bg-[#fafafa] p-3">
      <span className="block text-[10px] font-mono uppercase text-[#6e6e6e]">
        {label}
      </span>
      <span className="mt-0.5 block text-2xl font-bold font-mono tracking-tight text-[#141414]">
        {value}
      </span>
    </div>
  );
}
