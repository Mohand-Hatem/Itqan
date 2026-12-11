"use client";

import type { MyCoursesResponse } from "@itqan/shared";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const MY_COURSES_KEY = ["student-courses"] as const;

export function useMyCourses() {
  return useQuery({
    queryKey: MY_COURSES_KEY,
    queryFn: () => fetchApi<MyCoursesResponse>("/me/courses"),
  });
}

export function formatPosition(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}
