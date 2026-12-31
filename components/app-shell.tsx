"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Compass,
  Database,
  Image as ImageIcon,
  Layers,
  Share2,
  Upload,
  Users,
} from "lucide-react";
import { db } from "@/lib/db/dexie";

const APP_TABS = [
  { href: "/app/import", label: "Import", icon: Upload },
  { href: "/app/followers", label: "Followers", icon: Users },
  { href: "/app/discover", label: "Discover", icon: Compass },
  { href: "/app/memories", label: "Memories", icon: Clock },
  { href: "/app/wrapped", label: "Wrapped", icon: Layers },
  { href: "/app/group", label: "Group", icon: Users },
  { href: "/app/media", label: "Media", icon: ImageIcon },
  { href: "/app/stats", label: "Stats", icon: BarChart3 },
  { href: "/app/share", label: "Share", icon: Share2 },
  { href: "/app/data", label: "Data", icon: Database },
];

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
  const importCount = useLiveQuery(() => db.imports.count(), []) ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-5 pt-6 pb-24 sm:px-8 sm:py-10">
      <div className="mb-4 flex items-center justify-between gap-2 text-xs font-mono text-ink-faint">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-ink transition-colors whitespace-nowrap">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/app/group"
            prefetch={true}
            className="md:hidden inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:text-ink whitespace-nowrap"
          >
            Group
          </Link>
          <Link
            href="/app/media"
            prefetch={true}
            className="md:hidden inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:text-ink whitespace-nowrap"
          >
            Media
          </Link>
          <Link
            href="/app/stats"
            prefetch={true}
            className="md:hidden inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:text-ink whitespace-nowrap"
          >
            Stats
          </Link>
          <Link
            href="/app/data"
            prefetch={true}
            className="md:hidden inline-flex items-center gap-1 rounded-full border border-ink/20 px-2.5 py-0.5 text-[11px] text-ink-soft hover:text-ink whitespace-nowrap"
          >
            <Database className="h-3 w-3" />
            Data
          </Link>
          <span className="hidden md:inline truncate">
            {importCount} {importCount === 1 ? "snapshot" : "snapshots"} local
          </span>
        </div>
      </div>

      <nav
        aria-label="Studio workspace navigation"
        className="hidden md:flex mb-10 items-center gap-2 overflow-x-auto border-b border-ink/10 pb-4"
      >
        {APP_TABS.map((tab) => {
          const active = pathname === tab.href;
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
