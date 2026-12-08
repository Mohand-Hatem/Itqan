"use client";

import { Check, ChevronRight, Copy, Info, Lock } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useIsTeacher } from "@/components/students/student-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { FindBox, useDebounced } from "@/components/ui/filter";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import {
  type BatchCodeRow,
  type BatchCodesPage,
  type CodeStatusFilter,
  splitMaskedCode,
  useBatchCodes,
  useRevokeCodeBatch,
} from "@/lib/codes";
import { cn } from "@/lib/utils";
import { RevokeBatchDialog } from "./revoke-batch-dialog";

const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-[11px] align-middle group-last/row:border-b-0 max-[560px]:block max-[560px]:border-b-0 max-[560px]:p-0";

const STATUS_BADGE = {
  redeemed: "ok",
  unredeemed: "warn",
  revoked: "off",
} as const;

const reasonOf = (e: unknown) => (e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined);

/** code-batch.html: one access-code batch, 4-stat summary, contextual notices, every code table, revoke dialog. */
export function CodeBatchPage({ initial }: { initial: BatchCodesPage }) {
  const t = useTranslations("codes");
  const format = useFormatter();
  const isTeacher = useIsTeacher();

  const [status, setStatus] = useState<CodeStatusFilter>("all");
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const codesQuery = useBatchCodes(initial.batch.id, { status, q }, initial);
  const revoke = useRevokeCodeBatch();

  const firstPage = codesQuery.data?.pages[0];
  const batch = firstPage?.batch ?? initial.batch;
  const items = codesQuery.data?.pages.flatMap((p) => p.items) ?? [];
  const totalFiltered = firstPage?.totalFiltered ?? 0;

  const title = batch.name?.trim() || t("unnamed");
  const shortDay = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short" });
  const pct = (n: number) => (batch.codeCount > 0 ? Math.round((n / batch.codeCount) * 100) : 0);
  const usedPct = pct(batch.redeemedCount);
  const freePct = pct(batch.unredeemedCount);
  const revPct = Math.max(0, 100 - usedPct - freePct);

  const headerStatus = batch.isRevoked
    ? { variant: "off" as const, key: "detail.statusRevoked" }
    : batch.unredeemedCount === 0
      ? { variant: "info" as const, key: "status.allUsed" }
      : { variant: "ok" as const, key: "status.onSale" };

  const confirmRevoke = async () => {
    try {
      const res = await revoke.mutateAsync(batch.id);
      setRevokeOpen(false);
      toast(t("toast.revoked", { count: res.revokedCodesCount }), { icon: <Check /> });
    } catch (e) {
      setRevokeOpen(false);
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return;
      const reason = reasonOf(e);
      toast(t(reason === "BATCH_ALREADY_REVOKED" ? "toast.alreadyRevoked" : "toast.failed"));
    }
  };

  const tabs: { value: CodeStatusFilter; label: string; count: number }[] = [
    { value: "all", label: t("detail.filter.all"), count: batch.codeCount },
    { value: "redeemed", label: t("detail.filter.redeemed"), count: batch.redeemedCount },
    { value: "unredeemed", label: t("detail.filter.unredeemed"), count: batch.unredeemedCount },
    { value: "revoked", label: t("detail.filter.revoked"), count: batch.revokedCount },
  ];

  const bdi = (chunk: React.ReactNode) => <bdi>{chunk}</bdi>;
  const meta = batch.createdBy
    ? t.rich("detail.metaBy", {
        course: batch.courseTitle,
        count: batch.codeCount,
        date: shortDay(batch.createdAt),
        creator: batch.createdBy.name,
        s: bdi,
      })
    : t.rich("detail.meta", {
        course: batch.courseTitle,
        count: batch.codeCount,
        date: shortDay(batch.createdAt),
        s: bdi,
      });

  const copyableCodes = items.map((r) => r.code).filter((c): c is string => Boolean(c));
  const allLegacyMasked = !codesQuery.isPending && items.length > 0 && copyableCodes.length === 0;

  const copyAllVisible = () => {
    if (copyableCodes.length === 0) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(copyableCodes.join("\n")).catch(() => {});
    }
    toast(t("toast.copiedAll", { count: copyableCodes.length }), { icon: <Check /> });
  };

  return (
    <section aria-labelledby="t-batch">
      <nav aria-label={t("detail.crumbs")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/accounts" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("detail.accounts")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <Link href="/accounts?tab=codes" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("title")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <bdi aria-current="page" className="font-semibold text-ink">
          {title}
        </bdi>
      </nav>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="t-batch" className="flex flex-wrap items-center gap-3 font-display text-[26px] leading-snug font-extrabold">
            <bdi>{title}</bdi>
            <Badge variant={headerStatus.variant}>{t(headerStatus.key)}</Badge>
          </h2>
          <p className="mt-1.5 text-[14.5px] text-ink-2">{meta}</p>
        </div>

        {isTeacher && !batch.isRevoked && batch.unredeemedCount > 0 && (
          <div className="flex flex-wrap gap-2.5 max-[560px]:w-full max-[560px]:*:w-full">
            <Button
              type="button"
              variant="light"
              size="sm"
              onClick={() => setRevokeOpen(true)}
              className="min-h-[46px] border-[#B8341A] text-[#B8341A] shadow-[0_3px_0_#B8341A] not-disabled:hover:bg-[#FFF4F0] not-disabled:hover:shadow-[0_5px_0_#B8341A]"
            >
              <Lock aria-hidden />
              {t("detail.revokeBtn", { count: batch.unredeemedCount, formatted: format.number(batch.unredeemedCount) })}
            </Button>
          </div>
        )}
      </div>

      {/* 4-stat summary panel */}
      <Card
        aria-label={t("detail.statsLabel")}
        className="mt-[18px] grid grid-cols-[1.4fr_repeat(3,1fr)] overflow-hidden p-0 max-[900px]:grid-cols-2"
      >
        <div className="grid content-start gap-1 px-[22px] py-[18px] max-[560px]:px-4 max-[560px]:py-3.5">
          <span className="flex items-center gap-2 text-[13.5px] text-ink-2">
            <i aria-hidden className="block size-2.5 shrink-0 rounded-[3px] bg-mint" />
            {t("detail.stat.used")}
          </span>
          <b className="font-display text-[34px] leading-[1.1] font-extrabold tabular-nums max-[560px]:text-[28px]">
            {format.number(batch.redeemedCount)}
          </b>
          <small className="text-[13px] text-ink-2">
            {t("detail.stat.pctOfBatch", { pct: format.number(usedPct / 100, { style: "percent" }) })}
          </small>
          <div
            role="img"
            aria-label={t("detail.stat.barLabel", {
              used: format.number(batch.redeemedCount),
              free: format.number(batch.unredeemedCount),
              revoked: format.number(batch.revokedCount),
            })}
            className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-line"
          >
            {batch.redeemedCount > 0 && <span className="block h-full bg-mint" style={{ width: `${usedPct}%` }} />}
            {batch.unredeemedCount > 0 && <span className="block h-full bg-sun" style={{ width: `${freePct}%` }} />}
            {batch.revokedCount > 0 && <span className="block h-full bg-[#CFC4AE]" style={{ width: `${revPct}%` }} />}
          </div>
        </div>

        <div className="grid content-start gap-1 border-s border-line px-[22px] py-[18px] max-[560px]:px-4 max-[560px]:py-3.5">
          <span className="flex items-center gap-2 text-[13.5px] text-ink-2">
            <i aria-hidden className="block size-2.5 shrink-0 rounded-[3px] bg-sun" />
            {t("detail.stat.unused")}
          </span>
          <b className="font-display text-[34px] leading-[1.1] font-extrabold tabular-nums max-[560px]:text-[28px]">
            {format.number(batch.unredeemedCount)}
          </b>
          <small className="text-[13px] text-ink-2">
            {batch.unredeemedCount > 0 ? t("detail.stat.stillRedeemable") : t("detail.stat.noneLeft")}
          </small>
        </div>

        <div className="grid content-start gap-1 border-s border-line px-[22px] py-[18px] max-[900px]:border-s-0 max-[900px]:border-t max-[560px]:px-4 max-[560px]:py-3.5">
          <span className="flex items-center gap-2 text-[13.5px] text-ink-2">
            <i aria-hidden className="block size-2.5 shrink-0 rounded-[3px] bg-[#CFC4AE]" />
            {t("detail.stat.revoked")}
          </span>
          <b className="font-display text-[34px] leading-[1.1] font-extrabold tabular-nums max-[560px]:text-[28px]">
            {format.number(batch.revokedCount)}
          </b>
          <small className="text-[13px] text-ink-2">
            {batch.revokedAt ? t("detail.stat.revokedOn", { date: shortDay(batch.revokedAt) }) : t("detail.stat.noneRevoked")}
          </small>
        </div>

        <div className="grid content-start gap-1 border-s border-line px-[22px] py-[18px] max-[900px]:border-t max-[560px]:px-4 max-[560px]:py-3.5">
          <span className="flex items-center gap-2 text-[13.5px] text-ink-2">{t("detail.stat.total")}</span>
          <b className="font-display text-[34px] leading-[1.1] font-extrabold tabular-nums max-[560px]:text-[28px]">
            {format.number(batch.codeCount)}
          </b>
          <small className="text-[13px] text-ink-2">{t("detail.stat.limitNote")}</small>
        </div>
      </Card>

      {/* Contextual notes */}
      {!batch.isRevoked && (
        <p className="mt-3.5 flex items-start gap-2.5 rounded-[14px] bg-blue-tint px-4 py-3 text-sm leading-relaxed text-ink">
          <Info aria-hidden className="mt-[3px] size-[18px] shrink-0 text-blue" />
          <span>{allLegacyMasked ? t("detail.csvNote", { date: shortDay(batch.createdAt) }) : t("detail.storedNote")}</span>
        </p>
      )}

      {!isTeacher && (
        <p className="mt-3.5 flex items-start gap-2.5 rounded-[14px] bg-blue-tint px-4 py-3 text-sm leading-relaxed text-ink">
          <Info aria-hidden className="mt-[3px] size-[18px] shrink-0 text-blue" />
          <span>{t("detail.assistantNote")}</span>
        </p>
      )}

      {batch.isRevoked && batch.revokedAt && (
        <p className="mt-3.5 flex items-start gap-2.5 rounded-[14px] bg-[#F3EBDA] px-4 py-3 text-sm leading-relaxed text-ink">
          <Lock aria-hidden className="mt-[3px] size-[18px] shrink-0 text-ink-2" />
          <span>
            {batch.revokedBy
              ? t.rich("detail.revokedNoteBy", { date: shortDay(batch.revokedAt), actor: batch.revokedBy.name, s: bdi })
              : t("detail.revokedNote", { date: shortDay(batch.revokedAt) })}
          </span>
        </p>
      )}

      {/* Every code table */}
      <Card aria-labelledby="h-codes" className="mt-[18px]">
        <CardHeader className="mb-2.5">
          <CardTitle id="h-codes">{t("detail.everyCode")}</CardTitle>
          {copyableCodes.length > 0 && (
            <Button type="button" variant="light" size="sm" onClick={copyAllVisible} className="min-h-9 px-3 text-[13.5px]">
              <Copy aria-hidden className="size-4" />
              {t("copyAll", { count: format.number(copyableCodes.length) })}
            </Button>
          )}
        </CardHeader>

        <div className="mb-3.5 flex flex-wrap items-center gap-3">
          <Segmented
            value={status}
            onValueChange={(v) => setStatus(v as CodeStatusFilter)}
            aria-label={t("detail.filter.label")}
            className="flex-wrap"
          >
            {tabs.map((tab) => (
              <SegmentedItem key={tab.value} value={tab.value}>
                <span>{tab.label}</span>
                <span className="text-xs font-medium text-ink-2 tabular-nums">{format.number(tab.count)}</span>
              </SegmentedItem>
            ))}
          </Segmented>

          <FindBox
            label={t("detail.searchLabel")}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("detail.searchPlaceholder")}
            maxLength={100}
            className="ms-auto min-w-[240px] flex-[1_1_260px] max-w-[360px] max-[560px]:ms-0 max-[560px]:max-w-none"
          />
        </div>

        {codesQuery.isError ? (
          <Alert variant="danger">
            <AlertTitle>{t("loadError.title")}</AlertTitle>
            <AlertDescription>
              <Button variant="light" size="sm" onClick={() => void codesQuery.refetch()}>
                {t("loadError.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-[14.5px] max-[560px]:min-w-0">
                <caption className="sr-only">{t("detail.everyCode")}</caption>
                <thead className="max-[560px]:sr-only">
                  <tr>
                    <th scope="col" className={cn(th, "w-16")}>{t("detail.table.no")}</th>
                    <th scope="col" className={th}>{t("detail.table.code")}</th>
                    <th scope="col" className={th}>{t("detail.table.status")}</th>
                    <th scope="col" className={th}>{t("detail.table.usedBy")}</th>
                    <th scope="col" className={th}>{t("detail.table.usedOn")}</th>
                  </tr>
                </thead>
                <tbody>
                  {codesQuery.isPending ? (
                    [0, 1, 2, 3, 4].map((i) => (
                      <tr key={i} className="max-[560px]:block max-[560px]:py-2">
                        <td colSpan={5} className="px-2 py-3 max-[560px]:block max-[560px]:px-0">
                          <Skeleton className="h-7" />
                        </td>
                      </tr>
                    ))
                  ) : items.length === 0 ? (
                    <tr className="max-[560px]:block">
                      <td colSpan={5} className="px-3 py-9 text-center text-ink-2 max-[560px]:block">
                        <b className="mb-1 block text-base text-ink">
                          {q.trim() ? t("detail.noMatchTitle") : t("detail.noFilterTitle")}
                        </b>
                        <span>{q.trim() ? t("detail.noMatchBody") : t("detail.noFilterBody")}</span>
                      </td>
                    </tr>
                  ) : (
                    items.map((row) => <CodeRow key={row.id} row={row} />)
                  )}
                </tbody>
              </table>
            </div>

            {!codesQuery.isPending && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5 text-sm text-ink-2">
                <span aria-live="polite" className="tabular-nums">
                  {t("detail.showing", { shown: format.number(items.length), total: format.number(totalFiltered) })}
                </span>
                {codesQuery.hasNextPage && (
                  <Button
                    variant="light"
                    size="sm"
                    busy={codesQuery.isFetchingNextPage}
                    onClick={() => void codesQuery.fetchNextPage()}
                  >
                    {t("detail.showMore")}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </Card>

      <RevokeBatchDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        unusedCount={batch.unredeemedCount}
        usedCount={batch.redeemedCount}
        busy={revoke.isPending}
        onConfirm={() => void confirmRevoke()}
      />
    </section>
  );
}

function CodeRow({ row }: { row: BatchCodeRow }) {
  const t = useTranslations("codes");
  const format = useFormatter();
  const [copied, setCopied] = useState(false);
  const { prefix, rest } = splitMaskedCode(row.codeMasked);
  const hasUser = Boolean(row.redeemedBy);

  const copyOne = () => {
    if (!row.code) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(row.code).catch(() => {});
    }
    setCopied(true);
    toast(t("toast.copied"), { icon: <Check /> });
    setTimeout(() => setCopied(false), 1_600);
  };

  const whoInner = row.redeemedBy && (
    <>
      <Avatar kind="student" initial={row.redeemedBy.name.slice(0, 1)} className="size-[34px] bg-paper text-sm" />
      <span className="min-w-0">
        <b className="block font-semibold group-hover/who:underline">
          <bdi>{row.redeemedBy.name}</bdi>
        </b>
        <small dir="ltr" className="block text-start text-[12.5px] text-ink-2">
          {row.redeemedBy.email}
        </small>
      </span>
    </>
  );

  return (
    <tr className="group/row max-[560px]:grid max-[560px]:grid-cols-[auto_minmax(0,1fr)_auto] max-[560px]:items-center max-[560px]:gap-x-2.5 max-[560px]:gap-y-1.5 max-[560px]:border-b max-[560px]:border-line max-[560px]:py-3 max-[560px]:last:border-b-0">
      <td className={cn(td, "w-16 text-ink-2 tabular-nums max-[560px]:w-auto")}>{format.number(row.serial)}</td>
      <td className={td}>
        {row.code ? (
          <div className="inline-flex items-center gap-2">
            <code
              dir="ltr"
              className="rounded-md bg-[#FBF5E8] px-2 py-0.5 font-mono text-sm font-semibold tracking-[0.04em] whitespace-nowrap text-ink [unicode-bidi:isolate]"
            >
              {row.code}
            </code>
            <Button
              type="button"
              variant="light"
              size="sm"
              onClick={copyOne}
              aria-label={t("copyCodeAria", { code: row.code })}
              className="min-h-8 px-2.5 text-xs shadow-[0_2px_0_var(--ink)]"
            >
              {copied ? <Check aria-hidden className="size-3.5 text-mint" /> : <Copy aria-hidden className="size-3.5" />}
              <span>{copied ? t("copied") : t("copy")}</span>
            </Button>
          </div>
        ) : (
          <span dir="ltr" className="font-mono text-sm tracking-[0.04em] whitespace-nowrap [unicode-bidi:isolate]">
            {prefix}
            {rest && <span className="text-[#B2A68D]">{rest}</span>}
          </span>
        )}
      </td>
      <td className={td}>
        <Badge variant={STATUS_BADGE[row.status]} className="text-xs">
          {t(`detail.codeStatus.${row.status}`)}
        </Badge>
      </td>
      <td className={cn(td, "max-[560px]:col-span-full", !hasUser && "max-[560px]:hidden")}>
        {row.redeemedBy ? (
          row.redeemedBy.membershipId ? (
            <Link
              href={`/students/${row.redeemedBy.membershipId}`}
              className="group/who flex min-w-0 items-center gap-2.5 rounded-lg text-inherit no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
            >
              {whoInner}
            </Link>
          ) : (
            <span className="flex min-w-0 items-center gap-2.5">{whoInner}</span>
          )
        ) : (
          <span className="text-ink-2">—</span>
        )}
      </td>
      <td className={cn(td, "whitespace-nowrap text-ink-2 max-[560px]:col-span-full max-[560px]:text-[13px]", !hasUser && "max-[560px]:hidden")}>
        {row.redeemedAt
          ? format.dateTime(new Date(row.redeemedAt), {
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })
          : "—"}
      </td>
    </tr>
  );
}
