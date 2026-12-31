"use client";

import { useRef, useState } from "react";
import { FileArchive, UploadCloud } from "lucide-react";
import { formatBytes, ZIP_LIMITS } from "@/lib/zip/reader";

export function UploadZone({
  disabled,
  onFileSelected,
  onLoadSample,
}: {
  disabled?: boolean;
  onFileSelected: (file: File) => void;
  onLoadSample: (variant: "earlier" | "later") => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setSizeError(null);
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setSizeError("Please select a .zip file downloaded from Instagram.");
      return;
    }
    if (file.size > ZIP_LIMITS.MAX_FILE_SIZE_BYTES) {
      setSizeError(
        `This file is ${formatBytes(file.size)}, which exceeds the 2 GB browser limit.`
      );
      return;
    }
    onFileSelected(file);
  };

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload Instagram export ZIP file"
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled) return;
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`sketch-card-static cursor-pointer border-dashed border-ink/40 p-10 sm:p-14 text-center transition-colors ${
          dragging ? "bg-paper-muted border-ink" : "hover:bg-paper-muted/40"
        } ${disabled ? "opacity-60 pointer-events-none" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-ink bg-paper ig-story-ring">
          <div className="flex h-full w-full items-center justify-center rounded-full bg-paper-elevated">
            {dragging ? (
              <FileArchive className="h-7 w-7 text-sketch-rose" />
            ) : (
              <UploadCloud className="h-7 w-7 text-ink" />
            )}
          </div>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
          Drop your Instagram <span className="text-ink-soft">.ZIP</span> here
        </h2>
        <p className="mt-2 text-sm text-ink-soft max-w-md mx-auto">
          Parsed locally in a Web Worker (up to 2 GB). Choose the <strong>JSON</strong> format export — HTML exports aren&apos;t supported.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <span className="sketch-btn bg-ink px-6 py-2.5 text-sm text-paper">
            Choose ZIP File
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-ink-soft">
          <span className="rounded-full border border-ink/15 bg-paper-muted/60 px-3 py-1">JSON format</span>
          <span className="rounded-full border border-ink/15 bg-paper-muted/60 px-3 py-1">Up to 2 GB</span>
          <span className="rounded-full border border-ink/15 bg-paper-muted/60 px-3 py-1">Web Worker local</span>
          <span className="rounded-full border border-ink/15 bg-paper-muted/60 px-3 py-1">Partial ZIPs supported</span>
        </div>

        <p className="mt-3 text-[11px] font-mono text-ink-faint">
          1 ZIP unlocks: Mystery Reveal · Roast Card · First Post Throwback · Unfollowers · Group Wrapped
        </p>
        <p className="mt-1.5 text-[11px] font-mono text-ink-faint">
          Verify privacy anytime in DevTools → Network tab (0 bytes uploaded).
        </p>
      </div>

      {sizeError && (
        <div
          role="alert"
          className="rounded-xl border-2 border-sketch-rose bg-paper-elevated px-4 py-3 text-sm text-sketch-rose"
        >
          {sizeError}
        </div>
      )}

      {/* Quick demo loaders using synthetic in-browser ZIPs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-ink/35 bg-paper-muted/50 px-4 py-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-soft">
          <FileArchive className="h-4 w-4 text-ink shrink-0" />
          <span>No export handy yet? Try a synthetic sample ZIP (runs the real parser):</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onLoadSample("earlier")}
            className="sketch-btn bg-paper-elevated px-3 py-1.5 text-xs"
          >
            Load Oct Sample
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onLoadSample("later")}
            className="sketch-btn bg-paper-elevated px-3 py-1.5 text-xs"
          >
            Load Dec Sample
          </button>
        </div>
      </div>
    </div>
  );
}
