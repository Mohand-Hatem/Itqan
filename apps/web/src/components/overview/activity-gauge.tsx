"use client";

import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { directionOf, resolveLocale } from "@/i18n/locales";
import { activityPercent } from "@/lib/analytics";

const TICKS_LTR = [
  { x: 6, y: 154, v: 0 },
  { x: 48, y: 50, v: 25 },
  { x: 150, y: 8, v: 50 },
  { x: 252, y: 50, v: 75 },
  { x: 294, y: 154, v: 100 },
] as const;

const TICKS_RTL = [
  { x: 294, y: 154, v: 0 },
  { x: 252, y: 50, v: 25 },
  { x: 150, y: 8, v: 50 },
  { x: 48, y: 50, v: 75 },
  { x: 6, y: 154, v: 100 },
] as const;

/** analytics.html Student activity semi-circular gauge (step 9.9b). */
export function ActivityGaugePanel({
  students,
  activeStudents7d,
  isPending,
}: {
  students: number;
  activeStudents7d: number;
  isPending: boolean;
}) {
  const t = useTranslations("overview.activity");
  const format = useFormatter();
  const isRtl = directionOf(resolveLocale(useLocale())) === "rtl";

  const pct = activityPercent(activeStudents7d, students);
  const absent = Math.max(0, students - activeStudents7d);
  const isEmpty = students === 0;
  const ticks = isRtl ? TICKS_RTL : TICKS_LTR;
  const pctLabel = format.number(pct / 100, { style: "percent" });

  return (
    <Card aria-labelledby="t-activity" className="max-[560px]:px-4 max-[560px]:py-[18px]">
      <CardHeader>
        <CardTitle id="t-activity">{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>

      {isPending ? (
        <div className="grid gap-4 pt-2">
          <Skeleton className="mx-auto h-40 w-full max-w-[300px] rounded-t-full" />
          <div className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-line pt-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      ) : (
        <>
          <div className="relative mx-auto mt-1.5 max-w-[330px]">
            <svg
              viewBox="0 0 300 165"
              role="img"
              aria-label={t("gaugeAria", { pct: pctLabel })}
              className="w-full overflow-visible"
            >
              <g
                fill="none"
                strokeLinecap="round"
                transform={isRtl ? "translate(300 0) scale(-1 1)" : undefined}
              >
                <path
                  d="M32 150 A118 118 0 0 1 268 150"
                  strokeWidth={14}
                  className="stroke-line"
                />
                {!isEmpty && pct > 0 && (
                  <>
                    <path
                      d="M32 150 A118 118 0 0 1 268 150"
                      strokeWidth={18}
                      pathLength={100}
                      strokeDasharray={`${pct} 200`}
                      className="stroke-ink"
                    />
                    <path
                      d="M32 150 A118 118 0 0 1 268 150"
                      strokeWidth={14}
                      pathLength={100}
                      strokeDasharray={`${pct} 200`}
                      className="stroke-sun"
                    />
                  </>
                )}
              </g>
              <g textAnchor="middle" className="fill-ink-3 font-body text-[12px]">
                {ticks.map((tick) => (
                  <text key={tick.v} x={tick.x} y={tick.y}>
                    {format.number(tick.v)}
                  </text>
                ))}
              </g>
            </svg>

            <div className="absolute inset-x-0 bottom-1 text-center">
              <b className="block text-[40px] leading-[1.1] font-semibold tabular-nums">
                {pctLabel}
              </b>
              {isEmpty ? (
                <Link
                  href="/students/new"
                  className="inline-block text-sm font-semibold text-blue underline-offset-4 hover:underline"
                >
                  {t("addFirstStudent")}
                </Link>
              ) : (
                <span className="text-[13.5px] text-ink-2">{t("activeCaption")}</span>
              )}
            </div>
          </div>

          {!isEmpty && (
            <div className="mt-[18px] grid grid-cols-3 gap-2 border-t-2 border-dashed border-line pt-4">
              <div className="grid gap-0.5">
                <b className="text-2xl leading-[1.2] font-semibold tabular-nums">
                  {format.number(students)}
                </b>
                <span className="text-[13px] text-ink-2">{t("allStudents")}</span>
              </div>
              <div className="grid gap-0.5">
                <b className="text-2xl leading-[1.2] font-semibold text-[#22694F] tabular-nums">
                  {format.number(activeStudents7d)}
                </b>
                <span className="text-[13px] text-ink-2">{t("active")}</span>
              </div>
              <div className="grid gap-0.5">
                <b className="text-2xl leading-[1.2] font-semibold text-[#B8341A] tabular-nums">
                  {format.number(absent)}
                </b>
                <span className="text-[13px] text-ink-2">{t("absent")}</span>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
