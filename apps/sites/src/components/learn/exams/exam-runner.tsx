"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CloudCheck,
  CloudOff,
  Flag,
  LayoutGrid,
  Loader2,
  Send,
  Smartphone,
  Timer,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { localeOf } from "@/i18n/locales";
import { ApiError } from "@/lib/browser-api";
import {
  canNavigateToQuestion,
  computeRemainingSeconds,
  formatCountdown,
  optionLetter,
  useAttempt,
  useAttemptAnswers,
  useSaveAttemptAnswer,
  useSubmitAttempt,
} from "@/lib/exams";
import { reasonOf } from "@/lib/sign-in";
import { cn } from "@/lib/utils";

type SaveState = "saved" | "saving" | "failed";

export function ExamRunner({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const t = useTranslations("exams.take");
  const tExams = useTranslations("exams");
  const format = useFormatter();
  const locale = localeOf(useLocale());

  const attemptQuery = useAttempt(attemptId);
  const attempt = attemptQuery.data ?? null;
  const isLive = attempt?.status === "in_progress";

  const answersQuery = useAttemptAnswers(attemptId, Boolean(isLive));
  const saveMutation = useSaveAttemptAnswer(attemptId);
  const submitMutation = useSubmitAttempt(attemptId);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, string[]>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [failedPayload, setFailedPayload] = useState<{
    questionId: string;
    selectedOptionIds: string[];
  } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mobileGridOpen, setMobileGridOpen] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [autoSubmitting, setAutoSubmitting] = useState(false);

  const syncedAtRef = useRef<number>(Date.now());
  const hydratedAnswersRef = useRef<boolean>(false);
  const autoSubmittedRef = useRef<boolean>(false);

  // Redirect to review if attempt is already submitted/expired.
  useEffect(() => {
    if (attempt && attempt.status !== "in_progress") {
      router.replace(`/learn/attempts/${attemptId}/review`);
    }
  }, [attempt, attemptId, router]);

  // Hydrate previously saved answers once when returning/resuming an attempt.
  useEffect(() => {
    if (!answersQuery.data || hydratedAnswersRef.current || !attempt) return;
    hydratedAnswersRef.current = true;
    const next: Record<string, string[]> = {};
    for (const row of answersQuery.data.answers) {
      next[row.questionId] = row.selectedOptionIds;
    }
    setAnswersMap(next);

    // In linear mode, resume on the first unanswered question (or last answered if all answered)
    // so the student never lands behind the server's backtrack frontier.
    if (attempt.navigation === "linear" && attempt.questions.length > 0) {
      let lastAnsweredIdx = -1;
      attempt.questions.forEach((q, idx) => {
        if ((next[q.id]?.length ?? 0) > 0) lastAnsweredIdx = idx;
      });
      if (lastAnsweredIdx >= 0) {
        setCurrentIndex(Math.min(lastAnsweredIdx, attempt.questions.length - 1));
      }
    }
  }, [answersQuery.data, attempt]);

  // Anchor server-derived countdown timer whenever fresh attempt data arrives.
  useEffect(() => {
    if (!attempt || attempt.status !== "in_progress") return;
    syncedAtRef.current = Date.now();
    const initial = computeRemainingSeconds(
      attempt.deadlineAt,
      attempt.serverTime,
      syncedAtRef.current,
    );
    setRemainingSec(initial);

    const interval = window.setInterval(() => {
      const left = computeRemainingSeconds(
        attempt.deadlineAt,
        attempt.serverTime,
        syncedAtRef.current,
      );
      setRemainingSec(left);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [attempt]);

  const handleSubmitNow = useCallback(async () => {
    try {
      await submitMutation.mutateAsync();
      router.replace(`/learn/attempts/${attemptId}/review`);
    } catch (err) {
      if (err instanceof ApiError) {
        const reason = reasonOf(err.body);
        if (reason === "ATTEMPT_ALREADY_SUBMITTED" || reason === "ATTEMPT_EXPIRED") {
          router.replace(`/learn/attempts/${attemptId}/review`);
          return;
        }
      }
      setAutoSubmitting(false);
    }
  }, [attemptId, router, submitMutation]);

  // Auto-submit once when the server-synced countdown hits 0.
  useEffect(() => {
    if (!isLive || remainingSec === null || remainingSec > 0 || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    setAutoSubmitting(true);
    void handleSubmitNow();
  }, [isLive, remainingSec, handleSubmitNow]);

  const persistAnswer = useCallback(
    async (questionId: string, selectedOptionIds: string[]) => {
      setSaveState("saving");
      setFailedPayload(null);
      try {
        await saveMutation.mutateAsync({ questionId, selectedOptionIds });
        setSaveState("saved");
      } catch (err) {
        if (err instanceof ApiError) {
          const reason = reasonOf(err.body);
          if (reason === "ATTEMPT_EXPIRED" || reason === "ATTEMPT_ALREADY_SUBMITTED") {
            router.replace(`/learn/attempts/${attemptId}/review`);
            return;
          }
        }
        setSaveState("failed");
        setFailedPayload({ questionId, selectedOptionIds });
      }
    },
    [attemptId, router, saveMutation],
  );

  // Error states: other device or 404
  const loadReason =
    attemptQuery.error instanceof ApiError ? reasonOf(attemptQuery.error.body) : null;

  if (attemptQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="hidden h-80 rounded-2xl lg:block" />
        </div>
      </div>
    );
  }

  if (loadReason === "ATTEMPT_DEVICE_MISMATCH") {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <Card>
          <CardContent className="space-y-5 p-6 sm:p-8">
            <div className="flex size-16 items-center justify-center rounded-full bg-warning-bg text-accent-text">
              <Smartphone className="size-8" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-[24px] font-bold text-foreground">
                {t("otherDeviceTitle")}
              </h1>
              <p className="text-[15.5px] leading-relaxed text-muted-foreground">
                {t("otherDeviceBody")}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/learn/exams">{tExams("backToList")}</Link>
            </Button>
          </CardContent>
        </Card>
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
                {t("notFoundTitle")}
              </h1>
              <p className="text-[15px] text-muted-foreground">{t("notFoundBody")}</p>
            </div>
            <Button asChild variant="primary">
              <Link href="/learn/exams">{tExams("backToList")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isLive) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
      </div>
    );
  }

  const questions = attempt.questions;
  const total = questions.length;
  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, total - 1));
  const currentQuestion = questions[safeIndex];
  const isLinear = attempt.navigation === "linear";

  const answeredCount = questions.filter((q) => (answersMap[q.id]?.length ?? 0) > 0).length;
  const unansweredNumbers = questions
    .map((q, idx) => ((answersMap[q.id]?.length ?? 0) === 0 ? idx + 1 : null))
    .filter((n): n is number => n !== null);
  const flaggedNumbers = questions
    .map((q, idx) => (flaggedIds.has(q.id) ? idx + 1 : null))
    .filter((n): n is number => n !== null);

  const left = remainingSec ?? attempt.remainingSeconds;
  const isLowTime = left > 0 && left < 300;
  const isCriticalTime = left > 0 && left < 60;

  const handleSelectSingle = (questionId: string, optionId: string) => {
    const next = [optionId];
    setAnswersMap((prev) => ({ ...prev, [questionId]: next }));
    void persistAnswer(questionId, next);
  };

  const handleToggleMultiple = (questionId: string, optionId: string) => {
    const existing = answersMap[questionId] ?? [];
    const next = existing.includes(optionId)
      ? existing.filter((id) => id !== optionId)
      : [...existing, optionId];
    setAnswersMap((prev) => ({ ...prev, [questionId]: next }));
    void persistAnswer(questionId, next);
  };

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const goTo = (target: number) => {
    if (!canNavigateToQuestion(target, safeIndex, total, attempt.navigation)) return;
    setCurrentIndex(target);
    setMobileGridOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Confirmation dialog view (matches #confirm in screens/al-awal/quiz.html)
  if (confirmOpen) {
    return (
      <div className="mx-auto max-w-xl py-4">
        <Card className="shadow-md">
          <CardContent className="space-y-6 p-6 sm:p-8">
            <div className="flex size-14 items-center justify-center rounded-full bg-warning-bg text-accent-text">
              <Send className="flip-rtl size-6" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h1 className="font-display text-[24px] font-bold text-foreground">
                {t("confirmTitle")}
              </h1>
              <p className="text-[15px] text-muted-foreground">{t("confirmBody")}</p>
            </div>

            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-surface-low p-3">
                <dt className="text-[12.5px] text-muted-foreground">{t("statAnswered")}</dt>
                <dd className="font-code text-[22px] font-bold text-primary nums">
                  {format.number(answeredCount)}
                </dd>
              </div>
              <div className="rounded-xl bg-error-bg/70 p-3">
                <dt className="text-[12.5px] text-muted-foreground">{t("statUnanswered")}</dt>
                <dd className="font-code text-[22px] font-bold text-error nums">
                  {format.number(unansweredNumbers.length)}
                </dd>
              </div>
              <div className="rounded-xl bg-warning-bg p-3">
                <dt className="text-[12.5px] text-muted-foreground">{t("statFlagged")}</dt>
                <dd className="font-code text-[22px] font-bold text-accent-text nums">
                  {format.number(flaggedNumbers.length)}
                </dd>
              </div>
            </dl>

            {unansweredNumbers.length > 0 ? (
              <p className="text-[14px] text-foreground">
                {t("unansweredList", {
                  list: unansweredNumbers.map((n) => format.number(n)).join("، "),
                })}
              </p>
            ) : null}

            {flaggedNumbers.length > 0 ? (
              <p className="text-[14px] text-foreground">
                {t("flaggedList", {
                  list: flaggedNumbers.map((n) => format.number(n)).join("، "),
                })}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="outline"
                size="lg"
                disabled={submitMutation.isPending}
                onClick={() => setConfirmOpen(false)}
              >
                {t("backToQuestions")}
              </Button>
              <Button
                variant="accent"
                size="lg"
                busy={submitMutation.isPending}
                onClick={() => void handleSubmitNow()}
              >
                {submitMutation.isPending ? t("submitting") : t("confirmSubmit")}
              </Button>
            </div>

            <p className="flex items-center gap-1.5 text-[13.5px] text-muted-foreground">
              <Timer className="size-4" aria-hidden="true" />
              <span>
                {t("timerStillRunning", { time: formatCountdown(left) })}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const questionGrid = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[15px] font-semibold text-foreground">
          {t("questionsGrid")}
        </h2>
        <span className="text-[13px] text-muted-foreground nums">
          {t("answeredCount", {
            done: format.number(answeredCount),
            total: format.number(total),
          })}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const answered = (answersMap[q.id]?.length ?? 0) > 0;
          const flagged = flaggedIds.has(q.id);
          const isCurrent = idx === safeIndex;
          const allowed = canNavigateToQuestion(idx, safeIndex, total, attempt.navigation);

          return (
            <button
              key={q.id}
              type="button"
              disabled={!allowed}
              onClick={() => goTo(idx)}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative flex h-11 cursor-pointer items-center justify-center rounded-lg border-2 font-code text-[14.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                answered
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-muted-foreground hover:border-primary/50",
                isCurrent && "border-accent ring-3 ring-accent/35",
              )}
            >
              {format.number(idx + 1)}
              {flagged ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -start-1.5 size-3.5 rounded-full border-2 border-surface bg-accent"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-primary" />
          {t("legendAnswered")}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded border-2 border-border bg-surface" />
          {t("legendUnanswered")}
        </li>
        {!isLinear ? (
          <li className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-accent" />
            {t("legendFlagged")}
          </li>
        ) : null}
      </ul>

      <Button
        variant="accent"
        size="lg"
        className="w-full"
        onClick={() => {
          setMobileGridOpen(false);
          setConfirmOpen(true);
        }}
      >
        {t("submitButton")}
      </Button>
    </div>
  );

  const selectedForCurrent = currentQuestion ? (answersMap[currentQuestion.id] ?? []) : [];
  const typeLabel =
    currentQuestion?.type === "multiple"
      ? t("typeMultiple")
      : currentQuestion?.type === "true_false"
        ? t("typeTrueFalse")
        : t("typeSingle");

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      {/* Sticky exam top bar: title + autosave status + server countdown */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/95 px-4 py-3 shadow-xs backdrop-blur-md">
        <div className="min-w-0">
          <p className="text-[12px] text-muted-foreground">
            {t("attemptSubtitle", { n: format.number(attempt.attemptNo) })}
          </p>
          <h1 className="truncate font-display text-[16px] font-bold text-primary">
            <bdi>{attempt.quizTitle}</bdi>
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {/* Autosave indicator */}
          <span
            role="status"
            className={cn(
              "inline-flex items-center gap-1.5 text-[13px] font-medium",
              saveState === "failed"
                ? "text-error"
                : saveState === "saving"
                  ? "text-muted-foreground"
                  : "text-success",
            )}
          >
            {saveState === "failed" ? (
              <CloudOff className="size-4" aria-hidden="true" />
            ) : saveState === "saving" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CloudCheck className="size-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {saveState === "failed"
                ? t("saveFailed")
                : saveState === "saving"
                  ? t("saveSaving")
                  : t("saveSaved")}
            </span>
          </span>

          {/* Server-timed countdown pill */}
          <div
            role="timer"
            aria-label={t("timeRemaining")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-on-primary shadow-xs",
              isLowTime ? "bg-error" : "bg-primary",
              isCriticalTime && "animate-pulse",
            )}
          >
            <Timer
              className={cn("size-4", isLowTime ? "text-white" : "text-accent-on-board")}
              aria-hidden="true"
            />
            <span dir="ltr" className="font-code text-[18px] font-bold nums">
              {formatCountdown(left)}
            </span>
          </div>
        </div>
      </div>

      {/* Banners */}
      {autoSubmitting ? (
        <Alert variant="warning">
          <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin" aria-hidden="true" />
          <span>{t("autoSubmitting")}</span>
        </Alert>
      ) : null}

      {isLowTime && !autoSubmitting ? (
        <Alert variant="warning">
          <AlarmClock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-display text-[14.5px] font-semibold">{t("lowTimeTitle")}</p>
            <p className="text-[13.5px]">{t("lowTimeBody")}</p>
          </div>
        </Alert>
      ) : null}

      {saveState === "failed" && failedPayload ? (
        <Alert variant="error">
          <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-display text-[14.5px] font-semibold">{t("saveFailed")}</p>
              <p className="text-[13.5px]">{t("saveFailedBody")}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void persistAnswer(failedPayload.questionId, failedPayload.selectedOptionIds)
              }
            >
              {t("retrySave")}
            </Button>
          </div>
        </Alert>
      ) : null}

      {isLinear ? (
        <p className="text-[13.5px] text-muted-foreground">{t("linearHint")}</p>
      ) : null}

      {/* Main question + desktop navigator grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {currentQuestion ? (
          <Card className="shadow-sm">
            <CardContent className="space-y-6 p-5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-[14.5px] font-semibold text-muted-foreground nums">
                  {t("questionOf", {
                    current: format.number(safeIndex + 1),
                    total: format.number(total),
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="text-[12px]">
                    {typeLabel}
                  </Badge>
                  <Badge variant="accent" className="text-[12px] nums">
                    {t("marks", { marks: format.number(currentQuestion.marks) })}
                  </Badge>
                </div>
              </div>

              <h2 className="font-display text-[19px] leading-relaxed font-semibold text-foreground sm:text-[21px]">
                <bdi>{currentQuestion.text}</bdi>
              </h2>

              <fieldset className="space-y-2.5">
                <legend className="sr-only">{typeLabel}</legend>
                {currentQuestion.options.map((opt, idx) => {
                  const checked = selectedForCurrent.includes(opt.id);
                  const isMulti = currentQuestion.type === "multiple";

                  return (
                    <label
                      key={opt.id}
                      className={cn(
                        "group flex min-h-[60px] cursor-pointer items-center gap-3.5 rounded-xl border-2 p-3.5 transition-colors",
                        checked
                          ? "border-primary bg-primary/8"
                          : "border-border bg-background hover:border-primary/45",
                      )}
                    >
                      <input
                        type={isMulti ? "checkbox" : "radio"}
                        name={`q-${currentQuestion.id}`}
                        checked={checked}
                        onChange={() =>
                          isMulti
                            ? handleToggleMultiple(currentQuestion.id, opt.id)
                            : handleSelectSingle(currentQuestion.id, opt.id)
                        }
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center border-2 font-display text-[14px] font-bold transition-colors",
                          isMulti ? "rounded-lg" : "rounded-full",
                          checked
                            ? "border-primary bg-primary text-on-primary"
                            : "border-control-border bg-surface text-muted-foreground",
                        )}
                      >
                        {optionLetter(idx, locale)}
                      </span>
                      <span className="flex-1 text-[16px] leading-relaxed text-foreground">
                        <bdi>{opt.text}</bdi>
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              {/* Card footer controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                {!isLinear ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={flaggedIds.has(currentQuestion.id)}
                    onClick={() => toggleFlag(currentQuestion.id)}
                    className={
                      flaggedIds.has(currentQuestion.id)
                        ? "bg-warning-bg text-accent-text hover:bg-warning-bg"
                        : "text-muted-foreground"
                    }
                  >
                    <Flag className="size-4" aria-hidden="true" />
                    <span>
                      {flaggedIds.has(currentQuestion.id) ? t("flagged") : t("flag")}
                    </span>
                  </Button>
                ) : (
                  <div />
                )}

                <div className="hidden items-center gap-2.5 lg:flex">
                  {!isLinear ? (
                    <Button
                      variant="outline"
                      disabled={safeIndex <= 0}
                      onClick={() => goTo(safeIndex - 1)}
                    >
                      <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
                      <span>{t("prev")}</span>
                    </Button>
                  ) : null}

                  {safeIndex < total - 1 ? (
                    <Button variant="primary" onClick={() => goTo(safeIndex + 1)}>
                      <span>{t("next")}</span>
                      <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button variant="accent" onClick={() => setConfirmOpen(true)}>
                      <span>{t("submitButton")}</span>
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Desktop navigator sidebar */}
        <aside className="hidden rounded-2xl border border-border bg-surface-low p-4 lg:sticky lg:top-36 lg:block">
          {questionGrid}
        </aside>
      </div>

      {/* Mobile question sheet */}
      {mobileGridOpen ? (
        <div className="fixed inset-x-3 bottom-20 z-[55] rounded-2xl border border-border bg-surface p-4 shadow-2xl lg:hidden">
          {questionGrid}
        </div>
      ) : null}

      {/* Mobile bottom exam bar (covers student shell bottom bar while taking an exam) */}
      <div className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-3 gap-2 border-t border-border bg-surface/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
        <Button
          variant="outline"
          size="sm"
          disabled={isLinear || safeIndex <= 0}
          onClick={() => goTo(safeIndex - 1)}
        >
          <ArrowLeft className="flip-rtl size-4" aria-hidden="true" />
          <span>{t("prev")}</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          aria-expanded={mobileGridOpen}
          onClick={() => setMobileGridOpen((o) => !o)}
        >
          <LayoutGrid className="size-4" aria-hidden="true" />
          <span dir="ltr" className="font-code">
            {safeIndex + 1}/{total}
          </span>
        </Button>

        {safeIndex < total - 1 ? (
          <Button variant="primary" size="sm" onClick={() => goTo(safeIndex + 1)}>
            <span>{t("next")}</span>
            <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button variant="accent" size="sm" onClick={() => setConfirmOpen(true)}>
            <span>{t("submitButton")}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
