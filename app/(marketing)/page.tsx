import Link from "next/link";
import { ArrowRight, BarChart3, Cpu, Download, Lock, ShieldCheck } from "lucide-react";
import {
  PencilUnderline,
  ScrollParallax,
  SketchReveal,
  SketchShard,
} from "@/components/sketch-svg";
import { ShareSiteButton } from "@/components/share-site-button";

export default function LandingPage() {
  return (
    <div className="bg-paper text-ink overflow-x-clip">
      {/* SCENE 1: HERO — balanced 2-column grid so the sketch stays cleanly in bounds */}
      <section className="relative overflow-hidden pt-4 pb-10 sm:pt-6 sm:pb-12 lg:pt-6 lg:pb-14">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 sm:px-10 lg:grid-cols-[0.88fr_1.12fr]">
          {/* Left editorial typography */}
          <div className="hero-enter space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper-muted/70 px-3 py-1 text-[11px] font-mono uppercase tracking-[0.16em] text-ink-soft">
              <ShieldCheck className="h-3.5 w-3.5 text-ink" />
              Local-first · 0 bytes uploaded
            </span>

            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.06]">
              Your memories,{" "}
              <span className="text-ink-soft font-semibold">quietly mapped.</span>
            </h1>

            <p className="text-base sm:text-lg text-ink-soft max-w-md leading-relaxed">
              Drop your official Instagram <strong className="text-ink font-semibold">JSON ZIP</strong> to see who doesn&apos;t follow back, browse your own media, and sketch your activity stats right inside your browser.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
              <Link
                href="/app/import"
                className="sketch-btn bg-ink px-6 py-3 text-sm text-paper w-full sm:w-auto"
              >
                Open Import Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/guide"
                className="sketch-btn bg-paper px-6 py-3 text-sm text-ink border-ink/25 hover:border-ink w-full sm:w-auto"
              >
                How to get your ZIP
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs font-mono text-ink-faint">
              <span>No login ever</span>
              <span>·</span>
              <span>0 B uploaded</span>
              <span>·</span>
              <Link href="/app/import" className="text-ink underline underline-offset-4 hover:text-ink-soft">
                Try live demo →
              </Link>
            </div>
          </div>

          {/* Right flagship graphite sketch — responsive & strictly in bounds */}
          <ScrollParallax speed={-0.04} className="hero-enter-delay sketch-blend-wrap relative flex w-full items-center justify-center">
            <img
              src="/sketches/hero-camera-pink.webp"
              alt="Dramatic graphite pencil sketch of a bold tilted 3D camera emblem with glowing Instagram pink, coral, and violet light radiating through its shattered cracks and lens core"
              fetchPriority="high"
              decoding="async"
              width={680}
              height={510}
              className="sketch-art-color w-full max-w-[340px] sm:max-w-[520px] lg:max-w-[680px] scale-100 lg:scale-[1.12] h-auto object-contain"
            />
          </ScrollParallax>
        </div>

        {/* Crisp trust metrics strip */}
        <div className="mx-auto mt-14 max-w-6xl px-6 sm:px-10">
          <div className="grid grid-cols-2 md:grid-cols-4 border-y border-ink/12 divide-y md:divide-y-0 md:divide-x divide-ink/12">
            {[
              { value: "0 B", label: "Sent to any server" },
              { value: "2 GB", label: "Max local ZIP archive" },
              { value: "50k+", label: "Virtualized rows" },
              { value: "100%", label: "Browser-only parsing" },
            ].map((stat) => (
              <div key={stat.label} className="py-5 px-4 sm:px-6 text-center md:text-left">
                <p className="text-2xl sm:text-3xl font-bold tracking-tight text-ink font-mono">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-ink-soft">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SCENE 2: CENTERED PENCIL SKETCH — exact reference composition */}
      <section className="relative py-20 sm:py-28 px-6">
        <ScrollParallax
          speed={-0.14}
          rotateSpeed={0.03}
          className="hidden md:block pointer-events-none absolute right-[8%] top-[16%] text-ink"
        >
          <SketchShard variant="plane" className="w-12 h-10 opacity-75" />
        </ScrollParallax>
        <ScrollParallax
          speed={0.1}
          rotateSpeed={-0.02}
          className="hidden md:block pointer-events-none absolute left-[7%] bottom-[28%] text-ink"
        >
          <SketchShard variant="triangle" className="w-9 h-9 opacity-60 -rotate-12" />
        </ScrollParallax>

        <div className="mx-auto max-w-5xl text-center">
          <SketchReveal>
            <p className="text-xl sm:text-2xl font-medium text-ink">
              It&apos;s time to...
            </p>
            <h2 className="mt-1 text-4xl sm:text-6xl font-bold tracking-tight">
              <span className="text-ink-soft">See</span> Clearly
            </h2>
            <div className="mx-auto mt-2 max-w-[160px]">
              <PencilUnderline variant="ink" />
            </div>
          </SketchReveal>

          <ScrollParallax speed={-0.04} className="sketch-blend-wrap mt-4">
            <img
              src="/sketches/orbit-together.webp"
              alt="Expressive graphite pencil sketch of a creator on a floating shard looking up at a crosshatched globe ringed with camera, photo, and envelope icons"
              loading="lazy"
              decoding="async"
              width={896}
              height={504}
              className="sketch-art sketch-art-match mx-auto w-full max-w-4xl object-contain"
            />
          </ScrollParallax>

          <SketchReveal delayMs={120}>
            <p className="mx-auto mt-5 max-w-xl text-sm sm:text-base text-ink-soft leading-relaxed">
              Your followers, posts, reels, and posting rhythm — gathered quietly on your own device. No third-party servers, no scraped passwords, no message text ever read.
            </p>
          </SketchReveal>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6">
        <hr className="pencil-rule" />
      </div>

      {/* SCENE 3: 3 CALM STEPS */}
      <section className="mx-auto max-w-5xl px-6 py-20 sm:py-24">
        <SketchReveal>
          <div className="mb-14 max-w-xl">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-ink-faint">
              Three quiet steps
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              From archive <span className="text-ink-soft">to insight.</span>
            </h2>
          </div>
        </SketchReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              num: "01",
              icon: Download,
              title: "Request JSON",
              body: "In Accounts Center, go to Your information and permissions → Download your information, and pick JSON format instead of HTML.",
              note: "Meta may take minutes to days.",
            },
            {
              num: "02",
              icon: Cpu,
              title: "Drop locally",
              body: "A Web Worker validates and streams your ZIP in-browser with zip-bomb and path-traversal guards. Nothing is uploaded.",
              note: "Stored only in IndexedDB.",
            },
            {
              num: "03",
              icon: BarChart3,
              title: "Explore & share",
              body: "Spot unfollowers between snapshots, browse your own media, inspect accessible charts, and export clean PNG summary cards.",
              note: "No third-party usernames.",
            },
          ].map((step, idx) => (
            <SketchReveal key={step.num} delayMs={idx * 90}>
              <div className="sketch-card p-6 h-full flex flex-col gap-3 border-ink/15 hover:border-ink">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/15 bg-paper-muted/70 text-ink">
                    <step.icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs text-ink-faint">{step.num}</span>
                </div>
                <h3 className="text-xl font-bold tracking-tight pt-1">{step.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed flex-1">{step.body}</p>
                <p className="text-xs font-mono text-ink-faint pt-2 border-t border-dashed border-ink/12">
                  {step.note}
                </p>
              </div>
            </SketchReveal>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6">
        <hr className="pencil-rule" />
      </div>

      {/* SCENE 4: WHAT'S INSIDE + VERIFY IT YOURSELF */}
      <section className="mx-auto max-w-5xl px-6 py-20 sm:py-24">
        <SketchReveal>
          <div className="space-y-14">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] items-center">
              <div className="space-y-4">
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-ink-faint">
                  Verify it yourself
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  Watch the <span className="text-ink-soft">Network tab.</span>
                </h2>
                <p className="text-sm sm:text-base text-ink-soft leading-relaxed max-w-lg">
                  Open DevTools (<code className="font-mono text-xs border border-ink/20 rounded px-1.5 py-0.5">F12</code> → Network) and drop your export. Zero bytes leave your browser — you can even disconnect from Wi-Fi after first load.
                </p>
              </div>

              {/* Clean monospace DevTools proof panel */}
              <div className="sketch-card-static p-5 font-mono text-xs space-y-3 bg-paper-muted/50">
                <div className="flex items-center justify-between border-b border-ink/12 pb-2 text-ink-faint">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" />
                    DevTools · Network
                  </span>
                  <span>Payload</span>
                </div>
                <div className="flex items-center justify-between text-ink">
                  <span>parse.worker.js</span>
                  <span className="font-semibold">0 B uploaded</span>
                </div>
                <div className="flex items-center justify-between text-ink-soft">
                  <span>IndexedDB store</span>
                  <span>local only</span>
                </div>
                <div className="flex items-center justify-between text-ink-soft">
                  <span>Message text</span>
                  <span>never parsed</span>
                </div>
                <div className="flex items-center justify-between text-ink-soft">
                  <span>IG credentials</span>
                  <span>never asked</span>
                </div>
                <div className="pt-2 border-t border-dashed border-ink/12 flex items-center justify-between text-[11px]">
                  <span className="text-ink-faint">Source &amp; threat model</span>
                  <a
                    href="https://github.com/kaushik-45-dalvi/Export-Studio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink underline underline-offset-4 hover:text-ink-soft"
                  >
                    Inspect on GitHub →
                  </a>
                </div>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: "Mystery Reveal & Roast Card",
                  desc: "8-step reveal with 12 data-driven archetypes, seeded roast lines (plus Soften it), and 9:16 / 1:1 PNG cards.",
                  href: "/app/wrapped",
                },
                {
                  title: "Group Wrapped over P2P",
                  desc: "Compare aggregate stats with 2–6 friends over encrypted WebRTC. Zero exports uploaded, no IG handles shared.",
                  href: "/app/group",
                },
                {
                  title: "First Post Throwback",
                  desc: "Earliest post, reel, and story with elapsed time, mini timeline, blur-faces reminder, and EXIF stripping.",
                  href: "/app/memories",
                },
                {
                  title: "Followers & Unfollowers",
                  desc: "Not following back, fans, mutuals, and snapshot diffs. Virtualized for 50k+ rows with safe CSV export.",
                  href: "/app/followers",
                },
                {
                  title: "Aura Score & Friendship Rank",
                  desc: "Private Aura Score, Green/Red Flags, and local Friendship Score rankings that never appear on share cards.",
                  href: "/app/discover",
                },
                {
                  title: "Own Media & Layout Studio",
                  desc: "Browse and bulk-ZIP your exported media, or design 1:1, 4:5, carousel, and 9:16 Reel covers offline.",
                  href: "/app/media",
                },
                {
                  title: "Content Planner & Calendar",
                  desc: "Prepare posts with local media, drag-and-drop calendar dates, export reminders, and publish manually.",
                  href: "/app/planner",
                },
                {
                  title: "Caption & Hashtag Studio",
                  desc: "2,200-char editor, 125-char fold preview, saved favourites, templates, and reusable hashtag collections.",
                  href: "/app/captions",
                },
              ].map((f) => (
                <Link
                  key={f.title}
                  href={f.href}
                  className="group space-y-2 border-t border-ink/15 pt-4 hover:border-ink transition-colors"
                >
                  <h3 className="text-base font-bold tracking-tight group-hover:underline underline-offset-4">
                    {f.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-soft leading-relaxed">{f.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </SketchReveal>
      </section>

      {/* FINAL CTA */}
      <section className="mx-auto max-w-5xl px-6 pb-8">
        <SketchReveal>
          <div className="sketch-card-static px-6 py-12 sm:px-12 text-center space-y-5 bg-paper-muted/40">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Ready to inspect your <span className="text-ink-soft">export?</span>
            </h2>
            <p className="mx-auto max-w-md text-sm text-ink-soft leading-relaxed">
              One ZIP unlocks your Mystery Reveal, Roast Card, Group Wrapped, First Post Throwback, and unfollower diffs — all inside your browser.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/app/import"
                className="sketch-btn bg-ink px-7 py-3 text-sm text-paper w-full sm:w-auto"
              >
                Open Import Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <ShareSiteButton className="w-full sm:w-auto" />
            </div>
          </div>
        </SketchReveal>
      </section>
    </div>
  );
}
