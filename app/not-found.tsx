import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center space-y-5">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-faint">404</p>
      <h1 className="text-4xl font-bold tracking-tight">
        Page <span className="text-ink-soft">not found.</span>
      </h1>
      <p className="text-sm text-ink-soft">
        This sketchbook page doesn&apos;t exist. Head back to the landing page or open the studio.
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <Link href="/" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
          Home
        </Link>
        <Link
          href="/app/import"
          className="sketch-btn bg-paper px-5 py-2.5 text-sm text-ink border-ink/30"
        >
          Open Studio
        </Link>
      </div>
    </div>
  );
}
