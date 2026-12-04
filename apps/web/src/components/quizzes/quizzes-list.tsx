"use client";

import { BookOpen, ClipboardCheck, Ellipsis, Eye, LibraryBig, ListTree, Pencil, Plus, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterTrigger, FindBox } from "@/components/ui/filter";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllCourses } from "@/lib/courses";
import { type Quiz, type QuizStatus, quizStatus, useQuizChange, useQuizzes } from "@/lib/quizzes";
import { cn } from "@/lib/utils";
import { useQuizToast } from "./quiz-toast";
import { QuizTabs } from "./quiz-tabs";

// quizzes.html, the quiz list (step 8.4); attempt counts and the results link came with 8.11.

/** quizzes.html ST: the chip of each status. */
const ST: Record<QuizStatus, "ok" | "info" | "bad" | "off" | "warn"> = {
  live: "ok",
  scheduled: "info",
  awaiting: "bad",
  released: "off",
  draft: "warn",
};
const th = "border-b-2 border-line px-3 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-3 py-3.5 align-middle group-last:border-b-0";
const toolbarBtn = "min-h-11 px-[18px] text-base";

export function QuizzesList() {
  const t = useTranslations("quizzes.list");
  const format = useFormatter();
  const quizzes = useQuizzes();
  const courses = useAllCourses();
  const [course, setCourse] = useState("all");
  const [typed, setTyped] = useState("");
  const [toDelete, setToDelete] = useState<Quiz | null>(null);

  const all = quizzes.data ?? [];
  const q = typed.trim().toLowerCase();
  const shown = all.filter((z) => (course === "all" || z.courseId === course) && (!q || z.title.toLowerCase().includes(q)));
  // The filter lists the courses that have quizzes, in course order.
  const withQuizzes = (courses.data ?? []).filter((c) => all.some((z) => z.courseId === c.id));
  const titleOf = (id: string) => courses.data?.find((c) => c.id === id)?.title ?? "";

  return (
    <>
      <QuizTabs current="quizzes" />
      <section aria-labelledby="t-list">
        <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id="t-list" className="text-2xl font-extrabold max-tablet:text-[19px]">
              {t("title")}
            </h2>
            <p className="text-sm text-ink-2">{t("lead")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <FindBox
              label={t("find")}
              placeholder={t("find")}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={200}
              className="max-[760px]:w-auto max-[760px]:flex-1"
            />
            <DropdownMenu>
              <FilterTrigger label={t("course.key")} value={course === "all" ? t("course.all") : titleOf(course)} set={course !== "all"} />
              <DropdownMenuContent aria-label={t("course.title")}>
                <DropdownMenuLabel>{t("course.title")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={course} onValueChange={setCourse}>
                  <DropdownMenuRadioItem value="all">
                    {t("course.everyCourse")}
                    <span className="ms-auto text-[13px] text-ink-3 tabular-nums">{format.number(all.length)}</span>
                  </DropdownMenuRadioItem>
                  {withQuizzes.map((c) => (
                    <DropdownMenuRadioItem key={c.id} value={c.id}>
                      <bdi>{c.title}</bdi>
                      <span className="ms-auto text-[13px] text-ink-3 tabular-nums">{format.number(all.filter((z) => z.courseId === c.id).length)}</span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button asChild className={toolbarBtn}>
              <Link href="/quizzes/new">
                <Plus aria-hidden />
                {t("new")}
              </Link>
            </Button>
          </div>
        </div>

        {quizzes.isError || courses.isError ? (
          <Alert variant="danger">
            <AlertTitle>{t("loadError")}</AlertTitle>
            <AlertDescription>
              <Button variant="light" size="sm" onClick={() => void Promise.all([quizzes.refetch(), courses.refetch()])}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : quizzes.isSuccess && all.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardCheck}
              title={t("empty.title")}
              action={
                <div className="mt-1.5 flex flex-wrap justify-center gap-2.5">
                  <Button asChild className={toolbarBtn}>
                    <Link href="/quizzes/new">
                      <Plus aria-hidden />
                      {t("empty.build")}
                    </Link>
                  </Button>
                  <Button asChild variant="light" className={toolbarBtn}>
                    <Link href="/quizzes/banks">
                      <LibraryBig aria-hidden />
                      {t("empty.banks")}
                    </Link>
                  </Button>
                </div>
              }
            >
              {t("empty.body")}
            </EmptyState>
          </Card>
        ) : (
          <Card>
            {quizzes.isPending || courses.isPending ? (
              <div className="grid gap-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-14 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-[14.5px]">
                  <caption className="sr-only">{t("table.label")}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={th}>{t("table.quiz")}</th>
                      <th scope="col" className={th}>{t("table.when")}</th>
                      <th scope="col" className={th}>{t("table.questions")}</th>
                      <th scope="col" className={th}>{t("table.attempts")}</th>
                      <th scope="col" className={th}>{t("table.status")}</th>
                      <th scope="col" className={th}>
                        <span className="sr-only">{t("table.actions")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((z) => (
                      <QuizRow key={z.id} quiz={z} courseTitle={titleOf(z.courseId)} onDelete={() => setToDelete(z)} />
                    ))}
                  </tbody>
                </table>
                {shown.length === 0 && <p className="py-6 text-center text-ink-2">{t("noMatch")}</p>}
              </div>
            )}
          </Card>
        )}
      </section>
      <DeleteQuizDialog quiz={toDelete} onOpenChange={(o) => !o && setToDelete(null)} />
    </>
  );
}

function QuizRow({ quiz: z, courseTitle, onDelete }: { quiz: Quiz; courseTitle: string; onDelete: () => void }) {
  const t = useTranslations("quizzes.list");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const status = quizStatus(z, now);
  const change = useQuizChange();
  const note = useQuizToast();
  const at = (iso: string) => format.dateTime(new Date(iso), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const when =
    status === "draft" || status === "scheduled"
      ? t("when.opens", { at: at(z.opensAt) })
      : status === "live"
        ? z.closesAt
          ? t("when.closes", { at: at(z.closesAt) })
          : t("when.noClose")
        : t("when.closed", { at: format.dateTime(new Date(z.closesAt!), { day: "numeric", month: "short" }) });
  const count = z.selection === "random" ? (z.randomCount ?? 0) : z.questions.length;
  const href = `/quizzes/${z.id}`;
  const results = `${href}/results`;
  const att = z.attempts ?? { enrolled: 0, submitted: 0, live: 0 };

  return (
    <tr className="group transition-colors duration-150 hover:bg-[#FFF8E8]">
      <td className={td}>
        <b className="block font-semibold">
          <Link href={status === "live" ? results : href} className="rounded-sm no-underline underline-offset-4 hover:underline">
            <bdi>{z.title}</bdi>
          </Link>
        </b>
        <small className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">
          <bdi>{courseTitle}</bdi> ·
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EBDA] px-2 py-px font-medium text-ink [&_svg]:size-[13px]">
            {z.targets.length ? <ListTree aria-hidden /> : <BookOpen aria-hidden />}
            {z.targets.length ? t("scope.parts", { count: z.targets.length }) : t("scope.course")}
          </span>
        </small>
      </td>
      <td className={cn(td, "text-ink-2")}>{when}</td>
      <td className={cn(td, "text-ink-2")}>
        {z.selection === "random" ? t("count.random", { count, banks: z.randomBankIds.length }) : t("count.manual", { count })}
      </td>
      <td className={td}>
        <span className="flex items-center gap-2.5 whitespace-nowrap">
          <span role="img" aria-label={t("attempts", { submitted: att.submitted, enrolled: att.enrolled })} className="h-2 w-[70px] flex-none overflow-hidden rounded-full bg-line">
            <i className="block h-full rounded-full bg-ink" style={{ width: `${att.enrolled ? Math.min(100, Math.round((att.submitted / att.enrolled) * 100)) : 0}%` }} />
          </span>
          <span aria-hidden className="text-ink-2 tabular-nums">
            {format.number(att.submitted)} / {format.number(att.enrolled)}
          </span>
        </span>
      </td>
      <td className={td}>
        <Badge variant={ST[status]} className={cn("text-xs", status === "live" && "before:animate-live")}>
          {t(`status.${status}`)}
        </Badge>
        {status === "live" && att.live > 0 && <span className="mt-1 block text-xs text-[#22694F]">{t("takingNow", { count: att.live })}</span>}
      </td>
      <td className={cn(td, "w-12")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="icon" aria-label={t("options", { name: z.title })}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem asChild>
              <Link href={href}>
                <Pencil />
                {t("edit")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={results}>
                <Users />
                {t("results")}
              </Link>
            </DropdownMenuItem>
            {status === "awaiting" && (
              <DropdownMenuItem
                disabled={change.isPending}
                onSelect={() => change.mutate({ kind: "release", id: z.id }, { onSuccess: () => note.done("released"), onError: note.failed })}
              >
                <Eye />
                {t("release")}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger" onSelect={onDelete}>
              <Trash2 />
              {t("delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  );
}

/** Design §5: a destructive action asks first. */
export function DeleteQuizDialog({ quiz, onOpenChange, onDeleted }: { quiz: Quiz | null; onOpenChange: (open: boolean) => void; onDeleted?: () => void }) {
  const t = useTranslations("quizzes.remove");
  const change = useQuizChange();
  const note = useQuizToast();
  return (
    <AlertDialog open={quiz !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{t("quizTitle")}</AlertDialogTitle>
        <AlertDialogDescription>{quiz && t.rich("quizBody", { name: quiz.title, b: (c) => <b className="text-ink">{c}</b> })}</AlertDialogDescription>
        <AlertDialogActions>
          <AlertDialogCancel asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </AlertDialogCancel>
          <Button
            variant="danger"
            busy={change.isPending}
            onClick={() =>
              quiz &&
              change.mutate(
                { kind: "delete", id: quiz.id },
                {
                  onSuccess: () => {
                    note.done("quizDeleted");
                    onOpenChange(false);
                    onDeleted?.();
                  },
                  onError: note.failed,
                },
              )
            }
          >
            <Trash2 aria-hidden />
            {t("quizConfirm")}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
