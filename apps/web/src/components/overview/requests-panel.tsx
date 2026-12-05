"use client";

import { Check, Info, Smartphone } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { TypeChip, useAgo } from "@/components/requests/request-parts";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { type RequestItem, useDecide, useRequestList } from "@/lib/requests";
import { cn } from "@/lib/utils";

type DeviceTab = "all" | "device_change" | "sign_out_other";
type Decision = "approved" | "rejected";

const MAX_SHOWN = 4;
const reasonOf = (e: unknown) =>
  e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;
const initialOf = (name: string) => name.trim().charAt(0) || "?";

/** analytics.html "Requests waiting for you" panel (step 9.9b). */
export function RequestsPanel({ totalPendingRequests }: { totalPendingRequests: number }) {
  const t = useTranslations("overview.requests");
  const format = useFormatter();
  const ago = useAgo();

  const [tab, setTab] = useState<DeviceTab>("all");
  // Keep rows decided inline on this screen so the outcome chip stays visible in place (analytics.html).
  const [decided, setDecided] = useState<Record<string, { item: RequestItem; outcome: Decision }>>(
    {},
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const list = useRequestList({ status: "open", type: "all", q: "" });
  const decide = useDecide();

  const openDeviceItems = useMemo(() => {
    const raw = list.data?.pages.flatMap((p) => p.items) ?? [];
    return raw.filter((r) => r.type === "device_change" || r.type === "sign_out_other");
  }, [list.data]);

  const combined = useMemo(() => {
    const byId = new Map<string, RequestItem>();
    for (const r of openDeviceItems) byId.set(r.id, r);
    for (const [id, entry] of Object.entries(decided)) {
      if (!byId.has(id)) byId.set(id, entry.item);
    }
    return Array.from(byId.values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [openDeviceItems, decided]);

  const openDeviceCount = openDeviceItems.filter((r) => !decided[r.id]).length;
  const countByType = useMemo(() => {
    let device = 0;
    let signOut = 0;
    for (const r of openDeviceItems) {
      if (decided[r.id]) continue;
      if (r.type === "device_change") device += 1;
      else if (r.type === "sign_out_other") signOut += 1;
    }
    return { all: device + signOut, device_change: device, sign_out_other: signOut };
  }, [openDeviceItems, decided]);

  const visible = useMemo(() => {
    const filtered = tab === "all" ? combined : combined.filter((r) => r.type === tab);
    return filtered.slice(0, MAX_SHOWN);
  }, [combined, tab]);

  const handleDecide = (item: RequestItem, verdict: "approve" | "reject") => {
    const key = `${item.id}:${verdict}`;
    setBusyKey(key);
    decide.mutate(
      { id: item.id, verdict },
      {
        onSuccess: () => {
          const outcome: Decision = verdict === "approve" ? "approved" : "rejected";
          setDecided((prev) => ({ ...prev, [item.id]: { item, outcome } }));
          toast(t(verdict === "approve" ? "toast.approved" : "toast.rejected"), {
            icon: <Check />,
          });
        },
        onError: (e) => {
          const reason = reasonOf(e);
          if (reason === "REQUEST_NOT_OPEN") {
            toast(t("toast.taken"));
          } else if (reason === "REQUEST_STALE") {
            toast(t("toast.stale"));
          } else if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) {
            toast(t("toast.failed"));
          }
        },
        onSettled: () => setBusyKey(null),
      },
    );
  };

  const hasRows = combined.length > 0;

  return (
    <Card aria-labelledby="t-req" className="max-[560px]:px-4 max-[560px]:py-[18px]">
      <CardHeader>
        <CardTitle id="t-req">{t("title")}</CardTitle>
        {openDeviceCount > 0 && (
          <Badge variant="bad">
            <span className="tabular-nums">{t("openBadge", { count: openDeviceCount })}</span>
          </Badge>
        )}
      </CardHeader>

      {list.isPending ? (
        <div className="grid gap-3 pt-1" aria-label={t("loading")}>
          <Skeleton className="h-10 w-64 rounded-xl" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="grid flex-1 gap-1.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3.5 w-60" />
              </div>
              <Skeleton className="h-10 w-20 rounded-xl" />
            </div>
          ))}
        </div>
      ) : list.isError ? (
        <Alert variant="danger">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{t("loadError")}</span>
            <Button type="button" variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !hasRows ? (
        <EmptyState
          icon={Smartphone}
          title={t("emptyTitle")}
          action={
            totalPendingRequests > 0 ? (
              <Link
                href="/requests"
                className="text-sm font-semibold text-blue underline-offset-4 hover:underline"
              >
                {t("allRequestsLink")}
              </Link>
            ) : undefined
          }
        >
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <div>
          <div
            role="tablist"
            aria-label={t("tabsAria")}
            className="mb-1 flex gap-1.5 overflow-x-auto overflow-y-hidden shadow-[inset_0_-2px_0_var(--line)]"
          >
            {(["all", "device_change", "sign_out_other"] as const).map((k) => {
              const selected = tab === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(k)}
                  className={cn(
                    "relative inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-3 text-sm font-medium whitespace-nowrap text-ink-2 transition-colors hover:text-ink focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-blue",
                    selected &&
                      "font-semibold text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:bg-ink after:content-['']",
                  )}
                >
                  <span>{t(`tabs.${k}`)}</span>
                  <span className="grid h-5 min-w-[22px] place-items-center rounded-full bg-blue-tint px-1.5 text-xs font-semibold text-[#1F47B0] tabular-nums">
                    {format.number(countByType[k])}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="flex items-start gap-2 pt-2.5 pb-1 text-[13px] text-ink-2">
            <Info aria-hidden className="mt-[3px] size-4 shrink-0" />
            <span>{t("rule")}</span>
          </p>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-2">{t("tabEmpty")}</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {visible.map((req) => {
                const outcome = decided[req.id]?.outcome;
                const approveKey = `${req.id}:approve`;
                const rejectKey = `${req.id}:reject`;
                const rowBusy = busyKey === approveKey || busyKey === rejectKey;

                return (
                  <li
                    key={req.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-line py-3 last:border-b-0 max-[560px]:grid-cols-[auto_minmax(0,1fr)]"
                  >
                    <Avatar
                      kind="student"
                      initial={initialOf(req.student.name)}
                      aria-hidden
                      className="size-10 bg-paper text-base"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-semibold">
                        <span>{req.student.name}</span>
                        <TypeChip type={req.type} />
                        <time
                          dateTime={req.createdAt}
                          className="text-[12.5px] font-normal text-ink-3"
                        >
                          {ago(req.createdAt)}
                        </time>
                      </div>
                      <p className="mt-0.5 truncate text-[13.5px] text-ink-2">
                        {req.message?.trim()
                          ? t("quote", { text: req.message.trim() })
                          : t("noMessage")}
                      </p>
                    </div>

                    {outcome ? (
                      <Badge
                        role="status"
                        variant={outcome === "approved" ? "ok" : "bad"}
                        className="max-[560px]:col-span-full"
                      >
                        {t(`decided.${outcome}`)}
                      </Badge>
                    ) : (
                      <div className="flex gap-2 max-[560px]:col-span-full">
                        <Button
                          type="button"
                          size="sm"
                          busy={busyKey === approveKey}
                          disabled={rowBusy}
                          onClick={() => handleDecide(req, "approve")}
                          className="min-h-10 px-3.5 text-[14.5px] shadow-[0_2px_0_var(--ink)] not-disabled:hover:shadow-[0_4px_0_var(--ink)] max-[560px]:min-h-11 max-[560px]:flex-1"
                        >
                          {t("approve")}
                        </Button>
                        <Button
                          type="button"
                          variant="light"
                          size="sm"
                          busy={busyKey === rejectKey}
                          disabled={rowBusy}
                          onClick={() => handleDecide(req, "reject")}
                          className="min-h-10 px-3.5 text-[14.5px] shadow-[0_2px_0_var(--ink)] not-disabled:hover:shadow-[0_4px_0_var(--ink)] max-[560px]:min-h-11 max-[560px]:flex-1"
                        >
                          {t("reject")}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-2">
            <Link
              href="/requests"
              className="inline-block text-sm font-semibold text-blue underline-offset-4 hover:underline"
            >
              {t("allRequestsLink")}
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
