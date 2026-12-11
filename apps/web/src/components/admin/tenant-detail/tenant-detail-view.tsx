"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Globe,
  HardDrive,
  LifeBuoy,
  ScrollText,
  SlidersHorizontal,
  UserCheck,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminTenant } from "@/lib/admin-tenant-detail";
import { academySiteUrl, academyStatusOf, formatStorageBytes } from "@/lib/admin-tenants";
import { ApiError } from "@/lib/browser-api";
import { cn } from "@/lib/utils";
import { TenantAuditTab } from "./tenant-audit-tab";
import { TenantDomainsTab } from "./tenant-domains-tab";
import { TenantMembersTab } from "./tenant-members-tab";
import { TenantOverviewTab } from "./tenant-overview-tab";
import { TenantSupportTab } from "./tenant-support-tab";

type DetailTab = "overview" | "domains" | "members" | "support" | "audit";

/** Super Admin Academy detail screen (/tenants/[id] — Steps 6.12b, 10S.10, 10R.4–6). */
export function TenantDetailView({
  tenantId,
  rootHost,
  protocol,
}: {
  tenantId: string;
  rootHost: string;
  protocol: "http" | "https";
}) {
  const t = useTranslations("admin");
  const format = useFormatter();
  const [tab, setTab] = useState<DetailTab>("overview");
  const tenantQuery = useAdminTenant(tenantId);

  if (tenantQuery.isPending) {
    return (
      <div className="grid gap-5">
        <div className="h-9 w-40 animate-pulse rounded-full bg-[#EFE8DA]" />
        <Card className="h-40 animate-pulse bg-[#F4EFE4]" />
        <Card className="h-64 animate-pulse bg-[#F4EFE4]" />
      </div>
    );
  }

  if (tenantQuery.isError) {
    const isNotFound = tenantQuery.error instanceof ApiError && tenantQuery.error.status === 404;
    return (
      <div className="grid gap-4">
        <Button asChild size="sm" variant="light" className="w-fit">
          <Link href="/">
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            {t("detail.back")}
          </Link>
        </Button>

        <Alert variant="danger">
          <AlertTitle>{t(isNotFound ? "detail.notFoundTitle" : "detail.errorTitle")}</AlertTitle>
          <AlertDescription>
            <p>{t(isNotFound ? "detail.notFoundBody" : "detail.errorBody")}</p>
            {!isNotFound && (
              <Button type="button" size="sm" variant="light" onClick={() => tenantQuery.refetch()}>
                {t("detail.retry")}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const tenant = tenantQuery.data;
  const state = academyStatusOf(tenant);
  const siteUrl = academySiteUrl(tenant.slug, rootHost, protocol);
  const templateLabel =
    tenant.template === "al-awal"
      ? t("academies.templates.al-awal")
      : tenant.template === "classic"
        ? t("academies.templates.classic")
        : tenant.template;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild size="sm" variant="light">
          <Link href="/">
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            {t("detail.back")}
          </Link>
        </Button>

        <Button asChild size="sm" variant="light">
          <a href={siteUrl} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden className="size-4" />
            {t("academies.card.openSite")}
          </a>
        </Button>
      </div>

      <Card className="grid gap-4">
        <div className="grid gap-2">
          <h2 className="break-words font-display text-2xl font-extrabold text-ink">{tenant.name}</h2>
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            className="inline-flex w-fit max-w-full items-center gap-1.5 text-sm font-medium text-blue hover:underline"
          >
            <span className="truncate">{`${tenant.slug}.${rootHost}`}</span>
            <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          </a>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Badge variant={state === "active" ? "ok" : state === "paused" ? "warn" : "bad"}>
              {t(`academies.status.${state}`)}
            </Badge>
            <Badge variant="info">{t(`academies.audience.${tenant.audience}`)}</Badge>
            <Badge variant="off">{templateLabel}</Badge>
            {tenant.pausedRoles.map((role) => (
              <Badge key={role} variant="warn">
                {t(`academies.pausedRoles.${role}`)}
              </Badge>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 border-t border-line pt-4 max-tablet:grid-cols-2">
          <div className="rounded-[12px] bg-[#FAF6ED] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
              <Users aria-hidden className="size-3.5" />
              <span>{t("academies.card.students")}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums">
              {format.number(tenant.usage.studentCount)}
            </div>
          </div>
          <div className="rounded-[12px] bg-[#FAF6ED] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
              <BookOpen aria-hidden className="size-3.5" />
              <span>{t("academies.card.courses")}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums">
              {format.number(tenant.usage.courseCount)}
            </div>
          </div>
          <div className="rounded-[12px] bg-[#FAF6ED] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
              <UserCheck aria-hidden className="size-3.5" />
              <span>{t("academies.card.assistants")}</span>
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums">
              {format.number(tenant.assistantCount)}
            </div>
          </div>
          <div className="rounded-[12px] bg-[#FAF6ED] px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
              <HardDrive aria-hidden className="size-3.5" />
              <span>{t("academies.card.storage")}</span>
            </div>
            <div dir="ltr" className="mt-1 font-display text-lg font-extrabold tabular-nums">
              {formatStorageBytes(tenant.usage.storageBytes)}
            </div>
          </div>
        </div>
      </Card>

      <div role="tablist" aria-label={t("titles.tenantDetail")} className="flex flex-wrap gap-2 border-b border-line pb-3">
        {(
          [
            { id: "overview", icon: SlidersHorizontal },
            { id: "domains", icon: Globe },
            { id: "members", icon: Users },
            { id: "support", icon: LifeBuoy },
            { id: "audit", icon: ScrollText },
          ] as const
        ).map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold transition-colors",
              tab === id
                ? "border-ink bg-ink text-paper"
                : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
            )}
          >
            <Icon aria-hidden className="size-4" />
            <span>{t(`detail.tabs.${id}`)}</span>
          </button>
        ))}
      </div>

      {tab === "overview" && <TenantOverviewTab tenant={tenant} rootHost={rootHost} protocol={protocol} />}
      {tab === "domains" && <TenantDomainsTab tenantId={tenant.id} />}
      {tab === "members" && <TenantMembersTab tenantId={tenant.id} />}
      {tab === "support" && <TenantSupportTab tenantId={tenant.id} />}
      {tab === "audit" && <TenantAuditTab tenantId={tenant.id} />}
    </div>
  );
}
