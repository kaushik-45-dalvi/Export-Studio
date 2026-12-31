"use client";

import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Database, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { db, deleteAllLocalData, deleteImportFromDB } from "@/lib/db/dexie";
import { clearSessionZips } from "@/lib/zip/extract-media";
import { formatBytes } from "@/lib/zip/reader";

export default function DataPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), []) ?? [];
  const [notice, setNotice] = useState<string | null>(null);

  const handleDeleteOne = async (id: string, label: string) => {
    if (!window.confirm(`Delete snapshot "${label}" from this device?`)) return;
    await deleteImportFromDB(id);
    setNotice(`Deleted "${label}" from local IndexedDB.`);
  };

  const handleDeleteAll = async () => {
    if (
      !window.confirm(
        "Delete ALL locally stored imports, Cache Storage, and session files? This cannot be undone."
      )
    ) {
      return;
    }
    await deleteAllLocalData();
    clearSessionZips();
    setNotice("All local data, IndexedDB tables, and Cache Storage have been cleared.");
  };

  return (
    <AppShell
      title="Local Data Management"
      subtitle="Everything below lives only in your browser's IndexedDB on this device."
    >
      <div className="space-y-6">
        {notice && (
          <div className="sketch-card-static p-4 flex items-center gap-2 text-sm text-ink">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-mono text-ink-soft">
            <Database className="h-4 w-4 text-sketch-rose" />
            <span>{imports.length} stored snapshot(s)</span>
          </div>

          <div className="flex gap-2">
            <Link href="/app/import" className="sketch-btn bg-paper-elevated px-3.5 py-2 text-xs">
              <Upload className="h-3.5 w-3.5" />
              Import New
            </Link>
            <button
              type="button"
              disabled={imports.length === 0}
              onClick={handleDeleteAll}
              className="sketch-btn bg-paper-elevated px-3.5 py-2 text-xs text-sketch-rose"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All Data
            </button>
          </div>
        </div>

        {imports.length === 0 ? (
          <div className="sketch-card-static p-10 text-center space-y-3">
            <p className="text-xl font-bold">Your device is clean</p>
            <p className="text-sm text-ink-soft">
              No Instagram exports are stored in IndexedDB right now.
            </p>
          </div>
        ) : (
          <div className="sketch-card-static overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b-2 border-ink bg-paper-muted text-xs font-mono uppercase text-ink-soft">
                <tr>
                  <th className="px-4 py-3">Label</th>
                  <th className="px-4 py-3">Imported</th>
                  <th className="px-4 py-3">ZIP Size</th>
                  <th className="px-4 py-3">Counts</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {imports.map((imp) => (
                  <tr
                    key={imp.id}
                    className="border-b border-dashed border-ink/20 last:border-0"
                  >
                    <td className="px-4 py-3 font-bold">{imp.label}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">
                      {new Date(imp.importedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">
                      {formatBytes(imp.fileSizeBytes)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">
                      {imp.counts.followers} followers · {imp.counts.posts + imp.counts.reels + imp.counts.stories} media
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteOne(imp.id, imp.label)}
                        className="inline-flex items-center gap-1 rounded-lg border border-ink/30 px-2.5 py-1 text-xs font-medium text-sketch-rose hover:bg-sketch-rose/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
