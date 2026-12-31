"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useState } from "react";
import { SketchStudioLogo } from "./sketch-svg";
import { useTheme } from "./theme-provider";
import { InstallAppButton } from "./install-app-button";

const NAV_LINKS = [
  { href: "/guide", label: "Guide" },
  { href: "/help", label: "Help" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-paper/85 backdrop-blur-md border-b border-ink/10">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <SketchStudioLogo className="w-7 h-7 transition-transform group-hover:-rotate-6" />
          <span className="text-base font-bold tracking-tight text-ink">
            Export <span className="font-normal text-ink-soft">Studio</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm transition-colors hover:text-ink ${
                  active ? "font-semibold text-ink" : "text-ink-soft"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))}
            aria-label="Open quick jump menu"
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1 text-[11px] font-mono text-ink-faint hover:border-ink/40 hover:text-ink transition-colors"
          >
            Jump
            <kbd className="rounded bg-paper-muted px-1 py-0.5 text-[10px]">Ctrl K</kbd>
          </button>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:block">
            <InstallAppButton compact />
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/20 text-ink-soft hover:border-ink hover:text-ink transition-colors"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <Link
            href="/app/import"
            prefetch={true}
            className="sketch-btn hidden sm:inline-flex bg-ink px-5 py-2 text-sm text-paper"
          >
            Open Studio
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-ink/20 text-ink"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-ink/10 bg-paper px-5 py-4 space-y-3">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="block py-1.5 text-base font-medium text-ink"
            >
              {link.label}
            </Link>
          ))}
          <InstallAppButton />
          <Link
            href="/app/import"
            onClick={() => setMenuOpen(false)}
            className="sketch-btn w-full bg-ink px-4 py-2.5 text-sm text-paper"
          >
            Open Studio
          </Link>
        </div>
      )}
    </header>
  );
}
