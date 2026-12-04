"use client";

import type { QuizResponse, QuizResultsAttempt, QuizResultsResponse } from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";
import { QUIZZES_KEY } from "./quizzes";

// quizzes.html "Attempts and results" (step 8.11) on GET /quizzes/:id/results.

export type QuizResults = QuizResultsResponse;
export type ResultsAttempt = QuizResultsAttempt;

/** While the quiz is open the numbers refresh every 15 s (owner's pick), until live updates (9.3, 9.4). */
export function useQuizResults(id: string, live: boolean) {
  return useQuery({
    queryKey: [...QUIZZES_KEY, "results", id],
    queryFn: () => fetchApi<QuizResults>(`/quizzes/${id}/results`),
    refetchInterval: live ? 15_000 : false,
  });
}

export type AttemptFilter = "all" | "live" | "done";
export const filterAttempts = (list: ResultsAttempt[], f: AttemptFilter) =>
  f === "all" ? list : list.filter((a) => (a.state === "live") === (f === "live"));

/** Whole seconds to the deadline (extra time included), never below zero. */
export const secondsLeft = (deadlineAt: string, nowMs: number) => Math.max(0, Math.ceil((Date.parse(deadlineAt) - nowMs) / 1000));

export type ReviewState = { kind: "gradeOnly" } | { kind: "open" } | { kind: "at"; at: string } | { kind: "onRelease" };

/** When students who submitted see the review: the API's rule (review time, else closing, else the manual release). */
export function reviewOf(q: Pick<QuizResponse, "reviewMode" | "reviewReleaseAt" | "closesAt" | "gradesReleasedAt">, now = new Date()): ReviewState {
  if (q.reviewMode === "grade") return { kind: "gradeOnly" };
  const at = q.reviewReleaseAt ?? q.closesAt ?? q.gradesReleasedAt;
  if (!at) return { kind: "onRelease" };
  return Date.parse(at) <= now.getTime() ? { kind: "open" } : { kind: "at", at };
}

export type ResultsChange =
  | { kind: "extend"; attemptId: string; minutes: 5 | 10 }
  | { kind: "move"; attemptId: string; deviceId: string }
  | { kind: "openReview"; quizId: string };

/** The POST each change sends (path, body). */
export function resultsRequest(c: ResultsChange): [string, unknown] {
  if (c.kind === "extend") return [`/attempts/${c.attemptId}/extend`, { extraMinutes: c.minutes }];
  if (c.kind === "move") return [`/attempts/${c.attemptId}/move-device`, { newDeviceId: c.deviceId }];
  return [`/quizzes/${c.quizId}/open-review`, {}];
}

export function useResultsChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: ResultsChange) => fetchApi(...resultsRequest(c)),
    onSettled: () => client.invalidateQueries({ queryKey: QUIZZES_KEY }),
  });
}
