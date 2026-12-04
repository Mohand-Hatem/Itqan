"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// notifications.html and the bell (step 9.3): GET /notifications, PATCH /notifications/read.
// New ones arrive over SSE (lib/live.ts), which refreshes everything under NOTES_KEY.

export type Note = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

type Page = { items: Note[]; unreadCount: number; nextCursor: string | null };

export const NOTES_KEY = ["notifications"] as const;
const LATEST_KEY = [...NOTES_KEY, "latest"] as const;
const PAGE = 20;
const BELL = 4;

export function notesPath({ unreadOnly, cursor, limit = PAGE }: { unreadOnly?: boolean; cursor?: string; limit?: number }) {
  const p = new URLSearchParams({ limit: String(limit) });
  if (unreadOnly) p.set("unreadOnly", "true");
  if (cursor) p.set("cursor", cursor);
  return `/notifications?${p}`;
}

/** The inbox, newest first, "Show older" from the cursor. */
export function useNotes(unreadOnly: boolean) {
  return useInfiniteQuery({
    queryKey: [...NOTES_KEY, "list", unreadOnly],
    queryFn: ({ pageParam }) => fetchApi<Page>(notesPath({ unreadOnly, cursor: pageParam })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** The bell: the latest four and the unread count (also the side nav's badge). */
export function useLatestNotes() {
  return useQuery({
    queryKey: LATEST_KEY,
    queryFn: () => fetchApi<Page>(notesPath({ limit: BELL })),
    refetchOnWindowFocus: "always", // SSE is the live path; focus covers a dropped stream
  });
}

/** Mark these as read, or all of them when `ids` is left out. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => fetchApi("/notifications/read", ids ? { ids } : {}, "PATCH"),
    onSettled: () => client.invalidateQueries({ queryKey: NOTES_KEY }),
  });
}

export type Day = "today" | "yesterday" | "week" | "older";

/** Groups a newest-first list under the browser's local days, keeping the order; empty days are left out. */
export function groupByDay(list: Note[], now: Date): { day: Day; items: Note[] }[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY = 86_400_000;
  const dayOf = (n: Note): Day => {
    const t = Date.parse(n.createdAt);
    if (t >= midnight) return "today";
    if (t >= midnight - DAY) return "yesterday";
    return t >= midnight - 6 * DAY ? "week" : "older";
  };
  const groups: { day: Day; items: Note[] }[] = [];
  for (const n of list) {
    const day = dayOf(n);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(n);
    else groups.push({ day, items: [n] });
  }
  return groups;
}

type Values = Record<string, string | number>;
export type NoteKind = "device_change" | "sign_out_other" | "general" | "lesson_question" | "quiz_closed" | "other";

/**
 * What a note says and where it leads. `title` and `body` are message keys under
 * notifications.note.title / .body with their values; null means "show the stored text".
 * `requestId` is set for device and sign-out requests, which can be decided in place.
 */
export type NoteView = {
  kind: NoteKind;
  title: [string, Values] | null;
  body: [string, Values] | null;
  href: string | null;
  link: "openRequest" | "answer" | "openResults" | null;
  requestId: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : 0);

export function noteView(n: Note): NoteView {
  const d = n.data;
  if (n.type === "device_request_opened") {
    const kind = (["device_change", "sign_out_other"].includes(str(d.requestType)) ? d.requestType : "general") as NoteKind;
    const message = str(d.message);
    return {
      kind,
      title: [kind, { name: str(d.studentName) }],
      body: message ? ["quote", { text: message }] : [kind, {}],
      href: "/requests",
      link: "openRequest",
      requestId: kind === "general" ? null : str(d.requestId),
    };
  }
  if (n.type === "lesson_question") {
    return {
      kind: "lesson_question",
      title: ["lesson_question", { lesson: str(d.lessonTitle) }],
      body: ["asked", { name: str(d.studentName), text: str(d.excerpt) }],
      href: "/questions",
      link: "answer",
      requestId: null,
    };
  }
  if (n.type === "quiz_closed") {
    return {
      kind: "quiz_closed",
      title: ["quiz_closed", { quiz: str(d.quizTitle) }],
      body: ["quiz_closed", { submitted: num(d.submitted), enrolled: num(d.enrolled) }],
      href: `/quizzes/${str(d.quizId)}/results`,
      link: "openResults",
      requestId: null,
    };
  }
  return { kind: "other", title: null, body: null, href: null, link: null, requestId: null };
}
