"use client";

import type { ListNotificationsResponseDto, NotificationItemDto } from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const STUDENT_NOTES_KEY = ["student-notifications"] as const;

export type NoteGroupKey = "today" | "yesterday" | "week" | "older";

export function groupKeyOf(dateInput: Date | string, now = new Date()): NoteGroupKey {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.floor((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (diffDays <= 0) return "today";
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return "week";
  return "older";
}

export function notificationHref(note: Pick<NotificationItemDto, "type" | "data">): string {
  const data = (note.data ?? {}) as Record<string, unknown>;
  const courseId = typeof data.courseId === "string" ? data.courseId : null;
  const itemId = typeof data.contentItemId === "string" ? data.contentItemId : null;
  const quizId = typeof data.quizId === "string" ? data.quizId : null;

  switch (note.type) {
    case "announcement":
      return "/learn/announcements";
    case "course_access":
      return courseId ? `/learn/courses/${courseId}` : "/learn";
    case "lesson_reply":
      return courseId && itemId ? `/learn/courses/${courseId}/${itemId}` : courseId ? `/learn/courses/${courseId}` : "/learn";
    case "grade_released":
      return "/learn/results";
    case "exam_opening":
      return quizId ? `/learn/exams/${quizId}` : "/learn/exams";
    case "device_request_decided":
      return "/learn/profile";
    case "support_request_decided":
      return "/learn/support";
    default:
      return "/learn/notifications";
  }
}

export function useBellNotifications() {
  return useQuery({
    queryKey: [...STUDENT_NOTES_KEY, "bell"],
    queryFn: () => fetchApi<ListNotificationsResponseDto>("/notifications?limit=4"),
  });
}

export function useStudentNotifications(unreadOnly: boolean) {
  return useInfiniteQuery({
    queryKey: [...STUDENT_NOTES_KEY, "inbox", unreadOnly ? "unread" : "all"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (unreadOnly) params.set("unreadOnly", "true");
      if (pageParam) params.set("cursor", pageParam);
      return fetchApi<ListNotificationsResponseDto>(`/notifications?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export function useMarkNotificationsRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) =>
      fetchApi("/notifications/read", ids && ids.length > 0 ? { ids } : {}, "PATCH"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: STUDENT_NOTES_KEY });
    },
  });
}
