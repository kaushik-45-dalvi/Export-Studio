"use client";

import { Loader2, XCircle } from "lucide-react";

const STAGES = [
  { key: "reading", label: "Reading" },
  { key: "validating", label: "Validating" },
  { key: "parsing", label: "Parsing" },
  { key: "saving", label: "Saving" },
] as const;

export function ProgressPanel({
  stage,
  percent,
  detail,
  onCancel,
}: {
  stage: "reading" | "validating" | "parsing" | "saving" | "done";
  percent: number;
  detail: string;
  onCancel: () => void;
}) {
  const currentIdx =
    stage === "done" ? STAGES.length : STAGES.findIndex((s) => s.key === stage);

  return (
    <div
      role="status"
      aria-live="polite"
      className="sketch-card-static p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-5 w-5 animate-spin text-sketch-rose" />
          <div>
            <p className="text-lg font-bold capitalize">
              {stage === "done" ? "Import complete" : `${stage} export...`}
            </p>
            <p className="text-xs font-mono text-ink-soft">{detail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="sketch-btn bg-paper-elevated px-3 py-1.5 text-xs text-sketch-rose"
        >
          <XCircle className="h-4 w-4" />
          Cancel
        </button>
      </div>

      {/* Hand-drawn style progress bar */}
      <div className="h-4 w-full overflow-hidden rounded-full border-2 border-ink bg-paper-muted">
        <div
          className="h-full bg-ink transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
        />
      </div>

      <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-mono">
        {STAGES.map((s, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <div
              key={s.key}
              className={`rounded-lg border px-2 py-1 ${
                done
                  ? "border-sketch-sage bg-sketch-sage/10 text-sketch-sage font-semibold"
                  : active
                  ? "border-ink bg-paper-muted text-ink font-semibold"
                  : "border-ink/20 text-ink-faint"
              }`}
            >
              {s.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
