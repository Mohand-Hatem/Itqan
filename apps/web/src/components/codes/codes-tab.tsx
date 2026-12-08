"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, ExternalLink, Lock, Plus, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { FieldError } from "@/components/auth/fields";
import { useIsTeacher } from "@/components/students/student-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, fetchApi } from "@/lib/browser-api";
import {
  type CodeBatchRow,
  type CreateCodeBatchResponse,
  csvFilename,
  downloadCsv,
  normalizeDigits,
  useCodeBatches,
  useCreateCodeBatch,
  useRevokeCodeBatch,
} from "@/lib/codes";
import type { Course } from "@/lib/courses";
import { RevokeBatchDialog } from "./revoke-batch-dialog";

const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-3 align-middle group-last:border-b-0";

const reasonOf = (e: unknown) => (e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined);

/** accounts.html `.v-codes`: teacher-only code batch generator + all batches table. */
export function CodesTab({ startOpen = false }: { startOpen?: boolean } = {}) {
  const t = useTranslations("codes");
  const isTeacher = useIsTeacher();
  const [formOpen, setFormOpen] = useState(startOpen);
  const [lastCreated, setLastCreated] = useState<CreateCodeBatchResponse | null>(null);
  const [revoking, setRevoking] = useState<CodeBatchRow | null>(null);
  const list = useCodeBatches();
  const revoke = useRevokeCodeBatch();
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  const confirmRevoke = async () => {
    if (!revoking) return;
    try {
      const res = await revoke.mutateAsync(revoking.id);
      setRevoking(null);
      toast(t("toast.revoked", { count: res.revokedCodesCount }), { icon: <Check /> });
    } catch (e) {
      setRevoking(null);
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return;
      const reason = reasonOf(e);
      toast(t(reason === "BATCH_ALREADY_REVOKED" ? "toast.alreadyRevoked" : "toast.failed"));
    }
  };

  return (
    <section aria-labelledby="t-codes">
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="t-codes" className="text-2xl font-extrabold max-tablet:text-[19px]">
            {t("title")}
          </h2>
          <p className="text-sm text-ink-2">{t("lead")}</p>
        </div>
        {isTeacher && (
          <Button onClick={() => setFormOpen((o) => !o)} aria-expanded={formOpen} className="min-h-11 px-[18px] text-base">
            <Plus aria-hidden />
            {t("generate")}
          </Button>
        )}
      </div>

      {isTeacher && formOpen && (
        <GenerateCodesForm
          onCreated={(res) => setLastCreated(res)}
          onClose={() => setFormOpen(false)}
        />
      )}

      {lastCreated && (
        <GeneratedCodesCard created={lastCreated} onDismiss={() => setLastCreated(null)} />
      )}

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError.title")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("loadError.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : list.isSuccess && items.length === 0 ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-12 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-sun-tint">
            <Lock aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[48ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
          {isTeacher && !formOpen && (
            <Button size="sm" onClick={() => setFormOpen(true)} className="mt-1">
              <Plus aria-hidden />
              {t("generate")}
            </Button>
          )}
        </Card>
      ) : (
        <Card>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-[14.5px]">
              <caption className="sr-only">{t("table.label")}</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>{t("table.batch")}</th>
                  <th scope="col" className={th}>{t("table.course")}</th>
                  <th scope="col" className={th}>{t("table.used")}</th>
                  <th scope="col" className={th}>{t("table.created")}</th>
                  <th scope="col" className={th}>{t("table.status")}</th>
                  <th scope="col" className={th}>
                    <span className="sr-only">{t("table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.isPending
                  ? [0, 1, 2].map((i) => (
                      <tr key={i}>
                        <td colSpan={6} className="px-2 py-3">
                          <Skeleton className="h-6" />
                        </td>
                      </tr>
                    ))
                  : items.map((batch) => (
                      <BatchRow key={batch.id} batch={batch} isTeacher={isTeacher} onRevoke={() => setRevoking(batch)} />
                    ))}
              </tbody>
            </table>
          </div>
          {list.hasNextPage && (
            <div className="mt-3.5 flex justify-center">
              <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("more")}
              </Button>
            </div>
          )}
        </Card>
      )}

      {revoking && (
        <RevokeBatchDialog
          open={Boolean(revoking)}
          onOpenChange={(open) => {
            if (!open) setRevoking(null);
          }}
          unusedCount={Math.max(0, revoking.codeCount - revoking.redeemedCount)}
          usedCount={revoking.redeemedCount}
          busy={revoke.isPending}
          onConfirm={() => void confirmRevoke()}
        />
      )}
    </section>
  );
}

function GeneratedCodesCard({
  created,
  onDismiss,
}: {
  created: CreateCodeBatchResponse;
  onDismiss: () => void;
}) {
  const t = useTranslations("codes");
  const format = useFormatter();
  const [copiedSerial, setCopiedSerial] = useState<number | null>(null);
  const label = created.batch.name?.trim() || t("unnamed");

  const copyCode = (serial: number, code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedSerial(serial);
    toast(t("toast.copied"), { icon: <Check /> });
    setTimeout(() => setCopiedSerial((cur) => (cur === serial ? null : cur)), 1_600);
  };

  const copyAll = () => {
    const all = created.codes.map((c) => c.code).join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(all).catch(() => {});
    }
    toast(t("toast.copiedAll", { count: created.codes.length }), { icon: <Check /> });
  };

  return (
    <Card className="mb-[18px] grid grid-cols-1 gap-3.5 border-2 border-mint bg-[#F7FDF9]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-extrabold text-ink">
            {t("generated.title", { count: created.codes.length })} · <bdi>{label}</bdi>
          </h3>
          <p className="text-sm text-ink-2">{t("generated.subtitle")}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss} aria-label={t("generated.dismiss")}>
          <X aria-hidden className="size-4" />
          {t("generated.dismiss")}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={copyAll}>
          <Copy aria-hidden className="size-4" />
          {t("copyAll", { count: format.number(created.codes.length) })}
        </Button>
        <Button
          type="button"
          variant="light"
          size="sm"
          onClick={() => downloadCsv(created.csv, csvFilename(created.batch.name, created.batch.courseTitle))}
        >
          <Download aria-hidden className="size-4" />
          {t("generated.downloadCsv")}
        </Button>
        <Button asChild variant="light" size="sm">
          <Link href={`/codes/${created.batch.id}`}>
            <ExternalLink aria-hidden className="size-4" />
            {t("generated.openBatch")}
          </Link>
        </Button>
      </div>

      <div className="max-h-[300px] overflow-y-auto rounded-xl border border-line bg-paper p-2">
        <ul className="m-0 grid list-none gap-1 p-0">
          {created.codes.map((item) => {
            const isCopied = copiedSerial === item.serial;
            return (
              <li
                key={item.serial}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[#FFF8E8]"
              >
                <div className="flex items-center gap-3">
                  <span className="min-w-7 text-xs font-medium text-ink-3 tabular-nums">
                    {format.number(item.serial)}
                  </span>
                  <code
                    dir="ltr"
                    className="font-mono text-sm font-semibold tracking-[0.04em] text-ink [unicode-bidi:isolate]"
                  >
                    {item.code}
                  </code>
                </div>
                <Button
                  type="button"
                  variant="light"
                  size="sm"
                  onClick={() => copyCode(item.serial, item.code)}
                  aria-label={t("copyCodeAria", { code: item.code })}
                  className="min-h-8 px-2.5 text-xs shadow-[0_2px_0_var(--ink)]"
                >
                  {isCopied ? <Check aria-hidden className="size-3.5 text-mint" /> : <Copy aria-hidden className="size-3.5" />}
                  <span>{isCopied ? t("copied") : t("copy")}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

function GenerateCodesForm({
  onCreated,
  onClose,
}: {
  onCreated: (res: CreateCodeBatchResponse) => void;
  onClose: () => void;
}) {
  const t = useTranslations("codes");
  const create = useCreateCodeBatch();
  // Same non-archived courses query as InviteForm and AddCourse.
  const courses = useQuery({
    queryKey: ["courses", "for-invites"],
    queryFn: () => fetchApi<{ items: Course[] }>("/courses?limit=100").then((r) => r.items.filter((c) => c.status !== "archived")),
  });
  const [pickedCourse, setPickedCourse] = useState<string>("");
  const [countRaw, setCountRaw] = useState("200");
  const [name, setName] = useState("");
  const [courseErr, setCourseErr] = useState<string | null>(null);
  const [countErr, setCountErr] = useState<string | null>(null);

  const available = courses.data ?? [];
  const effectiveCourseId = pickedCourse && available.some((c) => c.id === pickedCourse) ? pickedCourse : (available[0]?.id ?? "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseErr(null);
    setCountErr(null);

    if (!effectiveCourseId) {
      setCourseErr(t("form.courseError"));
      return;
    }

    const normalized = normalizeDigits(countRaw.trim());
    const count = /^\d+$/.test(normalized) ? Number(normalized) : Number.NaN;
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      setCountErr(t("form.countError"));
      return;
    }

    const trimmedName = name.trim();
    try {
      const res = await create.mutateAsync({
        courseId: effectiveCourseId,
        count,
        ...(trimmedName ? { name: trimmedName } : {}),
      });
      downloadCsv(res.csv, csvFilename(res.batch.name, res.batch.courseTitle));
      toast(t("toast.created", { count: res.batch.codeCount }), { icon: <Check /> });
      onCreated(res);
      setName("");
      setCountRaw("200");
      onClose();
    } catch (err) {
      const reason = reasonOf(err);
      if (reason === "INVALID_COURSE") setCourseErr(t("form.courseError"));
      else if (!(err instanceof ApiError && (err.status === 401 || err.status === 403))) toast(t("toast.failed"));
    }
  };

  return (
    <Card className="mb-[18px] border-2 border-ink">
      <form noValidate onSubmit={(e) => void submit(e)} aria-label={t("form.label")} className="grid gap-3.5">
        <div className="grid grid-cols-3 items-start gap-3.5 max-[760px]:grid-cols-1">
          <fieldset className="grid gap-2" aria-describedby="err-code-course">
            <legend className="mb-2 text-[15px] font-semibold">{t("form.course")}</legend>
            {courses.isPending ? (
              <Skeleton className="h-10" />
            ) : available.length === 0 ? (
              <p className="text-sm text-ink-2">{t("form.noCourses")}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {available.map((c) => {
                  const on = effectiveCourseId === c.id;
                  return (
                    <label
                      key={c.id}
                      data-on={on}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border-2 border-line px-3 text-sm transition-colors data-[on=true]:border-ink data-[on=true]:bg-[#FFFBF0]"
                    >
                      <input
                        type="radio"
                        name="code-course"
                        value={c.id}
                        checked={on}
                        onChange={() => {
                          setPickedCourse(c.id);
                          setCourseErr(null);
                        }}
                        className="size-4 accent-ink"
                      />
                      <bdi>{c.title}</bdi>
                    </label>
                  );
                })}
              </div>
            )}
            <FieldError id="err-code-course">{courseErr ?? undefined}</FieldError>
          </fieldset>

          <div className="grid gap-2">
            <Label htmlFor="code-n">{t("form.count")}</Label>
            <Input
              id="code-n"
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={countRaw}
              onChange={(e) => {
                setCountRaw(e.target.value);
                setCountErr(null);
              }}
              aria-invalid={countErr ? true : undefined}
              aria-describedby="code-hint err-code-n"
              className="tabular-nums"
            />
            <span id="code-hint" className="text-[13px] text-ink-3">
              {t("form.countHint")}
            </span>
            <FieldError id="err-code-n">{countErr ?? undefined}</FieldError>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="code-label">{t("form.name")}</Label>
            <Input
              id="code-label"
              type="text"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("form.namePlaceholder")}
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-sun-tint px-3.5 py-3 text-sm leading-relaxed text-ink">
          <TriangleAlert aria-hidden className="mt-0.5 size-[18px] shrink-0 text-[#7A5200]" />
          <span>{t("form.warning")}</span>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("form.cancel")}
          </Button>
          <Button
            type="submit"
            busy={create.isPending}
            disabled={available.length === 0}
            className="min-h-11 text-[15.5px]"
          >
            <Download aria-hidden />
            {t("form.submit")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function BatchRow({ batch, isTeacher, onRevoke }: { batch: CodeBatchRow; isTeacher: boolean; onRevoke: () => void }) {
  const t = useTranslations("codes");
  const format = useFormatter();
  const unused = Math.max(0, batch.codeCount - batch.redeemedCount);
  const pct = batch.codeCount > 0 ? Math.round((batch.redeemedCount / batch.codeCount) * 100) : 0;
  const status = batch.isRevoked
    ? { variant: "off" as const, key: "revoked" }
    : unused === 0
      ? { variant: "info" as const, key: "allUsed" }
      : { variant: "ok" as const, key: "onSale" };
  const label = batch.name?.trim() || t("unnamed");
  const createdDate = format.dateTime(new Date(batch.createdAt), { day: "numeric", month: "short" });

  return (
    <tr className="group transition-colors duration-150 hover:bg-[#FFF8E8]">
      <td className={td}>
        <Link
          href={`/codes/${batch.id}`}
          className="rounded font-bold text-ink no-underline hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
        >
          <bdi>{label}</bdi>
        </Link>
      </td>
      <td className={`${td} text-ink-2`}>
        <bdi>{batch.courseTitle}</bdi>
      </td>
      <td className={td}>
        <span className="inline-flex items-center gap-2.5">
          <span
            role="img"
            aria-label={t("table.usedRatio", { used: format.number(batch.redeemedCount), total: format.number(batch.codeCount) })}
            className="block h-2 w-[72px] shrink-0 overflow-hidden rounded-full bg-line"
          >
            <span className="block h-full rounded-full bg-mint" style={{ width: `${pct}%` }} />
          </span>
          <span className="whitespace-nowrap tabular-nums">
            {t("table.usedRatio", { used: format.number(batch.redeemedCount), total: format.number(batch.codeCount) })}
          </span>
        </span>
      </td>
      <td className={`${td} whitespace-nowrap text-ink-2`}>{createdDate}</td>
      <td className={td}>
        <Badge variant={status.variant} className="text-xs">
          {t(`status.${status.key}`)}
        </Badge>
      </td>
      <td className={td}>
        {isTeacher && !batch.isRevoked && unused > 0 && (
          <Button
            variant="light"
            size="sm"
            onClick={onRevoke}
            aria-label={t("actions.revokeUnusedFor", { batch: label })}
            className="min-h-9 px-3 text-[13.5px] shadow-[0_2px_0_var(--ink)]"
          >
            {t("actions.revokeUnused")}
          </Button>
        )}
      </td>
    </tr>
  );
}
