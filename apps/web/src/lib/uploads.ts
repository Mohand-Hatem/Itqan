"use client";

import { type ContentItemResponse, type MediaAssetResponse, type UploadCreateResponse, uploadRejection } from "@itqan/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError, fetchApi } from "./browser-api";
import { COURSES_KEY } from "./courses";
import type { FlatRow } from "./content";

// Upload into the course tree (step 7.3): POST /uploads → PUT to R2 → POST /uploads/:id/confirm → POST /content-items.
// Academy images (step 7.12) take the same first three steps with purpose "public".

/** Some browsers give Word and PowerPoint files no type; the API needs one, so it comes from the extension. */
const BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
};

export const fileMime = (f: Pick<File, "name" | "type">) =>
  f.type ? f.type.toLowerCase() : (BY_EXTENSION[f.name.split(".").pop()!.toLowerCase()] ?? "");

/** The file picker's accept list: every allowed type, or only a video's or a file's. */
export const accept = (kind?: "video" | "file") =>
  Object.entries(BY_EXTENSION)
    .filter(([, mime]) => !kind || uploadKind(mime) === kind)
    .flatMap(([ext, mime]) => [`.${ext}`, mime])
    .join(",");

export type FileRefusal = "UPLOAD_TYPE_NOT_ALLOWED" | "UPLOAD_TOO_LARGE" | "UPLOAD_EMPTY";

type Purpose = "content" | "public";

/** The API's own check, run in the browser first so a refused file is never sent. */
export function checkFile(f: Pick<File, "name" | "type" | "size">, purpose: Purpose = "content"): FileRefusal | null {
  const rejected = uploadRejection({ mimeType: fileMime(f), size: f.size, purpose });
  if (rejected) return rejected as FileRefusal;
  return f.size === 0 ? "UPLOAD_EMPTY" : null;
}

export const uploadKind = (mime: string) => (mime === "video/mp4" ? "video" : "file");

/** The new item's title: the file name without its extension. */
export const titleOf = (name: string) => (name.lastIndexOf(".") > 0 ? name.slice(0, name.lastIndexOf(".")) : name);

/** Why an upload did not finish: the stored file did not match, the send broke off, or anything else. */
export class UploadFailure extends Error {
  constructor(readonly reason: "mismatch" | "stopped" | "failed") {
    super(reason);
  }
}

type Put = (url: string, file: File, type: string, progress: (p: number) => void, signal: AbortSignal) => Promise<void>;

const aborted = () => new DOMException("Upload cancelled", "AbortError");

type Io = { api: typeof fetchApi; put: Put };
type Step = <T>(run: () => Promise<T>, onError: (e: unknown) => UploadFailure) => Promise<T>;

const stepper =
  (signal: AbortSignal): Step =>
  async (run, onError) => {
    if (signal.aborted) throw aborted();
    try {
      return await run();
    } catch (e) {
      if (signal.aborted) throw aborted();
      throw onError(e);
    }
  };
const failed = () => new UploadFailure("failed");

/** POST /uploads → PUT to R2 → confirm. Progress runs 0–1 while the file goes to R2; cancelling throws an AbortError. */
export async function sendFile(file: File, purpose: Purpose, io: Io, progress: (p: number) => void, signal: AbortSignal, step = stepper(signal)) {
  const mimeType = fileMime(file);
  const link = await step(() => io.api<UploadCreateResponse>("/uploads", { fileName: file.name, mimeType, size: file.size, purpose }), failed);
  await step(() => io.put(link.uploadUrl, file, mimeType, progress, signal), () => new UploadFailure("stopped"));
  return step(
    () => io.api<MediaAssetResponse>(`/uploads/${link.asset.id}/confirm`, undefined, "POST"),
    (e) => new UploadFailure(e instanceof ApiError && (e.body as { reason?: string } | null)?.reason === "UPLOAD_MISMATCH" ? "mismatch" : "failed"),
  );
}

/** One file into the course tree, start to end: sendFile, then POST /content-items. */
export async function runUpload(
  job: { courseId: string; parentId: string | null; file: File },
  io: Io,
  progress: (p: number) => void,
  signal: AbortSignal,
): Promise<ContentItemResponse> {
  const { file } = job;
  const step = stepper(signal);
  const asset = await sendFile(file, "content", io, progress, signal, step);
  return step(
    () =>
      io.api<ContentItemResponse>("/content-items", {
        courseId: job.courseId,
        parentId: job.parentId,
        kind: uploadKind(fileMime(file)),
        title: titleOf(file.name),
        assetId: asset.id,
      }),
    failed,
  );
}

/** The browser's PUT straight to R2. XMLHttpRequest, because fetch reports no upload progress. */
export const putToStorage: Put = (url, file, type, progress, signal) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", type);
    xhr.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(aborted());
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });

export type Upload = {
  /** "upload:…": never an item id. */
  id: string;
  file: File;
  parentId: string | null;
  kind: "video" | "file";
  title: string;
  /** 0–1 */
  progress: number;
  failed: UploadFailure["reason"] | null;
};

export const isUploadId = (id: string | null) => !!id?.startsWith("upload:");

/**
 * Uploads running on this page. A finished one leaves the list, the tree reloads and `onDone` gets the new item.
 * shortcut: the list lives in this page only, so leaving the page mid-upload loses its row (the upload still
 * finishes while the tab is open); a module-level store would keep it if that matters.
 */
export function useUploads(courseId: string, onDone: (item: ContentItemResponse, upload: Upload) => void) {
  const client = useQueryClient();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const stops = useRef(new Map<string, AbortController>());
  const done = useRef(onDone);
  done.current = onDone;
  const patch = (id: string, change: Partial<Upload> | null) =>
    setUploads((list) => (change ? list.map((u) => (u.id === id ? { ...u, ...change } : u)) : list.filter((u) => u.id !== id)));

  const run = (u: Upload) => {
    const stop = new AbortController();
    stops.current.set(u.id, stop);
    runUpload({ courseId, parentId: u.parentId, file: u.file }, { api: fetchApi, put: putToStorage }, (progress) => patch(u.id, { progress }), stop.signal)
      .then(async (item) => {
        await Promise.all([client.invalidateQueries({ queryKey: ["content", courseId] }), client.invalidateQueries({ queryKey: COURSES_KEY })]);
        patch(u.id, null);
        done.current(item, u);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        patch(u.id, { failed: e instanceof UploadFailure ? e.reason : "failed" });
      })
      .finally(() => stops.current.delete(u.id));
  };

  const start = (files: File[], parentId: string | null) => {
    const added = files.map<Upload>((file) => ({
      id: `upload:${crypto.randomUUID()}`,
      file,
      parentId,
      kind: uploadKind(fileMime(file)),
      title: titleOf(file.name),
      progress: 0,
      failed: null,
    }));
    setUploads((list) => [...list, ...added]);
    added.forEach(run);
    return added;
  };
  const retry = (u: Upload) => {
    const again = { ...u, progress: 0, failed: null };
    patch(u.id, again);
    run(again);
  };
  const cancel = (id: string) => {
    stops.current.get(id)?.abort();
    patch(id, null);
  };

  // "Keep this page open": the browser asks before a reload or close drops a running upload.
  const running = uploads.some((u) => !u.failed);
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  return { uploads, start, retry, cancel };
}

export type TreeEntry = FlatRow | { upload: Upload; depth: number };

/** The tree's rows with each upload last inside its place, one level in; hidden when its place is not on screen. */
export function placeUploads(rows: readonly FlatRow[], uploads: readonly Upload[]): TreeEntry[] {
  const out: TreeEntry[] = [];
  const open: FlatRow[] = [];
  const close = (above: number) => {
    while (open.length && open.at(-1)!.depth >= above) {
      const row = open.pop()!;
      for (const upload of uploads) if (upload.parentId === row.node.id) out.push({ upload, depth: row.depth + 1 });
    }
  };
  for (const row of rows) {
    close(row.depth);
    out.push(row);
    open.push(row);
  }
  close(1);
  for (const upload of uploads) if (upload.parentId === null) out.push({ upload, depth: 1 });
  return out;
}
