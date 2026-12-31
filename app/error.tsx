"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center space-y-5">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-faint">
        Something went wrong
      </p>
      <h1 className="text-4xl font-bold tracking-tight">
        Page <span className="text-ink-soft">hiccup.</span>
      </h1>
      <p className="text-sm text-ink-soft">
        {error?.message || "An unexpected error occurred while rendering this view."}
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => reset()}
          className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper"
        >
          Try again
        </button>
        <Link
          href="/"
          className="sketch-btn bg-paper px-5 py-2.5 text-sm text-ink border-ink/30"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
