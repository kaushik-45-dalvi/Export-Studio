"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Bookmark,
  Check,
  Copy,
  Eraser,
  Hash,
  Plus,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmojiPicker } from "@/components/emoji-picker";
import {
  db,
  type CaptionTemplateRecord,
  type HashtagCollectionRecord,
  type SavedCaptionRecord,
} from "@/lib/db/dexie";
import {
  BUILT_IN_CAPTION_TEMPLATES,
  IG_CAPTION_FOLD_CHARS,
  IG_CAPTION_MAX_CHARS,
  IG_MAX_HASHTAGS,
  STARTER_HASHTAG_COLLECTIONS,
} from "@/lib/creator/constants";
import { extractHashtags } from "@/lib/creator/planner";

const EMPTY_CAPTIONS: SavedCaptionRecord[] = [];
const EMPTY_COLLECTIONS: HashtagCollectionRecord[] = [];
const EMPTY_TEMPLATES: CaptionTemplateRecord[] = [];

export default function CaptionStudioPage() {
  const savedCaptions = useLiveQuery(() => db.saved_captions.orderBy("updatedAt").reverse().toArray(), [], EMPTY_CAPTIONS);
  const customCollections = useLiveQuery(() => db.hashtag_collections.orderBy("updatedAt").reverse().toArray(), [], EMPTY_COLLECTIONS);
  const customTemplates = useLiveQuery(() => db.caption_templates.orderBy("updatedAt").reverse().toArray(), [], EMPTY_TEMPLATES);

  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal");
  const [body, setBody] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showFavOnly, setShowFavOnly] = useState(false);

  // New Hashtag Collection form
  const [newColName, setNewColName] = useState("");
  const [newColTags, setNewColTags] = useState("");

  // New Custom Template form
  const [newTplName, setNewTplName] = useState("");
  const [newTplCategory, setNewTplCategory] = useState("Personal");

  const usedHashtags = useMemo(() => extractHashtags(body), [body]);
  const charCount = body.length;
  const overChars = charCount > IG_CAPTION_MAX_CHARS;
  const overTags = usedHashtags.length > IG_MAX_HASHTAGS;
  const foldPreview = body.slice(0, IG_CAPTION_FOLD_CHARS);
  const hasMoreFold = body.length > IG_CAPTION_FOLD_CHARS;

  const filteredSaved = useMemo(
    () => (showFavOnly ? savedCaptions.filter((c) => c.isFavorite) : savedCaptions),
    [savedCaptions, showFavOnly]
  );

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2600);
  };

  const handleCopy = async () => {
    if (!body.trim()) return;
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      flash("Clipboard blocked by browser — select text manually.");
    }
  };

  const handleSaveCaption = async (favorite = false) => {
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const now = new Date().toISOString();
    await db.saved_captions.put({
      id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim().slice(0, 60) || cleanBody.slice(0, 36),
      body: cleanBody.slice(0, IG_CAPTION_MAX_CHARS + 500),
      category,
      isFavorite: favorite,
      createdAt: now,
      updatedAt: now,
    });
    setTitle("");
    flash(favorite ? "Saved to favourites locally." : "Caption saved locally in IndexedDB.");
  };

  const handleToggleFavorite = async (rec: SavedCaptionRecord) => {
    await db.saved_captions.update(rec.id, {
      isFavorite: !rec.isFavorite,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeleteCaption = async (id: string) => {
    await db.saved_captions.delete(id);
  };

  const handleInsertEmoji = (glyph: string) => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}${glyph}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${glyph}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + glyph.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSendToPlanner = () => {
    if (typeof window !== "undefined" && body.trim()) {
      window.sessionStorage.setItem(
        "export-studio-draft-caption",
        JSON.stringify({ title: title.trim(), body })
      );
    }
    router.push("/app/planner/?from=captions");
  };

  const handleCleanSpacing = () => {
    const cleaned = body
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    setBody(cleaned);
    flash("Tidied line breaks and trailing spaces.");
  };

  const handleInsertText = (snippet: string) => {
    setBody((prev) => {
      if (!prev) return snippet;
      return `${prev}${prev.endsWith("\n") || prev.endsWith(" ") ? "" : "\n\n"}${snippet}`;
    });
  };

  const handleAddCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newColName.trim().slice(0, 40);
    const rawTags = newColTags
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t.toLowerCase() : `#${t.toLowerCase()}`))
      .slice(0, IG_MAX_HASHTAGS);
    if (!name || rawTags.length === 0) return;

    await db.hashtag_collections.put({
      id: `hc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      tags: Array.from(new Set(rawTags)),
      updatedAt: new Date().toISOString(),
    });
    setNewColName("");
    setNewColTags("");
    flash(`Saved "${name}" hashtag collection.`);
  };

  const handleSaveAsTemplate = async () => {
    const cleanBody = body.trim();
    const name = newTplName.trim().slice(0, 50);
    if (!cleanBody || !name) {
      flash("Enter a template name and caption text first.");
      return;
    }
    await db.caption_templates.put({
      id: `ct_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      category: newTplCategory,
      body: cleanBody,
      updatedAt: new Date().toISOString(),
    });
    setNewTplName("");
    flash(`Saved custom template "${name}".`);
  };

  return (
    <AppShell
      title="Caption Studio"
      subtitle="Write captions, track Instagram's 2,200-char and 30-hashtag limits, save favourites, and build hashtag collections — all stored locally."
    >
      <div className="space-y-8">
        {notice && (
          <div role="status" className="rounded-xl border border-ink/25 bg-paper-muted/55 px-4 py-2.5 text-xs font-mono text-ink">
            {notice}
          </div>
        )}

        {/* MAIN EDITOR + PREVIEW */}
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] items-start">
          <section className="sketch-card-static p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight">Caption Editor</h2>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className={overChars ? "font-bold text-rose-600 dark:text-rose-400" : "text-ink-soft"}>
                  {charCount.toLocaleString()} / {IG_CAPTION_MAX_CHARS.toLocaleString()} chars
                </span>
                <span className={overTags ? "font-bold text-rose-600 dark:text-rose-400" : "text-ink-soft"}>
                  {usedHashtags.length} / {IG_MAX_HASHTAGS} tags
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
              <input
                type="text"
                value={title}
                maxLength={60}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Caption title (optional, e.g. Kyoto Reel Hook)"
                aria-label="Caption title"
                className="sketch-input px-3.5 py-2 text-sm"
              />
              <select
                aria-label="Caption category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="sketch-input px-3 py-2 text-sm"
              >
                {["Personal", "Travel", "Launch", "Carousel", "Reel", "Fitness"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <textarea
              ref={textareaRef}
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your caption here... Insert real emojis, templates, or hashtag collections with one tap."
              aria-label="Caption body"
              className="sketch-input w-full rounded-2xl px-4 py-3 text-sm leading-relaxed resize-y"
            />

            {/* Full searchable real Unicode Emoji Picker */}
            <div className="space-y-2 border-t border-dashed border-ink/15 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-ink-faint">
                  Emoji Picker (Search, Categories &amp; Recent)
                </span>
                <button
                  type="button"
                  onClick={handleCleanSpacing}
                  disabled={!body.trim()}
                  className="text-[11px] font-mono text-ink-soft underline underline-offset-2 hover:text-ink disabled:opacity-40"
                >
                  Tidy Line Breaks
                </button>
              </div>
              <EmojiPicker onSelect={handleInsertEmoji} />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={!body.trim()}
                onClick={handleCopy}
                className="sketch-btn bg-ink px-4 py-2 text-xs text-paper disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Caption"}
              </button>
              <button
                type="button"
                disabled={!body.trim()}
                onClick={() => handleSaveCaption(false)}
                className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25 disabled:opacity-40"
              >
                <Bookmark className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                disabled={!body.trim()}
                onClick={() => handleSaveCaption(true)}
                className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25 disabled:opacity-40"
              >
                <Star className="h-3.5 w-3.5" />
                Save Favourite
              </button>
              <button
                type="button"
                disabled={!body.trim()}
                onClick={() => {
                  setBody("");
                  setTitle("");
                }}
                className="sketch-btn bg-paper px-3 py-2 text-xs border-ink/20 disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleSendToPlanner}
                className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25 ml-auto"
              >
                <Send className="h-3.5 w-3.5" />
                Send to Planner
              </button>
            </div>
          </section>

          {/* Feed Fold Preview + Custom Template Save */}
          <div className="space-y-4">
            <section className="sketch-card-static p-5 space-y-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-ink-faint block">
                Above-the-Fold Preview ({IG_CAPTION_FOLD_CHARS} chars)
              </span>
              <div className="rounded-xl border border-ink/15 bg-paper-muted/35 p-4 text-sm leading-relaxed">
                <span className="font-semibold text-ink mr-1.5">you</span>
                {body.trim() ? (
                  <>
                    <span className="whitespace-pre-wrap text-ink">{foldPreview}</span>
                    {hasMoreFold && (
                      <span className="text-ink-faint font-medium">... more</span>
                    )}
                  </>
                ) : (
                  <span className="text-ink-faint">Start typing to see what shows before &ldquo;...more&rdquo;.</span>
                )}
              </div>
              <p className="text-[11px] text-ink-soft">
                Put your strongest hook in the first 125 characters before viewers need to tap &ldquo;more&rdquo;.
              </p>
            </section>

            <section className="sketch-card-static p-5 space-y-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-ink-faint block">
                Save Editor as Custom Template
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTplName}
                  maxLength={50}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="Template name"
                  aria-label="Custom template name"
                  className="sketch-input flex-1 px-3 py-1.5 text-xs"
                />
                <select
                  aria-label="Custom template category"
                  value={newTplCategory}
                  onChange={(e) => setNewTplCategory(e.target.value)}
                  className="sketch-input px-2.5 py-1.5 text-xs"
                >
                  {["Personal", "Travel", "Launch", "Carousel", "Reel", "Fitness"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleSaveAsTemplate}
                className="sketch-btn bg-paper px-3.5 py-1.5 text-xs border-ink/25"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Template
              </button>
            </section>
          </div>
        </div>

        {/* HASHTAG COLLECTIONS */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Hash className="h-5 w-5 text-ink" />
            <h2 className="text-2xl font-bold tracking-tight">Hashtag Collections</h2>
          </div>

          <form onSubmit={handleAddCollection} className="sketch-card-static p-4 flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newColName}
              maxLength={40}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="Collection name (e.g. Street Portraits)"
              aria-label="New hashtag collection name"
              className="sketch-input px-3.5 py-2 text-xs sm:w-56"
              required
            />
            <input
              type="text"
              value={newColTags}
              onChange={(e) => setNewColTags(e.target.value)}
              placeholder="#portrait #street #lighting (space or comma separated)"
              aria-label="New hashtag collection tags"
              className="sketch-input flex-1 px-3.5 py-2 text-xs"
              required
            />
            <button type="submit" className="sketch-btn bg-ink px-4 py-2 text-xs text-paper shrink-0">
              <Plus className="h-3.5 w-3.5" />
              Save Set
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ...customCollections.map((c) => ({ ...c, custom: true })),
              ...STARTER_HASHTAG_COLLECTIONS.map((c) => ({ ...c, custom: false, updatedAt: "" })),
            ].map((col) => (
              <div key={col.id} className="sketch-card-static p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{col.name}</h3>
                    {col.custom && (
                      <button
                        type="button"
                        aria-label={`Delete ${col.name} collection`}
                        onClick={() => db.hashtag_collections.delete(col.id)}
                        className="text-ink-faint hover:text-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-ink-soft leading-relaxed">
                    {col.tags.join(" ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleInsertText(col.tags.join(" "));
                    flash(`Inserted ${col.tags.length} tags from "${col.name}".`);
                  }}
                  className="sketch-btn bg-paper px-3 py-1.5 text-[11px] border-ink/25 self-start"
                >
                  Insert ({col.tags.length})
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* CAPTION TEMPLATES */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Caption Templates</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ...customTemplates.map((t) => ({ ...t, custom: true })),
              ...BUILT_IN_CAPTION_TEMPLATES.map((t) => ({ ...t, custom: false })),
            ].map((tpl) => (
              <div key={tpl.id} className="sketch-card-static p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-ink/15 px-2 py-0.5 text-[10px] font-mono text-ink-faint">
                      {tpl.category}
                    </span>
                    {tpl.custom && (
                      <button
                        type="button"
                        aria-label={`Delete ${tpl.name} template`}
                        onClick={() => db.caption_templates.delete(tpl.id)}
                        className="text-ink-faint hover:text-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="text-sm font-bold">{tpl.name}</h3>
                  <p className="text-xs text-ink-soft line-clamp-3 whitespace-pre-wrap">{tpl.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBody(tpl.body);
                    setTitle(tpl.name);
                    setCategory(tpl.category);
                    flash(`Loaded template "${tpl.name}".`);
                  }}
                  className="sketch-btn bg-paper px-3 py-1.5 text-[11px] border-ink/25 self-start"
                >
                  Use Template
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* SAVED & FAVOURITE CAPTIONS */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold tracking-tight">
              Saved Captions ({savedCaptions.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowFavOnly((v) => !v)}
              className={`rounded-full border px-3 py-1 text-xs font-mono ${
                showFavOnly ? "bg-ink text-paper border-ink" : "border-ink/20 text-ink-soft"
              }`}
            >
              <Star className="inline h-3 w-3 mr-1" />
              Favourites Only
            </button>
          </div>

          {filteredSaved.length === 0 ? (
            <div className="sketch-card-static p-8 text-center text-sm text-ink-soft">
              {showFavOnly
                ? "No favourite captions yet — star one above."
                : "Your saved captions will appear here locally inside IndexedDB."}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredSaved.map((rec) => (
                <article key={rec.id} className="sketch-card-static p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">{rec.title}</h3>
                      <span className="text-[10px] font-mono text-ink-faint">{rec.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={rec.isFavorite ? "Remove favourite" : "Mark favourite"}
                        onClick={() => handleToggleFavorite(rec)}
                        className={`p-1.5 rounded-full border ${
                          rec.isFavorite ? "border-ink bg-ink text-paper" : "border-ink/20 text-ink-faint"
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete saved caption"
                        onClick={() => handleDeleteCaption(rec.id)}
                        className="p-1.5 rounded-full border border-ink/20 text-ink-faint hover:text-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-ink-soft whitespace-pre-wrap line-clamp-4">{rec.body}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setBody(rec.body);
                      setTitle(rec.title);
                      setCategory(rec.category);
                      flash(`Loaded "${rec.title}" into editor.`);
                    }}
                    className="text-xs font-mono text-ink underline underline-offset-4 hover:text-ink-soft"
                  >
                    Load in editor →
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
