"use client";

import { isContainerKind, type ContentKind, type ContentTreeNode, type GradeRelease, type QuizNavigation, type QuizResponse, type QuizSelection, type ReviewMode } from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, fetchApi } from "./browser-api";

// The quiz list and builder (step 8.4) on the 8.3 API.

export type Quiz = QuizResponse;
export const QUIZZES_KEY = ["quizzes"] as const;

/** Every quiz of the academy, newest first (the API does not page this list). */
export function useQuizzes() {
  return useQuery({ queryKey: [...QUIZZES_KEY, "list"], queryFn: () => fetchApi<Quiz[]>("/quizzes") });
}

/** One quiz with its picked questions' details. */
export function useQuiz(id: string | null) {
  return useQuery({ queryKey: [...QUIZZES_KEY, "one", id], queryFn: () => fetchApi<Quiz>(`/quizzes/${id}`), enabled: id !== null });
}

export type QuizStatus = "draft" | "scheduled" | "live" | "awaiting" | "released";

/** quizzes.html ST: worked out from the quiz's own fields. */
export function quizStatus(q: Quiz, now = new Date()): QuizStatus {
  if (!q.publishedAt) return "draft";
  if (now < new Date(q.opensAt)) return "scheduled";
  if (!q.closesAt || now < new Date(q.closesAt)) return "live";
  // Closed. Only "when I announce it" waits for the teacher; the other modes are out by now.
  return q.gradeRelease === "manual" && !q.gradesReleasedAt ? "awaiting" : "released";
}

// Times: <input type="datetime-local"> holds the teacher's own clock; the API takes UTC.

const pad = (n: number) => String(n).padStart(2, "0");
export function toLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocal = (local: string): string | null => (local ? new Date(local).toISOString() : null);

// The builder's form

export type QuizDraft = {
  courseId: string;
  title: string;
  scope: "course" | "parts";
  targets: string[];
  selection: QuizSelection;
  questionIds: string[];
  randomBankIds: string[];
  /** Numbers as typed. */
  randomCount: string;
  opensAt: string;
  closesAt: string;
  reviewReleaseAt: string;
  durationMin: string;
  graceSec: string;
  maxAttempts: string;
  passMark: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  navigation: QuizNavigation;
  gradeRelease: GradeRelease;
  reviewMode: ReviewMode;
};

/** A new quiz: the API's defaults; no opening time until the teacher picks one. */
export const emptyQuiz = (courseId = ""): QuizDraft => ({
  courseId,
  title: "",
  scope: "course",
  targets: [],
  selection: "manual",
  questionIds: [],
  randomBankIds: [],
  randomCount: "",
  opensAt: "",
  closesAt: "",
  reviewReleaseAt: "",
  durationMin: "30",
  graceSec: "10",
  maxAttempts: "1",
  passMark: "50",
  shuffleQuestions: false,
  shuffleOptions: false,
  navigation: "free",
  gradeRelease: "on_submit",
  reviewMode: "full",
});

export const draftOfQuiz = (q: Quiz): QuizDraft => ({
  courseId: q.courseId,
  title: q.title,
  scope: q.targets.length ? "parts" : "course",
  targets: q.targets.map((t) => t.contentItemId),
  selection: q.selection,
  questionIds: q.questions.map((x) => x.questionId),
  randomBankIds: q.randomBankIds,
  randomCount: q.randomCount ? String(q.randomCount) : "",
  opensAt: toLocal(q.opensAt),
  closesAt: toLocal(q.closesAt),
  reviewReleaseAt: toLocal(q.reviewReleaseAt),
  durationMin: String(q.durationMin),
  graceSec: String(q.graceSec),
  maxAttempts: String(q.maxAttempts),
  passMark: String(q.passMark),
  shuffleQuestions: q.shuffleQuestions,
  shuffleOptions: q.shuffleOptions,
  navigation: q.navigation,
  gradeRelease: q.gradeRelease,
  reviewMode: q.reviewMode,
});

/** POST /quizzes: the whole quiz. Whole course = no targets; only the chosen way's questions go. */
export function quizBody(d: QuizDraft) {
  const random = d.selection === "random";
  return {
    courseId: d.courseId,
    title: d.title.trim(),
    durationMin: Number(d.durationMin),
    passMark: Number(d.passMark),
    maxAttempts: Number(d.maxAttempts),
    graceSec: Number(d.graceSec),
    selection: d.selection,
    ...(random && { randomCount: Number(d.randomCount) }),
    randomBankIds: random ? d.randomBankIds : [],
    questionIds: random ? [] : d.questionIds,
    targetContentItemIds: d.scope === "parts" ? d.targets : [],
    shuffleQuestions: d.shuffleQuestions,
    shuffleOptions: d.shuffleOptions,
    navigation: d.navigation,
    gradeRelease: d.gradeRelease,
    reviewMode: d.reviewMode,
    opensAt: fromLocal(d.opensAt)!,
    closesAt: fromLocal(d.closesAt),
    reviewReleaseAt: fromLocal(d.reviewReleaseAt),
  };
}

/** PATCH /quizzes/:id. Publishing locks everything but the times; the course never changes. */
export function quizPatch(d: QuizDraft, published: boolean) {
  const { courseId: _course, ...body } = quizBody(d);
  return published ? { opensAt: body.opensAt, closesAt: body.closesAt } : body;
}

export type QuizField =
  | "title"
  | "course"
  | "opensAt"
  | "closesAt"
  | "durationMin"
  | "graceSec"
  | "maxAttempts"
  | "passMark"
  | "targets"
  | "questions"
  | "banks"
  | "randomCount";

const intIn = (s: string, min: number, max: number) => /^\d+$/.test(s.trim()) && Number(s) >= min && Number(s) <= max;

/**
 * The API's rules (QuizCreateSchema and publish), checked before sending. `available`: the questions in
 * the ticked banks; `publishing`: hand-picked questions are needed only to publish.
 */
export function quizErrors(d: QuizDraft, { available, publishing }: { available: number; publishing: boolean }): Set<QuizField> {
  const e = new Set<QuizField>();
  if (!d.title.trim() || d.title.trim().length > 200) e.add("title");
  if (!d.courseId) e.add("course");
  if (!d.opensAt) e.add("opensAt");
  const duration = intIn(d.durationMin, 1, 300);
  if (d.opensAt && d.closesAt && duration && new Date(d.closesAt).getTime() - new Date(d.opensAt).getTime() < Number(d.durationMin) * 60_000)
    e.add("closesAt");
  if (!duration) e.add("durationMin");
  if (!intIn(d.graceSec, 0, 300)) e.add("graceSec");
  if (!intIn(d.maxAttempts, 1, 10)) e.add("maxAttempts");
  const pass = Number(d.passMark);
  if (!d.passMark.trim() || !Number.isFinite(pass) || pass < 0 || pass > 100) e.add("passMark");
  if (d.scope === "parts" && d.targets.length === 0) e.add("targets");
  if (d.selection === "manual") {
    if (publishing && d.questionIds.length === 0) e.add("questions");
  } else {
    if (d.randomBankIds.length === 0) e.add("banks");
    else if (!intIn(d.randomCount, 1, available)) e.add("randomCount");
  }
  return e;
}

/** The field a refusal from the API belongs to, or null for anything else. */
export function quizRefusal(err: unknown): QuizField | null {
  const reason = err instanceof ApiError ? (err.body as { reason?: string } | null)?.reason : undefined;
  return reason === "INVALID_TIMING_WINDOW"
    ? "closesAt"
    : reason === "INSUFFICIENT_BANK_QUESTIONS"
      ? "randomCount"
      : reason === "INVALID_QUIZ"
        ? "questions"
        : null;
}

// Who the quiz is for: chapters, folders, and lectures from the course tree.

export type Part = {
  id: string;
  title: string;
  kind: Extract<ContentKind, "chapter" | "folder" | "lecture">;
  parentId: string | null;
  depth: number;
  subParts: number;
};

const isPartKind = (kind: ContentKind): kind is Part["kind"] => isContainerKind(kind);

export function partsOf(tree: readonly ContentTreeNode[]): Part[] {
  const out: Part[] = [];
  const walk = (nodes: readonly ContentTreeNode[], parentId: string | null, depth: number) => {
    for (const n of nodes) {
      if (isPartKind(n.kind)) {
        const subParts = n.children.filter((c) => isPartKind(c.kind)).length;
        out.push({ id: n.id, title: n.title, kind: n.kind, parentId, depth, subParts });
        walk(n.children, n.id, depth + 1);
      }
    }
  };
  walk(tree, null, 0);
  return out;
}

/** Ticking a container ticks its descendant containers; unticking one unticks its descendants and ancestors. */
export function toggleTarget(parts: readonly Part[], ticked: readonly string[], id: string): string[] {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const descendants = (rootId: string): string[] => {
    const ids: string[] = [rootId];
    for (let i = 0; i < ids.length; i++) {
      for (const p of parts) {
        if (p.parentId === ids[i]) ids.push(p.id);
      }
    }
    return ids;
  };
  const ancestors = (leafId: string): string[] => {
    const ids: string[] = [];
    let cur = byId.get(leafId)?.parentId ?? null;
    while (cur) {
      ids.push(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
    return ids;
  };
  const on = !ticked.includes(id);
  const group = descendants(id);
  if (on) return [...new Set([...ticked, ...group])];
  const drop = new Set([...group, ...ancestors(id)]);
  return ticked.filter((t) => !drop.has(t));
}

export type QuizChange =
  | { kind: "create"; body: ReturnType<typeof quizBody> }
  | { kind: "edit"; id: string; body: ReturnType<typeof quizPatch> }
  | { kind: "publish" | "delete" | "release"; id: string };

/** Every change to quizzes; the list and the quiz reload after it. */
export function useQuizChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: QuizChange): Promise<Quiz> => {
      if (c.kind === "create") return fetchApi<Quiz>("/quizzes", c.body);
      if (c.kind === "edit") return fetchApi<Quiz>(`/quizzes/${c.id}`, c.body, "PATCH");
      if (c.kind === "publish") return fetchApi<Quiz>(`/quizzes/${c.id}/publish`, {});
      if (c.kind === "release") return fetchApi<Quiz>(`/quizzes/${c.id}/release-grades`, {});
      return fetchApi<Quiz>(`/quizzes/${c.id}`, undefined, "DELETE"); // the body is unused
    },
    onSettled: () => client.invalidateQueries({ queryKey: QUIZZES_KEY }),
  });
}
