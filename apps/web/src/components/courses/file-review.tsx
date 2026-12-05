"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  FileText,
  Info,
  Link2,
  Monitor,
  Presentation,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { type TreeNode, useContentChange } from "@/lib/content";
import {
  filePreviewKind,
  isDownloadOnlyMime,
  mimeLabel,
  parsePageInput,
  stepZoom,
  useContentAccess,
} from "@/lib/review";
import { cn } from "@/lib/utils";
import { PdfCanvasViewer } from "./pdf-canvas-viewer";
import {
  type ChecklistItem,
  type FactRow,
  FactsCard,
  PublishActionsCard,
  PublishChecklistCard,
  ReviewBanners,
  ReviewHeader,
  reviewStateOf,
} from "./review-parts";
import { useContentToast, useSize } from "./tree-parts";

const ctl =
  "grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent text-paper hover:bg-[rgba(255,253,248,.12)] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent [&_svg]:size-5";

/** file-review.html: staff file review for PDF (pdfjs-dist canvas), images, and Word/PowerPoint. */
export function FileReview({
  courseId,
  courseTitle,
  node,
  parents,
  assetUses,
}: {
  courseId: string;
  courseTitle: string;
  node: TreeNode;
  parents: TreeNode[];
  assetUses: number;
}) {
  const t = useTranslations("review");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const size = useSize();
  const change = useContentChange(courseId);
  const contentToast = useContentToast();

  const asset = node.asset!;
  const state = reviewStateOf(node);
  const previewKind = filePreviewKind(asset.type);
  const downloadOnly = isDownloadOnlyMime(asset.type);
  const isPdf = previewKind === "pdf";
  const isImage = previewKind === "image";

  const access = useContentAccess(node.id, state === "ready" || state === "published");

  const [page, setPage] = useState(1);
  const [pageDraft, setPageDraft] = useState("1");
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const stageRef = useRef<HTMLDivElement>(null);
  const permHeadingRef = useRef<HTMLHeadingElement>(null);

  // Keep pageDraft synced with formatted current page when page changes via buttons/thumbnails.
  useEffect(() => {
    setPageDraft(format.number(page));
  }, [page, format]);

  // Reset checklist and preview state if the underlying asset is replaced.
  useEffect(() => {
    setPage(1);
    setNumPages(0);
    setZoom(100);
    setDims(null);
    setChecked({});
  }, [node.assetId]);

  const jumpBtn =
    "cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-blue underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue";

  const checklistItems: ChecklistItem[] = [
    {
      id: "opens",
      label: downloadOnly ? t("file.check.downloaded") : t("file.check.opens"),
      sub: isPdf && numPages > 0 ? t("file.check.pagesNote", { count: numPages, formatted: format.number(numPages) }) : undefined,
    },
    {
      id: "readable",
      label: t("file.check.readable"),
      sub: !downloadOnly ? (
        <button
          type="button"
          className={jumpBtn}
          onClick={() => {
            setZoom(150);
            stageRef.current?.focus({ preventScroll: true });
          }}
        >
          {t("file.check.zoom150")}
        </button>
      ) : undefined,
    },
    {
      id: "rightFile",
      label: t("file.check.rightFile"),
    },
    {
      id: "policy",
      label: t("file.check.policy"),
      sub: (
        <button
          type="button"
          className={jumpBtn}
          onClick={() => {
            permHeadingRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            permHeadingRef.current?.focus({ preventScroll: true });
          }}
        >
          {t("file.check.checkPolicy")}
        </button>
      ),
    },
  ];

  const allChecked = checklistItems.every((i) => Boolean(checked[i.id]));

  const publish = () => {
    change.mutate(
      { kind: "publish", id: node.id, published: true },
      {
        onSuccess: () => {
          toast(t("toast.publishedFile"), { icon: <Check /> });
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
        onError: contentToast.failed,
      },
    );
  };

  const setPolicy = (next: "view_only" | "downloadable") => {
    if (downloadOnly || !node.assetId || next === asset.downloadPolicy) return;
    change.mutate(
      { kind: "policy", assetId: node.assetId, downloadPolicy: next },
      {
        onSuccess: () => {
          toast(
            assetUses > 1 ? t("toast.policySavedShared", { count: assetUses }) : t("toast.policySaved"),
            { icon: <Check /> },
          );
        },
        onError: contentToast.failed,
      },
    );
  };

  const openFreshLink = async (kind: "view" | "download") => {
    const res = await access.refetch();
    const url = kind === "view" ? res.data?.viewUrl : res.data?.downloadUrl;
    if (!url) {
      toast(t("toast.linkFailed"));
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    toast(t("toast.freshLink"), { icon: <Check /> });
  };

  const uploadedDate = new Date(asset.uploadedAt);
  const uploadedWhen =
    now.getTime() - uploadedDate.getTime() < 7 * 86_400_000
      ? format.relativeTime(uploadedDate, now)
      : format.dateTime(uploadedDate, { day: "numeric", month: "short" });

  const effectivePolicy = downloadOnly ? "downloadable" : asset.downloadPolicy;
  const facts: FactRow[] = [
    { label: t("facts.name"), value: asset.name, ltr: true },
    { label: t("facts.type"), value: mimeLabel(asset.type) },
    { label: t("facts.size"), value: size(asset.size), num: true },
    ...(isPdf && numPages > 0 ? [{ label: t("facts.pages"), value: format.number(numPages), num: true }] : []),
    ...(isImage && dims ? [{ label: t("facts.dims"), value: `${dims.w} × ${dims.h}`, ltr: true }] : []),
    {
      label: t("facts.uploadedBy"),
      value: asset.uploadedBy ? (
        <>
          <bdi>{asset.uploadedBy.name}</bdi>
          {" · "}
          {uploadedWhen}
        </>
      ) : (
        uploadedWhen
      ),
    },
    {
      label: t("facts.studentsCan"),
      value: effectivePolicy === "downloadable" ? t("facts.openAndSave") : t("facts.openInlineOnly"),
    },
    { label: t("facts.openLink"), value: t("facts.signed5m") },
    { label: t("facts.watermark"), value: t("facts.watermarkVideosOnly") },
  ];

  const showViewer = state !== "failed";

  return (
    <section aria-labelledby="t-review" className="pb-6">
      <ReviewHeader
        courseId={courseId}
        courseTitle={courseTitle}
        node={node}
        parents={parents}
        kind="file"
        state={state}
      />

      <ReviewBanners
        courseId={courseId}
        itemId={node.id}
        kind="file"
        state={state}
        parentTitle={parents.at(-1)?.title}
        onReplaced={() => setChecked({})}
      />

      <div className="mt-[18px] grid grid-cols-[minmax(0,1.75fr)_minmax(310px,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-1">
        {/* Left/main column: viewer or download-only card */}
        {showViewer && (
          <section
            aria-label={t("file.viewerLabel")}
            className="sticky top-4 max-[1150px]:static"
          >
            {state === "pending" ? (
              <div className="overflow-hidden rounded-card bg-ink shadow-raised">
                <div className="flex min-h-14 items-center px-3.5 text-paper">
                  <span dir="ltr" className="truncate text-[13px] text-[#E9E1CF]">
                    {asset.name}
                  </span>
                </div>
                <div className="grid h-[380px] place-items-center content-center gap-3 bg-[rgba(26,23,18,.88)] p-5 text-center text-paper">
                  <b className="font-display text-xl">{t("pending.title")}</b>
                  <p className="max-w-[46ch] text-sm text-[#E9E1CF]">{t("pending.body")}</p>
                </div>
              </div>
            ) : downloadOnly ? (
              <div
                role="region"
                aria-labelledby="h-noview"
                className="grid justify-items-center gap-3.5 rounded-card border-2 border-dashed border-[#CDBF9F] bg-paper px-7 py-[34px] text-center max-[680px]:px-[18px] max-[680px]:py-[26px]"
              >
                <span className="mb-1.5 grid size-[76px] place-items-center rounded-[20px] border-[2.5px] border-ink bg-sun shadow-[0_5px_0_var(--ink)]">
                  {previewKind === "slides" ? (
                    <Presentation aria-hidden className="size-9" />
                  ) : (
                    <FileText aria-hidden className="size-9" />
                  )}
                </span>
                <h3 id="h-noview" className="font-display text-[21px] font-extrabold">
                  {t(previewKind === "slides" ? "file.noView.slidesTitle" : "file.noView.docTitle")}
                </h3>
                <p className="max-w-[54ch] text-[14.5px] leading-relaxed text-ink-2">{t("file.noView.body")}</p>
                <div className="mt-1 flex flex-wrap justify-center gap-2.5">
                  <Button
                    type="button"
                    busy={access.isFetching}
                    onClick={() => void openFreshLink("download")}
                    className="min-h-12"
                  >
                    <Download aria-hidden />
                    {t("file.noView.downloadBtn")}
                  </Button>
                </div>
                <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
                  <Clock3 aria-hidden className="size-4 shrink-0" />
                  <span>{t("file.noView.linkNote")}</span>
                </span>
                <div className="mt-2.5 flex max-w-[560px] items-start gap-3 rounded-[14px] bg-blue-tint px-4 py-3.5 text-start text-sm leading-relaxed text-ink">
                  <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-blue" />
                  <div>
                    <b className="block">{t("file.noView.tipTitle")}</b>
                    <span>{t(previewKind === "slides" ? "file.noView.tipSlides" : "file.noView.tipDoc")}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-card bg-ink shadow-raised">
                {/* Dark toolbar */}
                <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 text-paper">
                  {isPdf && (
                    <>
                      <button
                        type="button"
                        className={ctl}
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label={t("file.prevPage")}
                      >
                        <ChevronLeft aria-hidden className="rtl:-scale-x-100" />
                      </button>
                      <label className="flex items-center gap-1.5 text-[13.5px] tabular-nums">
                        <span className="sr-only">{t("file.pageInputLabel")}</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={pageDraft}
                          onChange={(e) => setPageDraft(e.target.value)}
                          onBlur={() => {
                            const next = parsePageInput(pageDraft, numPages || 1, page);
                            setPage(next);
                            setPageDraft(format.number(next));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const next = parsePageInput(pageDraft, numPages || 1, page);
                              setPage(next);
                              setPageDraft(format.number(next));
                              e.currentTarget.blur();
                            }
                          }}
                          aria-describedby="pg-of"
                          className="h-8 w-[46px] rounded-lg border border-[rgba(255,253,248,.3)] bg-[rgba(255,253,248,.08)] text-center text-sm text-paper outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sun"
                        />
                        {numPages > 0 && (
                          <span id="pg-of" className="text-[#E9E1CF]">
                            {t("file.pageOf", { total: format.number(numPages) })}
                          </span>
                        )}
                      </label>
                      <button
                        type="button"
                        className={ctl}
                        disabled={numPages > 0 ? page >= numPages : true}
                        onClick={() => setPage((p) => Math.min(numPages || 1, p + 1))}
                        aria-label={t("file.nextPage")}
                      >
                        <ChevronRight aria-hidden className="rtl:-scale-x-100" />
                      </button>
                      <span aria-hidden className="mx-1.5 h-[22px] w-px bg-[rgba(255,253,248,.2)] max-[680px]:hidden" />
                    </>
                  )}

                  <button
                    type="button"
                    className={ctl}
                    disabled={zoom <= 50}
                    onClick={() => setZoom((z) => stepZoom(z, -1))}
                    aria-label={t("file.zoomOut")}
                  >
                    <ZoomOut aria-hidden />
                  </button>
                  <span dir="ltr" aria-live="polite" className="min-w-[52px] text-center text-[13.5px] tabular-nums">
                    {zoom}%
                  </span>
                  <button
                    type="button"
                    className={ctl}
                    disabled={zoom >= 200}
                    onClick={() => setZoom((z) => stepZoom(z, 1))}
                    aria-label={t("file.zoomIn")}
                  >
                    <ZoomIn aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(100)}
                    className={cn(ctl, "w-auto px-2.5 text-[13.5px] font-semibold max-[680px]:hidden")}
                  >
                    {t("file.fit")}
                  </button>

                  <span className="flex-1" />

                  <span dir="ltr" className="max-w-[220px] truncate text-[13px] text-[#E9E1CF] max-[680px]:hidden">
                    {asset.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => void openFreshLink("view")}
                    aria-label={t("file.openNewTab")}
                    className={cn(ctl, "max-[680px]:hidden")}
                  >
                    <Monitor aria-hidden />
                  </button>
                </div>

                {/* Viewer body */}
                {access.isError ? (
                  <div className="bg-[#E7DFCC] p-6">
                    <Alert variant="danger">
                      <AlertTitle>{t("loadError.title")}</AlertTitle>
                      <AlertDescription>
                        <Button variant="light" size="sm" onClick={() => void access.refetch()}>
                          {t("loadError.retry")}
                        </Button>
                      </AlertDescription>
                    </Alert>
                  </div>
                ) : access.isPending || !access.data?.viewUrl ? (
                  <div className="grid h-[420px] place-items-center bg-[#E7DFCC] text-sm font-semibold text-ink-2">
                    {t("file.loadingPreview")}
                  </div>
                ) : isPdf ? (
                  <div className="relative grid h-[max(560px,calc(100dvh-140px))] grid-cols-[112px_minmax(0,1fr)] bg-[#E7DFCC] max-[1150px]:h-[min(76dvh,780px)] max-[680px]:h-[68dvh] max-[680px]:grid-cols-1">
                    <PdfCanvasViewer
                      url={access.data.viewUrl}
                      page={page}
                      zoom={zoom}
                      onPageChange={setPage}
                      onPagesLoaded={setNumPages}
                      stageRef={stageRef}
                    />
                  </div>
                ) : (
                  <div
                    ref={stageRef}
                    tabIndex={0}
                    aria-label={t("file.previewLabel")}
                    className="grid max-h-[max(560px,calc(100dvh-140px))] content-start justify-items-center overflow-auto bg-[#E7DFCC] p-[22px] outline-none focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-blue max-[680px]:p-3"
                  >
                    <img
                      src={access.data.viewUrl}
                      alt={node.title}
                      onLoad={(e) => {
                        const img = e.currentTarget;
                        if (img.naturalWidth && img.naturalHeight) {
                          setDims({ w: img.naturalWidth, h: img.naturalHeight });
                        }
                      }}
                      style={{ width: `${zoom}%` }}
                      className="block max-w-none rounded-[6px] shadow-[0_2px_10px_rgba(26,23,18,.2)] transition-[width] duration-180 ease-brand"
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Right sidebar */}
        <aside className="grid gap-[18px]">
          {state === "ready" && (
            <PublishChecklistCard
              items={checklistItems}
              checked={checked}
              onToggle={(id, v) => setChecked((prev) => ({ ...prev, [id]: v }))}
            />
          )}

          {state !== "failed" && (
            <Card aria-labelledby="h-perm" className="grid gap-2.5">
              <CardHeader className="mb-0">
                <CardTitle id="h-perm" ref={permHeadingRef} tabIndex={-1} className="outline-none">
                  {t("file.policy.title")}
                </CardTitle>
              </CardHeader>
              <Segmented
                value={effectivePolicy}
                onValueChange={(v) => setPolicy(v as "view_only" | "downloadable")}
                aria-label={t("file.policy.ariaLabel")}
                className="justify-self-start"
              >
                <SegmentedItem value="view_only" disabled={downloadOnly || change.isPending}>
                  <Eye aria-hidden />
                  {t("file.policy.viewOnly")}
                </SegmentedItem>
                <SegmentedItem value="downloadable" disabled={downloadOnly || change.isPending}>
                  <Download aria-hidden />
                  {t("file.policy.downloadable")}
                </SegmentedItem>
              </Segmented>
              <p className="text-[13.5px] leading-relaxed text-ink-2">
                {downloadOnly
                  ? t("file.policy.lockedNote")
                  : effectivePolicy === "view_only"
                    ? t("file.policy.viewOnlyNote")
                    : t("file.policy.downloadableNote")}
              </p>
              {assetUses > 1 && (
                <p className="flex items-start gap-2 border-t border-line pt-2.5 text-[13px] text-ink-2">
                  <Link2 aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>{t("file.policy.sharedNote", { count: assetUses, formatted: format.number(assetUses) })}</span>
                </p>
              )}
            </Card>
          )}

          {state === "ready" && (
            <PublishActionsCard
              courseId={courseId}
              node={node}
              parents={parents}
              kind="file"
              allChecked={allChecked}
              busy={change.isPending && change.variables?.kind === "publish"}
              onPublish={publish}
              onReplaced={() => setChecked({})}
            />
          )}

          <FactsCard rows={facts} />
        </aside>
      </div>
    </section>
  );
}
