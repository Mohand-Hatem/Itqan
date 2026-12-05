"use client";

import type { ContentAccessResponse, ContentItemResponse } from "@itqan/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchApi } from "./browser-api";
import { normalizeDigits } from "./codes";
import { COURSES_KEY } from "./courses";
import { checkFile, fileMime, type FileRefusal, putToStorage, sendFile, UploadFailure, uploadKind } from "./uploads";

// Staff file & video review helpers (file-review.html, video-review.html) and "Replace file".

export type FilePreviewKind = "pdf" | "image" | "slides" | "doc";

export const REVIEW_ZOOMS = [50, 75, 100, 125, 150, 200] as const;
export const VIDEO_SPEEDS = [1, 1.25, 1.5, 2] as const;

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export function isDownloadOnlyMime(mimeType: string): boolean {
  return mimeType === DOCX_MIME || mimeType === PPTX_MIME;
}

export function filePreviewKind(mimeType: string): FilePreviewKind {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType === PPTX_MIME) return "slides";
  return "doc";
}

export function mimeLabel(mimeType: string): string {
  switch (mimeType) {
    case "application/pdf":
      return "PDF";
    case "image/png":
      return "PNG";
    case "image/jpeg":
      return "JPEG";
    case "image/webp":
      return "WebP";
    case PPTX_MIME:
      return "PowerPoint";
    case DOCX_MIME:
      return "Word";
    case "video/mp4":
      return "MP4";
    default:
      return mimeType.split("/").pop()?.toUpperCase() || "FILE";
  }
}

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function lastMinuteStart(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.max(0, Math.floor(durationSec - 60));
}

/** Up to 5 evenly spaced jump points across a video, ending at the last minute (or end-1s for short clips). */
export function frameTimestamps(durationSec: number): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [0];
  const endTarget = durationSec > 75 ? Math.floor(durationSec - 60) : Math.max(0, Math.floor(durationSec * 0.9));
  const raw = [
    0,
    Math.floor(durationSec * 0.25),
    Math.floor(durationSec * 0.5),
    Math.floor(durationSec * 0.75),
    endTarget,
  ];
  return Array.from(new Set(raw)).sort((a, b) => a - b);
}

export function parsePageInput(raw: string, maxPages: number, fallback: number): number {
  const normalized = normalizeDigits(raw.trim());
  const parsed = /^\d+$/.test(normalized) ? Number(normalized) : Number.NaN;
  if (!Number.isInteger(parsed)) return fallback;
  return Math.max(1, Math.min(Math.max(1, maxPages), parsed));
}

export function stepZoom(current: number, delta: -1 | 0 | 1): number {
  if (delta === 0) return 100;
  const idx = REVIEW_ZOOMS.indexOf(current as (typeof REVIEW_ZOOMS)[number]);
  const base = idx >= 0 ? idx : 2;
  return REVIEW_ZOOMS[Math.max(0, Math.min(REVIEW_ZOOMS.length - 1, base + delta))]!;
}

export const ACCESS_KEY = (itemId: string) => ["content-access", itemId] as const;

export function useContentAccess(itemId: string, enabled: boolean) {
  return useQuery({
    queryKey: ACCESS_KEY(itemId),
    queryFn: () => fetchApi<ContentAccessResponse>(`/content-items/${encodeURIComponent(itemId)}/access`),
    enabled,
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export type ReplaceError = FileRefusal | UploadFailure["reason"] | "WRONG_KIND";

/** Uploads a replacement file and attaches it to an existing content item via PATCH /content-items/:id. */
export function useReplaceItemFile(courseId: string, itemId: string, expectedKind: "file" | "video") {
  const client = useQueryClient();
  const [replacing, setReplacing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<ReplaceError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setReplacing(false);
    setProgress(0);
  }, []);

  const replace = useCallback(
    async (file: File): Promise<ContentItemResponse | null> => {
      setError(null);
      const refusal = checkFile(file, "content");
      if (refusal) {
        setError(refusal);
        return null;
      }
      if (uploadKind(fileMime(file)) !== expectedKind) {
        setError("WRONG_KIND");
        return null;
      }

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setReplacing(true);
      setProgress(0);
      try {
        const asset = await sendFile(
          file,
          "content",
          { api: fetchApi, put: putToStorage },
          (p) => setProgress(p),
          ctrl.signal,
        );
        const updated = await fetchApi<ContentItemResponse>(
          `/content-items/${encodeURIComponent(itemId)}`,
          { assetId: asset.id },
          "PATCH",
        );
        await Promise.all([
          client.invalidateQueries({ queryKey: ["content", courseId] }),
          client.invalidateQueries({ queryKey: COURSES_KEY }),
          client.invalidateQueries({ queryKey: ACCESS_KEY(itemId) }),
        ]);
        setReplacing(false);
        setProgress(0);
        return updated;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return null;
        setReplacing(false);
        setError(e instanceof UploadFailure ? e.reason : "failed");
        return null;
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null;
      }
    },
    [client, courseId, expectedKind, itemId],
  );

  return { replace, cancel, replacing, progress, error, clearError: () => setError(null) };
}
