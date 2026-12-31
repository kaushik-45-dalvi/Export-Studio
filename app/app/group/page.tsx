"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import {
  exportCardNodeToPng,
  GroupCardView,
  type CardAspect,
} from "@/components/studio-cards";
import { db, type ImportRecord, type StoredMediaRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import { computeRelationships } from "@/lib/compare/followers";
import { computeCaptionInsights } from "@/lib/analytics/insights";
import { buildArchetypeStatsInput, evaluateArchetype } from "@/lib/archetypes";
import {
  AVATAR_EMOJIS,
  computeGroupInsights,
  generateRoomCode,
  GroupMemberStatsSchema,
  isValidRoomCode,
  MAX_GROUP_SIZE,
  type GroupMemberStats,
} from "@/lib/group/schema";
import {
  GroupPeerManager,
  isSignalingConfigured,
  makePeerId,
  type PeerSnapshot,
  type RoomMeta,
} from "@/lib/group/webrtc";
import type { ActivityCounts } from "@/lib/parsers";
import type { ParsedAccount } from "@/lib/parsers/followers";

type LobbyMode = "choose" | "consent" | "room";

export default function GroupWrappedPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState("");
  const [media, setMedia] = useState<StoredMediaRecord[]>([]);
  const [followers, setFollowers] = useState<ParsedAccount[]>([]);
  const [following, setFollowing] = useState<ParsedAccount[]>([]);
  const [activity, setActivity] = useState<ActivityCounts | null>(null);

  const [mode, setMode] = useState<LobbyMode>("choose");
  const [isHost, setIsHost] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarEmoji, setAvatarEmoji] = useState<string>(AVATAR_EMOJIS[0]);

  const [peers, setPeers] = useState<PeerSnapshot[]>([]);
  const [meta, setMeta] = useState<RoomMeta | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [aspect, setAspect] = useState<CardAspect>("9:16");
  const [downloading, setDownloading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const managerRef = useRef<GroupPeerManager | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const peerIdRef = useRef<string>("");

  // Read ?room=CODE from query string without useSearchParams (static export friendly)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("room")?.trim().toUpperCase() ?? "";
    if (code && isValidRoomCode(code)) {
      setJoinInput(code);
    }
  }, []);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
  }, [imports, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      db.media.where("importId").equals(selectedId).toArray(),
      db.followers.where("importId").equals(selectedId).toArray(),
      db.following.where("importId").equals(selectedId).toArray(),
      db.stats_cache.where("importId").equals(selectedId).toArray(),
    ]).then(([mediaRows, f1, f2, statsRows]) => {
      setMedia(mediaRows);
      setFollowers(f1.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt })));
      setFollowing(f2.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt })));
      const act = statsRows.find((r) => r.key === "activity");
      setActivity((act?.value as ActivityCounts) ?? null);
    });
  }, [selectedId]);

  // Countdown clock when inside a room
  useEffect(() => {
    if (mode !== "room") return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [mode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      managerRef.current?.leave(true).catch(() => undefined);
    };
  }, []);

  const rel = useMemo(() => computeRelationships(followers, following), [followers, following]);
  const captions = useMemo(() => computeCaptionInsights(media), [media]);
  const archetypeStatsInput = useMemo(
    () =>
      buildArchetypeStatsInput({
        media,
        activity,
        followers: followers.length,
        following: following.length,
        mutuals: rel.mutuals.length,
        avgCaptionLength: captions.avgLength,
      }),
    [media, activity, followers.length, following.length, rel.mutuals.length, captions.avgLength]
  );
  const myArchetype = useMemo(
    () => evaluateArchetype(archetypeStatsInput),
    [archetypeStatsInput]
  );

  // Strictly validated local preview of exact data allowed over WebRTC
  const previewStats: GroupMemberStats | null = useMemo(() => {
    const candidate = {
      displayName: displayName.trim() || "Friend",
      emoji: avatarEmoji,
      totalPosts: archetypeStatsInput.totalPosts,
      postsByMonth: archetypeStatsInput.postsByMonth,
      postsByWeekday: archetypeStatsInput.postsByWeekday,
      postsByHour: archetypeStatsInput.postsByHour,
      longestStreakDays: archetypeStatsInput.longestStreakDays,
      topEmoji: archetypeStatsInput.topEmoji,
      archetypeId: myArchetype.id,
    };
    const res = GroupMemberStatsSchema.safeParse(candidate);
    return res.success ? res.data : null;
  }, [displayName, avatarEmoji, archetypeStatsInput, myArchetype.id]);

  const sharedMembers = useMemo(
    () => peers.map((p) => p.stats).filter((s): s is GroupMemberStats => s !== null),
    [peers]
  );
  const groupInsights = useMemo(() => computeGroupInsights(sharedMembers), [sharedMembers]);

  const handleStartGroup = () => {
    setError(null);
    const code = generateRoomCode();
    setRoomCode(code);
    setIsHost(true);
    setMode("consent");
  };

  const handlePrepareJoin = () => {
    setError(null);
    const normalized = joinInput.trim().toUpperCase();
    if (!isValidRoomCode(normalized)) {
      setError("Enter a valid 10–16 character alphanumeric room code.");
      return;
    }
    setRoomCode(normalized);
    setIsHost(false);
    setMode("consent");
  };

  const connectToRoom = async () => {
    setError(null);
    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length > 20 || /[\x00-\x1f\x7f<>]/.test(cleanName)) {
      setError("Choose a display name between 1 and 20 safe characters (unrelated to your Instagram handle).");
      return;
    }
    if (!previewStats) {
      setError("Your aggregate stats could not be validated for sharing.");
      return;
    }
    const checked = GroupMemberStatsSchema.safeParse({ ...previewStats, displayName: cleanName });
    if (!checked.success) {
      setError("Invalid fields detected. Please check your display name and emoji.");
      return;
    }

    if (!peerIdRef.current) peerIdRef.current = makePeerId();
    await managerRef.current?.leave(false).catch(() => undefined);

    const mgr = new GroupPeerManager({
      roomCode,
      peerId: peerIdRef.current,
      isHost,
      myStats: checked.data,
      callbacks: {
        onPeersChange: setPeers,
        onLockedChange: setLocked,
        onMetaChange: setMeta,
        onError: (msg) => setError(msg),
      },
    });
    managerRef.current = mgr;

    try {
      await mgr.start();
      setMode("room");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to group room.");
      await mgr.leave(false).catch(() => undefined);
      managerRef.current = null;
    }
  };

  const handleLeave = async () => {
    await managerRef.current?.leave(true).catch(() => undefined);
    managerRef.current = null;
    peerIdRef.current = "";
    setPeers([]);
    setMeta(null);
    setLocked(false);
    setMode("choose");
  };

  const handleToggleLock = async () => {
    if (!isHost || !managerRef.current) return;
    await managerRef.current.setLocked(!locked).catch(() => {
      setError("Could not update room lock status.");
    });
  };

  const joinLink =
    typeof window !== "undefined" && roomCode
      ? `${window.location.origin}/app/group/?room=${roomCode}`
      : "";

  const handleCopyLink = async () => {
    if (!joinLink) return;
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadGroupCard = async () => {
    setDownloading(true);
    await exportCardNodeToPng(
      cardRef.current,
      `export-studio-group-${aspect === "9:16" ? "9x16" : "1x1"}.png`
    );
    setDownloading(false);
  };

  const remainingMs = meta ? Math.max(0, meta.expiresAt - nowMs) : 0;
  const remainingMin = Math.floor(remainingMs / 60_000);
  const remainingSec = Math.floor((remainingMs % 60_000) / 1000);

  if (imports.length === 0) {
    return (
      <AppShell
        title="Group Wrapped"
        subtitle="Compare aggregate stats with 2–6 friends over encrypted peer-to-peer WebRTC. Zero exports uploaded."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Users className="mx-auto h-10 w-10 text-ink-soft" />
          <h2 className="text-2xl font-bold">Load your export first</h2>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
            Each friend loads their own Instagram JSON ZIP in their own browser. Only aggregate numbers ever travel over WebRTC.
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
      title="Group Wrapped"
      subtitle="Peer-to-peer WebRTC rooms (2–6 friends). Signaling carries SDP/ICE only — stats never touch a server."
    >
      <div className="space-y-6">
        {!isSignalingConfigured() && (
          <div className="rounded-2xl border border-dashed border-ink/25 bg-paper-muted/50 p-4 text-xs text-ink-soft">
            <strong className="text-ink">Setup note:</strong> Set{" "}
            <code className="font-mono text-ink">NEXT_PUBLIC_FIREBASE_DATABASE_URL</code> to your Firebase Realtime Database URL to enable live cross-device rooms. All group calculations, strict Zod validation, consent previews, and group cards work right now.
          </div>
        )}

        {error && (
          <div role="alert" className="sketch-card-static border-ink p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-ink">{error}</span>
            {mode === "room" && (
              <button
                type="button"
                onClick={connectToRoom}
                className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Snapshot Picker (before entering room) */}
        {mode !== "room" && (
          <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label htmlFor="group-import" className="text-xs font-mono uppercase text-ink-soft">
                Your Snapshot
              </label>
              <select
                id="group-import"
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
              <ShieldCheck className="h-3.5 w-3.5" />
              DTLS WebRTC · No IG handles shared
            </span>
          </div>
        )}

        {/* STEP 1: LOBBY (Start or Join) */}
        {mode === "choose" && (
          <div className="grid gap-6 md:grid-cols-2">
            <section className="sketch-card-static p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
                  Host a Room
                </span>
                <h2 className="text-2xl font-bold tracking-tight">Start a group</h2>
                <p className="text-sm text-ink-soft leading-relaxed">
                  Creates a random 12-character room code that expires in 30 minutes and accepts up to {MAX_GROUP_SIZE} friends. You can lock the room at any time.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartGroup}
                className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper self-start"
              >
                <Users className="h-4 w-4" />
                Start a group
              </button>
            </section>

            <section className="sketch-card-static p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
                  Have a Code?
                </span>
                <h2 className="text-2xl font-bold tracking-tight">Join a group</h2>
                <label htmlFor="join-room-code" className="sr-only">
                  Room code
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="Enter 12-char room code"
                  maxLength={16}
                  className="sketch-input w-full px-4 py-2.5 text-sm font-mono uppercase tracking-wider"
                />
              </div>
              <button
                type="button"
                onClick={handlePrepareJoin}
                className="sketch-btn bg-paper px-5 py-2.5 text-sm border-ink/25 self-start"
              >
                Preview &amp; Join
              </button>
            </section>
          </div>
        )}

        {/* STEP 2: EXPLICIT CONSENT & PREVIEW */}
        {mode === "consent" && previewStats && (
          <section className="sketch-card-static p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-faint">
                  Consent Preview · Room {roomCode}
                </span>
                <h2 className="mt-1 text-2xl font-bold tracking-tight">
                  Choose a nickname &amp; review what is shared
                </h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Do NOT enter your Instagram handle. Only these exact aggregate numbers travel over encrypted WebRTC to peers in this room.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode("choose")}
                className="text-xs font-mono text-ink-soft underline underline-offset-4 hover:text-ink"
              >
                Cancel
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-3">
                <label htmlFor="group-display-name" className="text-xs font-mono uppercase text-ink-soft block">
                  Display name (max 20 chars, unrelated to IG)
                </label>
                <input
                  id="group-display-name"
                  type="text"
                  value={displayName}
                  maxLength={20}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Night Owl Sam"
                  className="sketch-input w-full px-4 py-2 text-sm"
                />

                <div className="space-y-2 pt-1">
                  <span className="text-xs font-mono uppercase text-ink-soft block">
                    Emoji Avatar
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setAvatarEmoji(em)}
                        aria-label={`Choose ${em} avatar`}
                        className={`h-9 w-9 rounded-full border text-base flex items-center justify-center ${
                          avatarEmoji === em
                            ? "border-ink bg-ink/10 scale-110"
                            : "border-ink/20 hover:border-ink/50"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-ink/25 bg-paper-muted/40 p-4 space-y-2 text-xs font-mono">
                <p className="font-semibold text-ink">Exact payload sent via WebRTC (strict Zod):</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-ink-soft">
                  <dt>displayName</dt><dd className="text-ink truncate">{displayName.trim() || "(required)"}</dd>
                  <dt>emoji</dt><dd className="text-ink">{avatarEmoji}</dd>
                  <dt>totalPosts</dt><dd className="text-ink">{previewStats.totalPosts}</dd>
                  <dt>longestStreakDays</dt><dd className="text-ink">{previewStats.longestStreakDays}</dd>
                  <dt>topEmoji</dt><dd className="text-ink">{previewStats.topEmoji || '""'}</dd>
                  <dt>archetypeId</dt><dd className="text-ink">{previewStats.archetypeId}</dd>
                  <dt>postsByMonth</dt><dd className="text-ink">[12 counts]</dd>
                  <dt>postsByWeekday</dt><dd className="text-ink">[7 counts]</dd>
                  <dt>postsByHour</dt><dd className="text-ink">[24 counts]</dd>
                </dl>
                <p className="text-[11px] text-ink-faint pt-1">
                  Zero usernames, zero captions, zero photos, zero message text.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={connectToRoom}
                className="sketch-btn bg-ink px-6 py-2.5 text-sm text-paper"
              >
                <ShieldCheck className="h-4 w-4" />
                Share these stats
              </button>
              <button
                type="button"
                onClick={() => setMode("choose")}
                className="sketch-btn bg-paper px-4 py-2.5 text-sm border-ink/20"
              >
                Back
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: LIVE P2P ROOM & GROUP RESULTS */}
        {mode === "room" && (
          <div className="space-y-6">
            {/* Room header bar */}
            <div className="sketch-card-static p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs uppercase text-ink-faint">Room Code</span>
                  <span className="rounded-lg border border-ink/25 bg-paper-muted px-2.5 py-0.5 font-mono text-base font-bold tracking-wider">
                    {roomCode}
                  </span>
                  {locked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ink text-paper px-2.5 py-0.5 text-[10px] font-mono">
                      <Lock className="h-3 w-3" />
                      Locked
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-ink-faint">
                  {peers.length} / {MAX_GROUP_SIZE} connected · Expires in {remainingMin}:
                  {String(remainingSec).padStart(2, "0")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="sketch-btn bg-paper px-3.5 py-2 text-xs border-ink/25"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLink ? "Copied Join Link" : "Copy Join Link"}
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={handleToggleLock}
                    className="sketch-btn bg-paper px-3.5 py-2 text-xs border-ink/25"
                  >
                    {locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {locked ? "Unlock Room" : "Lock Room"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLeave}
                  className="sketch-btn bg-ink px-3.5 py-2 text-xs text-paper"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave &amp; Clear
                </button>
              </div>
            </div>

            {/* Participants list with connection state */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {peers.map((peer) => (
                <div key={peer.peerId} className="sketch-card-static p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl" aria-hidden="true">
                      {peer.stats?.emoji ?? "⏳"}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {peer.stats?.displayName ?? "Connecting peer..."}
                        {peer.isSelf ? " (you)" : ""}
                      </p>
                      <p className="text-[11px] font-mono text-ink-faint">
                        {peer.stats ? `${peer.stats.totalPosts} posts` : "Waiting for stats"}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-ink/15 px-2 py-0.5 text-[10px] font-mono text-ink-soft shrink-0">
                    {peer.state === "connected" ? (
                      <Wifi className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <WifiOff className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                    )}
                    {peer.state}
                  </span>
                </div>
              ))}
            </div>

            {/* Combined Group Insights & Exportable Card */}
            <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start">
              <div className="space-y-5">
                <div className="sketch-card-static p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-2xl font-bold tracking-tight">Group Insights</h2>
                    <div className="flex flex-wrap gap-1.5">
                      {groupInsights.chemistryLabels.map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-full border border-ink/20 bg-paper-muted px-3 py-0.5 text-[11px] font-mono font-semibold"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <StatBox label="Total Posts" value={String(groupInsights.totalGroupPosts)} />
                    <StatBox label="Most Active Day" value={groupInsights.mostActiveDay.day} />
                    <StatBox
                      label="Top Poster"
                      value={groupInsights.mostPosts ? `${groupInsights.mostPosts.emoji} ${groupInsights.mostPosts.displayName}` : "—"}
                    />
                    <StatBox
                      label="Longest Streak"
                      value={groupInsights.longestStreak ? `${groupInsights.longestStreak.days}d` : "—"}
                    />
                  </div>

                  {/* Archetype mix */}
                  <div className="space-y-2 pt-2 border-t border-dashed border-ink/15">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-ink-faint">
                      Archetype Mix
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {groupInsights.archetypeMix.map((a) => (
                        <span
                          key={a.archetypeId}
                          className="rounded-full border border-ink/15 bg-paper px-3 py-1 text-xs font-mono"
                        >
                          {a.name} ×{a.count}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Playful Awards */}
                  <div className="space-y-2 pt-2 border-t border-dashed border-ink/15">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-ink-faint">
                      Group Awards
                    </h3>
                    <ul className="space-y-2">
                      {groupInsights.awards.map((aw) => (
                        <li
                          key={aw.award}
                          className="rounded-xl border border-dashed border-ink/20 bg-paper-muted/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-ink-soft">{aw.award}</span>
                          <span className="font-semibold text-ink">
                            {aw.emoji} {aw.winner}{" "}
                            <span className="font-mono font-normal text-ink-faint">
                              ({aw.detail})
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Group Card Export */}
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-2">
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
                </div>
                <div ref={cardRef} className="w-full flex justify-center">
                  <GroupCardView
                    aspect={aspect}
                    roomCode={roomCode}
                    insights={groupInsights}
                    members={sharedMembers}
                  />
                </div>
                <button
                  type="button"
                  disabled={downloading || sharedMembers.length === 0}
                  onClick={handleDownloadGroupCard}
                  className="sketch-btn bg-ink px-5 py-2.5 text-xs text-paper"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? "Rendering PNG..." : `Download Group Card (${aspect})`}
                </button>
              </div>
            </div>
          </div>
        )}

        <DisclaimerBanner text="Group Wrapped shares only the 9 aggregate fields shown on the consent screen over encrypted WebRTC data channels. Leaving clears your stats from every peer's memory." />
      </div>
    </AppShell>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-ink/15 bg-paper-muted/40 p-3">
      <span className="block text-[10px] font-mono uppercase text-ink-faint">{label}</span>
      <span className="mt-1 block text-sm font-bold truncate">{value}</span>
    </div>
  );
}
