"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, Search } from "lucide-react";
import {
  ALL_EMOJIS,
  EMOJI_CATEGORIES,
  RECENT_EMOJIS_STORAGE_KEY,
  type EmojiEntry,
} from "@/lib/creator/emojis";

const MAX_RECENTS = 18;

function loadRecents(): EmojiEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_EMOJIS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const map = new Map(ALL_EMOJIS.map((item) => [item.e, item]));
    return parsed
      .filter((x): x is string => typeof x === "string")
      .map((glyph) => map.get(glyph))
      .filter((x): x is EmojiEntry => Boolean(x))
      .slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

function saveRecents(glyphs: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_EMOJIS_STORAGE_KEY,
      JSON.stringify(glyphs.slice(0, MAX_RECENTS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function EmojiPicker({
  onSelect,
  compact = false,
}: {
  onSelect: (emoji: string) => void;
  compact?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<string>(EMOJI_CATEGORIES[0]!.id);
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<EmojiEntry[]>([]);

  useEffect(() => {
    setRecents(loadRecents());
  }, []);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return ALL_EMOJIS.filter(
        (item) => item.n.includes(q) || item.e === q
      );
    }
    if (activeTab === "recent") return recents;
    return EMOJI_CATEGORIES.find((c) => c.id === activeTab)?.items ?? [];
  }, [activeTab, query, recents]);

  const handlePick = (entry: EmojiEntry) => {
    onSelect(entry.e);
    setRecents((prev) => {
      const next = [entry, ...prev.filter((p) => p.e !== entry.e)].slice(0, MAX_RECENTS);
      saveRecents(next.map((x) => x.e));
      return next;
    });
  };

  return (
    <div
      role="region"
      aria-label="Emoji picker"
      className="rounded-2xl border border-ink/15 bg-paper-muted/35 p-3 space-y-2.5"
    >
      {/* Search + counts */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emojis (e.g. fire, coffee, camera, heart)..."
            aria-label="Search emojis"
            className="sketch-input w-full pl-8 pr-3 py-1.5 text-xs bg-paper"
          />
        </div>
        <span className="hidden sm:inline font-mono text-[10px] text-ink-faint shrink-0">
          {visibleItems.length} shown
        </span>
      </div>

      {/* Category Tabs */}
      {!query.trim() && (
        <div
          role="tablist"
          aria-label="Emoji categories"
          className="flex items-center gap-1 overflow-x-auto pb-1"
        >
          {recents.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "recent"}
              onClick={() => setActiveTab("recent")}
              className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                activeTab === "recent"
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/15 bg-paper text-ink-soft hover:border-ink/40"
              }`}
            >
              <Clock className="h-3 w-3" />
              Recent
            </button>
          )}
          {EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeTab === cat.id}
              onClick={() => setActiveTab(cat.id)}
              className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                activeTab === cat.id
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/15 bg-paper text-ink-soft hover:border-ink/40"
              }`}
            >
              <span aria-hidden="true">{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Emoji Grid */}
      {visibleItems.length === 0 ? (
        <p className="py-6 text-center text-xs font-mono text-ink-faint">
          No emojis matched &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <div
          className={`grid gap-1 overflow-y-auto pr-1 ${
            compact
              ? "grid-cols-8 sm:grid-cols-10 max-h-40"
              : "grid-cols-8 sm:grid-cols-12 max-h-60"
          }`}
        >
          {visibleItems.map((entry, idx) => (
            <button
              key={`${entry.e}-${idx}`}
              type="button"
              title={entry.n}
              aria-label={`Insert emoji ${entry.e} (${entry.n.split(" ")[0]})`}
              onClick={() => handlePick(entry)}
              className="h-9 w-full rounded-lg border border-transparent hover:border-ink/25 hover:bg-paper text-lg flex items-center justify-center transition-transform active:scale-90"
            >
              {entry.e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
