"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  BarChart3,
  Database,
  Image as ImageIcon,
  Share2,
  Upload,
  Users,
} from "lucide-react";
import { db } from "@/lib/db/dexie";

const APP_TABS = [
  { href: "/app/import", label: "Import", icon: Upload },
  { href: "/app/followers", label: "Followers", icon: Users },
  { href: "/app/media", label: "Media", icon: ImageIcon },
  { href: "/app/stats", label: "Stats", icon: BarChart3 },
  { href: "/app/share", label: "Share Card", icon: Share2 },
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
      <div className="mb-4 flex items-center justify-between text-xs font-mono text-ink-faint">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-ink transition-colors">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>
        <span>
          {importCount} {importCount === 1 ? "snapshot" : "snapshots"} stored locally
        </span>
      </div>

      <nav
        aria-label="Studio workspace navigation"
        className="mb-10 flex items-center gap-2 overflow-x-auto border-b border-ink/10 pb-4"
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
