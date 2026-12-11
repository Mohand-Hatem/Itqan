"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CloudCheck,
  Eye,
  Flag,
  HelpCircle,
  ListOrdered,
  Lock,
  RotateCcw,
  Smartphone,
  Timer,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/browser-api";
import { useMyQuizzes, useStartOrResumeAttempt } from "@/lib/exams";
import { reasonOf } from "@/lib/sign-in";

const KNOWN_REASONS = new Set([
  "QUIZ_NOT_OPEN",
  "QUIZ_CLOSED",
  "MAX_ATTEMPTS_REACHED",
  "ATTEMPT_DEVICE_MISMATCH",
  "ENROLLMENT_REQUIRED",
]);

export function ExamIntro({ quizId }: { quizId: string }) {
  const router = useRouter();
  const t = useTranslations("exams");
  const tIntro = useTranslations("exams.intro");
  const format = useFormatter();

  const quizzesQuery = useMyQuizzes();
  const startMutation = useStartOrResumeAttempt();
  const [startError, setStartError] = useState<string | null>(null);

  const quiz = useMemo(
    () => quizzesQuery.data?.items.find((q) => q.id === quizId) ?? null,
    [quizzesQuery.data, quizId],
  );

  const formatDateTime = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  const handleStart = async () => {
    setStartError(null);
    try {
      const attempt = await startMutation.mutateAsync(quizId);
      router.push(`/learn/attempts/${attempt.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        const reason = reasonOf(err.body);
        if (reason && KNOWN_REASONS.has(reason)) {
          setStartError(tIntro(`errors.${reason}`));
          return;
        }
      }
      setStartError(tIntro("errors.generic"));
    }
  };

  if (quizzesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-36" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-xl lg:col-span-7" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="space-y-4">
        <Link
          href="/learn/exams"
          className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
        >
          <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
          <span>{t("backToList")}</span>
        </Link>
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-low text-primary">
              <Lock className="size-7" aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h1 className="font-display text-[21px] font-bold text-foreground">
                {tIntro("notFoundTitle")}
              </h1>
              <p className="text-[15px] text-muted-foreground">{tIntro("notFoundBody")}</p>
            </div>
            <Button asChild variant="primary">
              <Link href="/learn/exams">{t("backToList")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const releaseLabel =
    quiz.gradeRelease === "on_submit"
      ? tIntro("releaseOnSubmit")
      : quiz.gradeRelease === "on_close"
        ? tIntro("releaseOnClose")
        : quiz.gradeRelease === "all_submitted"
          ? tIntro("releaseAllSubmitted")
          : tIntro("releaseManual");

  const reviewLabel =
    quiz.reviewMode === "grade"
      ? tIntro("reviewGradeOnly")
      : quiz.reviewMode === "grade_answers"
        ? tIntro("reviewGradeAnswers")
        : tIntro("reviewFull");

  const inProg = quiz.inProgressAttempt;
  const rules = [
    { icon: Timer, text: tIntro("ruleTimer") },
    { icon: CloudCheck, text: tIntro("ruleAutosave") },
    { icon: Smartphone, text: tIntro("ruleDevice") },
    {
      icon: ListOrdered,
      text: quiz.navigation === "linear" ? tIntro("ruleNavLinear") : tIntro("ruleNavFree"),
    },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/learn/exams"
        className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-primary hover:underline underline-offset-4"
      >
        <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
        <span>{t("backToList")}</span>
      </Link>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Start column: title, description, rules, and previous attempts */}
        <div className="space-y-6 lg:col-span-7">
          <header className="space-y-1.5">
            <p className="font-display text-[14px] font-semibold text-accent-text">
              <bdi>{quiz.courseTitle}</bdi>
            </p>
            <h1 className="font-display text-[26px] leading-snug font-bold text-primary sm:text-[32px]">
              <bdi>{quiz.title}</bdi>
            </h1>
            {quiz.description ? (
              <p className="text-[15.5px] leading-relaxed text-muted-foreground">
                <bdi>{quiz.description}</bdi>
              </p>
            ) : null}
          </header>

          {inProg?.otherDevice ? (
            <Alert variant="warning">
              <Smartphone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-display text-[15px] font-semibold">
                  {t("take.otherDeviceTitle")}
                </p>
                <p className="text-[14px] leading-relaxed">{t("take.otherDeviceBody")}</p>
              </div>
            </Alert>
          ) : null}

          {startError ? (
            <Alert variant="error">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <span>{startError}</span>
            </Alert>
          ) : null}

          <ul className="space-y-2.5">
            {rules.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="flex items-start gap-3 rounded-lg border border-border border-s-4 border-s-primary bg-surface p-3.5"
              >
                <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-[14.5px] leading-relaxed text-foreground">{text}</span>
              </li>
            ))}
          </ul>

          {quiz.attempts.length > 0 ? (
            <section className="space-y-3 pt-2">
              <h2 className="font-display text-[17px] font-semibold text-primary">
                {tIntro("pastAttemptsHeading")}
              </h2>
              <ul className="space-y-2">
                {quiz.attempts.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-display text-[14.5px] font-semibold text-foreground">
                        {tIntro("attemptLabel", { n: format.number(a.attemptNo) })}
                      </p>
                      <p className="text-[13px] text-muted-foreground">
                        {t("submittedAt", { time: formatDateTime(a.submittedAt) })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {a.gradesReleased && a.score !== null ? (
                        <Badge variant={a.passed ? "success" : "error"} className="nums">
                          <span dir="ltr" className="font-code font-semibold">
                            {format.number(a.score)} / {format.number(a.maxScore)}
                          </span>
                        </Badge>
                      ) : (
                        <Badge variant="default">{t("gradePending")}</Badge>
                      )}
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/learn/attempts/${a.id}/review`}>
                          {a.reviewReleased ? t("ctaReview") : t("ctaDetails")}
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* End column: chalkboard summary card matching screens/al-awal/quiz.html #intro */}
        <aside className="space-y-3 rounded-2xl border border-board-border bg-primary p-5 text-on-primary shadow-md lg:col-span-5">
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              icon={HelpCircle}
              label={tIntro("statQuestions")}
              value={tIntro("questionsValue", { count: format.number(quiz.questionCount) })}
            />
            <StatTile
              icon={Timer}
              label={tIntro("statDuration")}
              value={tIntro("durationValue", { minutes: format.number(quiz.durationMin) })}
            />
            <StatTile
              icon={RotateCcw}
              label={tIntro("statAttempts")}
              value={tIntro("attemptsValue", {
                used: format.number(quiz.attemptsUsed),
                max: format.number(quiz.maxAttempts),
              })}
            />
            <StatTile
              icon={Flag}
              label={tIntro("statPassMark")}
              value={`${format.number(quiz.passMark)}%`}
            />
          </div>

          <StatTile
            icon={Calendar}
            label={tIntro("statCloses")}
            value={
              quiz.closesAt ? formatDateTime(quiz.closesAt) : t("openIndefinitely")
            }
          />
          <StatTile
            icon={Eye}
            label={tIntro("statRelease")}
            value={`${releaseLabel} · ${reviewLabel}`}
          />

          <div className="pt-2">
            {inProg && !inProg.otherDevice ? (
              <Button asChild variant="accent" size="lg" className="w-full">
                <Link href={`/learn/attempts/${inProg.id}`}>{tIntro("resumeButton")}</Link>
              </Button>
            ) : quiz.canStart ? (
              <Button
                variant="accent"
                size="lg"
                busy={startMutation.isPending}
                onClick={() => void handleStart()}
                className="w-full"
              >
                {startMutation.isPending ? tIntro("starting") : tIntro("startButton")}
              </Button>
            ) : (
              <Button variant="outline" size="lg" disabled className="w-full bg-surface/10 text-on-primary border-board-border">
                {quiz.windowState === "upcoming"
                  ? t("ctaNotOpen")
                  : inProg?.otherDevice
                    ? t("otherDeviceBadge")
                    : tIntro("errors.MAX_ATTEMPTS_REACHED")}
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-board-border/70 bg-board-deep p-3">
      <Icon className="size-5 shrink-0 text-accent-on-board" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[12px] text-on-primary/75">{label}</p>
        <p className="truncate font-display text-[14.5px] font-semibold text-on-primary nums">
          {value}
        </p>
      </div>
    </div>
  );
}
