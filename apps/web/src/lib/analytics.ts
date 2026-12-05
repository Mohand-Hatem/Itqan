"use client";

import type { AnalyticsOverviewResponseDto } from "@itqan/shared";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";
import type { Quiz } from "./quizzes";

// Analytics overview page (step 9.9b) on GET /api/analytics/overview (step 9.9a).

export type AnalyticsOverview = AnalyticsOverviewResponseDto;

export const ANALYTICS_KEY = ["analytics"] as const;

export function useAnalyticsOverview() {
  return useQuery({
    queryKey: [...ANALYTICS_KEY, "overview"],
    queryFn: () => fetchApi<AnalyticsOverview>("/analytics/overview"),
    refetchOnWindowFocus: "always",
  });
}

/** Integer percentage (0–100) of active students out of total students. */
export function activityPercent(active: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((active / total) * 100)));
}

const CLEAN_STEPS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000] as const;
const MAX_DOTS = 9;

/**
 * Picks the smallest clean attempts-per-dot step so the tallest column stays within MAX_DOTS.
 * For 100–225 attempts (as in analytics.html) this picks 25; for small academies it picks 1–10.
 */
export function dotStepFor(maxAttempts: number): number {
  if (maxAttempts <= 0) return 1;
  for (const step of CLEAN_STEPS) {
    if (Math.ceil(maxAttempts / step) <= MAX_DOTS) return step;
  }
  let step = 1000;
  while (Math.ceil(maxAttempts / step) > MAX_DOTS) step *= 2;
  return step;
}

/** Number of dots to draw for a quiz column (0 when no attempts yet). */
export function dotCountFor(attempts: number, step: number): number {
  if (attempts <= 0 || step <= 0) return 0;
  return Math.max(1, Math.ceil(attempts / step));
}

export type QuizParticipationPoint = {
  id: string;
  title: string;
  attempts: number;
};

/**
 * Latest `limit` published quizzes (from newest-first GET /quizzes), returned oldest-to-newest
 * so the chart reads chronologically left-to-right / right-to-left.
 */
export function recentPublishedQuizzes(quizzes: Quiz[], limit = 6): QuizParticipationPoint[] {
  return quizzes
    .filter((q) => q.publishedAt !== null)
    .slice(0, limit)
    .reverse()
    .map((q) => ({
      id: q.id,
      title: q.title,
      attempts: (q.attempts?.submitted ?? 0) + (q.attempts?.live ?? 0),
    }));
}
