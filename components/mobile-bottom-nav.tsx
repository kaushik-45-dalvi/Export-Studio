"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Image as ImageIcon, Share2, Upload, Users } from "lucide-react";

const MOBILE_TABS = [
  { href: "/app/import", label: "Import", icon: Upload },
  { href: "/app/followers", label: "Followers", icon: Users },
  { href: "/app/media", label: "Media", icon: ImageIcon },
  { href: "/app/stats", label: "Stats", icon: BarChart3 },
  { href: "/app/share", label: "Share", icon: Share2 },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  if (!pathname.startsWith("/app")) return null;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-ink/15 bg-paper/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {MOBILE_TABS.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? "text-ink font-semibold" : "text-ink-faint hover:text-ink-soft"
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-ink text-paper" : "bg-transparent"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
