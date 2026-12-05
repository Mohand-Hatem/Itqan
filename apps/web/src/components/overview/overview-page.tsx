"use client";

import { Award, BookOpen, ClipboardPenLine, UsersRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsOverview } from "@/lib/analytics";
import { ActivityGaugePanel } from "./activity-gauge";
import { CoursesPanel } from "./courses-panel";
import { QuizChartPanel } from "./quiz-chart-panel";
import { RequestsPanel } from "./requests-panel";

const kpiCard =
  "grid min-w-0 content-start gap-1 rounded-card bg-paper px-5.5 py-5 text-ink shadow-card max-[560px]:px-4 max-[560px]:py-[18px]";

/** analytics.html: central staff dashboard home page (step 9.9b). */
export function OverviewPageView() {
  const t = useTranslations("overview");
  const format = useFormatter();

  const overview = useAnalyticsOverview();
  const data = overview.data;

  const avgDisplay =
    data && data.averageGrade !== null
      ? format.number(data.averageGrade / 100, {
          style: "percent",
          maximumFractionDigits: 1,
        })
      : "—";

  return (
    <>
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-2xl font-extrabold max-tablet:text-[19px]">{t("heading")}</h2>
        <p className="text-[15px] text-ink-2">{t("subtitle")}</p>
      </div>

      {overview.isError && (
        <Alert variant="danger" className="mb-4">
          <AlertTitle>{t("loadErrorTitle")}</AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadErrorBody")}</span>
            <Button
              type="button"
              variant="light"
              size="sm"
              onClick={() => void overview.refetch()}
            >
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* 4 KPI cards covering the 7 numbers of GET /analytics/overview */}
      <section
        aria-label={t("kpiAria")}
        className="grid grid-cols-4 gap-[18px] max-[1240px]:grid-cols-2 max-[560px]:gap-3"
      >
        <article className={kpiCard}>
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-sun-tint text-[#7A5200]">
            <UsersRound aria-hidden className="size-[23px]" />
          </span>
          <span className="text-sm text-ink-2">{t("kpi.students")}</span>
          {overview.isPending ? (
            <>
              <Skeleton className="my-1 h-9 w-20" />
              <Skeleton className="h-4 w-36" />
            </>
          ) : (
            <>
              <span className="justify-self-start text-[34px] leading-[1.15] font-semibold tracking-[-0.01em] tabular-nums max-[560px]:text-[28px]">
                {format.number(data?.students ?? 0)}
              </span>
              <span className="flex items-center gap-1.5 justify-self-start text-[13px] text-ink-2 tabular-nums">
                {(data?.students ?? 0) > 0
                  ? t("kpi.studentsFoot", { count: data?.activeStudents7d ?? 0 })
                  : t("kpi.studentsEmpty")}
              </span>
            </>
          )}
        </article>

        <article className={kpiCard}>
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-blue-tint text-[#1F47B0]">
            <BookOpen aria-hidden className="size-[23px]" />
          </span>
          <span className="text-sm text-ink-2">{t("kpi.courses")}</span>
          {overview.isPending ? (
            <>
              <Skeleton className="my-1 h-9 w-16" />
              <Skeleton className="h-4 w-40" />
            </>
          ) : (
            <>
              <span className="justify-self-start text-[34px] leading-[1.15] font-semibold tracking-[-0.01em] tabular-nums max-[560px]:text-[28px]">
                {format.number(data?.courses ?? 0)}
              </span>
              <span className="flex items-center gap-1.5 justify-self-start text-[13px] text-ink-2 tabular-nums">
                {(data?.publishedItems ?? 0) > 0
                  ? t("kpi.coursesFoot", { count: data?.publishedItems ?? 0 })
                  : t("kpi.coursesEmpty")}
              </span>
            </>
          )}
        </article>

        <article className={kpiCard}>
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-mint-tint text-[#22694F]">
            <ClipboardPenLine aria-hidden className="size-[23px]" />
          </span>
          <span className="text-sm text-ink-2">{t("kpi.attempts")}</span>
          {overview.isPending ? (
            <>
              <Skeleton className="my-1 h-9 w-20" />
              <Skeleton className="h-4 w-36" />
            </>
          ) : (
            <>
              <span className="justify-self-start text-[34px] leading-[1.15] font-semibold tracking-[-0.01em] tabular-nums max-[560px]:text-[28px]">
                {format.number(data?.quizParticipation ?? 0)}
              </span>
              <span className="flex items-center gap-1.5 justify-self-start text-[13px] text-ink-2">
                {(data?.quizParticipation ?? 0) > 0
                  ? t("kpi.attemptsFoot")
                  : t("kpi.attemptsEmpty")}
              </span>
            </>
          )}
        </article>

        <article className={kpiCard}>
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-coral-tint text-[#A5341B]">
            <Award aria-hidden className="size-[23px]" />
          </span>
          <span className="text-sm text-ink-2">{t("kpi.averageGrade")}</span>
          {overview.isPending ? (
            <>
              <Skeleton className="my-1 h-9 w-24" />
              <Skeleton className="h-4 w-40" />
            </>
          ) : (
            <>
              <span className="justify-self-start text-[34px] leading-[1.15] font-semibold tracking-[-0.01em] tabular-nums max-[560px]:text-[28px]">
                {avgDisplay}
              </span>
              <span className="flex items-center gap-1.5 justify-self-start text-[13px] text-ink-2">
                {data && data.averageGrade !== null
                  ? t("kpi.averageGradeFoot")
                  : t("kpi.averageGradeEmpty")}
              </span>
            </>
          )}
        </article>
      </section>

      {/* Row 1: Courses table + Student activity gauge */}
      <div className="mt-[18px] grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-[18px] max-[1080px]:grid-cols-1">
        <CoursesPanel />
        <ActivityGaugePanel
          students={data?.students ?? 0}
          activeStudents7d={data?.activeStudents7d ?? 0}
          isPending={overview.isPending}
        />
      </div>

      {/* Row 2: Open requests + Quiz participation dot chart */}
      <div className="mt-[18px] grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-[18px] max-[1080px]:grid-cols-1">
        <RequestsPanel totalPendingRequests={data?.pendingRequests ?? 0} />
        <QuizChartPanel />
      </div>
    </>
  );
}
