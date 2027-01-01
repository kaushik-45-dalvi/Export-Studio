"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Film,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { EmojiPicker } from "@/components/emoji-picker";
import {
  db,
  type DraftMediaBlob,
  type HashtagCollectionRecord,
  type SavedCaptionRecord,
  type ScheduledPostRecord,
  type ScheduledPostStatus,
  type ScheduledPostType,
} from "@/lib/db/dexie";
import {
  IG_CAPTION_MAX_CHARS,
  MAX_DRAFT_MEDIA_BYTES,
  MAX_DRAFT_MEDIA_ITEMS,
  STARTER_HASHTAG_COLLECTIONS,
} from "@/lib/creator/constants";
import {
  buildMonthCalendarGrid,
  buildPostDownloadBundle,
  buildPostReminderIcs,
  buildWeekCalendarGrid,
  combineCaptionAndHashtags,
  combineDateKeyAndTime,
  isoToDateKey,
  movePostIsoToDateKey,
  toDateKey,
} from "@/lib/creator/planner";
import { detectMediaMimeByMagicBytes } from "@/lib/zip/reader";

const EMPTY_POSTS: ScheduledPostRecord[] = [];
const EMPTY_CAPTIONS: SavedCaptionRecord[] = [];
const EMPTY_COLLECTIONS: HashtagCollectionRecord[] = [];
const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

type PlannerTab = "calendar" | "composer" | "history";
type CalendarView = "month" | "week";

export default function ContentPlannerPage() {
  const posts = useLiveQuery(() => db.scheduled_posts.orderBy("updatedAt").reverse().toArray(), [], EMPTY_POSTS);
  const savedCaptions = useLiveQuery(() => db.saved_captions.orderBy("updatedAt").reverse().toArray(), [], EMPTY_CAPTIONS);
  const customCollections = useLiveQuery(() => db.hashtag_collections.orderBy("updatedAt").reverse().toArray(), [], EMPTY_COLLECTIONS);

  const [tab, setTab] = useState<PlannerTab>("calendar");
  const [calView, setCalView] = useState<CalendarView>("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<"all" | ScheduledPostStatus>("all");
  const [dragPostId, setDragPostId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>("unsupported");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Composer form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [postType, setPostType] = useState<ScheduledPostType>("image");
  const [status, setStatus] = useState<ScheduledPostStatus>("scheduled");
  const [dateKey, setDateKey] = useState(() => toDateKey(new Date(Date.now() + 86_400_000)));
  const [timeVal, setTimeVal] = useState("18:00");
  const [notes, setNotes] = useState("");
  const [mediaItems, setMediaItems] = useState<DraftMediaBlob[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);

  // One-time handoff from Caption Studio -> Planner composer
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("from") !== "captions") return;
    const raw = window.sessionStorage.getItem("export-studio-draft-caption");
    if (!raw) return;
    window.sessionStorage.removeItem("export-studio-draft-caption");
    try {
      const parsed = JSON.parse(raw) as { title?: string; body?: string };
      if (typeof parsed.title === "string") setTitle(parsed.title.slice(0, 80));
      if (typeof parsed.body === "string") setCaption(parsed.body);
      setTab("composer");
    } catch {
      // Ignore malformed draft payload
    }
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 3000);
  };

  // Detect browser Notification API support
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPerm(Notification.permission);
    }
  }, []);

  // Build safe preview object URLs for composer media and revoke on cleanup
  useEffect(() => {
    const urls = mediaItems.map((m) => URL.createObjectURL(m.blob));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [mediaItems]);

  // Check for due local reminders every 30s while tab is open
  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkDue = () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const now = Date.now();
      for (const p of posts) {
        if (p.status !== "scheduled" || p.reminderSent || !p.scheduledAt) continue;
        const dueMs = new Date(p.scheduledAt).getTime();
        if (!Number.isNaN(dueMs) && dueMs <= now) {
          try {
            new Notification(`Time to post manually: ${p.title || p.postType}`, {
              body: "Open Instagram and publish manually. No automated actions are ever performed.",
            });
            db.scheduled_posts.update(p.id, { reminderSent: true }).catch(() => undefined);
          } catch {
            // Ignore browser notification restrictions
          }
        }
      }
    };
    checkDue();
    const id = setInterval(checkDue, 30_000);
    return () => clearInterval(id);
  }, [posts]);

  const calendarCells = useMemo(
    () =>
      calView === "month"
        ? buildMonthCalendarGrid(cursorDate.getFullYear(), cursorDate.getMonth())
        : buildWeekCalendarGrid(cursorDate),
    [calView, cursorDate]
  );

  const visiblePosts = useMemo(
    () =>
      statusFilter === "all"
        ? posts
        : posts.filter((p) => p.status === statusFilter),
    [posts, statusFilter]
  );

  const postsByDate = useMemo(() => {
    const map = new Map<string, ScheduledPostRecord[]>();
    for (const p of visiblePosts) {
      const k = isoToDateKey(p.scheduledAt);
      if (!k) continue;
      const list = map.get(k) ?? [];
      list.push(p);
      map.set(k, list);
    }
    return map;
  }, [visiblePosts]);

  const dueOrUpcoming = useMemo(() => {
    const now = Date.now();
    return posts
      .filter((p) => p.status === "scheduled" && p.scheduledAt)
      .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""))
      .map((p) => ({
        post: p,
        isDue: new Date(p.scheduledAt!).getTime() <= now,
      }));
  }, [posts]);

  const historyPosts = useMemo(
    () =>
      posts
        .filter((p) => p.status === "published")
        .sort((a, b) => (b.publishedAt ?? b.updatedAt).localeCompare(a.publishedAt ?? a.updatedAt)),
    [posts]
  );

  const resetComposer = () => {
    setEditingId(null);
    setTitle("");
    setCaption("");
    setHashtags("");
    setPostType("image");
    setStatus("scheduled");
    setDateKey(toDateKey(new Date(Date.now() + 86_400_000)));
    setTimeVal("18:00");
    setNotes("");
    setMediaItems([]);
  };

  const openEdit = (post: ScheduledPostRecord) => {
    setEditingId(post.id);
    setTitle(post.title);
    setCaption(post.caption);
    setHashtags(post.hashtags);
    setPostType(post.postType);
    setStatus(post.status);
    if (post.scheduledAt) {
      const d = new Date(post.scheduledAt);
      if (!Number.isNaN(d.getTime())) {
        setDateKey(toDateKey(d));
        setTimeVal(
          `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
        );
      }
    }
    setNotes(post.notes);
    setMediaItems(post.mediaItems);
    setTab("composer");
  };

  const handleUploadMedia = async (fileList: FileList | null) => {
    if (!fileList) return;
    const accepted: DraftMediaBlob[] = [];
    for (const file of Array.from(fileList)) {
      if (mediaItems.length + accepted.length >= MAX_DRAFT_MEDIA_ITEMS) break;
      const isAllowed =
        (file.type.startsWith("image/") && file.type !== "image/svg+xml") ||
        file.type.startsWith("video/");
      if (!isAllowed) {
        flash("Skipped unsupported file (use JPEG, PNG, WebP, GIF, or MP4/MOV video).");
        continue;
      }
      if (file.size > MAX_DRAFT_MEDIA_BYTES) {
        flash(`"${file.name}" exceeds 100 MB IndexedDB limit.`);
        continue;
      }
      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      const detectedMime = detectMediaMimeByMagicBytes(header);
      const isWebm =
        header.length >= 4 &&
        header[0] === 0x1a &&
        header[1] === 0x45 &&
        header[2] === 0xdf &&
        header[3] === 0xa3;
      if (!detectedMime && !isWebm) {
        flash(`Rejected "${file.name}" — file bytes do not match a supported image or video.`);
        continue;
      }
      accepted.push({
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: detectedMime ?? "video/webm",
        sizeBytes: file.size,
        blob: file,
      });
    }
    if (accepted.length > 0) {
      setMediaItems((prev) => [...prev, ...accepted]);
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const existing = editingId ? posts.find((p) => p.id === editingId) : undefined;
    const scheduledIso = dateKey ? combineDateKeyAndTime(dateKey, timeVal) : null;
    const record: ScheduledPostRecord = {
      id: editingId ?? `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim().slice(0, 80) || `${postType.toUpperCase()} Plan`,
      caption: caption.slice(0, IG_CAPTION_MAX_CHARS + 500),
      hashtags: hashtags.trim().slice(0, 600),
      postType,
      status,
      scheduledAt: scheduledIso,
      publishedAt: status === "published" ? existing?.publishedAt ?? now : null,
      mediaItems,
      notes: notes.trim().slice(0, 400),
      reminderSent: existing ? existing.scheduledAt === scheduledIso && existing.reminderSent : false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.scheduled_posts.put(record);
    flash(editingId ? "Updated post plan locally." : "Saved post plan in IndexedDB.");
    resetComposer();
    setTab("calendar");
  };

  const handleDuplicatePost = async (post: ScheduledPostRecord) => {
    const now = new Date().toISOString();
    const clone: ScheduledPostRecord = {
      ...post,
      id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: `${post.title} (Copy)`.slice(0, 80),
      status: "draft",
      publishedAt: null,
      reminderSent: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.scheduled_posts.put(clone);
    openEdit(clone);
    flash("Duplicated post as a new draft.");
  };

  const insertPlannerEmoji = (glyph: string) => {
    const el = captionRef.current;
    if (!el) {
      setCaption((prev) => `${prev}${glyph}`);
      return;
    }
    const start = el.selectionStart ?? caption.length;
    const end = el.selectionEnd ?? caption.length;
    setCaption(`${caption.slice(0, start)}${glyph}${caption.slice(end)}`);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + glyph.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleMoveToDate = async (postId: string, newDateKey: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const nextIso = movePostIsoToDateKey(target.scheduledAt, newDateKey);
    await db.scheduled_posts.update(postId, {
      scheduledAt: nextIso,
      reminderSent: false,
      updatedAt: new Date().toISOString(),
    });
    flash(`Moved "${target.title}" to ${newDateKey}.`);
  };

  const handleMarkStatus = async (post: ScheduledPostRecord, next: ScheduledPostStatus) => {
    await db.scheduled_posts.update(post.id, {
      status: next,
      publishedAt: next === "published" ? new Date().toISOString() : post.publishedAt,
      updatedAt: new Date().toISOString(),
    });
    flash(`Marked "${post.title}" as ${next}.`);
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm("Delete this prepared post and its local media?")) return;
    await db.scheduled_posts.delete(id);
    if (editingId === id) resetComposer();
    flash("Deleted post plan from IndexedDB.");
  };

  const handleDownloadBundle = async (post: ScheduledPostRecord) => {
    const blob = await buildPostDownloadBundle(post);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `export-studio-post-${post.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "bundle"}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Downloaded media + caption.txt ZIP bundle.");
  };

  const handleDownloadIcs = (post: ScheduledPostRecord) => {
    const ics = buildPostReminderIcs(post);
    if (!ics) {
      flash("Pick a publish date first to export a calendar reminder.");
      return;
    }
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ig-reminder-${isoToDateKey(post.scheduledAt) ?? "post"}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Downloaded .ics calendar reminder.");
  };

  const handleCopyCaption = async (post: ScheduledPostRecord) => {
    const text = combineCaptionAndHashtags(post.caption, post.hashtags);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(post.id);
      setTimeout(() => setCopiedId((c) => (c === post.id ? null : c)), 1800);
    } catch {
      flash("Clipboard blocked by browser.");
    }
  };

  const requestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      flash("This browser does not support local notifications — use .ics calendar export instead.");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      flash("Local reminders enabled while Export Studio is open.");
    }
  };

  const stepCalendar = (dir: -1 | 1) => {
    setCursorDate((prev) =>
      calView === "month"
        ? new Date(prev.getFullYear(), prev.getMonth() + dir, 1)
        : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + dir * 7)
    );
  };

  const fullPreviewCaption = combineCaptionAndHashtags(caption, hashtags);

  return (
    <AppShell
      title="Content Planner"
      subtitle="Prepare posts, drag-and-drop on your calendar, export reminders, and publish manually on Instagram. Zero auto-posting."
    >
      <div className="space-y-6">
        <DisclaimerBanner text="Manual workflow only: Prepare Post → Select Date → Save Schedule → Receive Reminder → Open Instagram → Publish Manually. Export Studio never logs in or automates posting." />

        {notice && (
          <div role="status" className="rounded-xl border border-ink/25 bg-paper-muted/55 px-4 py-2.5 text-xs font-mono text-ink">
            {notice}
          </div>
        )}

        {/* Top Planner Tabs & Reminder Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "calendar", label: `Calendar (${posts.length})` },
                { id: "composer", label: editingId ? "Edit Post" : "Prepare Post" },
                { id: "history", label: `History (${historyPosts.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`sketch-btn px-4 py-2 text-xs ${
                  tab === t.id ? "bg-ink text-paper border-ink" : "bg-paper border-ink/20"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={requestNotifications}
              className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
            >
              {notifPerm === "granted" ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              {notifPerm === "granted" ? "Reminders ON" : "Enable Reminders"}
            </button>
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
            >
              Open Instagram
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Upcoming / Due Reminders Banner */}
        {dueOrUpcoming.length > 0 && tab === "calendar" && (
          <div className="sketch-card-static p-4 space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">
              Upcoming Post Reminders ({dueOrUpcoming.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {dueOrUpcoming.slice(0, 4).map(({ post, isDue }) => (
                <div
                  key={post.id}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
                    isDue
                      ? "border-ink bg-ink text-paper"
                      : "border-ink/20 bg-paper-muted/50 text-ink"
                  }`}
                >
                  <span className="font-semibold">{post.title}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {isDue ? "DUE NOW" : isoToDateKey(post.scheduledAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleMarkStatus(post, "published")}
                    className="underline underline-offset-2 text-[10px] font-mono"
                  >
                    Done
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: CALENDAR (Month / Week + Drag-and-Drop) */}
        {tab === "calendar" && (
          <div className="space-y-4">
            <div className="sketch-card-static p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous period"
                  onClick={() => stepCalendar(-1)}
                  className="rounded-full border border-ink/20 p-1.5 hover:border-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="text-lg font-bold tracking-tight min-w-[160px] text-center">
                  {MONTH_NAMES[cursorDate.getMonth()]} {cursorDate.getFullYear()}
                </h2>
                <button
                  type="button"
                  aria-label="Next period"
                  onClick={() => stepCalendar(1)}
                  className="rounded-full border border-ink/20 p-1.5 hover:border-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter calendar by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | ScheduledPostStatus)}
                  className="sketch-input px-3 py-1.5 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                </select>

                {(["month", "week"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCalView(v)}
                    className={`rounded-full border px-3 py-1 text-xs font-mono capitalize ${
                      calView === v ? "bg-ink text-paper border-ink" : "border-ink/20 text-ink-soft"
                    }`}
                  >
                    {v}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    resetComposer();
                    setTab("composer");
                  }}
                  className="sketch-btn bg-ink px-3.5 py-1.5 text-xs text-paper"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Post
                </button>
              </div>
            </div>

            <div className="sketch-card-static overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-7 border-b border-ink/15 bg-paper-muted/50 text-[11px] font-mono uppercase text-ink-faint">
                  {WEEKDAY_HEADERS.map((d) => (
                    <div key={d} className="px-2 py-2 text-center">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7">
                  {calendarCells.map((cell) => {
                    const dayPosts = postsByDate.get(cell.dateKey) ?? [];
                    const isOver = dropTargetKey === cell.dateKey;
                    return (
                      <div
                        key={cell.dateKey}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDropTargetKey(cell.dateKey);
                        }}
                        onDragLeave={() => setDropTargetKey((curr) => (curr === cell.dateKey ? null : curr))}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDropTargetKey(null);
                          const droppedId = e.dataTransfer.getData("text/plain") || dragPostId;
                          if (droppedId) handleMoveToDate(droppedId, cell.dateKey);
                          setDragPostId(null);
                        }}
                        className={`border-b border-r border-ink/10 p-2 space-y-1.5 transition-colors ${
                          calView === "week" ? "min-h-[160px]" : "min-h-[96px]"
                        } ${cell.inCurrentMonth ? "bg-paper" : "bg-paper-muted/25 text-ink-faint"} ${
                          isOver ? "ring-2 ring-inset ring-ink bg-paper-muted/60" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[11px] font-mono ${
                              cell.isToday
                                ? "rounded-full bg-ink text-paper px-1.5 py-0.5 font-bold"
                                : ""
                            }`}
                          >
                            {cell.dayNumber}
                          </span>
                          <button
                            type="button"
                            aria-label={`Schedule post on ${cell.dateKey}`}
                            onClick={() => {
                              resetComposer();
                              setDateKey(cell.dateKey);
                              setTab("composer");
                            }}
                            className="text-[10px] font-mono text-ink-faint hover:text-ink"
                          >
                            +
                          </button>
                        </div>

                        {dayPosts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              setDragPostId(p.id);
                              e.dataTransfer.setData("text/plain", p.id);
                            }}
                            onClick={() => openEdit(p)}
                            className={`w-full rounded-lg border px-2 py-1 text-left text-[10px] leading-tight cursor-grab active:cursor-grabbing ${
                              p.status === "published"
                                ? "border-emerald-500/40 bg-emerald-500/10 text-ink"
                                : p.status === "scheduled"
                                ? "border-ink/30 bg-paper-muted text-ink font-medium"
                                : "border-dashed border-ink/25 bg-paper text-ink-soft"
                            }`}
                          >
                            <span className="block truncate font-semibold">{p.title}</span>
                            <span className="font-mono uppercase opacity-70">
                              {p.postType} · {p.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <p className="text-[11px] font-mono text-ink-faint">
              Tip: Drag and drop any post card onto another date cell to reschedule — or click a post to edit its date/status on touchscreens or keyboard.
            </p>
          </div>
        )}

        {/* TAB 2: POST COMPOSER & LIVE PREVIEW */}
        {tab === "composer" && (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
            <form onSubmit={handleSavePost} className="sketch-card-static p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold tracking-tight">
                  {editingId ? "Edit Planned Post" : "Prepare Upcoming Post"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(editingId)}
                    className="inline-flex items-center gap-1 text-xs text-ink-faint hover:text-ink"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-mono uppercase text-ink-faint">Title / Label</span>
                  <input
                    type="text"
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Travel Reel"
                    required
                    className="sketch-input w-full px-3.5 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-mono uppercase text-ink-faint">Post Type</span>
                  <select
                    value={postType}
                    onChange={(e) => setPostType(e.target.value as ScheduledPostType)}
                    className="sketch-input w-full px-3 py-2 text-sm"
                  >
                    <option value="image">Image</option>
                    <option value="carousel">Carousel</option>
                    <option value="reel">Reel</option>
                    <option value="story">Story</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs font-mono uppercase text-ink-faint">Date</span>
                  <input
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    required
                    className="sketch-input w-full px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-mono uppercase text-ink-faint">Time</span>
                  <input
                    type="time"
                    value={timeVal}
                    onChange={(e) => setTimeVal(e.target.value)}
                    required
                    className="sketch-input w-full px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-mono uppercase text-ink-faint">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ScheduledPostStatus)}
                    className="sketch-input w-full px-3 py-2 text-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="published">Published</option>
                  </select>
                </label>
              </div>

              {/* Media Upload */}
              <div className="space-y-2 border-t border-dashed border-ink/15 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase text-ink-faint">
                    Photos / Videos ({mediaItems.length}/{MAX_DRAFT_MEDIA_ITEMS})
                  </span>
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
                    className="hidden"
                    onChange={(e) => handleUploadMedia(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="sketch-btn bg-paper px-3 py-1.5 text-xs border-ink/25"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Add Media
                  </button>
                </div>

                {mediaItems.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {mediaItems.map((m, idx) => (
                      <div
                        key={m.id}
                        className="relative flex items-center gap-2 rounded-lg border border-ink/20 bg-paper-muted/40 px-2.5 py-1.5 text-[11px] font-mono"
                      >
                        {m.mimeType.startsWith("video/") ? (
                          <Film className="h-3.5 w-3.5" />
                        ) : (
                          <CalendarIcon className="h-3.5 w-3.5" />
                        )}
                        <span className="max-w-[130px] truncate">{m.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${m.name}`}
                          onClick={() => setMediaItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-ink-faint hover:text-ink"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label htmlFor="planner-caption" className="uppercase text-ink-faint">Caption</label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((v) => !v)}
                      className="text-ink underline underline-offset-2 hover:text-ink-soft"
                    >
                      {showEmojiPicker ? "Hide Emojis" : "Add Emojis"}
                    </button>
                    <span className="text-ink-soft">{caption.length}/{IG_CAPTION_MAX_CHARS}</span>
                  </div>
                </div>
                <textarea
                  id="planner-caption"
                  ref={captionRef}
                  rows={5}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write your caption here..."
                  className="sketch-input w-full rounded-2xl px-4 py-2.5 text-sm resize-y"
                />
                {showEmojiPicker && <EmojiPicker compact onSelect={insertPlannerEmoji} />}
              </div>

              {savedCaptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-mono text-ink-faint">Load saved:</span>
                  {savedCaptions.slice(0, 3).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setCaption(sc.body)}
                      className="rounded-full border border-ink/15 px-2.5 py-0.5 hover:border-ink"
                    >
                      {sc.title}
                    </button>
                  ))}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-mono uppercase text-ink-faint">Hashtags</span>
                <input
                  type="text"
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  placeholder="#travel #reels #minimal"
                  className="sketch-input w-full px-3.5 py-2 text-sm font-mono"
                />
              </label>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-mono text-ink-faint">Insert set:</span>
                {[...customCollections, ...STARTER_HASHTAG_COLLECTIONS].slice(0, 5).map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setHashtags((prev) => `${prev ? `${prev} ` : ""}${col.tags.join(" ")}`)}
                    className="rounded-full border border-ink/15 px-2.5 py-0.5 hover:border-ink"
                  >
                    + {col.name}
                  </button>
                ))}
                <Link href="/app/captions" className="font-mono text-ink underline underline-offset-2 ml-1">
                  Caption Studio →
                </Link>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-mono uppercase text-ink-faint">Personal Notes (optional)</span>
                <input
                  type="text"
                  value={notes}
                  maxLength={400}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Audio track idea, location tag reminder, cover frame..."
                  className="sketch-input w-full px-3.5 py-2 text-xs"
                />
              </label>

              <div className="flex flex-wrap gap-2 pt-2">
                <button type="submit" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
                  {editingId ? "Update Schedule" : "Save Schedule"}
                </button>
                {editingId && posts.find((p) => p.id === editingId) && (
                  <button
                    type="button"
                    onClick={() => handleDuplicatePost(posts.find((p) => p.id === editingId)!)}
                    className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/25"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </button>
                )}
                {editingId && (
                  <button
                    type="button"
                    onClick={resetComposer}
                    className="sketch-btn bg-paper px-4 py-2.5 text-xs border-ink/20"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            {/* Live Post Preview + Export Actions */}
            <div className="space-y-4">
              <div className="sketch-card-static p-5 space-y-3 max-w-[360px] mx-auto w-full">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">yourhandle</span>
                  <span className="rounded-full border border-ink/20 px-2 py-0.5 font-mono text-[10px] uppercase text-ink-faint">
                    {postType} preview
                  </span>
                </div>

                <div className="aspect-[4/5] w-full rounded-xl border border-ink/15 bg-paper-muted overflow-hidden flex items-center justify-center">
                  {previewUrls[0] ? (
                    mediaItems[0]?.mimeType.startsWith("video/") ? (
                      <video src={previewUrls[0]} controls className="h-full w-full object-cover" />
                    ) : (
                      <img src={previewUrls[0]} alt="Draft post preview" className="h-full w-full object-cover" />
                    )
                  ) : (
                    <span className="text-xs font-mono text-ink-faint px-6 text-center">
                      Upload a photo or video to preview your post frame
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="font-semibold">{title || "Untitled Post"}</p>
                  <p className="whitespace-pre-wrap text-ink-soft break-words">
                    {fullPreviewCaption || "Your caption and hashtags will preview here."}
                  </p>
                  <p className="font-mono text-[10px] text-ink-faint pt-1">
                    Planned: {dateKey} at {timeVal} · Status: {status}
                  </p>
                </div>
              </div>

              {editingId && posts.find((p) => p.id === editingId) && (
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadBundle(posts.find((p) => p.id === editingId)!)}
                    className="sketch-btn bg-ink px-4 py-2 text-xs text-paper"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Media + Caption ZIP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadIcs(posts.find((p) => p.id === editingId)!)}
                    className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Export .ics Reminder
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PUBLISHING HISTORY */}
        {tab === "history" && (
          <div className="space-y-4">
            {historyPosts.length === 0 ? (
              <div className="sketch-card-static p-10 text-center text-sm text-ink-soft">
                No published posts logged yet. Mark a scheduled post as &ldquo;Published&rdquo; after posting manually on Instagram.
              </div>
            ) : (
              <div className="sketch-card-static overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-ink/15 bg-paper-muted/50 text-xs font-mono uppercase text-ink-faint">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Content</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed divide-ink/15">
                    {historyPosts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono text-xs text-ink-soft">
                          {isoToDateKey(p.publishedAt ?? p.scheduledAt) ?? "—"}
                        </td>
                        <td className="px-4 py-3 font-semibold">{p.title}</td>
                        <td className="px-4 py-3 font-mono text-xs uppercase">{p.postType}</td>
                        <td className="px-4 py-3 font-mono text-xs uppercase">{p.status}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => handleCopyCaption(p)}
                            className="inline-flex items-center gap-1 text-xs font-mono underline underline-offset-2"
                          >
                            {copiedId === p.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copiedId === p.id ? "Copied" : "Caption"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadBundle(p)}
                            className="inline-flex items-center gap-1 text-xs font-mono underline underline-offset-2"
                          >
                            <Download className="h-3 w-3" />
                            ZIP
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
