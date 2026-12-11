"use client";

import type { ProvisionResult, StudentCreateInput } from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ANALYTICS_KEY } from "./analytics";
import { fetchApi, type Method } from "./browser-api";
import { COURSES_KEY } from "./courses";
import { REQUESTS_KEY } from "./requests";

// The Students tab of /accounts and /students/[id] (step 6.8b): GET /api/students, the detail, and
// what staff do to a student.

export type StudentStatus = "active" | "suspended";
export type StudentFilter = "all" | "attention" | StudentStatus;

export type StudentRow = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  status: StudentStatus;
  maxDevices: number;
  createdAt: string;
  enrolledCoursesCount: number;
  emailVerified: boolean;
  activeDevices: number;
  deviceRequest: boolean;
  lastSeenAt: string | null;
};

type Page = { items: StudentRow[]; nextCursor: string | null; counts: { all: number; attention: number } };

export type Enrollment = {
  enrollmentId: string;
  courseId: string;
  title: string;
  status: "active" | "terminated";
  source: "invitation" | "code" | "manual";
  enrolledAt: string;
  terminatedAt: string | null;
  /** Files and videos the student can see, and how far they got (step 6.8c). */
  progress: { done: number; total: number; lastOpenedAt: string | null; next: { title: string; videoPositionSec: number | null } | null };
  /** The access code this course came from. */
  code: { batchId: string; batchName: string | null; serialNumber: number } | null;
};

export type Grade = {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  courseTitle: string;
  attemptNo: number;
  deviceId: string;
  startedAt: string;
  submittedAt: string | null;
  /** With any extra time. */
  deadlineAt: string;
  score: number | null;
  maxScore: number;
  /** The student sees the grade. */
  released: boolean;
  releaseAt: string | null;
  /** Running now. */
  live: boolean;
};

export type HistoryEntry = {
  id: string;
  action: string;
  createdAt: string;
  actor: { name: string } | null;
  course: { title: string } | null;
  device: { userAgent: string | null } | null;
  code: { batchName: string | null; serialNumber: number } | null;
  quiz: { title: string } | null;
};

export type StudentDevice = {
  id: string;
  status: "active" | "pending" | "revoked";
  userAgent: string | null;
  lastSeenAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type StudentDetail = {
  profile: {
    membershipId: string;
    userId: string;
    name: string;
    email: string;
    emailVerified: boolean;
    userStatus?: "active" | "suspended" | "pending";
    phone: string | null;
    status: StudentStatus;
    maxDevices: number;
    createdAt: string;
  };
  courses: Enrollment[];
  devices: StudentDevice[];
  deviceRequest: {
    id: string;
    message: string | null;
    createdAt: string;
    pendingDevice: { userAgent: string | null } | null;
  } | null;
  sessions: { id: string; deviceId: string | null; expiresAt: string; createdAt: string }[];
  grades: Grade[];
};

export const STUDENTS_KEY = ["students"] as const;

/** The list's API path (one page from `cursor`). */
export function studentsPath(filter: StudentFilter, q: string, cursor?: string) {
  const p = new URLSearchParams();
  if (filter !== "all") p.set("status", filter);
  if (q.trim()) p.set("q", q.trim());
  if (cursor) p.set("cursor", cursor);
  const s = p.toString();
  return `/students${s ? `?${s}` : ""}`;
}

export function useStudents(filter: StudentFilter, q: string) {
  return useInfiniteQuery({
    queryKey: [...STUDENTS_KEY, "list", filter, q],
    queryFn: ({ pageParam }) => fetchApi<Page>(studentsPath(filter, q, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useStudent(membershipId: string | null, initial?: StudentDetail) {
  return useQuery({
    queryKey: [...STUDENTS_KEY, "detail", membershipId],
    queryFn: () => fetchApi<StudentDetail>(`/students/${membershipId}`),
    enabled: Boolean(membershipId),
    initialData: initial,
  });
}

/** The student's history, newest first (step 6.8c). */
export function useStudentHistory(membershipId: string) {
  return useInfiniteQuery({
    queryKey: [...STUDENTS_KEY, "history", membershipId],
    queryFn: ({ pageParam }) =>
      fetchApi<{ items: HistoryEntry[]; nextCursor: string | null }>(
        `/students/${membershipId}/history${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** "38 / 50 · 76%" parts: the share rounded to a whole percent, or null without a score. */
export function percentOf(score: number | null, max: number) {
  if (score === null) return null;
  return max > 0 ? Math.round((score / max) * 100) : 100;
}

/** Average of the released grades, in whole percent, or null when none is released. */
export function releasedAverage(grades: Pick<Grade, "score" | "maxScore" | "released">[]) {
  const shares = grades.filter((g) => g.released && g.score !== null).map((g) => percentOf(g.score, g.maxScore)!);
  return shares.length ? { percent: Math.round(shares.reduce((a, b) => a + b, 0) / shares.length), count: shares.length } : null;
}

/** "12:40" from seconds (h:mm:ss past an hour). */
export function clock(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export type StudentChange =
  | { kind: "status"; status: StudentStatus }
  | { kind: "maxDevices"; maxDevices: number }
  | { kind: "signOut" }
  | { kind: "revokeDevice"; deviceId: string }
  | { kind: "addCourse"; courseId: string }
  | { kind: "endCourse"; enrollmentId: string }
  | { kind: "approveRequest"; requestId: string }
  | { kind: "extendAttempt"; attemptId: string }
  | { kind: "moveAttempt"; attemptId: string; deviceId: string }
  | { kind: "resendVerification" };

/** The request each change sends (method, path, body). */
export function changeRequest(membershipId: string, c: StudentChange): [Method, string, unknown?] {
  switch (c.kind) {
    case "status":
      return ["PATCH", `/students/${membershipId}`, { status: c.status }];
    case "maxDevices":
      return ["PATCH", `/students/${membershipId}`, { maxDevices: c.maxDevices }];
    case "signOut":
      return ["POST", `/students/${membershipId}/force-signout`, {}];
    case "revokeDevice":
      return ["POST", `/devices/${c.deviceId}/revoke`, {}];
    case "addCourse":
      return ["POST", `/students/${membershipId}/enrollments`, { courseId: c.courseId }];
    case "endCourse":
      return ["DELETE", `/enrollments/${c.enrollmentId}`];
    case "approveRequest":
      return ["POST", `/support-requests/${c.requestId}/approve`, {}];
    case "extendAttempt":
      return ["POST", `/attempts/${c.attemptId}/extend`, { extraMinutes: 10 }];
    case "moveAttempt":
      return ["POST", `/attempts/${c.attemptId}/move-device`, { newDeviceId: c.deviceId }];
    case "resendVerification":
      return ["POST", `/students/${membershipId}/resend-verification`, {}];
  }
}

/** Any change to one student; the list, the detail and the requests refresh either way. */
export function useStudentChange(membershipId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: StudentChange) => {
      const [method, path, body] = changeRequest(membershipId, c);
      return fetchApi(path, body, method);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: STUDENTS_KEY }),
        client.invalidateQueries({ queryKey: REQUESTS_KEY }),
      ]),
  });
}

/** Direct student creation (step 10R.4): POST /api/students. */
export function useCreateStudent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: StudentCreateInput) => fetchApi<ProvisionResult>("/students", input),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: STUDENTS_KEY }),
        client.invalidateQueries({ queryKey: COURSES_KEY }),
        client.invalidateQueries({ queryKey: ANALYTICS_KEY }),
      ]),
  });
}

const PASSWORD_WORDS = [
  "Tesla",
  "Volt",
  "Ohm",
  "Ampere",
  "Faraday",
  "Newton",
  "Joule",
  "Watt",
  "Henry",
  "Kelvin",
] as const;

/** Readable student password (create-student.html): Word-Word-NN using Web Crypto. */
export function generateStudentPassword(): string {
  const buf = new Uint32Array(3);
  crypto.getRandomValues(buf);
  const w1 = PASSWORD_WORDS[buf[0]! % PASSWORD_WORDS.length]!;
  const w2 = PASSWORD_WORDS[buf[1]! % PASSWORD_WORDS.length]!;
  const num = 10 + (buf[2]! % 90);
  return `${w1}-${w2}-${num}`;
}

/** 0 (empty), 1 (weak/min), 2 (medium), 3 (strong) matching create-student.html's 3-bar meter. */
export function passwordStrength(value: string): 0 | 1 | 2 | 3 {
  if (!value) return 0;
  let level: 1 | 2 | 3 = 1;
  if (value.length >= 10 && /\d/.test(value) && /[A-Za-z]/.test(value)) level = 2;
  if (value.length >= 14 && /[^A-Za-z0-9]/.test(value)) level = 3;
  return level;
}

/** Derives the academy's fallback site host from the current dashboard host (`dashboard.<root>` -> `<slug>.<root>`). */
export function academySiteHost(slug: string, dashboardHost: string): string {
  const clean = dashboardHost.trim().toLowerCase();
  const root = clean.startsWith("dashboard.") ? clean.slice("dashboard.".length) : clean;
  return root ? `${slug}.${root}` : slug;
}
