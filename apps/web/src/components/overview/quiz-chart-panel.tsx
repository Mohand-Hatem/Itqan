"use client";

import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { EmptyState } from "@/components/states/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { dotCountFor, dotStepFor, recentPublishedQuizzes } from "@/lib/analytics";
import { useQuizzes } from "@/lib/quizzes";
import { cn } from "@/lib/utils";

/** analytics.html "Quiz participation" dot chart (step 9.9b). */
export function QuizChartPanel() {
  const t = useTranslations("overview.quizzes");
  const format = useFormatter();

  const query = useQuizzes();
  const points = useMemo(() => recentPublishedQuizzes(query.data ?? [], 6), [query.data]);

  const maxAttempts = useMemo(
    () => points.reduce((m, p) => Math.max(m, p.attempts), 0),
    [points],
  );
  const step = dotStepFor(maxAttempts);

  return (
    <Card aria-labelledby="t-quiz" className="max-[560px]:px-4 max-[560px]:py-[18px]">
      <CardHeader>
        <CardTitle id="t-quiz">{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>

      {query.isPending ? (
        <div className="grid min-h-[260px] grid-cols-6 items-end gap-2 pt-4" aria-label={t("loading")}>
          {[55, 80, 95, 70, 45, 30].map((h, i) => (
            <div key={i} className="grid justify-items-center gap-2">
              <Skeleton className="w-7 rounded-full" style={{ height: `${h * 2}px` }} />
              <Skeleton className="h-3 w-12" />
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
      ) : points.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={t("emptyTitle")}
          action={
            <Link
              href="/quizzes"
              className="text-sm font-semibold text-blue underline-offset-4 hover:underline"
            >
              {t("emptyAction")}
            </Link>
          }
        >
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <>
          <ol
            className="mt-2 grid min-h-[290px] list-none items-end gap-1.5 p-0"
            style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
          >
            {points.map((point) => {
              const isMax = maxAttempts > 0 && point.attempts === maxAttempts;
              const dots = dotCountFor(point.attempts, step);
              return (
                <li key={point.id} className="grid justify-items-center">
                  <Link
                    href={`/quizzes/${point.id}/results`}
                    aria-label={t("columnAria", { title: point.title, count: point.attempts })}
                    className="group grid justify-items-center gap-1 text-ink no-underline focus-visible:rounded-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mb-0.5 grid size-[34px] place-items-center rounded-full text-[12.5px] font-semibold tabular-nums transition-transform duration-180 group-hover:-translate-y-0.5",
                        isMax ? "bg-coral-strong text-white" : "bg-ink text-paper",
                      )}
                    >
                      {format.number(point.attempts)}
                    </span>
                    {Array.from({ length: dots }).map((_, i) => (
                      <span
                        key={i}
                        aria-hidden
                        className={cn(
                          "size-[26px] rounded-full border-2 border-ink",
                          isMax ? "bg-coral-tint" : "bg-paper",
                        )}
                      />
                    ))}
                    <span
                      aria-hidden
                      className="mt-1.5 line-clamp-2 min-h-[2.7em] text-center text-xs leading-[1.35] text-ink-2 group-hover:text-ink group-hover:underline"
                    >
                      {point.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>

          <p className="mt-2 flex items-center gap-2 text-[12.5px] text-ink-2">
            <span
              aria-hidden
              className="inline-block size-3.5 shrink-0 rounded-full border-2 border-ink"
            />
            <span className="tabular-nums">{t("legend", { step })}</span>
          </p>
        </>
      )}
    </Card>
  );
}
