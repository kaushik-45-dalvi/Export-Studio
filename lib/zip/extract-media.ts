import { zipSync, unzipSync, strToU8 } from "fflate";
import { detectMediaMimeByMagicBytes, validateZipEntryPath } from "./reader";

/**
 * In-memory map of last uploaded ZIP File per importId for lazy media previews
 * during the active browser session (FR-MED-01, FR-MED-05).
 */
const sessionZipFiles = new Map<string, File>();

export function registerSessionZip(importId: string, file: File): void {
  sessionZipFiles.set(importId, file);
}

export function getSessionZip(importId: string): File | undefined {
  return sessionZipFiles.get(importId);
}

export function clearSessionZips(): void {
  sessionZipFiles.clear();
}

export async function extractMediaBlobFromSessionZip(
  importId: string,
  filePath: string
): Promise<Blob | null> {
  const file = sessionZipFiles.get(importId);
  if (!file) return null;

  const check = validateZipEntryPath(filePath);
  if (!check.safe) return null;

  const normalizedTarget = filePath.replace(/\\/g, "/");
  const buffer = new Uint8Array(await file.arrayBuffer());
  const extracted = unzipSync(buffer, {
    filter(entry) {
      return entry.name.replace(/\\/g, "/") === normalizedTarget;
    },
  });

  const data = extracted[filePath] ?? Object.values(extracted)[0];
  if (!data) return null;

  const mime = detectMediaMimeByMagicBytes(data);
  if (!mime) return null;
  return new Blob([data], { type: mime });
}

export async function createBulkMediaZip(
  importId: string,
  items: Array<{ filePath: string; caption: string; type: string }>
): Promise<Blob> {
  const file = sessionZipFiles.get(importId);
  const outFiles: Record<string, Uint8Array> = {};

  if (file) {
    const wanted = new Set(items.map((i) => i.filePath.replace(/\\/g, "/")));
    const buffer = new Uint8Array(await file.arrayBuffer());
    const extracted = unzipSync(buffer, {
      filter(entry) {
        return wanted.has(entry.name.replace(/\\/g, "/"));
      },
    });
    for (const [name, bytes] of Object.entries(extracted)) {
      if (validateZipEntryPath(name).safe) {
        outFiles[name] = bytes;
      }
    }
  }

  // Always include a manifest JSON so even synthetic exports download cleanly
  outFiles["manifest.json"] = strToU8(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        itemCount: items.length,
        items: items.map((i) => ({ type: i.type, filePath: i.filePath, caption: i.caption })),
      },
      null,
      2
    )
  );

  const zipped = zipSync(outFiles, { level: 0 });
  return new Blob([zipped], { type: "application/zip" });
}
