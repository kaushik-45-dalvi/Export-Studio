"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import Papa from "papaparse";
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Flame,
  Gauge,
  Lock,
  Search,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ArchetypeEmblem } from "@/components/archetype-artwork";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { db, type ImportRecord, type StoredMediaRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import { computeRelationships } from "@/lib/compare/followers";
import {
  computeFriendshipScores,
  computePersonality,
  computeVibeCheck,
} from "@/lib/analytics/studio";
import { computeCaptionInsights } from "@/lib/analytics/insights";
import { buildArchetypeStatsInput, evaluateArchetype } from "@/lib/archetypes";
import { sanitizeCsvCell } from "@/lib/parsers/utils";
import { isSafeInstagramUrl } from "@/lib/zip/reader";
import type { ActivityCounts, InteractionEntry } from "@/lib/parsers";
import type { ParsedAccount } from "@/lib/parsers/followers";

type FriendFilter = "all" | "inner" | "mutuals" | "dm";

export default function DiscoverPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [followers, setFollowers] = useState<ParsedAccount[]>([]);
  const [following, setFollowing] = useState<ParsedAccount[]>([]);
  const [media, setMedia] = useState<StoredMediaRecord[]>([]);
  const [activity, setActivity] = useState<ActivityCounts | null>(null);
  const [interactions, setInteractions] = useState<InteractionEntry[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FriendFilter>("all");
  const [copiedType, setCopiedType] = useState<"aura" | "roast" | null>(null);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      db.followers.where("importId").equals(selectedId).toArray(),
      db.following.where("importId").equals(selectedId).toArray(),
      db.media.where("importId").equals(selectedId).toArray(),
      db.stats_cache.where("importId").equals(selectedId).toArray(),
    ]).then(([f1, f2, mediaRows, statsRows]) => {
      setFollowers(
        f1.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
      );
      setFollowing(
        f2.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
      );
      setMedia(mediaRows);
      const actRow = statsRows.find((r) => r.key === "activity");
      const intRow = statsRows.find((r) => r.key === "interactions");
      setActivity((actRow?.value as ActivityCounts) ?? null);
      setInteractions(Array.isArray(intRow?.value) ? (intRow.value as InteractionEntry[]) : []);
    });
  }, [selectedId]);

  const rel = useMemo(() => computeRelationships(followers, following), [followers, following]);

  const personality = useMemo(
    () =>
      computePersonality({
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
        media,
        activity,
      }),
    [followers.length, following.length, rel.mutuals.length, media, activity]
  );

  const captions = useMemo(() => computeCaptionInsights(media), [media]);
  const archetype = useMemo(
    () =>
      evaluateArchetype(
        buildArchetypeStatsInput({
          media,
          activity,
          followers: followers.length,
          following: following.length,
          mutuals: rel.mutuals.length,
          avgCaptionLength: captions.avgLength,
        })
      ),
    [media, activity, followers.length, following.length, rel.mutuals.length, captions.avgLength]
  );

  const friendship = useMemo(
    () => computeFriendshipScores(interactions, followers, following),
    [interactions, followers, following]
  );

  const vibe = useMemo(
    () =>
      computeVibeCheck({
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
        notFollowingBack: rel.notFollowingBack.length,
        media,
        activity,
        personalityTitle: personality.title,
      }),
    [followers.length, following.length, rel.mutuals.length, rel.notFollowingBack.length, media, activity, personality.title]
  );

  const handleCopy = async (text: string, type: "aura" | "roast") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => {
        setCopiedType((curr) => (curr === type ? null : curr));
      }, 2200);
    } catch {
      // Clipboard blocked or unavailable; ignore gracefully.
    }
  };

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase();
    return friendship.items.filter((item) => {
      if (q && !item.displayName.toLowerCase().includes(q)) return false;
      if (filter === "inner" && item.tier !== "Inner Circle") return false;
      if (filter === "mutuals" && !item.isMutual) return false;
      if (filter === "dm" && item.messages === 0) return false;
      return true;
    });
  }, [friendship.items, search, filter]);

  const handleExportCsv = () => {
    const rows = filteredFriends.map((f, i) => ({
      rank: i + 1,
      account: sanitizeCsvCell(f.displayName),
      score: f.score,
      tier: sanitizeCsvCell(f.tier),
      likes_given: f.likes,
      comments_made: f.comments,
      dm_count: f.messages,
      mutual: f.isMutual ? "yes" : "no",
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "export-studio-friendship-scores.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (imports.length === 0) {
    return (
      <AppShell
        title="Discover"
        subtitle="Uncover your Instagram Personality and private Friendship Score rankings."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Compass className="mx-auto h-10 w-10 text-ink-soft" />
          <h2 className="text-2xl font-bold">Import an export to discover insights</h2>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
            Upload your Instagram JSON ZIP (or load a 1-click sample export) to reveal your archetype and most-interacted-with circle.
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
      title="Discover"
      subtitle="Your data-driven Instagram Personality and private Friendship Score — computed 100% in your browser."
    >
      <div className="space-y-8">
        {/* Snapshot selector */}
        <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label htmlFor="discover-import" className="text-xs font-mono uppercase text-ink-soft">
              Snapshot
            </label>
            <select
              id="discover-import"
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
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-faint">
            <Lock className="h-3.5 w-3.5" />
            Private to this device · never on share cards
          </span>
        </div>

        {/* SECTION 1: INSTAGRAM PERSONALITY */}
        <section className="sketch-card-static p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-paper-muted px-3 py-1 text-[11px] font-mono uppercase tracking-[0.16em] text-ink">
                Instagram Personality · {personality.code}
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                {personality.title}
              </h2>
              <p className="text-base font-medium text-ink-soft">{personality.tagline}</p>
              <p className="text-sm text-ink-soft leading-relaxed">{personality.summary}</p>
            </div>

            <Link
              href="/app/wrapped"
              className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper shrink-0 self-start"
            >
              Share in Wrapped
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 4 Trait Meters */}
          <div className="grid gap-4 sm:grid-cols-2 pt-2">
            {personality.traits.map((trait) => (
              <div key={trait.key} className="space-y-2 rounded-xl border border-ink/12 bg-paper-muted/35 p-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className={trait.rightPercent < 50 ? "font-bold text-ink" : "text-ink-faint"}>
                    {trait.leftLabel} ({100 - trait.rightPercent}%)
                  </span>
                  <span className={trait.rightPercent >= 50 ? "font-bold text-ink" : "text-ink-faint"}>
                    {trait.rightLabel} ({trait.rightPercent}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-paper border border-ink/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-ink transition-all duration-500"
                    style={{ width: `${trait.rightPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Transparent reasons */}
          <div className="border-t border-dashed border-ink/15 pt-4 space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">
              Why you matched this archetype
            </p>
            <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-ink-soft list-disc list-inside">
              {personality.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl border border-dashed border-ink/20 bg-paper-muted/35 p-3.5 text-xs flex items-center gap-3.5">
              <ArchetypeEmblem id={archetype.id} className="w-12 h-12 shrink-0 text-ink" />
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    Wrapped Archetype: {archetype.name}
                  </span>
                  <span className="font-mono text-[10px] text-ink-faint">
                    {archetype.rarityLabel}
                  </span>
                </div>
                <p className="text-ink-soft">{archetype.howIGotThis}</p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1.5: AURA SCORE, ROAST MODE & GREEN/RED FLAGS */}
        <section className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Aura Score */}
            <div className="sketch-card-static p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-ink-faint">
                    <Gauge className="h-3.5 w-3.5" />
                    Aura Score
                  </span>
                  <span className="rounded-full border border-ink/20 bg-paper-muted px-3 py-0.5 text-[11px] font-mono font-semibold text-ink">
                    {vibe.auraTier}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-5xl font-bold font-mono tracking-tight text-ink">
                    {vibe.auraScore}
                  </span>
                  <span className="text-sm font-mono text-ink-faint">/ 1000</span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-paper-muted border border-ink/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-ink transition-all duration-500"
                    style={{ width: `${Math.round(vibe.auraScore / 10)}%` }}
                  />
                </div>

                <p className="text-xs text-ink-soft leading-relaxed">
                  Weighted locally from your follower ratio, mutual rate, posting output, and engagement — zero third-party usernames included in the challenge text.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(vibe.challengeText, "aura")}
                className="sketch-btn bg-ink px-4 py-2.5 text-xs text-paper self-start"
              >
                {copiedType === "aura" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedType === "aura" ? "Copied Aura Challenge" : "Copy Aura Challenge"}
              </button>
            </div>

            {/* Roast My Account */}
            <div className="sketch-card-static p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-ink-faint">
                    <Flame className="h-3.5 w-3.5" />
                    Roast My Account
                  </span>
                  <span className="text-[10px] font-mono text-ink-faint">Brutally honest · local</span>
                </div>

                <ul className="space-y-2.5 text-sm text-ink leading-relaxed">
                  {vibe.roasts.map((roast) => (
                    <li
                      key={roast}
                      className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/35 px-3.5 py-2.5"
                    >
                      {roast}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `My Instagram Roast (${vibe.auraScore}/1000 Aura):\n${vibe.roasts.map((r) => `• ${r}`).join("\n")}\nChecked privately on https://export-studio.web.app`,
                    "roast"
                  )
                }
                className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/25 self-start"
              >
                {copiedType === "roast" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedType === "roast" ? "Copied Roast" : "Copy Roast"}
              </button>
            </div>
          </div>

          {/* Green Flags / Red Flags */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sketch-card-static p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold tracking-tight">Green Flags</h3>
              </div>
              <ul className="space-y-2 text-xs text-ink-soft">
                {vibe.greenFlags.map((flag) => (
                  <li key={flag} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400"
                    />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sketch-card-static p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h3 className="text-sm font-bold tracking-tight">Red Flags</h3>
              </div>
              <ul className="space-y-2 text-xs text-ink-soft">
                {vibe.redFlags.map((flag) => (
                  <li key={flag} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600 dark:bg-rose-400"
                    />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 2: FRIENDSHIP SCORE */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-ink" />
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Friendship Score</h2>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-ink-soft">
                {friendship.source === "interactions"
                  ? "Ranked using your likes given, comments made (owner handle only), DM message counts (no message text), and mutual status."
                  : "No likes/comment/DM files were found in this export — showing mutual follow relationships only."}
              </p>
            </div>
            <button
              type="button"
              disabled={filteredFriends.length === 0}
              onClick={handleExportCsv}
              className="sketch-btn bg-paper px-3.5 py-2 text-xs border-ink/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV ({filteredFriends.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search account..."
                aria-label="Search friendship score list"
                className="sketch-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs font-mono">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "inner", label: "Inner Circle" },
                  { id: "mutuals", label: "Mutuals" },
                  { id: "dm", label: "Has DMs" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`rounded-full border px-3 py-1 transition-colors ${
                    filter === t.id
                      ? "bg-ink text-paper border-ink"
                      : "border-ink/15 text-ink-soft hover:border-ink/40"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {filteredFriends.length === 0 ? (
            <div className="sketch-card-static p-10 text-center text-sm text-ink-soft">
              No accounts match your filter in this snapshot.
            </div>
          ) : (
            <div className="sketch-card-static overflow-hidden divide-y divide-dashed divide-ink/15">
              {filteredFriends.map((friend, idx) => (
                <div
                  key={friend.key}
                  className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-paper-muted/40 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="w-7 text-xs font-mono text-ink-faint shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink/20 bg-paper font-mono text-xs font-bold uppercase"
                    >
                      {friend.displayName[0] ?? "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-mono text-sm font-semibold text-ink">
                          {friend.profileUrl ? `@${friend.displayName}` : friend.displayName}
                        </span>
                        <span className="rounded-full border border-ink/15 bg-paper-muted px-2 py-0.5 text-[10px] font-mono text-ink-soft">
                          {friend.tier}
                        </span>
                        {friend.isMutual && (
                          <span className="text-[10px] font-mono text-ink-faint">Mutual</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-mono text-ink-faint">
                        {friend.likes} likes · {friend.comments} comments · {friend.messages} msgs (count only)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:w-56 justify-between sm:justify-end">
                    <div className="flex-1 sm:w-28 space-y-1">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-ink-faint">Score</span>
                        <span className="font-bold text-ink">{friend.score}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-paper-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-ink"
                          style={{ width: `${friend.score}%` }}
                        />
                      </div>
                    </div>

                    {friend.profileUrl && isSafeInstagramUrl(friend.profileUrl) && (
                      <a
                        href={friend.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${friend.displayName} on Instagram`}
                        className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:border-ink shrink-0"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <DisclaimerBanner text="Friendship Score is computed 100% locally on your device. Individual usernames are never uploaded or included on exported share cards." />
      </div>
    </AppShell>
  );
}
