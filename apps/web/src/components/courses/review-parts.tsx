"use client";

import { Check, ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { TreeNode } from "@/lib/content";
import { cn } from "@/lib/utils";
import { ReplaceFileButton } from "./replace-file-button";

export type ReviewState = "ready" | "published" | "pending" | "failed";

export function reviewStateOf(node: TreeNode): ReviewState {
  if (node.asset?.status === "failed") return "failed";
  if (node.asset?.status === "pending") return "pending";
  if (node.publishedAt) return "published";
  return "ready";
}

export function ReviewHeader({
  courseId,
  courseTitle,
  node,
  parents,
  kind,
  state,
}: {
  courseId: string;
  courseTitle: string;
  node: TreeNode;
  parents: TreeNode[];
  kind: "file" | "video";
  state: ReviewState;
}) {
  const t = useTranslations("review");
  const parentTitle = parents.at(-1)?.title;

  return (
    <>
      <nav aria-label={t("crumbs.label")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/courses" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("crumbs.courses")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <Link href={`/courses/${courseId}`} className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          <bdi>{courseTitle}</bdi>
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <span aria-current="page" className="font-semibold text-ink">
          {t(kind === "video" ? "crumbs.videoReview" : "crumbs.fileReview")}
        </span>
      </nav>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="t-review" className="font-display text-[26px] leading-snug font-extrabold">
            {t(kind === "video" ? "video.heading" : "file.heading")}
          </h2>
          <p className="mt-1 text-[14.5px] text-ink-2 [overflow-wrap:anywhere]">
            {parentTitle ? (
              <>
                <bdi>{parentTitle}</bdi>
                {" · "}
                <bdi>{node.title}</bdi>
              </>
            ) : (
              <bdi>{node.title}</bdi>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state === "ready" && (
            <>
              <Badge variant="ok">{t("status.checked")}</Badge>
              <Badge variant="warn">{t("status.unpublished")}</Badge>
            </>
          )}
          {state === "published" && <Badge variant="ok">{t("status.published")}</Badge>}
          {state === "pending" && <Badge variant="warn">{t("status.pending")}</Badge>}
          {state === "failed" && <Badge variant="bad">{t("status.failed")}</Badge>}
        </div>
      </div>
    </>
  );
}

export function ReviewBanners({
  courseId,
  itemId,
  kind,
  state,
  parentTitle,
  onReplaced,
}: {
  courseId: string;
  itemId: string;
  kind: "file" | "video";
  state: ReviewState;
  parentTitle?: string;
  onReplaced: () => void;
}) {
  const t = useTranslations("review");

  if (state === "published") {
    return (
      <div
        role="status"
        className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-mint bg-mint-tint px-[18px] py-3.5 text-sm leading-relaxed text-ink"
      >
        <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-[#22694F]" />
        <div className="grid gap-2">
          <div>
            <strong className="block text-[15px]">
              {t(kind === "video" ? "banner.publishedVideoTitle" : "banner.publishedFileTitle")}
            </strong>
            <p className="text-ink-2">
              {parentTitle
                ? t(kind === "video" ? "banner.publishedVideoBodyIn" : "banner.publishedFileBodyIn", { parent: parentTitle })
                : t(kind === "video" ? "banner.publishedVideoBody" : "banner.publishedFileBody")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" className="min-h-10 px-4 text-sm">
              <Link href={`/courses/${courseId}`}>{t("banner.backToCourse")}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div
        role="alert"
        className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-[#B8341A] bg-coral-tint px-[18px] py-3.5 text-sm leading-relaxed text-ink"
      >
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-[#B8341A]" />
        <div className="grid flex-1 gap-2.5">
          <div>
            <strong className="block text-[15px]">{t("banner.failedTitle")}</strong>
            <p className="text-ink-2">{t(kind === "video" ? "banner.failedVideoBody" : "banner.failedFileBody")}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2.5">
            <ReplaceFileButton courseId={courseId} itemId={itemId} kind={kind} onReplaced={onReplaced} className="w-auto min-w-[180px]" />
            <Button asChild variant="ghost" size="sm" className="min-h-[46px]">
              <Link href={`/courses/${courseId}`}>{t("banner.backToCourse")}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export type ChecklistItem = {
  id: string;
  label: string;
  sub?: React.ReactNode;
};

export function PublishChecklistCard({
  items,
  checked,
  onToggle,
}: {
  items: ChecklistItem[];
  checked: Record<string, boolean>;
  onToggle: (id: string, value: boolean) => void;
}) {
  const t = useTranslations("review.checklist");
  const format = useFormatter();
  const doneCount = items.filter((item) => checked[item.id]).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <Card aria-labelledby="h-check">
      <CardHeader className="mb-1.5">
        <CardTitle id="h-check">{t("title")}</CardTitle>
      </CardHeader>
      <ul className="m-0 grid list-none gap-1 p-0">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2.5 text-[14.5px] leading-relaxed transition-colors hover:bg-[#FFF8E8]">
              <input
                type="checkbox"
                checked={Boolean(checked[item.id])}
                onChange={(e) => onToggle(item.id, e.target.checked)}
                className="mt-0.5 size-[22px] shrink-0 accent-[#22694F]"
              />
              <span className="min-w-0">
                <span className="block">{item.label}</span>
                {item.sub && <small className="block text-[12.5px] text-ink-2">{item.sub}</small>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center gap-2.5 text-[13.5px] text-ink-2">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <span
            className="block h-full rounded-full bg-mint transition-[width] duration-250 ease-brand"
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="tabular-nums">
          {format.number(doneCount)} / {format.number(items.length)}
        </span>
      </div>
    </Card>
  );
}

export function PublishActionsCard({
  courseId,
  node,
  parents,
  kind,
  allChecked,
  busy,
  onPublish,
  onReplaced,
}: {
  courseId: string;
  node: TreeNode;
  parents: TreeNode[];
  kind: "file" | "video";
  allChecked: boolean;
  busy: boolean;
  onPublish: () => void;
  onReplaced: () => void;
}) {
  const t = useTranslations("review.publish");
  const allParentsPublished = parents.every((p) => Boolean(p.publishedAt));

  return (
    <Card aria-label={t("label")} className="grid grid-cols-1 gap-2.5">
      <Button
        type="button"
        disabled={!allChecked}
        busy={busy}
        onClick={onPublish}
        className="min-h-[50px] w-full disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Check aria-hidden />
        {t(kind === "video" ? "videoButton" : "fileButton")}
      </Button>

      {!allChecked && (
        <p className="text-[13px] text-ink-2">{t(kind === "video" ? "hintFive" : "hintFour")}</p>
      )}

      <div className="flex min-w-0 flex-wrap gap-1.5">
        {parents.map((p) => (
          <Badge key={p.id} variant={p.publishedAt ? "ok" : "warn"} className="text-xs">
            <bdi className="min-w-0 truncate">{p.title}</bdi>
          </Badge>
        ))}
        <Badge variant="warn" className="text-xs">
          {t(kind === "video" ? "thisVideo" : "thisFile")}
        </Badge>
      </div>

      <p className="text-[13px] text-ink-2">
        {parents.length === 0
          ? t("pathTop")
          : allParentsPublished
            ? t("pathParentsReady")
            : t("pathParentsHidden")}
      </p>

      <ReplaceFileButton courseId={courseId} itemId={node.id} kind={kind} onReplaced={onReplaced} />
    </Card>
  );
}

export type FactRow = {
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
  num?: boolean;
};

export function FactsCard({ rows }: { rows: FactRow[] }) {
  const t = useTranslations("review.facts");
  return (
    <Card aria-labelledby="h-file">
      <CardHeader className="mb-1">
        <CardTitle id="h-file">{t("title")}</CardTitle>
      </CardHeader>
      <dl className="m-0 grid grid-cols-1 gap-0">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="flex justify-between gap-3 border-b border-line py-[9px] text-sm last:border-b-0"
          >
            <dt className="shrink-0 text-ink-2">{row.label}</dt>
            <dd
              dir={row.ltr ? "ltr" : undefined}
              className={cn(
                "m-0 min-w-0 text-end font-semibold [overflow-wrap:anywhere]",
                row.num && "tabular-nums",
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
