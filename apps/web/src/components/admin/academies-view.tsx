"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  BookOpen,
  Building2,
  ExternalLink,
  HardDrive,
  Search,
  Settings2,
  Users,
  UserCheck,
} from "lucide-react";
import type { AdminTenantListItem } from "@itqan/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  academySiteUrl,
  academyStatusOf,
  computeAcademyStats,
  filterAdminTenants,
  formatStorageBytes,
  useAdminTenants,
  type AcademyStatusFilter,
} from "@/lib/admin-tenants";
import { cn } from "@/lib/utils";
import { CreateAcademyDialog } from "./create-academy-dialog";

const STATUS_FILTERS: readonly AcademyStatusFilter[] = ["all", "active", "paused", "deleted"];

function AcademyCard({
  tenant,
  rootHost,
  protocol,
}: {
  tenant: AdminTenantListItem;
  rootHost: string;
  protocol: "http" | "https";
}) {
  const t = useTranslations("admin.academies");
  const format = useFormatter();
  const state = academyStatusOf(tenant);
  const siteUrl = academySiteUrl(tenant.slug, rootHost, protocol);
  const templateLabel =
    tenant.template === "al-awal"
      ? t("templates.al-awal")
      : tenant.template === "classic"
        ? t("templates.classic")
        : tenant.template;

  const visibleTeachers = tenant.teachers.slice(0, 2);
  const extraTeachers = Math.max(0, tenant.teachers.length - visibleTeachers.length);

  return (
    <Card className="flex flex-col gap-4 border border-line/70 transition-colors hover:border-ink/40">
      <div className="grid gap-2.5">
        <div className="min-w-0">
          <h2 className="break-words font-display text-xl leading-snug font-extrabold text-ink">{tenant.name}</h2>
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            className="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-blue hover:underline"
          >
            <span className="truncate">{`${tenant.slug}.${rootHost}`}</span>
            <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={state === "active" ? "ok" : state === "paused" ? "warn" : "bad"}>
            {t(`status.${state}`)}
          </Badge>
          <Badge variant="info">{t(`audience.${tenant.audience}`)}</Badge>
          <Badge variant="off">{templateLabel}</Badge>
          {tenant.pausedRoles.map((role) => (
            <Badge key={role} variant="warn">
              {t(`pausedRoles.${role}`)}
            </Badge>
          ))}
        </div>
      </div>

      <div className="rounded-[14px] bg-[#FAF6ED] px-3.5 py-2.5 text-sm">
        <div className="text-[12px] font-semibold text-ink-2">{t("card.teachers")}</div>
        {visibleTeachers.length === 0 ? (
          <p className="mt-0.5 text-ink-2">{t("card.noTeachers")}</p>
        ) : (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            {visibleTeachers.map((teacher) => (
              <span key={teacher.id} className="inline-flex min-w-0 items-center gap-1.5">
                <strong className="truncate font-semibold text-ink">{teacher.name}</strong>
                <span dir="ltr" className="truncate text-[12.5px] text-ink-2">
                  {teacher.email}
                </span>
              </span>
            ))}
            {extraTeachers > 0 && (
              <span className="text-[12.5px] font-semibold text-ink-2">
                {t("card.moreTeachers", { count: extraTeachers })}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 border-t border-line pt-3 text-center max-tablet:grid-cols-2">
        <div className="rounded-[12px] bg-[#FAF6ED] px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[12px] text-ink-2">
            <Users aria-hidden className="size-3.5" />
            <span>{t("card.students")}</span>
          </div>
          <div className="mt-0.5 font-display text-lg font-extrabold tabular-nums">
            {format.number(tenant.usage.studentCount)}
          </div>
        </div>
        <div className="rounded-[12px] bg-[#FAF6ED] px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[12px] text-ink-2">
            <BookOpen aria-hidden className="size-3.5" />
            <span>{t("card.courses")}</span>
          </div>
          <div className="mt-0.5 font-display text-lg font-extrabold tabular-nums">
            {format.number(tenant.usage.courseCount)}
          </div>
        </div>
        <div className="rounded-[12px] bg-[#FAF6ED] px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[12px] text-ink-2">
            <UserCheck aria-hidden className="size-3.5" />
            <span>{t("card.assistants")}</span>
          </div>
          <div className="mt-0.5 font-display text-lg font-extrabold tabular-nums">
            {format.number(tenant.assistantCount)}
          </div>
        </div>
        <div className="rounded-[12px] bg-[#FAF6ED] px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[12px] text-ink-2">
            <HardDrive aria-hidden className="size-3.5" />
            <span>{t("card.storage")}</span>
          </div>
          <div dir="ltr" className="mt-0.5 font-display text-base font-extrabold tabular-nums">
            {formatStorageBytes(tenant.usage.storageBytes)}
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-[12.5px] text-ink-2">
          {t("card.created", {
            date: format.dateTime(new Date(tenant.createdAt), { dateStyle: "medium" }),
          })}
        </span>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="light">
            <a href={siteUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden className="size-3.5" />
              {t("card.openSite")}
            </a>
          </Button>
          <Button asChild size="sm" variant="primary">
            <Link href={`/tenants/${tenant.id}`}>
              <Settings2 aria-hidden className="size-3.5" />
              {t("card.manage")}
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Super Admin Academies Directory (Step 11.2.2a — 6.11b, 10S.7). */
export function AcademiesView({
  rootHost,
  protocol,
}: {
  rootHost: string;
  protocol: "http" | "https";
}) {
  const t = useTranslations("admin.academies");
  const format = useFormatter();
  const [statusFilter, setStatusFilter] = useState<AcademyStatusFilter>("all");
  const [query, setQuery] = useState("");

  const tenantsQuery = useAdminTenants(20);
  const allTenants = useMemo(
    () => tenantsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [tenantsQuery.data],
  );
  const stats = useMemo(() => computeAcademyStats(allTenants), [allTenants]);
  const filtered = useMemo(
    () => filterAdminTenants(allTenants, statusFilter, query),
    [allTenants, statusFilter, query],
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-[15px] text-ink-2">{t("subtitle")}</p>
        <CreateAcademyDialog rootHost={rootHost} protocol={protocol} />
      </div>

      <div className="grid grid-cols-4 gap-4 max-wide:grid-cols-2 max-tablet:grid-cols-2">
        <Card className="p-4">
          <div className="text-[13px] font-semibold text-ink-2">{t("kpis.total")}</div>
          <div className="mt-1 font-display text-3xl font-extrabold tabular-nums">{format.number(stats.total)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[13px] font-semibold text-ink-2">{t("kpis.active")}</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-[#22694F] tabular-nums">
            {format.number(stats.active)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[13px] font-semibold text-ink-2">{t("kpis.paused")}</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-[#7A5200] tabular-nums">
            {format.number(stats.paused)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[13px] font-semibold text-ink-2">{t("kpis.students")}</div>
          <div className="mt-1 font-display text-3xl font-extrabold tabular-nums">{format.number(stats.students)}</div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-ink-2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="ps-10"
          />
        </div>
        <div role="group" aria-label={t("filters.all")} className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              aria-pressed={statusFilter === filter}
              onClick={() => setStatusFilter(filter)}
              className={cn(
                "min-h-10 rounded-full border-2 px-3.5 text-sm font-semibold transition-colors",
                statusFilter === filter
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
              )}
            >
              {t(`filters.${filter}`)}
            </button>
          ))}
        </div>
      </div>

      {tenantsQuery.isPending ? (
        <div className="grid grid-cols-2 gap-4 max-desk:grid-cols-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-56 animate-pulse bg-[#F4EFE4]" />
          ))}
        </div>
      ) : tenantsQuery.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("error.title")}</AlertTitle>
          <AlertDescription>
            <p>{t("error.body")}</p>
            <Button type="button" size="sm" variant="light" onClick={() => tenantsQuery.refetch()}>
              {t("error.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <div className="grid size-14 place-items-center rounded-full bg-sun-tint text-ink">
            <Building2 aria-hidden className="size-7" />
          </div>
          <h3 className="font-display text-xl font-extrabold">{t("empty.title")}</h3>
          <p className="max-w-md text-sm text-ink-2">{t("empty.body")}</p>
          {(query || statusFilter !== "all") && (
            <Button
              type="button"
              size="sm"
              variant="light"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
            >
              {t("empty.reset")}
            </Button>
          )}
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 max-desk:grid-cols-1">
            {filtered.map((tenant) => (
              <AcademyCard key={tenant.id} tenant={tenant} rootHost={rootHost} protocol={protocol} />
            ))}
          </div>

          {tenantsQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="light"
                busy={tenantsQuery.isFetchingNextPage}
                onClick={() => tenantsQuery.fetchNextPage()}
              >
                {tenantsQuery.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
