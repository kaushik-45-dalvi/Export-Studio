"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarPlus,
  Clock,
  Compass,
  Database,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Layers,
  Moon,
  Search,
  Share2,
  Sun,
  Upload,
  Users,
} from "lucide-react";
import { useTheme } from "./theme-provider";
import { buildReminderIcs } from "@/lib/analytics/insights";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: typeof Home;
  action: () => void;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) return null;

  const downloadReminder = () => {
    const ics = buildReminderIcs(30);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "export-studio-30d-reminder.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const items: CommandItem[] = [
    { id: "home", label: "Home Overview", hint: "/", icon: Home, action: () => router.push("/") },
    { id: "dashboard", label: "Creator Dashboard", hint: "/app/dashboard", icon: BarChart3, action: () => router.push("/app/dashboard") },
    { id: "planner", label: "Content Planner & Calendar", hint: "/app/planner", icon: CalendarPlus, action: () => router.push("/app/planner") },
    { id: "captions", label: "Caption & Hashtag Studio", hint: "/app/captions", icon: Share2, action: () => router.push("/app/captions") },
    { id: "import", label: "Import ZIP Export", hint: "/app/import", icon: Upload, action: () => router.push("/app/import") },
    { id: "followers", label: "Followers & Unfollowers", hint: "/app/followers", icon: Users, action: () => router.push("/app/followers") },
    { id: "discover", label: "Discover: Personality & Friendship Score", hint: "/app/discover", icon: Compass, action: () => router.push("/app/discover") },
    { id: "memories", label: "Memories: Time Machine & Throwback", hint: "/app/memories", icon: Clock, action: () => router.push("/app/memories") },
    { id: "wrapped", label: "Wrapped: Mystery Reveal & Story Cards", hint: "/app/wrapped", icon: Layers, action: () => router.push("/app/wrapped") },
    { id: "group", label: "Group Wrapped over P2P", hint: "/app/group", icon: Users, action: () => router.push("/app/group") },
    { id: "media", label: "Media Studio & Layout Editor", hint: "/app/media", icon: ImageIcon, action: () => router.push("/app/media") },
    { id: "stats", label: "Activity Stats & Performance Notes", hint: "/app/stats", icon: BarChart3, action: () => router.push("/app/stats") },
    { id: "share", label: "Share Card & Story Deck", hint: "/app/share", icon: Share2, action: () => router.push("/app/share") },
    { id: "data", label: "Settings & Local Data", hint: "/app/data", icon: Database, action: () => router.push("/app/data") },
    { id: "guide", label: "Export Request Guide", hint: "/guide", icon: BookOpen, action: () => router.push("/guide") },
    { id: "help", label: "Help & FAQ", hint: "/help", icon: HelpCircle, action: () => router.push("/help") },
    { id: "theme", label: `Switch to ${theme === "light" ? "Dark" : "Light"} Mode`, hint: "Appearance", icon: theme === "light" ? Moon : Sun, action: toggleTheme },
    { id: "reminder", label: "Download 30-Day Reminder (.ics)", hint: "Calendar", icon: CalendarPlus, action: downloadReminder },
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
      )
    : items;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-24 px-4 backdrop-blur-[2px]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-ink/25 bg-paper shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-ink/12 px-4 py-3">
          <Search className="h-4 w-4 text-ink-faint shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or action... (Esc to close)"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-faint focus:outline-none"
          />
          <kbd className="rounded border border-ink/20 px-1.5 py-0.5 text-[10px] font-mono text-ink-faint">
            ESC
          </kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs font-mono text-ink-faint">
              No matching commands.
            </li>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      item.action();
                      setOpen(false);
                      setQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-paper-muted transition-colors"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-ink">
                      <Icon className="h-4 w-4 text-ink-soft" />
                      {item.label}
                    </span>
                    <span className="text-[11px] font-mono text-ink-faint">{item.hint}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
