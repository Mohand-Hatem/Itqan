"use client";

import { ChevronRight, Clock3, Eye, Pencil, Plus, Smartphone, Users } from "lucide-react";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { useDeviceName } from "@/components/requests/request-parts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { useAllCourses } from "@/lib/courses";
import { type AttemptFilter, type ResultsAttempt, filterAttempts, reviewOf, secondsLeft, useQuizResults, useResultsChange } from "@/lib/quiz-results";
import { type Quiz, quizStatus, useQuiz, useQuizChange } from "@/lib/quizzes";
import { clock } from "@/lib/students";
import { cn } from "@/lib/utils";
import { useQuizToast } from "./quiz-toast";

// quizzes.html "Attempts and results" (step 8.11): the numbers, when students see their grade and review,
// and every attempt with the rescue actions on a running one.

const ST = { live: "ok", scheduled: "info", awaiting: "bad", released: "off", draft: "warn" } as const;
const STATE = { live: "ok", submitted: "off", auto: "warn" } as const;
const th = "border-b-2 border-line px-3 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-3 py-3 align-middle group-last:border-b-0";

export function QuizResults({ id }: { id: string }) {
  const quiz = useQuiz(id);
  if (quiz.isError) return <ErrorState kind={quiz.error instanceof ApiError && quiz.error.status === 404 ? 404 : 500} onRetry={() => void quiz.refetch()} />;
  if (!quiz.data)
    return (
      <div className="mt-[22px] grid gap-4">
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-[320px] rounded-card" />
      </div>
    );
  return <Results quiz={quiz.data} />;
}

function Results({ quiz }: { quiz: Quiz }) {
  const t = useTranslations("quizzes.results");
  const tb = useTranslations("quizzes.builder");
  const tl = useTranslations("quizzes.list");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const status = quizStatus(quiz, now);
  const results = useQuizResults(quiz.id, status === "live");
  const courses = useAllCourses();
  const [filter, setFilter] = useState<AttemptFilter>("all");
  const at = (iso: string) => format.dateTime(new Date(iso), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const courseTitle = courses.data?.find((c) => c.id === quiz.courseId)?.title ?? "";
  const r = results.data;
  const shown = r ? filterAttempts(r.attempts, filter) : [];
  const when =
    status === "draft" || status === "scheduled"
      ? tl("when.opens", { at: at(quiz.opensAt) })
      : quiz.closesAt
        ? tl(status === "live" ? "when.closes" : "when.closed", { at: at(quiz.closesAt) })
        : tl("when.noClose");
  const num = (n: number) => format.number(n, { maximumFractionDigits: 1 });

  return (
    <section aria-labelledby="t-r">
      <nav aria-label={tb("crumbs")} className="mt-[22px] flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
        <Link href="/quizzes" className="inline-flex min-h-8 items-center no-underline hover:text-ink hover:underline">
          {tb("quizzes")}
        </Link>
        <ChevronRight aria-hidden className="size-[15px] rtl:-scale-x-100" />
        <bdi aria-current="page" className="font-semibold text-ink">
          {quiz.title}
        </bdi>
      </nav>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="t-r" className="flex flex-wrap items-center gap-3 text-[26px] font-extrabold max-tablet:text-[21px]">
            <bdi>{quiz.title}</bdi>
            <Badge variant={ST[status]} className={cn(status === "live" && "before:animate-live")}>
              {tb(`status.${status}`)}
            </Badge>
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            <bdi>{courseTitle}</bdi> · {quiz.targets.length ? tl("scope.parts", { count: quiz.targets.length }) : tl("scope.course")} · {when}
          </p>
        </div>
        <Button asChild variant="light" className="min-h-11 px-[18px] text-base">
          <Link href={`/quizzes/${quiz.id}`}>
            <Pencil aria-hidden />
            {t("settings")}
          </Link>
        </Button>
      </div>

      {results.isError ? (
        <div className="mt-[18px]">
          <ErrorState kind={500} onRetry={() => void results.refetch()} />
        </div>
      ) : !r ? (
        <div className="mt-[18px] grid gap-4">
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-[320px] rounded-card" />
        </div>
      ) : (
        <>
          <div className="mt-[18px] grid grid-cols-4 gap-3.5 max-[1150px]:grid-cols-2">
            <Stat label={t("stats.submitted")} value={num(r.submitted)} note={t("stats.ofEnrolled", { count: r.enrolled })} />
            <Stat label={t("stats.live")} value={num(r.live)} note={t("stats.liveNote")} tone="text-[#22694F]" />
            <Stat
              label={t("stats.average")}
              value={r.average === null ? "—" : t("stats.outOf", { score: num(r.average), max: num(r.maxScore!) })}
              note={t("stats.averageNote")}
            />
            <Stat label={t("stats.passed")} value={num(r.passed)} note={t("stats.passMark", { mark: quiz.passMark / 100 })} />
          </div>

          <ReleasePanel quiz={quiz} status={status} />

          <Card className="mt-[18px]">
            <section aria-labelledby="t-att">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 id="t-att" className="text-lg font-bold">
                  {t("attempts")}
                </h3>
                <Segmented value={filter} onValueChange={(v) => setFilter(v as AttemptFilter)} aria-label={t("filter.label")}>
                  <SegmentedItem value="all">{t("filter.all")}</SegmentedItem>
                  <SegmentedItem value="live">{t("filter.live")}</SegmentedItem>
                  <SegmentedItem value="done">{t("filter.done")}</SegmentedItem>
                </Segmented>
              </div>
              {r.attempts.length === 0 ? (
                <EmptyState icon={Users} title={t("empty.title")}>
                  {t("empty.body")}
                </EmptyState>
              ) : (
                <div className="relative overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-[14.5px]">
                    <caption className="sr-only">{t("attempts")}</caption>
                    <thead>
                      <tr>
                        <th scope="col" className={th}>{t("table.student")}</th>
                        <th scope="col" className={th}>{t("table.started")}</th>
                        <th scope="col" className={th}>{t("table.state")}</th>
                        <th scope="col" className={th}>{t("table.leftOrScore")}</th>
                        <th scope="col" className={th}>
                          <span className="sr-only">{t("table.help")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((a) => (
                        <AttemptRow key={a.attemptId} a={a} several={quiz.maxAttempts > 1} />
                      ))}
                    </tbody>
                  </table>
                  {shown.length === 0 && <p className="py-6 text-center text-ink-2">{t("noMatch")}</p>}
                </div>
              )}
            </section>
          </Card>
        </>
      )}
    </section>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: string }) {
  return (
    <Card className="grid gap-0.5">
      <span className="text-[13.5px] text-ink-2">{label}</span>
      <b className={cn("text-[28px] leading-[1.2] font-semibold tabular-nums", tone)}>{value}</b>
      <small className="text-[12.5px] text-ink-2">{note}</small>
    </Card>
  );
}

/** quizzes.html `.release`: when students see their grade and the review. */
function ReleasePanel({ quiz, status }: { quiz: Quiz; status: ReturnType<typeof quizStatus> }) {
  const t = useTranslations("quizzes.results.release");
  const format = useFormatter();
  // Every second, so "Open the review now" (review time = now) shows as open at once, not up to a minute later.
  const now = useNow({ updateInterval: 1000 });
  const review = reviewOf(quiz, now);
  const results = useResultsChange();
  const quizChange = useQuizChange();
  const note = useQuizToast();
  const grade = quiz.gradesReleasedAt ? "out" : quiz.gradeRelease;
  const at = (iso: string) => format.dateTime(new Date(iso), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  return (
    <Card className="mt-[18px] flex flex-wrap items-center gap-3.5">
      <span aria-hidden className="grid size-11 flex-none place-items-center rounded-full bg-sun-tint [&_svg]:size-[21px]">
        <Eye />
      </span>
      <div className="min-w-[220px] flex-1">
        <b className="block text-[15px]">{t(`grade.${grade}`)}</b>
        <p className="text-[13.5px] text-ink-2">
          {review.kind === "at"
            ? t("review.at", { mode: quiz.reviewMode, at: at(review.at) })
            : t(`review.${review.kind}`, { mode: quiz.reviewMode })}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {status === "awaiting" && (
          <Button
            variant="light"
            size="sm"
            busy={quizChange.isPending}
            onClick={() => quizChange.mutate({ kind: "release", id: quiz.id }, { onSuccess: () => note.done("released"), onError: note.failed })}
          >
            {t("releaseGrades")}
          </Button>
        )}
        {(review.kind === "at" || review.kind === "onRelease") && (
          <Button
            variant="light"
            size="sm"
            busy={results.isPending}
            onClick={() => results.mutate({ kind: "openReview", quizId: quiz.id }, { onSuccess: () => note.done("reviewOpened"), onError: note.failed })}
          >
            {t("openNow")}
          </Button>
        )}
      </div>
    </Card>
  );
}

function AttemptRow({ a, several }: { a: ResultsAttempt; several: boolean }) {
  const t = useTranslations("quizzes.results");
  const format = useFormatter();
  const deviceName = useDeviceName();
  const change = useResultsChange();
  const note = useQuizToast();
  const live = a.state === "live";
  const extend = (minutes: 5 | 10) =>
    change.mutate({ kind: "extend", attemptId: a.attemptId, minutes }, { onSuccess: () => note.done("extended", { minutes, name: a.student.name }), onError: note.failed });

  return (
    <tr className="group">
      <td className={td}>
        <span className="flex items-center gap-2.5">
          <Avatar kind="student" initial={a.student.name.slice(0, 1)} className="size-9 bg-paper text-[15px]" />
          <span className="min-w-0">
            <bdi className="block font-medium">{a.student.name}</bdi>
            <small className="block whitespace-nowrap text-xs text-ink-2">
              <bdi dir="ltr">{a.student.email}</bdi>
              {several && ` · ${t("attemptNo", { n: a.attemptNo })}`}
            </small>
          </span>
        </span>
      </td>
      <td className={cn(td, "whitespace-nowrap text-ink-2 tabular-nums")}>{format.dateTime(new Date(a.startedAt), { hour: "numeric", minute: "2-digit" })}</td>
      <td className={td}>
        <Badge variant={STATE[a.state]} className={cn("text-xs", live && "before:animate-live")}>
          {t(`state.${a.state}`)}
        </Badge>
      </td>
      <td className={td}>
        {live ? (
          <TimeLeft deadlineAt={a.deadlineAt} />
        ) : (
          <span className="tabular-nums">
            <b className="font-semibold">{format.number(a.score ?? 0, { maximumFractionDigits: 1 })}</b> / {format.number(a.maxScore, { maximumFractionDigits: 1 })}
          </span>
        )}
      </td>
      <td className={cn(td, "w-24 text-end")}>
        {live && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="light" size="sm" busy={change.isPending} aria-label={t("helpFor", { name: a.student.name })}>
                <Clock3 aria-hidden />
                {t("help")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>{t("moreTime")}</DropdownMenuLabel>
              {([5, 10] as const).map((m) => (
                <DropdownMenuItem key={m} onSelect={() => extend(m)}>
                  <Plus />
                  {t("minutes", { count: m })}
                </DropdownMenuItem>
              ))}
              {a.otherDevices.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
                  {a.otherDevices.map((d) => (
                    <DropdownMenuItem
                      key={d.id}
                      onSelect={() =>
                        change.mutate(
                          { kind: "move", attemptId: a.attemptId, deviceId: d.id },
                          { onSuccess: () => note.done("moved", { name: a.student.name }), onError: note.failed },
                        )
                      }
                    >
                      <Smartphone />
                      {deviceName(d.userAgent)}
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </td>
    </tr>
  );
}

/** Counts down each second between refreshes; red under two minutes (quizzes.html `.left.low`). */
function TimeLeft({ deadlineAt }: { deadlineAt: string }) {
  const now = useNow({ updateInterval: 1000 });
  const format = useFormatter();
  const sec = secondsLeft(deadlineAt, now.getTime());
  return (
    <span className={cn("font-semibold tabular-nums", sec < 120 && "text-[#B8341A]")} dir="ltr">
      {clock(sec).replace(/\d/g, (n) => format.number(Number(n)))}
    </span>
  );
}
