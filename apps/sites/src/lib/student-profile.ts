"use client";

import type { MyDevicesResponse, MyQuizItem } from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";
import { MY_QUIZZES_KEY } from "./exams";
import { MY_COURSES_KEY } from "./student-courses";

export const MY_DEVICES_KEY = ["student-devices"] as const;

export type RedeemCodeResponse = {
  membershipId: string;
  courseId: string;
  courseTitle: string;
  status: string;
};

/** Infers whether a device label/UA looks like a phone/tablet vs desktop for clean icon selection. */
export function isMobileDevice(name: string | null, userAgent: string | null): boolean {
  const hay = `${name ?? ""} ${userAgent ?? ""}`.toLowerCase();
  return /iphone|ipad|android|mobile|ios|phone|tablet/.test(hay);
}

/** Formats a friendly device label when `name` is null, parsing browser & OS from userAgent. */
export function formatDeviceLabel(name: string | null, userAgent: string | null, fallback: string): string {
  if (name && name.trim()) return name.trim();
  const ua = userAgent ?? "";
  if (!ua) return fallback;

  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /chrome\//i.test(ua) && !/edg\//i.test(ua)
      ? "Chrome"
      : /firefox\//i.test(ua)
        ? "Firefox"
        : /safari\//i.test(ua) && !/chrome\//i.test(ua)
          ? "Safari"
          : null;

  const os = /iphone|ipad/i.test(ua)
    ? "iOS"
    : /android/i.test(ua)
      ? "Android"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os x|macintosh/i.test(ua)
          ? "macOS"
          : /linux/i.test(ua)
            ? "Linux"
            : null;

  if (browser && os) return `${browser} · ${os}`;
  return browser ?? os ?? fallback;
}

export type GradeRow = {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  courseTitle: string;
  submittedAt: string;
  gradesReleased: boolean;
  reviewReleased: boolean;
  score: number | null;
  maxScore: number;
  percentage: number | null;
  passed: boolean | null;
};

/** Flattens the latest submitted attempt per quiz for the profile marks table and average percentage. */
export function summarizeStudentGrades(quizzes: readonly MyQuizItem[]): {
  rows: GradeRow[];
  averagePercent: number | null;
} {
  const rows: GradeRow[] = [];
  for (const q of quizzes) {
    const latest = q.attempts[0];
    if (!latest) continue;
    rows.push({
      attemptId: latest.id,
      quizId: q.id,
      quizTitle: q.title,
      courseTitle: q.courseTitle,
      submittedAt: latest.submittedAt,
      gradesReleased: latest.gradesReleased,
      reviewReleased: latest.reviewReleased,
      score: latest.score,
      maxScore: latest.maxScore,
      percentage: latest.percentage,
      passed: latest.passed,
    });
  }

  rows.sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));

  const released = rows.filter((r) => r.gradesReleased && r.percentage !== null);
  const averagePercent =
    released.length > 0
      ? Math.round(released.reduce((sum, r) => sum + (r.percentage ?? 0), 0) / released.length)
      : null;

  return { rows, averagePercent };
}

export function useMyDevices() {
  return useQuery({
    queryKey: MY_DEVICES_KEY,
    queryFn: () => fetchApi<MyDevicesResponse>("/me/devices"),
  });
}

export function useRedeemInAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      fetchApi<RedeemCodeResponse>("/codes/redeem", { code }, "POST"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: MY_COURSES_KEY });
      void client.invalidateQueries({ queryKey: MY_QUIZZES_KEY });
    },
  });
}
