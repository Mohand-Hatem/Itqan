"use client";

import { LibraryBig } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, StatusDot } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { COURSE_STATUSES, type CourseStatus, useAllCourses } from "@/lib/courses";

const STATUS_BADGE: Record<CourseStatus, "ok" | "warn" | "off"> = {
  published: "ok",
  draft: "warn",
  archived: "off",
};

const STATUS_DOT: Record<CourseStatus | "all", string> = {
  all: "bg-paper",
  published: "bg-mint",
  draft: "bg-sun",
  archived: "bg-[#EFE8DA]",
};

/** analytics.html Courses table panel (step 9.9b). */
export function CoursesPanel() {
  const t = useTranslations("overview.courses");
  const format = useFormatter();
  const [status, setStatus] = useState<CourseStatus | "all">("all");

  const query = useAllCourses();
  const courses = useMemo(() => query.data ?? [], [query.data]);

  const counts = useMemo(() => {
    const out: Record<CourseStatus, number> = { published: 0, draft: 0, archived: 0 };
    for (const c of courses) out[c.status] += 1;
    return out;
  }, [courses]);

  const visible = useMemo(
    () => (status === "all" ? courses : courses.filter((c) => c.status === status)),
    [courses, status],
  );

  const hasCourses = courses.length > 0;

  return (
    <Card aria-labelledby="t-courses" className="max-[560px]:px-4 max-[560px]:py-[18px]">
      <CardHeader>
        <CardTitle id="t-courses">{t("title")}</CardTitle>
        {hasCourses && (
          <DropdownMenu>
            <FilterTrigger
              label={t("filterLabel")}
              value={t(`status.${status}`)}
              set={status !== "all"}
            />
            <DropdownMenuContent align="end" aria-label={t("filterAria")}>
              <DropdownMenuLabel>{t("filterAria")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={status}
                onValueChange={(v) => setStatus(v as CourseStatus | "all")}
              >
                <DropdownMenuRadioItem value="all">
                  <StatusDot className={STATUS_DOT.all} />
                  <span className="flex-1">{t("status.all")}</span>
                  <span className="text-[12.5px] font-semibold text-ink-2 tabular-nums">
                    {format.number(courses.length)}
                  </span>
                </DropdownMenuRadioItem>
                {COURSE_STATUSES.map((st) => (
                  <DropdownMenuRadioItem key={st} value={st}>
                    <StatusDot className={STATUS_DOT[st]} />
                    <span className="flex-1">{t(`status.${st}`)}</span>
                    <span className="text-[12.5px] font-semibold text-ink-2 tabular-nums">
                      {format.number(counts[st])}
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </CardHeader>

      {query.isPending ? (
        <div className="grid gap-3 pt-1" aria-label={t("loading")}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[1.6fr_0.6fr_1fr_0.7fr_0.7fr] items-center gap-3 py-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <Alert variant="danger">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{t("loadError")}</span>
            <Button type="button" variant="light" size="sm" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !hasCourses ? (
        <EmptyState
          icon={LibraryBig}
          title={t("emptyTitle")}
          action={
            <Button asChild size="sm">
              <Link href="/courses">{t("emptyAction")}</Link>
            </Button>
          }
        >
          {t("emptyBody")}
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-2">{t("noMatch")}</p>
      ) : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[600px] border-collapse text-[14.5px]">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                >
                  {t("cols.course")}
                </th>
                <th
                  scope="col"
                  className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                >
                  {t("cols.students")}
                </th>
                <th
                  scope="col"
                  className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                >
                  {t("cols.published")}
                </th>
                <th
                  scope="col"
                  className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                >
                  {t("cols.lastEdit")}
                </th>
                <th
                  scope="col"
                  className="border-b-2 border-line px-2.5 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2"
                >
                  {t("cols.status")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((course) => {
                const { published, items, students } = course.stats;
                const pct = items > 0 ? Math.min(100, Math.round((published / items) * 100)) : 0;
                return (
                  <tr
                    key={course.id}
                    className="border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-[#FFF8E8]"
                  >
                    <td className="px-2.5 py-3 align-middle font-semibold">
                      <Link
                        href={`/courses/${course.id}`}
                        className="-my-3 inline-block py-3 text-ink no-underline hover:underline"
                      >
                        {course.title}
                      </Link>
                    </td>
                    <td className="px-2.5 py-3 align-middle tabular-nums">
                      {format.number(students)}
                    </td>
                    <td className="px-2.5 py-3 align-middle">
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <span
                          role="img"
                          aria-label={t("publishedAria", { published, total: items })}
                          className="h-2 w-[72px] shrink-0 overflow-hidden rounded-full bg-line"
                        >
                          <span
                            className="block h-full rounded-full bg-ink"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="tabular-nums">
                          {format.number(published)} / {format.number(items)}
                        </span>
                      </span>
                    </td>
                    <td className="px-2.5 py-3 align-middle whitespace-nowrap text-ink-2">
                      {format.dateTime(new Date(course.updatedAt), {
                        day: "numeric",
                        month: "short",
                      })}
                    </td>
                    <td className="px-2.5 py-3 align-middle">
                      <Badge variant={STATUS_BADGE[course.status]}>
                        {t(`status.${course.status}`)}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
