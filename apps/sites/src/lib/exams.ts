"use client";

import type {
  AttemptAnswersResponseDto,
  AttemptResponseDto,
  AttemptReviewResponseDto,
  AttemptSubmitResponseDto,
  MyQuizItem,
  MyQuizzesResponse,
  SavedAttemptAnswerDto,
} from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const MY_QUIZZES_KEY = ["student-quizzes"] as const;
export const attemptKey = (attemptId: string) => ["student-attempt", attemptId] as const;
export const attemptAnswersKey = (attemptId: string) =>
  ["student-attempt-answers", attemptId] as const;
export const attemptReviewKey = (attemptId: string) =>
  ["student-attempt-review", attemptId] as const;

export type GroupedQuizzes = {
  open: MyQuizItem[];
  upcoming: MyQuizItem[];
  past: MyQuizItem[];
};

/** Groups student quizzes into Open now, Upcoming, and Past/finished sections (screens/al-awal/quiz.html). */
export function groupQuizzes(items: readonly MyQuizItem[]): GroupedQuizzes {
  const open: MyQuizItem[] = [];
  const upcoming: MyQuizItem[] = [];
  const past: MyQuizItem[] = [];

  for (const item of items) {
    if (item.inProgressAttempt) {
      open.push(item);
    } else if (item.windowState === "open" && item.attemptsUsed < item.maxAttempts) {
      open.push(item);
    } else if (item.windowState === "upcoming") {
      upcoming.push(item);
    } else {
      past.push(item);
    }
  }

  return { open, upcoming, past };
}

/** Formats remaining seconds as MM:SS (or H:MM:SS when >= 1 hour). */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Server-authoritative countdown calculation (FR-X05 / step 8.9):
 * anchors remaining time to serverTime so local clock skew cannot corrupt the timer.
 */
export function computeRemainingSeconds(
  deadlineIso: string,
  serverTimeIso: string,
  syncedAtMs: number,
  nowMs = Date.now(),
): number {
  const deadlineMs = Date.parse(deadlineIso);
  const serverMs = Date.parse(serverTimeIso);
  if (!Number.isFinite(deadlineMs) || !Number.isFinite(serverMs)) return 0;
  const elapsedMs = Math.max(0, nowMs - syncedAtMs);
  const effectiveNowMs = serverMs + elapsedMs;
  return Math.max(0, Math.ceil((deadlineMs - effectiveNowMs) / 1000));
}

/** Checks whether the student can navigate to `targetIndex` under free vs linear navigation (FR-X04). */
export function canNavigateToQuestion(
  targetIndex: number,
  currentIndex: number,
  total: number,
  navigation: "free" | "linear",
): boolean {
  if (targetIndex < 0 || targetIndex >= total) return false;
  if (navigation === "free") return true;
  // Linear mode: current question or immediate next question only (no backtrack, no skipping ahead).
  return targetIndex === currentIndex || targetIndex === currentIndex + 1;
}

const AR_LETTERS = ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح"];
const EN_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function optionLetter(index: number, locale: "ar" | "en"): string {
  const list = locale === "ar" ? AR_LETTERS : EN_LETTERS;
  return list[index] ?? String(index + 1);
}

export function useMyQuizzes() {
  return useQuery({
    queryKey: MY_QUIZZES_KEY,
    queryFn: () => fetchApi<MyQuizzesResponse>("/me/quizzes"),
  });
}

export function useStartOrResumeAttempt() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (quizId: string) =>
      fetchApi<AttemptResponseDto>(`/quizzes/${quizId}/attempts`, {}, "POST"),
    onSuccess: (attempt) => {
      client.setQueryData(attemptKey(attempt.id), attempt);
      void client.invalidateQueries({ queryKey: MY_QUIZZES_KEY });
    },
  });
}

export function useAttempt(attemptId: string) {
  return useQuery({
    queryKey: attemptKey(attemptId),
    queryFn: () => fetchApi<AttemptResponseDto>(`/attempts/${attemptId}`),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAttemptAnswers(attemptId: string, enabled: boolean) {
  return useQuery({
    queryKey: attemptAnswersKey(attemptId),
    queryFn: () => fetchApi<AttemptAnswersResponseDto>(`/attempts/${attemptId}/answers`),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useSaveAttemptAnswer(attemptId: string) {
  return useMutation({
    mutationFn: ({
      questionId,
      selectedOptionIds,
    }: {
      questionId: string;
      selectedOptionIds: string[];
    }) =>
      fetchApi<SavedAttemptAnswerDto>(
        `/attempts/${attemptId}/answers/${questionId}`,
        { selectedOptionIds },
        "PUT",
      ),
  });
}

export function useSubmitAttempt(attemptId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchApi<AttemptSubmitResponseDto>(`/attempts/${attemptId}/submit`, {}, "POST"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: attemptKey(attemptId) });
      void client.invalidateQueries({ queryKey: attemptReviewKey(attemptId) });
      void client.invalidateQueries({ queryKey: MY_QUIZZES_KEY });
    },
  });
}

export function useAttemptReview(attemptId: string, enabled: boolean) {
  return useQuery({
    queryKey: attemptReviewKey(attemptId),
    queryFn: () => fetchApi<AttemptReviewResponseDto>(`/attempts/${attemptId}/review`),
    enabled,
    retry: false,
  });
}
