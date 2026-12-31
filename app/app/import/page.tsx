"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { UploadZone } from "@/components/upload-zone";
import { ProgressPanel } from "@/components/progress-panel";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { saveImportToDB } from "@/lib/db/dexie";
import { createSyntheticExportZip } from "@/lib/fixtures/synthetic";
import { registerSessionZip } from "@/lib/zip/extract-media";
import type { ParsedExportResult } from "@/lib/parsers";
import type { WorkerOutMessage } from "@/lib/workers/parse.worker";

export default function ImportPage() {
  const workerRef = useRef<Worker | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [label, setLabel] = useState("Dec 2026");
  const [sessionOnly, setSessionOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{
    stage: "reading" | "validating" | "parsing" | "saving" | "done";
    percent: number;
    detail: string;
  } | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [summary, setSummary] = useState<{
    id: string;
    label: string;
    parsed: ParsedExportResult;
    sessionOnly: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      workerRef.current?.terminate();
    };
  }, []);

  const startParse = (file: File, customLabel?: string) => {
    setError(null);
    setSummary(null);
    setBusy(true);
    setProgress({
      stage: "reading",
      percent: 8,
      detail: `Opening ${file.name} locally...`,
    });

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    workerRef.current?.terminate();
    const worker = new Worker(
      new URL("../../../lib/workers/parse.worker.ts", import.meta.url)
    );
    workerRef.current = worker;

    // Hard 65s safety watchdog — terminates runaway worker to prevent browser freezes
    timeoutRef.current = setTimeout(() => {
      worker.terminate();
      setBusy(false);
      setProgress(null);
      setError({
        code: "timeout",
        message: "Import timed out for safety and the worker was stopped cleanly. No partial data was saved.",
      });
    }, 65_000);

    const chosenLabel = (customLabel ?? label).trim().slice(0, 80) || "Instagram Export";

    worker.onmessage = async (event: MessageEvent<WorkerOutMessage>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        setProgress({
          stage: msg.stage,
          percent: msg.percent,
          detail: msg.detail,
        });
      } else if (msg.type === "error") {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setBusy(false);
        setProgress(null);
        setError({ code: msg.code, message: msg.message });
        worker.terminate();
      } else if (msg.type === "result") {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        const importId = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        registerSessionZip(importId, file);

        if (!sessionOnly) {
          setProgress({
            stage: "saving",
            percent: 96,
            detail: "Saving structured insights to local IndexedDB...",
          });
          await saveImportToDB(importId, chosenLabel, file.size, msg.data);
        }

        setSummary({
          id: importId,
          label: chosenLabel,
          parsed: msg.data,
          sessionOnly,
        });
        setProgress(null);
        setBusy(false);
        worker.terminate();
      }
    };

    worker.onerror = (err) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setBusy(false);
      setProgress(null);
      setError({
        code: "worker_error",
        message: err.message || "Unexpected error while parsing in Web Worker.",
      });
      worker.terminate();
    };

    worker.postMessage({ type: "parse", file });
  };

  const handleCancel = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    workerRef.current?.postMessage({ type: "cancel" });
    workerRef.current?.terminate();
    setBusy(false);
    setProgress(null);
    setError({
      code: "cancelled",
      message: "Import cancelled. No partial data was saved.",
    });
  };

  const handleLoadSample = (variant: "earlier" | "later") => {
    const sampleFile = createSyntheticExportZip(variant);
    const sampleLabel = variant === "earlier" ? "Oct 2026 (Sample)" : "Dec 2026 (Sample)";
    setLabel(sampleLabel);
    startParse(sampleFile, sampleLabel);
  };

  return (
    <AppShell
      title="Import your export"
      subtitle="Upload your official Instagram JSON export ZIP. Everything is parsed in a local Web Worker and never leaves your browser."
    >
      <div className="space-y-6">
        {/* Options bar */}
        <div className="sketch-card-static p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <label htmlFor="import-label" className="text-xs font-mono uppercase text-ink-soft shrink-0">
              Snapshot Label
            </label>
            <input
              id="import-label"
              type="text"
              value={label}
              maxLength={80}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Dec 2026"
              disabled={busy}
              className="sketch-input px-3 py-1.5 text-sm w-full max-w-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-ink-soft cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sessionOnly}
              onChange={(e) => setSessionOnly(e.target.checked)}
              disabled={busy}
              className="h-4 w-4 accent-sketch-rose"
            />
            <span>Session-only (don&apos;t save to IndexedDB)</span>
          </label>
        </div>

        {/* Upload Zone or Progress */}
        {busy && progress ? (
          <ProgressPanel
            stage={progress.stage}
            percent={progress.percent}
            detail={progress.detail}
            onCancel={handleCancel}
          />
        ) : (
          <UploadZone
            disabled={busy}
            onFileSelected={(file) => startParse(file)}
            onLoadSample={handleLoadSample}
          />
        )}

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="sketch-card-static border-sketch-rose p-5 flex items-start gap-3"
          >
            <AlertTriangle className="h-5 w-5 text-sketch-rose shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="font-bold text-ink">
                {error.code === "html_export"
                  ? "HTML export detected"
                  : error.code === "cancelled"
                  ? "Import cancelled"
                  : "Could not import archive"}
              </p>
              <p className="text-sm text-ink-soft">{error.message}</p>
              {error.code === "html_export" && (
                <Link
                  href="/guide"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sketch-rose underline underline-offset-2"
                >
                  Open JSON export guide <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Summary after successful import */}
        {summary && (
          <div className="sketch-card-static border-sketch-sage p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-sketch-sage" />
                <div>
                  <h2 className="text-2xl font-bold">
                    {summary.label} imported!
                  </h2>
                  <p className="text-xs font-mono text-ink-soft">
                    {summary.sessionOnly
                      ? "Kept in memory only (not saved to IndexedDB)"
                      : "Saved locally in your browser's IndexedDB"}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sketch-sage/15 px-3 py-1 text-xs font-mono text-sketch-sage">
                <ShieldCheck className="h-3.5 w-3.5" />
                0 bytes uploaded
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: "Followers", value: summary.parsed.followers.length, color: "text-sketch-rose" },
                { label: "Following", value: summary.parsed.following.length, color: "text-sketch-violet" },
                {
                  label: "Posts",
                  value: summary.parsed.media.filter((m) => m.type === "post").length,
                  color: "text-sketch-coral",
                },
                {
                  label: "Reels",
                  value: summary.parsed.media.filter((m) => m.type === "reel").length,
                  color: "text-sketch-amber",
                },
                {
                  label: "Stories",
                  value: summary.parsed.media.filter((m) => m.type === "story").length,
                  color: "text-ink",
                },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border-2 border-ink bg-paper p-3 text-center">
                  <span className="block text-[10px] font-mono uppercase text-ink-soft">
                    {stat.label}
                  </span>
                  <span className={`block text-2xl font-bold font-mono ${stat.color}`}>
                    {stat.value.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            {summary.parsed.skippedFiles.length > 0 && (
              <div className="rounded-xl border border-dashed border-sketch-amber bg-paper-muted/60 p-3 text-xs text-ink-soft">
                <p className="font-semibold text-ink">
                  Skipped {summary.parsed.skippedFiles.length} file(s) safely:
                </p>
                <ul className="mt-1 list-disc list-inside font-mono text-[11px]">
                  {summary.parsed.skippedFiles.slice(0, 5).map((s) => (
                    <li key={s.path}>
                      {s.path} — {s.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Link href="/app/wrapped" className="sketch-btn bg-ink px-4 py-2.5 text-sm text-paper">
                Open Wrapped <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/app/discover" className="sketch-btn bg-paper-elevated px-4 py-2.5 text-sm">
                Discover
              </Link>
              <Link href="/app/memories" className="sketch-btn bg-paper-elevated px-4 py-2.5 text-sm">
                Time Machine
              </Link>
              <Link href="/app/followers" className="sketch-btn bg-paper-elevated px-4 py-2.5 text-sm">
                Followers
              </Link>
              <Link href="/app/stats" className="sketch-btn bg-paper-elevated px-4 py-2.5 text-sm">
                Stats
              </Link>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-ink-faint font-mono pt-2">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5" />
            Supported: up to 2 GB · max 200,000 entries
          </span>
          <Link href="/app/data" className="hover:text-sketch-rose underline">
            Manage stored imports
          </Link>
        </div>

        <DisclaimerBanner />
      </div>
    </AppShell>
  );
}
