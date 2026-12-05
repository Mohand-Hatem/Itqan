"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";
import type { Course } from "./courses";

// announcements.html (step 9.6b): GET /announcements, POST /announcements.

export type AnnouncementScope = "all" | "academy" | "course";
export type AnnouncementAuthorRole = "teacher" | "assistant";

export type Announcement = {
  id: string;
  tenantId: string;
  courseId: string | null;
  title: string;
  body: string;
  publishedAt: string;
  createdBy: string;
  authorName?: string;
  authorRole?: AnnouncementAuthorRole | null;
  courseTitle?: string | null;
  recipientCount?: number;
  createdAt: string;
};

export type AnnouncementsPage = {
  items: Announcement[];
  nextCursor: string | null;
  activeStudentCount?: number;
};

export type CreateAnnouncementInput = {
  title: string;
  body: string;
  courseId?: string | null;
};

export const ANNOUNCEMENTS_KEY = ["announcements"] as const;
export const TITLE_MAX = 255;
export const PREVIEW_MAX = 120;
const PAGE = 20;

/** Builds GET /announcements query path with optional scope filter and cursor. */
export function announcementsPath(scope: AnnouncementScope, cursor?: string, limit = PAGE): string {
  const p = new URLSearchParams({ limit: String(limit) });
  if (scope !== "all") p.set("scope", scope);
  if (cursor) p.set("cursor", cursor);
  return `/announcements?${p}`;
}

/** Matches the API's 120-character notification body truncation (announcements.service.ts). */
export function previewBody(raw: string): { text: string; truncated: boolean } {
  const trimmed = raw.trim();
  if (trimmed.length > PREVIEW_MAX) {
    return { text: `${trimmed.slice(0, PREVIEW_MAX - 3)}...`, truncated: true };
  }
  return { text: trimmed, truncated: false };
}

/** Courses shown in the "One course" picker: published and draft (archived left out), courses with students first. */
export function selectableCourses(courses: Course[]): Course[] {
  return courses
    .filter((c) => c.status !== "archived")
    .sort((a, b) => Number(b.stats.students > 0) - Number(a.stats.students > 0));
}

/** Sent announcements history, newest first, with server-side audience filter and pagination. */
export function useAnnouncements(scope: AnnouncementScope) {
  return useInfiniteQuery({
    queryKey: [...ANNOUNCEMENTS_KEY, "list", scope],
    queryFn: ({ pageParam }) => fetchApi<AnnouncementsPage>(announcementsPath(scope, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Publishes an announcement (whole academy or one course) and refreshes every history view. */
export function useCreateAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAnnouncementInput) =>
      fetchApi<Announcement>("/announcements", {
        title: input.title,
        body: input.body,
        ...(input.courseId ? { courseId: input.courseId } : {}),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY }),
  });
}
