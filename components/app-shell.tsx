"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Image as ImageIcon,
  LayoutDashboard,
  PenLine,
  Settings,
  Upload,
} from "lucide-react";
import { db } from "@/lib/db/dexie";

const PRIMARY_TABS = [
  { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/stats", label: "Analytics", icon: BarChart3 },
  { href: "/app/media", label: "Media Studio", icon: ImageIcon },
  { href: "/app/planner", label: "Content Planner", icon: CalendarDays },
  { href: "/app/captions", label: "Caption Studio", icon: PenLine },
  { href: "/app/data", label: "Settings", icon: Settings },
];

const ANALYTICS_SUB_TABS = [
  { href: "/app/stats", label: "Overview" },
  { href: "/app/followers", label: "Followers" },
  { href: "/app/discover", label: "Discover" },
  { href: "/app/memories", label: "Memories" },
  { href: "/app/wrapped", label: "Wrapped" },
  { href: "/app/group", label: "Group P2P" },
  { href: "/app/share", label: "Share Cards" },
  { href: "/app/import", label: "Import ZIP" },
];

const ANALYTICS_PATHS = new Set(ANALYTICS_SUB_TABS.map((t) => t.href));

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const importCount = useLiveQuery(() => db.imports.count(), [], 0);
  const inAnalytics = ANALYTICS_PATHS.has(normalized);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-6 pb-24 sm:px-8 sm:py-10">
      <div className="mb-4 flex items-center justify-between gap-2 text-xs font-mono text-ink-faint">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-ink transition-colors whitespace-nowrap">
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/app/import"
            prefetch={true}
            className="inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:border-ink hover:text-ink whitespace-nowrap"
          >
            <Upload className="h-3 w-3" />
            Import ZIP
          </Link>
          <Link
            href="/app/data"
            prefetch={true}
            className="md:hidden inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:text-ink whitespace-nowrap"
          >
            <Settings className="h-3 w-3" />
            Settings
          </Link>
          <span className="hidden md:inline truncate">
            {importCount} {importCount === 1 ? "snapshot" : "snapshots"} local
          </span>
        </div>
      </div>

      {/* Primary 6-item Creator Studio Navigation */}
      <nav
        aria-label="Studio workspace navigation"
        className="hidden md:flex mb-4 items-center gap-2 overflow-x-auto border-b border-ink/10 pb-4"
      >
        {PRIMARY_TABS.map((tab) => {
          const active =
            tab.href === "/app/stats" ? inAnalytics : normalized === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={true}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                active
                  ? "bg-ink text-paper shadow-sm"
                  : "border border-ink/15 text-ink-soft hover:border-ink/40 hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Contextual Analytics sub-navigation */}
      {inAnalytics && (
        <nav
          aria-label="Analytics sub-navigation"
          className="mb-8 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {ANALYTICS_SUB_TABS.map((sub) => {
            const active = normalized === sub.href;
            return (
              <Link
                key={sub.href}
                href={sub.href}
                prefetch={true}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-mono transition-colors ${
                  active
                    ? "border-ink bg-paper-muted font-semibold text-ink"
                    : "border-ink/15 text-ink-faint hover:border-ink/40 hover:text-ink"
                }`}
              >
                {sub.label}
              </Link>
            );
          })}
        </nav>
      )}

      {!inAnalytics && <div className="mb-6" />}

      <div className="mb-8">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 text-sm sm:text-base text-ink-soft max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {children}
    </div>
  );
}
