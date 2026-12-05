"use client";

import type { StaffQuestionStatus } from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// Students' lesson questions inbox (step 9.7b): GET /comments, GET /comments/open-count,
// POST /content-items/:id/comments (reply), PATCH /comments/:id (edit / hide / unhide),
// DELETE /comments/:id (delete reply or whole thread).

export type QuestionAuthor = {
  membershipId: string;
  userId: string;
  name: string;
  role: "teacher" | "assistant" | "student";
};

export type QuestionReply = {
  id: string;
  body: string;
  hiddenAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: QuestionAuthor;
};

export type QuestionThread = {
  id: string;
  contentItemId: string;
  courseId: string;
  courseTitle: string;
  path: string[];
  body: string;
  status: "open" | "answered" | "hidden";
  hiddenAt: string | null;
  hiddenBy: { name: string } | null;
  createdAt: string;
  updatedAt: string;
  author: QuestionAuthor;
  replies: QuestionReply[];
};

export type QuestionsPage = {
  items: QuestionThread[];
  nextCursor: string | null;
  openCount: number;
  hasAny: boolean;
};

export type QuestionFilters = {
  status: StaffQuestionStatus;
  courseId: string | "all";
  q: string;
};

export const LESSON_QUESTIONS_KEY = ["lesson-questions"] as const;
const OPEN_COUNT_KEY = [...LESSON_QUESTIONS_KEY, "open-count"] as const;
export const REPLY_MAX = 5000;
const PAGE_SIZE = 20;

export function questionsPath(f: QuestionFilters, cursor?: string) {
  const p = new URLSearchParams({ status: f.status, limit: String(PAGE_SIZE) });
  if (f.courseId !== "all") p.set("courseId", f.courseId);
  if (f.q.trim()) p.set("q", f.q.trim());
  if (cursor) p.set("cursor", cursor);
  return `/comments?${p}`;
}

export function useLessonQuestions(f: QuestionFilters) {
  return useInfiniteQuery({
    queryKey: [...LESSON_QUESTIONS_KEY, "list", f],
    queryFn: ({ pageParam }) => fetchApi<QuestionsPage>(questionsPath(f, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: "always",
  });
}

/** Unanswered questions count (the "No reply yet" tab and the side-nav badge). */
export function useOpenQuestionsCount(initial?: number) {
  return useQuery({
    queryKey: OPEN_COUNT_KEY,
    queryFn: () => fetchApi<{ count: number }>("/comments/open-count").then((r) => r.count),
    initialData: initial,
    staleTime: 60_000,
    refetchOnWindowFocus: "always",
  }).data;
}

export function useReplyQuestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ contentItemId, parentId, body }: { contentItemId: string; parentId: string; body: string }) =>
      fetchApi(`/content-items/${contentItemId}/comments`, { parentId, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: LESSON_QUESTIONS_KEY }),
  });
}

export function useEditReply() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => fetchApi(`/comments/${id}`, { body }, "PATCH"),
    onSuccess: () => client.invalidateQueries({ queryKey: LESSON_QUESTIONS_KEY }),
  });
}

export function useToggleHideQuestion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => fetchApi(`/comments/${id}`, { hidden }, "PATCH"),
    onSuccess: () => client.invalidateQueries({ queryKey: LESSON_QUESTIONS_KEY }),
  });
}

export function useDeleteComment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fetchApi(`/comments/${id}`, undefined, "DELETE"),
    onSuccess: () => client.invalidateQueries({ queryKey: LESSON_QUESTIONS_KEY }),
  });
}
