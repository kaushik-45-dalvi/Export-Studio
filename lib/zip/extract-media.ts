import { zipSync, unzipSync, strToU8 } from "fflate";
import {
  detectMediaMimeByMagicBytes,
  hasZipMagicBytes,
  validateZipEntryPath,
  validateZipEntrySizes,
  ZIP_LIMITS,
} from "./reader";

/**
 * Bounded in-memory map of uploaded ZIP Files per importId for lazy media previews
 * during the active browser session (FR-MED-01, FR-MED-05).
 */
const MAX_SESSION_ZIPS = 5;
const sessionZipFiles = new Map<string, File>();

export function registerSessionZip(importId: string, file: File): void {
  if (sessionZipFiles.size >= MAX_SESSION_ZIPS && !sessionZipFiles.has(importId)) {
    const oldest = sessionZipFiles.keys().next().value;
    if (oldest) sessionZipFiles.delete(oldest);
  }
  sessionZipFiles.set(importId, file);
}

export function getSessionZip(importId: string): File | undefined {
  return sessionZipFiles.get(importId);
}

export function removeSessionZip(importId: string): void {
  sessionZipFiles.delete(importId);
}

export function clearSessionZips(): void {
  sessionZipFiles.clear();
}

export async function extractMediaBlobFromSessionZip(
  importId: string,
  filePath: string
): Promise<Blob | null> {
  const file = sessionZipFiles.get(importId);
  if (!file || file.size > ZIP_LIMITS.MAX_FILE_SIZE_BYTES) return null;

  const check = validateZipEntryPath(filePath);
  if (!check.safe) return null;

  const normalizedTarget = filePath.replace(/\\/g, "/");
  const buffer = new Uint8Array(await file.arrayBuffer());
  if (!hasZipMagicBytes(buffer)) return null;

  let entryCount = 0;
  let matched = false;
  let extracted: Record<string, Uint8Array>;
  try {
    extracted = unzipSync(buffer, {
      filter(entry) {
        entryCount++;
        if (entryCount > ZIP_LIMITS.MAX_ENTRY_COUNT) return false;
        if (matched) return false;
        if (!validateZipEntryPath(entry.name).safe) return false;
        if (entry.name.replace(/\\/g, "/") !== normalizedTarget) return false;
        if (!validateZipEntrySizes(entry.size, entry.originalSize, false).safe) return false;
        matched = true;
        return true;
      },
    });
  } catch {
    return null;
  }

  const data = extracted[filePath] ?? Object.values(extracted)[0];
  if (!data || data.byteLength > ZIP_LIMITS.MAX_SINGLE_ENTRY_BYTES) return null;

  const mime = detectMediaMimeByMagicBytes(data);
  if (!mime) return null;
  return new Blob([new Uint8Array(data)], { type: mime });
}

export async function createBulkMediaZip(
  importId: string,
  items: Array<{ filePath: string; caption: string; type: string }>
): Promise<Blob> {
  const file = sessionZipFiles.get(importId);
  const outFiles: Record<string, Uint8Array> = {};

  if (file && file.size <= ZIP_LIMITS.MAX_FILE_SIZE_BYTES) {
    const wanted = new Set(
      items
        .map((i) => i.filePath.replace(/\\/g, "/"))
        .filter((p) => validateZipEntryPath(p).safe)
    );
    const buffer = new Uint8Array(await file.arrayBuffer());

    if (hasZipMagicBytes(buffer) && wanted.size > 0) {
      let entryCount = 0;
      let totalSelectedBytes = 0;
      try {
        const extracted = unzipSync(buffer, {
          filter(entry) {
            entryCount++;
            if (entryCount > ZIP_LIMITS.MAX_ENTRY_COUNT) return false;
            if (!validateZipEntryPath(entry.name).safe) return false;
            if (!wanted.has(entry.name.replace(/\\/g, "/"))) return false;
            if (!validateZipEntrySizes(entry.size, entry.originalSize, false).safe) return false;
            if (totalSelectedBytes + entry.originalSize > ZIP_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
              return false;
            }
            totalSelectedBytes += entry.originalSize;
            return true;
          },
        });

        let actualTotal = 0;
        for (const [name, bytes] of Object.entries(extracted)) {
          if (!validateZipEntryPath(name).safe) continue;
          if (bytes.byteLength > ZIP_LIMITS.MAX_SINGLE_ENTRY_BYTES) continue;
          if (!detectMediaMimeByMagicBytes(bytes)) continue;
          if (actualTotal + bytes.byteLength > ZIP_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) break;
          actualTotal += bytes.byteLength;
          outFiles[name] = bytes;
        }
      } catch {
        // Fall through cleanly with manifest only
      }
    }
  }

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
  return new Blob([new Uint8Array(zipped)], { type: "application/zip" });
}
