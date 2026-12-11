"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Hourglass,
  Inbox,
  Lightbulb,
  Lock,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { useAttempt, useAttemptReview } from "@/lib/exams";
import { reasonOf } from "@/lib/sign-in";
import { cn } from "@/lib/utils";

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ExamReview({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const t = useTranslations("exams.review");
  const tExams = useTranslations("exams");
  const tTake = useTranslations("exams.take");
  const format = useFormatter();

  const [filter, setFilter] = useState<"all" | "wrong">("all");

  const attemptQuery = useAttempt(attemptId);
  const attempt = attemptQuery.data ?? null;
  const submitted = Boolean(attempt && attempt.status !== "in_progress");

  const reviewQuery = useAttemptReview(attemptId, submitted);

  useEffect(() => {
    if (attempt && attempt.status === "in_progress") {
      router.replace(`/learn/attempts/${attemptId}`);
    }
  }, [attempt, attemptId, router]);

  if (attemptQuery.isLoading || (submitted && reviewQuery.isLoading)) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (attemptQuery.isError || !attempt) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <AlertCircle className="size-9 text-error" aria-hidden="true" />
            <div className="space-y-1.5">
              <h1 className="font-display text-[22px] font-bold text-foreground">
                {tTake("notFoundTitle")}
              </h1>
              <p className="text-[15px] text-muted-foreground">{tTake("notFoundBody")}</p>
            </div>
            <Button asChild variant="primary">
              <Link href="/learn/exams">{tExams("backToList")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const submittedAtFormatted = attempt.submittedAt
    ? format.dateTime(new Date(attempt.submittedAt), { dateStyle: "medium", timeStyle: "short" })
    : "";

  const reviewErrorReason =
    reviewQuery.error instanceof ApiError ? reasonOf(reviewQuery.error.body) : null;
  const review = reviewQuery.data ?? null;

  // Case 1: Grades are not released yet -> strict #result-hidden card (never shows any score!)
  if (!attempt.gradesReleased && !review) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-4">
        <Link
          href="/learn/exams"
          className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
        >
          <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
          <span>{tExams("backToList")}</span>
        </Link>

        <Card className="shadow-sm">
          <CardContent className="space-y-5 p-6 sm:p-8">
            <div className="flex size-16 items-center justify-center rounded-full bg-surface-low text-primary">
              <Inbox className="size-8" aria-hidden="true" />
            </div>
            <header className="space-y-1.5">
              <p className="font-display text-[13.5px] font-semibold text-accent-text">
                <bdi>{attempt.quizTitle}</bdi>
              </p>
              <h1 className="font-display text-[26px] font-bold text-foreground">
                {t("answersReceivedTitle")}
              </h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {t("answersReceivedBody")}
              </p>
            </header>

            <ul className="space-y-2">
              {submittedAtFormatted ? (
                <li className="flex items-center gap-2.5 rounded-lg bg-surface-low p-3 text-[14px] text-foreground">
                  <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{t("submittedMeta", { time: submittedAtFormatted })}</span>
                </li>
              ) : null}
              <li className="flex items-center gap-2.5 rounded-lg bg-surface-low p-3 text-[14px] text-foreground">
                <Hourglass className="size-4 shrink-0 text-accent-text" aria-hidden="true" />
                <span>{tExams("gradePending")}</span>
              </li>
            </ul>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild variant="primary">
                <Link href="/learn/exams">{tExams("backToList")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/learn">{tExams("backToCourses")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Case 2: Grades are released (with or without detailed question review)
  const score = review?.score ?? attempt.score ?? 0;
  const maxScore = review?.maxScore ?? attempt.maxScore;
  const percentage =
    review?.percentage ??
    attempt.percentage ??
    (maxScore > 0 ? Math.round((score / maxScore) * 100) : 100);
  const passed = review?.passed ?? Boolean(attempt.passed);
  const clampedPct = Math.max(0, Math.min(100, percentage));
  const strokeDasharray = `${((clampedPct / 100) * RING_CIRCUMFERENCE).toFixed(1)} ${RING_CIRCUMFERENCE.toFixed(1)}`;

  const questions = review?.questions ?? null;
  const wrongCount = questions ? questions.filter((q) => !q.isCorrect).length : 0;
  const visibleQuestions = questions
    ? filter === "wrong"
      ? questions.filter((q) => !q.isCorrect)
      : questions
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/learn/exams"
        className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
      >
        <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
        <span>{tExams("backToList")}</span>
      </Link>

      {/* Score hero ring card (matches #result in screens/al-awal/quiz.html) */}
      <section className="relative overflow-hidden rounded-2xl border border-board-border bg-primary p-6 text-on-primary shadow-md sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -start-20 size-60 rounded-full bg-accent/15 blur-3xl"
        />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative shrink-0">
            <svg viewBox="0 0 120 120" className="size-36 -rotate-90" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--site-board-border)"
                strokeWidth="11"
              />
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                stroke={passed ? "#34D399" : "var(--site-accent)"}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={strokeDasharray}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <b dir="ltr" className="font-code text-[28px] leading-none font-bold text-on-primary nums">
                {format.number(score)}/{format.number(maxScore)}
              </b>
              <span className="mt-1 font-code text-[13px] text-on-primary/80 nums">
                {format.number(Math.round(percentage))}%
              </span>
            </div>
          </div>

          <div className="space-y-2 text-center sm:text-start">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold",
                passed
                  ? "bg-emerald-400/20 text-emerald-100"
                  : "bg-red-400/20 text-red-100",
              )}
            >
              {passed ? (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              ) : (
                <XCircle className="size-4" aria-hidden="true" />
              )}
              <span>
                {passed
                  ? t("passBadge", { percent: format.number(Math.round(percentage)) })
                  : t("failBadge", { percent: format.number(Math.round(percentage)) })}
              </span>
            </span>

            <h1 className="font-display text-[24px] leading-snug font-bold text-on-primary sm:text-[28px]">
              {passed ? t("passedHeading") : t("failedHeading")}
            </h1>
            <p className="text-[14.5px] text-on-primary/85">
              <bdi>{attempt.quizTitle}</bdi>
              {submittedAtFormatted ? ` · ${t("submittedMeta", { time: submittedAtFormatted })}` : ""}
            </p>
          </div>
        </div>
      </section>

      {/* Detailed question breakdown OR locked/grade-only explanation */}
      {reviewErrorReason === "REVIEW_NOT_RELEASED" ? (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4">
          <Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-display text-[15px] font-semibold text-foreground">
              {t("answersLockedTitle")}
            </p>
            <p className="text-[14px] leading-relaxed text-muted-foreground">
              {t("answersLockedBody")}
            </p>
          </div>
        </div>
      ) : review && review.reviewMode === "grade" ? (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4">
          <Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-display text-[15px] font-semibold text-foreground">
              {t("gradeOnlyTitle")}
            </p>
            <p className="text-[14px] leading-relaxed text-muted-foreground">
              {t("gradeOnlyBody")}
            </p>
          </div>
        </div>
      ) : visibleQuestions ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[19px] font-semibold text-primary">
              {t("reviewKicker")}
            </h2>
            <div className="flex items-center gap-2" role="group" aria-label={t("reviewKicker")}>
              <button
                type="button"
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full px-4 text-[13.5px] font-medium transition-colors",
                  filter === "all"
                    ? "bg-primary text-on-primary"
                    : "border border-border bg-surface text-foreground hover:bg-surface-low",
                )}
              >
                {t("filterAll", { count: format.number(questions?.length ?? 0) })}
              </button>
              <button
                type="button"
                aria-pressed={filter === "wrong"}
                onClick={() => setFilter("wrong")}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full px-4 text-[13.5px] font-medium transition-colors",
                  filter === "wrong"
                    ? "bg-primary text-on-primary"
                    : "border border-border bg-surface text-foreground hover:bg-surface-low",
                )}
              >
                {t("filterWrong", { count: format.number(wrongCount) })}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {visibleQuestions.map((q) => {
              const originalIndex = (questions?.findIndex((item) => item.id === q.id) ?? 0) + 1;
              const selectedSet = new Set(q.selectedOptionIds);
              const qType =
                q.type === "multiple"
                  ? tTake("typeMultiple")
                  : q.type === "true_false"
                    ? tTake("typeTrueFalse")
                    : tTake("typeSingle");

              return (
                <article
                  key={q.id}
                  className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-muted-foreground nums">
                      {tTake("questionOf", {
                        current: format.number(originalIndex),
                        total: format.number(questions?.length ?? 0),
                      })}{" "}
                      · {qType}
                    </span>

                    <Badge variant={q.isCorrect ? "success" : "error"} className="nums">
                      {q.isCorrect ? (
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="size-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {q.isCorrect ? t("correctTag") : t("wrongTag")} ·{" "}
                        <span dir="ltr" className="font-code font-semibold">
                          {format.number(q.marksAwarded)}/{format.number(q.marks)}
                        </span>
                      </span>
                    </Badge>
                  </div>

                  <h3 className="font-display text-[17.5px] leading-relaxed font-semibold text-foreground">
                    <bdi>{q.text}</bdi>
                  </h3>

                  <ul className="space-y-2">
                    {q.options.map((opt) => {
                      const picked = selectedSet.has(opt.id);
                      const isCorrectOpt = opt.isCorrect;

                      const rowClass = isCorrectOpt
                        ? "border-success bg-success/10"
                        : picked
                          ? "border-error/60 bg-error-bg/50"
                          : "border-border bg-background";

                      return (
                        <li
                          key={opt.id}
                          className={cn(
                            "flex min-h-[50px] flex-wrap items-center justify-between gap-2 rounded-lg border-2 px-4 py-2.5",
                            rowClass,
                          )}
                        >
                          <span className="text-[15px] text-foreground">
                            <bdi>{opt.text}</bdi>
                          </span>
                          {isCorrectOpt && picked ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-success">
                              <Check className="size-4" aria-hidden="true" />
                              {t("yourAnswerCorrect")}
                            </span>
                          ) : isCorrectOpt ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-success">
                              <Check className="size-4" aria-hidden="true" />
                              {t("correctAnswerLabel")}
                            </span>
                          ) : picked ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-error">
                              <X className="size-4" aria-hidden="true" />
                              {t("yourAnswerWrong")}
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>

                  {q.explanation ? (
                    <p className="flex items-start gap-2.5 rounded-lg border-s-4 border-accent bg-warning-bg/70 p-3 text-[14px] leading-relaxed text-foreground">
                      <Lightbulb
                        className="mt-0.5 size-4 shrink-0 text-accent-text"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="me-1 font-display">{t("explanationLabel")}</strong>
                        <bdi>{q.explanation}</bdi>
                      </span>
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>

          <p className="text-center text-[13px] text-muted-foreground">{t("multipleNote")}</p>
        </section>
      ) : null}

      {/* Bottom actions */}
      <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
        <Button asChild variant="outline" size="lg">
          <Link href={`/learn/exams/${attempt.quizId}`}>
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>{t("tryAgain")}</span>
          </Link>
        </Button>
        <Button asChild variant="primary" size="lg">
          <Link href="/learn">
            <BookOpen className="size-4" aria-hidden="true" />
            <span>{tExams("backToCourses")}</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}
