"use client";

import type { ContentAccessResponse } from "@itqan/shared";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatFileSize, msUntilRefresh } from "@/lib/course-viewer";
import { cn } from "@/lib/utils";

type PdfDocProxy = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageProxy>;
  destroy?: () => Promise<void>;
};

type PdfPageProxy = {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: number[];
    canvas?: HTMLCanvasElement;
  }) => { promise: Promise<void>; cancel: () => void };
};

type FileViewerProps = {
  access: ContentAccessResponse;
  onRefreshAccess: () => Promise<unknown>;
};

const MIN_ZOOM = 50;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;

export function FileViewer({ access, onRefreshAccess }: FileViewerProps) {
  const t = useTranslations("courseViewer.pdf");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const onRefreshRef = useRef(onRefreshAccess);
  onRefreshRef.current = onRefreshAccess;

  // Keep short-lived document links fresh while the student reads.
  useEffect(() => {
    if (!access.expiresAt) return;
    const delay = msUntilRefresh(access.expiresAt);
    const timer = window.setTimeout(() => {
      void onRefreshRef.current();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [access.expiresAt]);

  const isPdf = access.mimeType === "application/pdf" && Boolean(access.viewUrl);
  const isImage = access.mimeType.startsWith("image/") && Boolean(access.viewUrl);
  const canDownload = Boolean(access.downloadUrl);

  // Download-only files (DOCX, PPTX, etc.)
  if (!isPdf && !isImage) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
            <FileText className="size-7" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h2 className="font-display text-[19px] font-semibold text-foreground">
              {t("downloadOnlyTitle")}
            </h2>
            <p className="text-[14.5px] font-medium text-foreground">
              <bdi>{access.fileName}</bdi>
              {access.fileSize > 0 ? (
                <span dir="ltr" className="ms-2 font-code text-[13px] text-muted-foreground">
                  ({formatFileSize(access.fileSize)})
                </span>
              ) : null}
            </p>
            <p className="text-[14.5px] leading-relaxed text-muted-foreground">
              {t("downloadOnlyBody")}
            </p>
          </div>
          {canDownload && access.downloadUrl ? (
            <Button asChild variant="primary">
              <a href={access.downloadUrl} download={access.fileName}>
                <Download className="size-4" aria-hidden="true" />
                <span>{t("download")}</span>
              </a>
            </Button>
          ) : (
            <Badge variant="default">
              <Eye className="size-3.5" aria-hidden="true" />
              {t("viewOnlyBadge")}
            </Badge>
          )}
        </CardContent>
      </Card>
    );
  }

  // Inline image preview
  if (isImage && access.viewUrl) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-low px-4 py-3">
          <div className="min-w-0 flex items-center gap-2">
            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate font-display text-[14.5px] font-semibold text-foreground">
              <bdi>{access.fileName}</bdi>
            </span>
            {access.fileSize > 0 ? (
              <span dir="ltr" className="shrink-0 font-code text-[12.5px] text-muted-foreground">
                {formatFileSize(access.fileSize)}
              </span>
            ) : null}
          </div>
          {canDownload && access.downloadUrl ? (
            <Button asChild size="sm" variant="outline">
              <a href={access.downloadUrl} download={access.fileName}>
                <Download className="size-4" aria-hidden="true" />
                <span>{t("download")}</span>
              </a>
            </Button>
          ) : (
            <Badge variant="default">
              <Eye className="size-3.5" aria-hidden="true" />
              {t("viewOnlyBadge")}
            </Badge>
          )}
        </div>
        <div
          className="flex justify-center bg-surface-high/60 p-4"
          onContextMenu={canDownload ? undefined : (e) => e.preventDefault()}
        >
          <img
            src={access.viewUrl}
            alt={access.fileName}
            draggable={canDownload}
            className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
          />
        </div>
      </div>
    );
  }

  // Inline PDF viewer powered by pdfjs-dist (FR-C04: downloadUrl === null hides download button completely)
  return (
    <StudentPdfViewer
      url={access.viewUrl!}
      fileName={access.fileName}
      fileSize={access.fileSize}
      downloadUrl={access.downloadUrl}
      onRetry={() => void onRefreshAccess()}
      retryLabel={tCommon("retry")}
      formatNumber={(n) => format.number(n)}
    />
  );
}

function StudentPdfViewer({
  url,
  fileName,
  fileSize,
  downloadUrl,
  onRetry,
  retryLabel,
  formatNumber,
}: {
  url: string;
  fileName: string;
  fileSize: number;
  downloadUrl: string | null;
  onRetry: () => void;
  retryLabel: string;
  formatNumber: (n: number) => string;
}) {
  const t = useTranslations("courseViewer.pdf");

  const [doc, setDoc] = useState<PdfDocProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pageRendering, setPageRendering] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    setStageWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? el.clientWidth);
      if (w > 0) setStageWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document via client-only dynamic import of pdfjs-dist.
  useEffect(() => {
    let alive = true;
    let loadingTask: { promise: Promise<unknown>; destroy?: () => Promise<void> } | null = null;
    let activeDoc: PdfDocProxy | null = null;
    setLoading(true);
    setFailed(false);
    setDoc(null);
    setPage(1);

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const task = pdfjs.getDocument({
          url,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        }) as unknown as {
          promise: Promise<unknown>;
          destroy?: () => Promise<void>;
        };
        loadingTask = task;
        const loaded = (await task.promise) as PdfDocProxy;
        if (!alive) {
          void loaded.destroy?.();
          return;
        }
        activeDoc = loaded;
        setDoc(loaded);
        setNumPages(loaded.numPages);
        setLoading(false);
      } catch {
        if (!alive) return;
        setLoading(false);
        setFailed(true);
      }
    })();

    return () => {
      alive = false;
      void activeDoc?.destroy?.();
      void loadingTask?.destroy?.();
    };
  }, [url]);

  // Render active page to high-DPI canvas.
  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel: () => void } | null = null;
    setPageRendering(true);

    (async () => {
      try {
        const p = await doc.getPage(Math.max(1, Math.min(doc.numPages, page)));
        if (cancelled || !canvasRef.current) return;
        const base = p.getViewport({ scale: 1 });
        const avail = Math.max(240, (stageWidth || stageRef.current?.clientWidth || 680) - 32);
        const targetCssWidth = Math.min(820, avail) * (zoom / 100);
        const viewport = p.getViewport({ scale: targetCssWidth / base.width });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        // PDF.js draws each glyph at an explicit left-aligned x coordinate and assumes LTR canvas
        // text direction; under <html dir="rtl"> Canvas2D inherits "rtl" and anchors glyphs on the
        // right edge, scrambling kerning and overlapping characters.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.direction = "ltr";
        ctx.textAlign = "left";
        renderTask = p.render({
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
          canvas,
        });
        await renderTask.promise;
        if (!cancelled) setPageRendering(false);
      } catch {
        if (!cancelled) setPageRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore cancellation errors
      }
    };
  }, [doc, page, zoom, stageWidth]);

  const canDownload = Boolean(downloadUrl);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-low px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate font-display text-[14.5px] font-semibold text-foreground">
            <bdi>{fileName}</bdi>
          </span>
          {fileSize > 0 ? (
            <span dir="ltr" className="hidden shrink-0 font-code text-[12.5px] text-muted-foreground sm:inline">
              {formatFileSize(fileSize)}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Page navigation */}
          {numPages > 0 ? (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-surface px-1 py-0.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label={t("prevPage")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-surface-low disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronLeft className="flip-rtl size-4" aria-hidden="true" />
              </button>
              <span className="px-2 text-[13px] font-medium text-foreground nums">
                {t("pageOf", {
                  page: formatNumber(page),
                  total: formatNumber(numPages),
                })}
              </span>
              <button
                type="button"
                disabled={page >= numPages}
                onClick={() => setPage((p) => Math.min(numPages, p + 1))}
                aria-label={t("nextPage")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-surface-low disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight className="flip-rtl size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Zoom controls */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface px-1 py-0.5">
            <button
              type="button"
              disabled={zoom <= MIN_ZOOM}
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
              aria-label={t("zoomOut")}
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-surface-low disabled:pointer-events-none disabled:opacity-40"
            >
              <ZoomOut className="size-4" aria-hidden="true" />
            </button>
            <span dir="ltr" className="min-w-11 text-center font-code text-[12.5px] font-medium text-foreground">
              {zoom}%
            </span>
            <button
              type="button"
              disabled={zoom >= MAX_ZOOM}
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
              aria-label={t("zoomIn")}
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-surface-low disabled:pointer-events-none disabled:opacity-40"
            >
              <ZoomIn className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Policy gate: view_only hides download button completely (FR-C04) */}
          {canDownload && downloadUrl ? (
            <Button asChild size="sm" variant="primary">
              <a href={downloadUrl} download={fileName}>
                <Download className="size-4" aria-hidden="true" />
                <span>{t("download")}</span>
              </a>
            </Button>
          ) : (
            <Badge variant="default">
              <Eye className="size-3.5" aria-hidden="true" />
              {t("viewOnlyBadge")}
            </Badge>
          )}
        </div>
      </div>

      {/* PDF Canvas stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        onContextMenu={canDownload ? undefined : (e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "PageDown" && numPages > 0) {
            e.preventDefault();
            setPage((p) => Math.min(numPages, p + 1));
          } else if (e.key === "PageUp" && numPages > 0) {
            e.preventDefault();
            setPage((p) => Math.max(1, p - 1));
          }
        }}
        className="flex min-h-[420px] max-h-[78vh] justify-center overflow-auto bg-surface-high/70 p-4 outline-none"
      >
        {failed ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <AlertCircle className="size-8 text-error" aria-hidden="true" />
            <p className="font-display text-[16px] font-semibold text-foreground">{t("renderFailed")}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" variant="outline" onClick={onRetry}>
                {retryLabel}
              </Button>
              {canDownload && downloadUrl ? (
                <Button asChild size="sm" variant="primary">
                  <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" aria-hidden="true" />
                    <span>{t("openFallback")}</span>
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-16 text-[14.5px] font-medium text-muted-foreground">
            {t("loading")}
          </div>
        ) : (
          <div
            className={cn(
              "h-fit bg-white shadow-md transition-opacity",
              pageRendering && "opacity-75",
            )}
          >
            <canvas ref={canvasRef} dir="ltr" className="block max-w-none" />
          </div>
        )}
      </div>
    </div>
  );
}
