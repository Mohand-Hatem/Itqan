"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// The courses page (step 6.2): GET /api/courses, the course header, and create / edit / status / delete.

export type CourseStatus = "draft" | "published" | "archived";
export const COURSE_STATUSES: CourseStatus[] = ["published", "draft", "archived"];

export type CourseStats = {
  chapters: number;
  lectures: number;
  videos: number;
  files: number;
  students: number;
  items: number;
  published: number;
};

export type Course = {
  id: string;
  title: string;
  description: string | null;
  status: CourseStatus;
  updatedAt: string;
  stats: CourseStats;
};

type Page = { items: Course[]; nextCursor: string | null; counts: Record<CourseStatus, number> };

export type CourseFilters = { status: CourseStatus | "all"; q: string };

export const COURSES_KEY = ["courses"] as const;

export function coursesPath(f: CourseFilters, cursor?: string) {
  const p = new URLSearchParams();
  if (f.status !== "all") p.set("status", f.status);
  if (f.q.trim()) p.set("q", f.q.trim());
  if (cursor) p.set("cursor", cursor);
  const s = p.toString();
  return `/courses${s ? `?${s}` : ""}`;
}

export function useCourseList(f: CourseFilters) {
  return useInfiniteQuery({
    queryKey: [...COURSES_KEY, "list", f],
    queryFn: ({ pageParam }) => fetchApi<Page>(coursesPath(f, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Every course, archived too (their banks and quizzes still need a name). 100 is the API's page limit. */
export function useAllCourses() {
  return useQuery({
    queryKey: [...COURSES_KEY, "all"],
    queryFn: () => fetchApi<{ items: Course[] }>("/courses?limit=100").then((r) => r.items),
  });
}

/** One course for its page header; starts from the server's answer. */
export function useCourse(initial: Course) {
  return useQuery({
    queryKey: [...COURSES_KEY, "one", initial.id],
    queryFn: () => fetchApi<Course>(`/courses/${initial.id}`),
    initialData: initial,
    staleTime: 30_000,
  }).data;
}

export type CourseChange =
  | { kind: "create"; title: string; description?: string }
  | { kind: "edit"; id: string; title: string; description: string | null }
  | { kind: "status"; id: string; status: CourseStatus }
  | { kind: "delete"; id: string };

/** Every change to a course; all course lists and headers refresh after it. */
export function useCourseChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: CourseChange) => {
      if (c.kind === "create") return fetchApi<Course>("/courses", { title: c.title, description: c.description });
      if (c.kind === "delete") return fetchApi(`/courses/${c.id}`, undefined, "DELETE");
      const body = c.kind === "edit" ? { title: c.title, description: c.description } : { status: c.status };
      return fetchApi<Course>(`/courses/${c.id}`, body, "PATCH");
    },
    onSettled: () => client.invalidateQueries({ queryKey: COURSES_KEY }),
  });
}
