"use client";

import { useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useLiveQuery } from "dexie-react-hooks";
import Papa from "papaparse";
import { ArrowUpDown, Download, ExternalLink, Search, Tag } from "lucide-react";
import type { ParsedAccount } from "@/lib/parsers/followers";
import { sanitizeCsvCell } from "@/lib/parsers/utils";
import { isSafeInstagramUrl } from "@/lib/zip/reader";
import { db, type AccountTagRecord, type AccountTagType } from "@/lib/db/dexie";
const EMPTY_TAGS: AccountTagRecord[] = [];

const TAG_OPTIONS: Array<{ id: AccountTagType; label: string }> = [
  { id: "keep", label: "Keep" },
  { id: "close", label: "Close" },
  { id: "brand", label: "Brand" },
  { id: "review", label: "Review" },
];

export function FollowerTable({
  accounts,
  listName,
  emptyMessage = "No accounts match your filter.",
}: {
  accounts: ParsedAccount[];
  listName: string;
  emptyMessage?: string;
}) {
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<"all" | AccountTagType>("all");
  const [sortBy, setSortBy] = useState<"username" | "date">("username");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const tagRows = useLiveQuery(() => db.account_tags.toArray(), [], EMPTY_TAGS);
  const tagMap = useMemo(() => {
    const map = new Map<string, AccountTagType>();
    for (const r of tagRows) map.set(r.username, r.tag);
    return map;
  }, [tagRows]);

  const setAccountTag = async (username: string, tag: AccountTagType | "") => {
    if (!tag) {
      await db.account_tags.delete(username);
    } else {
      await db.account_tags.put({
        username,
        tag,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = accounts.filter((a) => {
      if (q && !a.username.toLowerCase().includes(q)) return false;
      if (tagFilter !== "all" && tagMap.get(a.username) !== tagFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "username") {
        return sortDir === "asc"
          ? a.username.localeCompare(b.username)
          : b.username.localeCompare(a.username);
      }
      const ta = a.followedAt ? new Date(a.followedAt).getTime() : 0;
      const tb = b.followedAt ? new Date(b.followedAt).getTime() : 0;
      return sortDir === "asc" ? ta - tb : tb - ta;
    });
    return list;
  }, [accounts, query, tagFilter, tagMap, sortBy, sortDir]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 56,
    overscan: 8,
  });

  const handleExportCsv = () => {
    const rows = filtered.map((a) => ({
      username: sanitizeCsvCell(a.username),
      profile_url: sanitizeCsvCell(a.profileUrl),
      date: sanitizeCsvCell(a.followedAt ? a.followedAt.slice(0, 10) : ""),
      tag: sanitizeCsvCell(tagMap.get(a.username) ?? ""),
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${listName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleSort = (col: "username" | "date") => {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir(col === "username" ? "asc" : "desc");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username..."
            aria-label="Search accounts by username"
            className="sketch-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSort("username")}
            className={`sketch-btn px-3 py-1.5 text-xs border-ink/25 ${
              sortBy === "username" ? "bg-paper-muted" : "bg-paper"
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Name {sortBy === "username" ? (sortDir === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            onClick={() => toggleSort("date")}
            className={`sketch-btn px-3 py-1.5 text-xs border-ink/25 ${
              sortBy === "date" ? "bg-paper-muted" : "bg-paper"
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Oldest/Newest {sortBy === "date" ? (sortDir === "asc" ? "↑" : "↓") : ""}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="sketch-btn bg-ink px-3 py-1.5 text-xs text-paper"
          >
            <Download className="h-3.5 w-3.5" />
            CSV ({filtered.length.toLocaleString()})
          </button>
        </div>
      </div>

      {/* Local account tag filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
        <Tag className="h-3.5 w-3.5 text-ink-faint mr-1" />
        <button
          type="button"
          onClick={() => setTagFilter("all")}
          className={`rounded-full px-2.5 py-0.5 border transition-colors ${
            tagFilter === "all" ? "bg-ink text-paper border-ink" : "border-ink/15 text-ink-soft hover:border-ink/40"
          }`}
        >
          All
        </button>
        {TAG_OPTIONS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTagFilter(t.id)}
            className={`rounded-full px-2.5 py-0.5 border transition-colors ${
              tagFilter === t.id ? "bg-ink text-paper border-ink" : "border-ink/15 text-ink-soft hover:border-ink/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="sketch-card-static overflow-hidden">
        <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_auto] md:grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-ink/15 bg-paper-muted px-4 py-2.5 text-xs font-mono uppercase tracking-wider text-ink-soft">
          <span>Account</span>
          <span className="hidden md:inline">Tag</span>
          <span className="hidden sm:inline">Date</span>
          <span className="text-right">Profile</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-ink-soft">
            {emptyMessage}
          </div>
        ) : (
          <div
            ref={scrollRef}
            className="max-h-[480px] overflow-auto"
            role="list"
            aria-label={listName}
          >
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: "100%",
                position: "relative",
              }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const account = filtered[virtualRow.index]!;
                const currentTag = tagMap.get(account.username) ?? "";
                return (
                  <div
                    key={`${account.username}-${virtualRow.index}`}
                    role="listitem"
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: `${virtualRow.size}px`,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_auto] md:grid-cols-[1fr_auto_auto_auto] items-center gap-3 border-b border-dashed border-ink/15 px-4 hover:bg-paper-muted/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ink/25 bg-paper font-mono text-xs font-bold uppercase text-ink"
                      >
                        {account.username[0] ?? "?"}
                      </span>
                      <span className="truncate font-mono text-sm font-medium text-ink">
                        @{account.username}
                      </span>
                    </div>

                    <select
                      aria-label={`Tag for ${account.username}`}
                      value={currentTag}
                      onChange={(e) =>
                        setAccountTag(account.username, e.target.value as AccountTagType | "")
                      }
                      className="hidden md:block rounded-full border border-ink/15 bg-paper px-2 py-0.5 text-[11px] font-mono text-ink-soft hover:border-ink/40"
                    >
                      <option value="">No tag</option>
                      {TAG_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>

                    <span className="hidden sm:inline text-xs font-mono text-ink-soft">
                      {account.followedAt ? account.followedAt.slice(0, 10) : "—"}
                    </span>

                    {isSafeInstagramUrl(account.profileUrl) ? (
                      <a
                        href={account.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:border-ink"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] font-mono text-ink-faint">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
