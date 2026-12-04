"use client";

import { LibraryBig, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, FindBox, StatusDot, useDebounced } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { COURSE_STATUSES, type Course, type CourseFilters, useCourseChange, useCourseList } from "@/lib/courses";
import { CourseCard } from "./course-card";
import { CourseFormDialog, DeleteCourseDialog, STATUS, useCourseToast } from "./course-dialogs";

/** courses.html view 1: the academy's courses (step 6.2). */
export function CoursesList() {
  const t = useTranslations("courses");
  const format = useFormatter();
  const [status, setStatus] = useState<CourseFilters["status"]>("all");
  const [typed, setTyped] = useState("");
  const q = useDebounced(typed);
  const list = useCourseList({ status, q });
  const courses = list.data?.pages.flatMap((p) => p.items) ?? [];
  const counts = list.data?.pages[0]?.counts;
  const all = counts ? counts.draft + counts.published + counts.archived : undefined;

  const [form, setForm] = useState<{ course?: Course } | null>(null);
  const [toDelete, setToDelete] = useState<Course | null>(null);
  const change = useCourseChange();
  const note = useCourseToast();
  const archive = (c: Course) => {
    const next = c.status === "archived" ? "published" : "archived";
    change.mutate({ kind: "status", id: c.id, status: next }, { onSuccess: () => note.done(next), onError: note.failed });
  };

  const newCourse = (label: string, toolbar = false) => (
    // courses.html `.toolbar .btn`: 44px tall, 16px text.
    <Button onClick={() => setForm({})} className={toolbar ? "min-h-11 px-[18px] text-base" : undefined}>
      <Plus aria-hidden />
      {label}
    </Button>
  );
  const noCourses = list.isSuccess && all === 0 && !q;

  return (
    <section aria-labelledby="t-list">
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="t-list" className="text-2xl font-extrabold max-tablet:text-[19px]">
            {t("title")}
          </h2>
          {all !== undefined && <p className="text-sm text-ink-2">{t("lead", { count: all })}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <FindBox
            label={t("find")}
            placeholder={t("find")}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={200}
            className="w-[230px] max-[760px]:w-auto max-[760px]:flex-1"
          />
          <DropdownMenu>
            <FilterTrigger label={t("status.key")} value={t(`status.${status}`)} set={status !== "all"} />
            <DropdownMenuContent aria-label={t("status.title")}>
              <DropdownMenuLabel>{t("status.title")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={status} onValueChange={(v) => setStatus(v as CourseFilters["status"])}>
                {(["all", ...COURSE_STATUSES] as const).map((s) => (
                  <DropdownMenuRadioItem key={s} value={s}>
                    <StatusDot className={s === "all" ? "bg-paper" : STATUS[s].dot} />
                    {t(`status.${s}`)}
                    {counts && (
                      <span className="ms-auto text-[13px] text-ink-3 tabular-nums">
                        {format.number(s === "all" ? all! : counts[s])}
                      </span>
                    )}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {newCourse(t("new"), true)}
        </div>
      </div>

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError.title")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("loadError.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : noCourses ? (
        <Card className="grid justify-items-center gap-2.5 px-3 py-12 text-center">
          <span className="grid size-15 place-items-center rounded-full bg-sun-tint">
            <LibraryBig aria-hidden className="size-7" />
          </span>
          <b className="font-display text-xl">{t("empty.title")}</b>
          <p className="max-w-[46ch] text-[14.5px] text-ink-2">{t("empty.body")}</p>
          <div className="mt-1.5">{newCourse(t("empty.action"))}</div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-[18px]">
            {list.isPending
              ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-[300px] rounded-card" />)
              : courses.map((c) => (
                  <CourseCard
                    key={c.id}
                    course={c}
                    onEdit={() => setForm({ course: c })}
                    onArchive={() => archive(c)}
                    onDelete={() => setToDelete(c)}
                  />
                ))}
          </div>
          {list.isSuccess && courses.length === 0 && <p className="py-6 text-center text-ink-2">{t("noMatch")}</p>}
          {list.hasNextPage && (
            <div className="mt-[18px] flex justify-center">
              <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("more")}
              </Button>
            </div>
          )}
        </>
      )}

      <CourseFormDialog open={form !== null} onOpenChange={(o) => !o && setForm(null)} course={form?.course} />
      <DeleteCourseDialog course={toDelete} onOpenChange={(o) => !o && setToDelete(null)} />
    </section>
  );
}
