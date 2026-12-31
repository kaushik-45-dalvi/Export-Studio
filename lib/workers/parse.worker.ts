/// <reference lib="webworker" />

import { parseInstagramZipBytes } from "@/lib/zip/parse-archive";
import { ZIP_LIMITS } from "@/lib/zip/reader";
import type { ParsedExportResult } from "@/lib/parsers";

export type WorkerInMessage =
  | { type: "parse"; file: File }
  | { type: "cancel" };

export type WorkerOutMessage =
  | {
      type: "progress";
      stage: "reading" | "validating" | "parsing" | "done";
      percent: number;
      detail: string;
    }
  | { type: "result"; data: ParsedExportResult }
  | {
      type: "error";
      code: "html_export" | "invalid_zip" | "security_limit" | "cancelled";
      message: string;
    };

let cancelled = false;

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === "cancel") {
    cancelled = true;
    return;
  }

  if (msg.type !== "parse") return;
  cancelled = false;

  const file = msg.file;
  if (file.size > ZIP_LIMITS.MAX_FILE_SIZE_BYTES) {
    self.postMessage({
      type: "error",
      code: "security_limit",
      message: "File exceeds the 2 GB maximum upload limit.",
    } satisfies WorkerOutMessage);
    return;
  }

  try {
    self.postMessage({
      type: "progress",
      stage: "reading",
      percent: 12,
      detail: `Reading ${file.name} locally in memory...`,
    } satisfies WorkerOutMessage);

    const buffer = new Uint8Array(await file.arrayBuffer());
    const outcome = parseInstagramZipBytes(buffer, {
      fileName: file.name,
      isCancelled: () => cancelled,
      onProgress(stage, percent, detail) {
        self.postMessage({ type: "progress", stage, percent, detail } satisfies WorkerOutMessage);
      },
    });

    if (!outcome.ok) {
      self.postMessage({
        type: "error",
        code: outcome.code,
        message: outcome.message,
      } satisfies WorkerOutMessage);
      return;
    }

    self.postMessage({ type: "result", data: outcome.data } satisfies WorkerOutMessage);
  } catch {
    self.postMessage({
      type: "error",
      code: "invalid_zip",
      message: "Could not open this ZIP file. Make sure it is a valid, uncorrupted Instagram export.",
    } satisfies WorkerOutMessage);
  }
};
