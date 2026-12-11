"use client";

import Link from "next/link";
import type { MyQuizItem } from "@itqan/shared";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Hourglass,
  Lock,
  Radio,
  Smartphone,
  Trophy,
  XCircle,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { groupQuizzes, useMyQuizzes } from "@/lib/exams";

export function ExamsList() {
  const t = useTranslations("exams");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const quizzesQuery = useMyQuizzes();
  const items = quizzesQuery.data?.items ?? [];
  const grouped = useMemo(() => groupQuizzes(items), [items]);

  const formatDateTime = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <p className="font-display text-[13.5px] font-semibold text-accent-text">{t("kicker")}</p>
        <h1 className="font-display text-[26px] leading-tight font-bold text-primary sm:text-[32px]">
          {t("title")}
        </h1>
        <p className="max-w-[60ch] text-[15px] leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </header>

      {quizzesQuery.isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : quizzesQuery.isError ? (
        <Alert variant="error">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>{t("loadError")}</span>
            <Button size="sm" variant="outline" onClick={() => void quizzesQuery.refetch()}>
              {tCommon("retry")}
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
              <ClipboardCheck className="size-7" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="font-display text-[19px] font-semibold text-foreground">
                {t("emptyTitle")}
              </h2>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{t("emptyBody")}</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/learn">{t("backToCourses")}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* Open now */}
          {grouped.open.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-foreground">
                <Radio className="size-4 text-accent" aria-hidden="true" />
                <span>{t("sectionOpen")}</span>
              </h2>
              <ul className="space-y-3">
                {grouped.open.map((quiz) => (
                  <OpenQuizRow
                    key={quiz.id}
                    quiz={quiz}
                    formatDateTime={formatDateTime}
                    formatNumber={(n) => format.number(n)}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          {/* Upcoming */}
          {grouped.upcoming.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-foreground">
                <CalendarClock className="size-4 text-primary" aria-hidden="true" />
                <span>{t("sectionUpcoming")}</span>
              </h2>
              <ul className="space-y-3">
                {grouped.upcoming.map((quiz) => (
                  <li
                    key={quiz.id}
                    className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center"
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface-low text-muted-foreground">
                      <Lock className="size-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default" className="text-[11.5px]">
                          <bdi>{quiz.courseTitle}</bdi>
                        </Badge>
                      </div>
                      <p className="font-display text-[17px] font-semibold text-foreground">
                        <bdi>{quiz.title}</bdi>
                      </p>
                      <p className="text-[13.5px] text-muted-foreground nums">
                        {quiz.maxAttempts === 1
                          ? t("metaSingleAttempt", {
                              questions: format.number(quiz.questionCount),
                              minutes: format.number(quiz.durationMin),
                            })
                          : t("metaSummary", {
                              questions: format.number(quiz.questionCount),
                              minutes: format.number(quiz.durationMin),
                              attempts: format.number(quiz.maxAttempts),
                            })}
                      </p>
                      <Badge variant="default" className="mt-1 text-[12px]">
                        <Clock3 className="size-3.5" aria-hidden="true" />
                        <span>{t("opensAt", { time: formatDateTime(quiz.opensAt) })}</span>
                      </Badge>
                    </div>
                    <Button variant="outline" disabled className="w-full sm:w-auto">
                      {t("ctaNotOpen")}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Past / finished */}
          {grouped.past.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-foreground">
                <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                <span>{t("sectionPast")}</span>
              </h2>
              <ul className="space-y-3">
                {grouped.past.map((quiz) => (
                  <PastQuizRow
                    key={quiz.id}
                    quiz={quiz}
                    formatDateTime={formatDateTime}
                    formatNumber={(n) => format.number(n)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

function OpenQuizRow({
  quiz,
  formatDateTime,
  formatNumber,
}: {
  quiz: MyQuizItem;
  formatDateTime: (iso: string) => string;
  formatNumber: (n: number) => string;
}) {
  const t = useTranslations("exams");
  const inProg = quiz.inProgressAttempt;
  const href =
    inProg && !inProg.otherDevice ? `/learn/attempts/${inProg.id}` : `/learn/exams/${quiz.id}`;

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent">
        <ClipboardCheck className="size-6" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default" className="text-[11.5px]">
            <bdi>{quiz.courseTitle}</bdi>
          </Badge>
          {inProg ? (
            <Badge variant={inProg.otherDevice ? "warning" : "primary"} className="text-[11.5px]">
              {inProg.otherDevice ? (
                <Smartphone className="size-3.5" aria-hidden="true" />
              ) : (
                <Clock3 className="size-3.5" aria-hidden="true" />
              )}
              <span>{inProg.otherDevice ? t("otherDeviceBadge") : t("inProgressBadge")}</span>
            </Badge>
          ) : null}
        </div>

        <p className="font-display text-[17px] font-semibold text-foreground">
          <bdi>{quiz.title}</bdi>
        </p>

        <p className="text-[13.5px] text-muted-foreground nums">
          {quiz.maxAttempts === 1
            ? t("metaSingleAttempt", {
                questions: formatNumber(quiz.questionCount),
                minutes: formatNumber(quiz.durationMin),
              })
            : t("metaSummary", {
                questions: formatNumber(quiz.questionCount),
                minutes: formatNumber(quiz.durationMin),
                attempts: formatNumber(quiz.maxAttempts),
              })}
        </p>

        <div className="pt-0.5">
          <Badge variant="accent" className="text-[12px]">
            <Clock3 className="size-3.5" aria-hidden="true" />
            <span>
              {quiz.closesAt
                ? t("closesAt", { time: formatDateTime(quiz.closesAt) })
                : t("openIndefinitely")}
            </span>
          </Badge>
        </div>
      </div>

      <Button asChild variant={inProg ? "primary" : "accent"} className="w-full sm:w-auto">
        <Link href={href}>{inProg ? t("ctaResume") : t("ctaStart")}</Link>
      </Button>
    </li>
  );
}

function PastQuizRow({
  quiz,
  formatDateTime,
  formatNumber,
}: {
  quiz: MyQuizItem;
  formatDateTime: (iso: string) => string;
  formatNumber: (n: number) => string;
}) {
  const t = useTranslations("exams");
  const latest = quiz.attempts[0] ?? null;

  if (!latest) {
    return (
      <li className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-error-bg text-error">
          <XCircle className="size-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <Badge variant="default" className="text-[11.5px]">
            <bdi>{quiz.courseTitle}</bdi>
          </Badge>
          <p className="font-display text-[17px] font-semibold text-foreground">
            <bdi>{quiz.title}</bdi>
          </p>
          {quiz.closesAt ? (
            <p className="text-[13.5px] text-muted-foreground">
              {t("closedAt", { time: formatDateTime(quiz.closesAt) })}
            </p>
          ) : null}
          <Badge variant="error" className="text-[12px]">
            {t("notAttempted")}
          </Badge>
        </div>
      </li>
    );
  }

  const graded = latest.gradesReleased && latest.score !== null;
  const passed = Boolean(latest.passed);

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center">
      <div
        className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
          graded
            ? passed
              ? "bg-success/10 text-success"
              : "bg-error-bg text-error"
            : "bg-surface-low text-primary"
        }`}
      >
        {graded ? (
          <Trophy className="size-6" aria-hidden="true" />
        ) : (
          <Hourglass className="size-5" aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <Badge variant="default" className="text-[11.5px]">
          <bdi>{quiz.courseTitle}</bdi>
        </Badge>
        <p className="font-display text-[17px] font-semibold text-foreground">
          <bdi>{quiz.title}</bdi>
        </p>
        <p className="text-[13.5px] text-muted-foreground">
          {t("submittedAt", { time: formatDateTime(latest.submittedAt) })}
        </p>
        <div className="pt-0.5">
          {graded ? (
            <Badge variant={passed ? "success" : "error"} className="text-[12px] nums">
              <span dir="ltr" className="font-code font-semibold">
                {formatNumber(latest.score!)} / {formatNumber(latest.maxScore)}
              </span>
              <span>·</span>
              <span>{passed ? t("passedBadge") : t("failedBadge")}</span>
            </Badge>
          ) : (
            <Badge variant="default" className="text-[12px]">
              {t("gradePending")}
            </Badge>
          )}
        </div>
      </div>

      <Button asChild variant="outline" className="w-full sm:w-auto">
        <Link href={`/learn/attempts/${latest.id}/review`}>
          {latest.reviewReleased ? t("ctaReview") : t("ctaDetails")}
        </Link>
      </Button>
    </li>
  );
}
