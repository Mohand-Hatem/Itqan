"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Check, LifeBuoy, Search, UserSearch, X } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  mapSupportActionError,
  useAdminDecideRequest,
  useAdminSupportRequests,
  type AdminSupportStatusFilter,
} from "@/lib/admin-support";
import { deviceParts } from "@/lib/device-label";
import type { RequestItem, RequestType } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { StudentRescueDialog } from "./student-rescue-dialog";

const STATUS_FILTERS: readonly AdminSupportStatusFilter[] = ["open", "done", "all"];
const TYPE_FILTERS: readonly (RequestType | "all")[] = ["all", "device_change", "sign_out_other", "general"];

function deviceLabel(ua: string | null | undefined): string {
  const { browser, os } = deviceParts(ua);
  if (browser && os) return `${browser} · ${os}`;
  return browser ?? os ?? ua?.slice(0, 40) ?? "Unknown";
}

/** Per-academy student support requests queue for Super Admin (Step 11.2.2c — 10S.16). */
export function TenantSupportTab({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin.detail.support");
  const tDetail = useTranslations("admin.detail");
  const format = useFormatter();

  const [status, setStatus] = useState<AdminSupportStatusFilter>("all");
  const [type, setType] = useState<RequestType | "all">("all");
  const [q, setQ] = useState("");
  const [rescueMembershipId, setRescueMembershipId] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ item: RequestItem; verdict: "approve" | "reject" } | null>(null);

  const requestsQuery = useAdminSupportRequests(tenantId, { status, type, q });
  const decide = useAdminDecideRequest(tenantId);

  const items = useMemo(
    () => requestsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [requestsQuery.data],
  );

  const executeDecision = async () => {
    if (!decision) return;
    const { item, verdict } = decision;
    try {
      await decide.mutateAsync({ requestId: item.id, verdict });
      toast.success(
        verdict === "approve"
          ? t("toastApproved", { name: item.student.name })
          : t("toastRejected", { name: item.student.name }),
      );
      setDecision(null);
    } catch (err) {
      toast.error(t(`errors.${mapSupportActionError(err)}`));
      setDecision(null);
    }
  };

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader className="mb-0">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("desc")}</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-ink-2" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="ps-10"
            />
          </div>

          <div role="group" aria-label={t("statusFilter.all")} className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={cn(
                  "min-h-10 rounded-full border-2 px-3.5 text-xs font-semibold transition-colors",
                  status === s
                    ? "border-ink bg-ink text-paper"
                    : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
                )}
              >
                {t(`statusFilter.${s}`)}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label={t("typeFilter.all")} className="flex flex-wrap items-center gap-1.5">
          {TYPE_FILTERS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={type === kind}
              onClick={() => setType(kind)}
              className={cn(
                "min-h-9 rounded-full border-2 px-3.5 text-sm font-semibold transition-colors",
                type === kind
                  ? "border-ink bg-sun-tint text-ink"
                  : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
              )}
            >
              {t(`typeFilter.${kind}`)}
            </button>
          ))}
        </div>
      </div>

      {requestsQuery.isPending ? (
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="h-28 animate-pulse bg-[#F4EFE4]" />
          ))}
        </div>
      ) : requestsQuery.isError ? (
        <Alert variant="danger">
          <AlertTitle>{tDetail("errorTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tDetail("errorBody")}</p>
            <Button type="button" size="sm" variant="light" onClick={() => requestsQuery.refetch()}>
              {tDetail("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-2.5 py-10 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-sun-tint text-ink">
            <LifeBuoy aria-hidden className="size-6" />
          </div>
          <h3 className="font-display text-lg font-extrabold">{t("emptyTitle")}</h3>
          <p className="max-w-md text-sm text-ink-2">{t("emptyBody")}</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-3">
            {items.map((item) => {
              const statusVariant =
                item.status === "open"
                  ? "warn"
                  : item.status === "approved"
                    ? "ok"
                    : item.status === "rejected"
                      ? "bad"
                      : "off";

              return (
                <Card key={item.id} className="grid gap-3 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-extrabold text-ink">{item.student.name}</span>
                        <Badge variant="info">{t(`types.${item.type}`)}</Badge>
                        <Badge variant={statusVariant}>{t(`statuses.${item.status}`)}</Badge>
                      </div>
                      <p dir="ltr" className="mt-0.5 truncate text-start text-[13px] text-ink-2">
                        {item.student.email}
                      </p>
                    </div>
                    <span className="text-xs text-ink-2">
                      {format.dateTime(new Date(item.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </div>

                  {item.message && (
                    <p className="rounded-[12px] bg-[#FAF6ED] px-3.5 py-2.5 text-sm text-ink">{item.message}</p>
                  )}

                  {item.pendingDevice && (
                    <p className="text-xs font-medium text-ink-2">
                      {t("pendingDevice", { device: deviceLabel(item.pendingDevice.userAgent) })}
                    </p>
                  )}

                  {item.status === "open" && item.type === "device_change" && item.replaces && item.maxDevices ? (
                    <p className="text-xs text-ink-2">
                      {t("replacesCount", {
                        count: format.number(item.replaces.length),
                        max: format.number(item.maxDevices),
                      })}
                    </p>
                  ) : null}

                  {item.status === "open" && item.type === "sign_out_other" && item.sessions ? (
                    <p className="text-xs text-ink-2">
                      {t("sessionsCount", { count: format.number(item.sessions.length) })}
                    </p>
                  ) : null}

                  {item.response && (
                    <p className="text-xs text-ink-2">{t("reply", { text: item.response })}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <div className="text-xs text-ink-2">
                      {item.decidedAt && item.decidedBy
                        ? t("decidedBy", {
                            name: item.decidedBy.name,
                            date: format.dateTime(new Date(item.decidedAt), { dateStyle: "medium" }),
                          })
                        : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="light"
                        onClick={() => setRescueMembershipId(item.student.membershipId)}
                      >
                        <UserSearch aria-hidden className="size-3.5" />
                        {t("inspectStudent")}
                      </Button>

                      {item.status === "open" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="light"
                            onClick={() => setDecision({ item, verdict: "reject" })}
                          >
                            <X aria-hidden className="size-3.5" />
                            {t("reject")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => setDecision({ item, verdict: "approve" })}
                          >
                            <Check aria-hidden className="size-3.5" />
                            {t("approve")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {requestsQuery.hasNextPage && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="light"
                busy={requestsQuery.isFetchingNextPage}
                onClick={() => requestsQuery.fetchNextPage()}
              >
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}

      <StudentRescueDialog
        tenantId={tenantId}
        membershipId={rescueMembershipId}
        onClose={() => setRescueMembershipId(null)}
      />

      <AlertDialog open={decision !== null} onOpenChange={(open) => !open && setDecision(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {decision
              ? t(decision.verdict === "approve" ? "confirmApproveTitle" : "confirmRejectTitle", {
                  name: decision.item.student.name,
                })
              : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {decision
              ? t(decision.verdict === "approve" ? "confirmApproveBody" : "confirmRejectBody")
              : ""}
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={decide.isPending}>
                {tDetail("overview.cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant={decision?.verdict === "approve" ? "primary" : "danger"}
                busy={decide.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  void executeDecision();
                }}
              >
                {decision?.verdict === "approve" ? t("approve") : t("reject")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
