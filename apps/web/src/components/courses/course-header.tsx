"use client";

import { BookMarked, ChevronRight, FileText, NotebookText, SquarePlay, Users } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, StatusDot } from "@/components/ui/filter";
import { COURSE_STATUSES, type Course, type CourseStatus, useCourse, useCourseChange } from "@/lib/courses";
import { STATUS, useCourseToast } from "./course-dialogs";

/**
 * courses.html view 2, its header (step 6.2): breadcrumb, name, description, who can see the course,
 * `actions` beside it ("Deleted" and "Add", step 7.5), and its numbers once it holds something.
 */
export function CourseHeader({ initial, actions }: { initial: Course; actions?: React.ReactNode }) {
  const t = useTranslations("courses");
  const format = useFormatter();
  const course = useCourse(initial);
  const change = useCourseChange();
  const note = useCourseToast();
  const setStatus = (status: CourseStatus) =>
    status !== course.status &&
    change.mutate({ kind: "status", id: course.id, status }, { onSuccess: () => note.done(status), onError: note.failed });

  const stats = [
    { icon: BookMarked, n: course.stats.chapters, label: t("page.stats.chapters") },
    { icon: NotebookText, n: course.stats.lectures, label: t("page.stats.lectures") },
    { icon: SquarePlay, n: course.stats.videos, label: t("page.stats.videos") },
    { icon: FileText, n: course.stats.files, label: t("page.stats.files") },
    { icon: Users, n: course.stats.students, label: t("page.stats.students") },
  ];

  return (
    <section aria-labelledby="t-course">
      <nav aria-label={t("page.crumbs")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/courses" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {t("page.courses")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <bdi aria-current="page" className="font-semibold text-ink">
          {course.title}
        </bdi>
      </nav>
      <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-4 max-[760px]:grid-cols-[minmax(0,1fr)]">
        <div>
          <h2 id="t-course" className="text-[26px] font-extrabold">
            <bdi>{course.title}</bdi>
          </h2>
          {course.description && <p className="mt-1 max-w-[70ch] text-[14.5px] text-ink-2"><bdi>{course.description}</bdi></p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2.5 max-[760px]:justify-start">
          <DropdownMenu>
            <FilterTrigger label={t("page.courseStatus")} value={t(`status.${course.status}`)} set={false} />
            <DropdownMenuContent aria-label={t("page.whoSees")}>
              <DropdownMenuLabel>{t("page.whoSees")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={course.status} onValueChange={(v) => setStatus(v as CourseStatus)}>
                {COURSE_STATUSES.map((s) => (
                  <DropdownMenuRadioItem key={s} value={s} disabled={change.isPending}>
                    <StatusDot className={STATUS[s].dot} />
                    <span className="grid">
                      {t(`status.${s}`)}
                      <small className="text-[12.5px] font-normal text-ink-2">{t(`status.hint.${s}`)}</small>
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {actions}
        </div>
        {course.stats.items > 0 && (
        <div className="col-span-full flex flex-wrap gap-x-[22px] gap-y-2 text-sm text-ink-2">
          {stats.map(({ icon: Icon, n, label }) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <Icon aria-hidden className="size-[17px]" />
              <b className="font-semibold text-ink tabular-nums">{format.number(n)}</b>
              {label}
            </span>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}
