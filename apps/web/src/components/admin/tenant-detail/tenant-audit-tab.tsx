"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ScrollText, Search } from "lucide-react";
import type { AuditLogCategory } from "@itqan/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminAuditLogs } from "@/lib/admin-support";
import { formatMetaEntries, isFailureAction } from "@/lib/audit-log";
import { cn } from "@/lib/utils";

const CATEGORIES: readonly (AuditLogCategory | "all")[] = [
  "all",
  "people",
  "content",
  "quiz",
  "access",
  "settings",
  "auth",
];

/** Read-only per-academy audit log timeline for Super Admin (Step 11.2.2c — 10S.16). */
export function TenantAuditTab({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin.detail.audit");
  const tDetail = useTranslations("admin.detail");
  const format = useFormatter();

  const [category, setCategory] = useState<AuditLogCategory | "all">("all");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const auditQuery = useAdminAuditLogs(tenantId, { category, action, from, to });
  const items = useMemo(
    () => auditQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [auditQuery.data],
  );

  const hasFilters = category !== "all" || action.trim() !== "" || from !== "" || to !== "";

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader className="mb-0">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("desc")}</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-3">
        <div role="group" aria-label={t("categories.all")} className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "min-h-9 rounded-full border-2 px-3.5 text-sm font-semibold transition-colors",
                category === cat
                  ? "border-ink bg-sun-tint text-ink"
                  : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
              )}
            >
              {t(`categories.${cat}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-ink-2" />
            <Input
              value={action}
              onChange={(e) => setAction(e.target.value)}
              placeholder={t("actionPlaceholder")}
              className="ps-10"
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="audit-from" className="text-xs">
              {t("fromDate")}
            </Label>
            <Input id="audit-from" type="date" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="audit-to" className="text-xs">
              {t("toDate")}
            </Label>
            <Input id="audit-to" type="date" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>

          {hasFilters && (
            <Button
              type="button"
              size="sm"
              variant="light"
              onClick={() => {
                setCategory("all");
                setAction("");
                setFrom("");
                setTo("");
              }}
            >
              {t("clearDates")}
            </Button>
          )}
        </div>
      </div>

      {auditQuery.isPending ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-20 animate-pulse bg-[#F4EFE4]" />
          ))}
        </div>
      ) : auditQuery.isError ? (
        <Alert variant="danger">
          <AlertTitle>{tDetail("errorTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tDetail("errorBody")}</p>
            <Button type="button" size="sm" variant="light" onClick={() => auditQuery.refetch()}>
              {tDetail("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-2.5 py-10 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-sun-tint text-ink">
            <ScrollText aria-hidden className="size-6" />
          </div>
          <h3 className="font-display text-lg font-extrabold">{t("emptyTitle")}</h3>
          <p className="max-w-md text-sm text-ink-2">{t("emptyBody")}</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-2.5">
            {items.map((entry) => {
              const isOpen = expandedId === entry.id;
              const metaEntries = formatMetaEntries(entry.meta);
              const failed = isFailureAction(entry.action);

              return (
                <Card key={entry.id} className="grid gap-2.5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge variant={failed ? "bad" : "info"}>
                        <span dir="ltr" className="font-mono text-[12px]">
                          {entry.action}
                        </span>
                      </Badge>
                      <span className="truncate text-sm font-semibold text-ink">
                        {entry.actor ? entry.actor.name : t("systemActor")}
                      </span>
                      {entry.actor && (
                        <span dir="ltr" className="truncate text-xs text-ink-2">
                          {entry.actor.email}
                        </span>
                      )}
                      {entry.actorRole && (
                        <Badge variant="off">{tDetail(`members.roles.${entry.actorRole}`)}</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ink-2">
                        {format.dateTime(new Date(entry.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedId(isOpen ? null : entry.id)}
                      >
                        <span>{isOpen ? t("hideDetails") : t("detailsToggle")}</span>
                        {isOpen ? <ChevronUp aria-hidden className="size-3.5" /> : <ChevronDown aria-hidden className="size-3.5" />}
                      </Button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="grid gap-2 rounded-[12px] bg-[#FAF6ED] p-3 text-xs">
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-ink-2">
                        {entry.targetType && (
                          <span>
                            <strong className="text-ink">{t("targetLabel")}:</strong>{" "}
                            <code dir="ltr" className="font-mono">
                              {entry.targetType}
                              {entry.targetId ? ` · ${entry.targetId}` : ""}
                            </code>
                          </span>
                        )}
                        {entry.ip && (
                          <span>
                            <strong className="text-ink">{t("ipLabel")}:</strong>{" "}
                            <code dir="ltr" className="font-mono">
                              {entry.ip}
                            </code>
                          </span>
                        )}
                      </div>

                      {metaEntries.length === 0 ? (
                        <p className="text-ink-2">{t("noMeta")}</p>
                      ) : (
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-line pt-2 max-tablet:grid-cols-1">
                          {metaEntries.map(({ key, value }) => (
                            <div key={key} className="min-w-0">
                              <dt dir="ltr" className="font-mono font-semibold text-ink">
                                {key}
                              </dt>
                              <dd dir="ltr" className="break-all font-mono text-ink-2">
                                {value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {auditQuery.hasNextPage && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="light"
                busy={auditQuery.isFetchingNextPage}
                onClick={() => auditQuery.fetchNextPage()}
              >
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
