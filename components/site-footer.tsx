import Link from "next/link";
import { SketchStudioLogo } from "./sketch-svg";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-ink/10 bg-paper">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <SketchStudioLogo className="w-6 h-6" />
              <span className="text-base font-bold tracking-tight">
                Export <span className="font-normal text-ink-soft">Studio</span>
              </span>
            </div>
            <p className="text-sm text-ink-soft max-w-xs leading-relaxed">
              Local-first Instagram export analysis. Hand-sketched clarity, zero server uploads.
            </p>
            <p className="text-xs text-ink-soft">
              Support:{" "}
              <a
                href="mailto:dalvikaushik1234@gmail.com"
                className="font-mono text-ink underline underline-offset-4 hover:text-ink-soft transition-colors"
              >
                dalvikaushik1234@gmail.com
              </a>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm">
            <div className="space-y-2.5">
              <h3 className="font-semibold text-ink">Studio</h3>
              <ul className="space-y-2 text-ink-soft">
                <li><Link href="/app/dashboard" className="hover:text-ink transition-colors">Dashboard</Link></li>
                <li><Link href="/app/planner" className="hover:text-ink transition-colors">Content Planner</Link></li>
                <li><Link href="/app/captions" className="hover:text-ink transition-colors">Caption Studio</Link></li>
                <li><Link href="/app/media" className="hover:text-ink transition-colors">Media Studio</Link></li>
                <li><Link href="/app/wrapped" className="hover:text-ink transition-colors">Wrapped</Link></li>
                <li><Link href="/app/group" className="hover:text-ink transition-colors">Group P2P</Link></li>
                <li><Link href="/app/stats" className="hover:text-ink transition-colors">Analytics</Link></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <h3 className="font-semibold text-ink">Info</h3>
              <ul className="space-y-2 text-ink-soft">
                <li><Link href="/guide" className="hover:text-ink transition-colors">Export Guide</Link></li>
                <li><Link href="/help" className="hover:text-ink transition-colors">Help &amp; FAQ</Link></li>
                <li><Link href="/privacy" className="hover:text-ink transition-colors">Privacy</Link></li>
                <li><Link href="/terms" className="hover:text-ink transition-colors">Terms</Link></li>
              </ul>
            </div>
          </div>

          <div className="space-y-2 text-xs text-ink-soft leading-relaxed">
            <p className="font-semibold text-ink">Non-Affiliation</p>
            <p>
              Export Studio is not affiliated with, endorsed by, or sponsored by Instagram or Meta. Users may only analyze their own official data export.
            </p>
          </div>
        </div>

        <hr className="pencil-rule my-10" />
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-ink-faint">
          <span>© {new Date().getFullYear()} Export Studio · Browser-only parsing</span>
          <div className="flex flex-wrap items-center gap-3">
            <span>Crafted by <strong className="text-ink font-semibold">Kaushik Dalvi</strong></span>
            <span>·</span>
            <a
              href="https://x.com/KaushikDalvi14"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-soft hover:text-ink underline underline-offset-4 transition-colors"
            >
              X
            </a>
            <a
              href="https://www.linkedin.com/in/kaushik-dalvi-789307286"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-soft hover:text-ink underline underline-offset-4 transition-colors"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
