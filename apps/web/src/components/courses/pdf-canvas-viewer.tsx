"use client";

import { ExternalLink } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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

/**
 * file-review.html PDF canvas viewer powered by pdfjs-dist (loaded client-side only).
 * Falls back cleanly to an "Open in a new tab" button if the file cannot be drawn in canvas.
 */
export function PdfCanvasViewer({
  url,
  page,
  zoom,
  onPageChange,
  onPagesLoaded,
  stageRef,
}: {
  url: string;
  page: number;
  zoom: number;
  onPageChange: (next: number) => void;
  onPagesLoaded: (count: number) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  const t = useTranslations("review.file");
  const format = useFormatter();

  const [doc, setDoc] = useState<PdfDocProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pageRendering, setPageRendering] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);

  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const onPagesLoadedRef = useRef(onPagesLoaded);
  onPagesLoadedRef.current = onPagesLoaded;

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
  }, [stageRef]);

  // Load PDF document when signed URL changes.
  useEffect(() => {
    let alive = true;
    let loadingTask: { promise: Promise<unknown>; destroy?: () => Promise<void> } | null = null;
    let activeDoc: PdfDocProxy | null = null;
    setLoading(true);
    setFailed(false);
    setDoc(null);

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
        onPagesLoadedRef.current(loaded.numPages);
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
    if (!doc || !mainCanvasRef.current) return;
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel: () => void } | null = null;
    setPageRendering(true);

    (async () => {
      try {
        const p = await doc.getPage(Math.max(1, Math.min(doc.numPages, page)));
        if (cancelled || !mainCanvasRef.current) return;
        const base = p.getViewport({ scale: 1 });
        const avail = Math.max(220, (stageWidth || stageRef.current?.clientWidth || 544) - 44);
        const targetCssWidth = Math.min(500, avail) * (zoom / 100);
        const viewport = p.getViewport({ scale: targetCssWidth / base.width });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = mainCanvasRef.current;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        // PDF.js assumes LTR Canvas2D glyph alignment; under <html dir="rtl"> Canvas2D inherits
        // "rtl" and anchors each glyph on the right edge, scrambling kerning and overlapping text.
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
  }, [doc, page, zoom, stageWidth, stageRef]);

  if (failed) {
    return (
      <div className="col-span-full grid place-items-center content-center gap-3 p-8 text-center">
        <b className="font-display text-lg text-ink">{t("pdfFallbackTitle")}</b>
        <p className="max-w-[44ch] text-sm text-ink-2">{t("pdfFallbackBody")}</p>
        <Button asChild size="sm">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden />
            {t("openNewTab")}
          </a>
        </Button>
      </div>
    );
  }

  return (
    <>
      <nav
        aria-label={t("pagesLabel")}
        className="grid content-start gap-2.5 overflow-y-auto bg-[#DDD3BD] px-2.5 py-3 max-[680px]:hidden"
      >
        {doc &&
          Array.from({ length: Math.min(numPages, 40) }, (_, i) => i + 1).map((n) => (
            <PdfThumb
              key={n}
              doc={doc}
              pageNumber={n}
              active={n === page}
              label={t("pageAria", { n: format.number(n) })}
              display={format.number(n)}
              onPick={() => onPageChange(n)}
            />
          ))}
      </nav>

      <div
        ref={stageRef}
        tabIndex={0}
        aria-label={t("previewLabel")}
        onKeyDown={(e) => {
          if (e.key === "PageDown") {
            e.preventDefault();
            onPageChange(Math.min(numPages || 1, page + 1));
          } else if (e.key === "PageUp") {
            e.preventDefault();
            onPageChange(Math.max(1, page - 1));
          }
        }}
        className="grid content-start [justify-items:safe_center] overflow-auto p-[22px] outline-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-blue max-[680px]:p-3"
      >
        {loading ? (
          <div className="grid h-[420px] place-items-center text-sm font-semibold text-ink-2">{t("loadingPdf")}</div>
        ) : (
          <div className={cn("bg-paper shadow-[0_2px_10px_rgba(26,23,18,.2)] transition-opacity", pageRendering && "opacity-75")}>
            <canvas ref={mainCanvasRef} dir="ltr" className="block max-w-none" />
          </div>
        )}
      </div>
    </>
  );
}

function PdfThumb({
  doc,
  pageNumber,
  active,
  label,
  display,
  onPick,
}: {
  doc: PdfDocProxy;
  pageNumber: number;
  active: boolean;
  label: string;
  display: string;
  onPick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel: () => void } | null = null;
    (async () => {
      try {
        const p = await doc.getPage(pageNumber);
        if (cancelled || !ref.current) return;
        const base = p.getViewport({ scale: 1 });
        const viewport = p.getViewport({ scale: 84 / base.width });
        const canvas = ref.current;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.direction = "ltr";
        ctx.textAlign = "left";
        renderTask = p.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch {
        // Ignore thumbnail cancel/error
      }
    })();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore
      }
    };
  }, [doc, pageNumber]);

  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={active ? "true" : undefined}
      aria-label={label}
      className={cn(
        "grid cursor-pointer justify-items-center gap-1 rounded-[6px] border-2 border-transparent bg-transparent p-0.5 text-xs text-ink-2 tabular-nums focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-blue",
        active && "border-ink bg-[rgba(255,253,248,.5)] font-bold text-ink",
      )}
    >
      <canvas ref={ref} dir="ltr" className="block w-full rounded-[3px] bg-paper shadow-[0_1px_3px_rgba(26,23,18,.25)]" />
      <span>{display}</span>
    </button>
  );
}
