"use client";

import type { QuestionDifficulty, QuestionType } from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, fetchApi } from "./browser-api";

// Question banks and the question editor (step 8.2) on the 8.1 API.

export type QuestionBank = { id: string; courseId: string | null; title: string; questionCount: number };
export type QuestionOption = { id: string; text: string; isCorrect: boolean };
/** As the API sends it; `marks` is a decimal, so it may come as text. */
export type Question = {
  id: string;
  type: QuestionType;
  text: string;
  marks: string | number;
  difficulty: QuestionDifficulty;
  explanation: string | null;
  options: QuestionOption[];
};

export const BANKS_KEY = ["question-banks"] as const;
const questionsKey = (bankId: string) => [...BANKS_KEY, bankId, "questions"] as const;
type Page<T> = { items: T[]; nextCursor: string | null };

/** Every bank of the academy (100 a page, all pages). */
export function useBanks() {
  return useQuery({
    queryKey: BANKS_KEY,
    queryFn: async () => {
      const all: QuestionBank[] = [];
      let cursor: string | null = null;
      do {
        const page: Page<QuestionBank> = await fetchApi(`/question-banks?limit=100${cursor ? `&cursor=${cursor}` : ""}`);
        all.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);
      return all;
    },
  });
}

/** One bank's questions, newest first, 50 at a time; `difficulty` filters on the server. */
export function useBankQuestions(bankId: string | null, difficulty: QuestionDifficulty | "all") {
  return useInfiniteQuery({
    queryKey: [...questionsKey(bankId ?? ""), difficulty],
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ limit: "50" });
      if (difficulty !== "all") p.set("difficulty", difficulty);
      if (pageParam) p.set("cursor", pageParam);
      return fetchApi<Page<Question>>(`/question-banks/${bankId}/questions?${p}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: bankId !== null,
  });
}

export type BankGroup = { courseId: string | null; title: string | null; banks: QuestionBank[] };

/** quizzes.html `.bank-list`: global banks, then each course's banks under its name (course order); unknown courses last. */
export function groupBanks(banks: readonly QuestionBank[], courses: readonly { id: string; title: string }[]): BankGroup[] {
  const ids = [null, ...courses.map((c) => c.id), ...new Set(banks.map((b) => b.courseId).filter((id) => id && !courses.some((c) => c.id === id)))];
  return ids
    .map((courseId) => ({
      courseId,
      title: courses.find((c) => c.id === courseId)?.title ?? null,
      banks: banks.filter((b) => b.courseId === courseId),
    }))
    .filter((g) => g.banks.length > 0);
}

// The editor

export type QuestionDraft = {
  type: QuestionType;
  text: string;
  options: { text: string; isCorrect: boolean }[];
  /** As typed. */
  marks: string;
  difficulty: QuestionDifficulty;
  explanation: string;
};
export type TrueFalseWords = { true: string; false: string };

const blankChoices = () => [true, false, false, false].map((isCorrect) => ({ text: "", isCorrect }));

export const emptyDraft = (tf: TrueFalseWords): QuestionDraft =>
  withType({ type: "single", text: "", options: blankChoices(), marks: "1", difficulty: "medium", explanation: "" }, "single", tf);

/**
 * The type switch. True or false gets its two fixed choices (in the dashboard's language when made);
 * leaving it gives four empty ones; several correct → one correct keeps only the first tick.
 */
export function withType(d: QuestionDraft, type: QuestionType, tf: TrueFalseWords): QuestionDraft {
  if (type === "true_false") return { ...d, type, options: [{ text: tf.true, isCorrect: true }, { text: tf.false, isCorrect: false }] };
  if (d.type === "true_false") return { ...d, type, options: blankChoices() };
  if (type === "single") {
    const first = d.options.findIndex((o) => o.isCorrect);
    return { ...d, type, options: d.options.map((o, i) => ({ ...o, isCorrect: i === first })) };
  }
  return { ...d, type };
}

export const draftOf = (q: Question): QuestionDraft => ({
  type: q.type,
  text: q.text,
  options: q.options.map(({ text, isCorrect }) => ({ text, isCorrect })),
  marks: String(Number(q.marks)),
  difficulty: q.difficulty,
  explanation: q.explanation ?? "",
});

/** The body for POST /question-banks/:id/questions and PATCH /questions/:id. Empty choices are left out. */
export const questionBody = (d: QuestionDraft) => ({
  type: d.type,
  text: d.text.trim(),
  options: d.options.filter((o) => o.text.trim()).map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect })),
  marks: Number(d.marks),
  difficulty: d.difficulty,
  explanation: d.explanation.trim() || null,
});

export type QuestionField = "text" | "options" | "correct" | "marks";

/** The API's rules (QuestionCreateSchema), checked before sending: which fields to mark. */
export function questionErrors(d: QuestionDraft): Set<QuestionField> {
  const body = questionBody(d);
  const errors = new Set<QuestionField>();
  if (!body.text) errors.add("text");
  if (body.options.length < 2) errors.add("options");
  else {
    const ticks = body.options.filter((o) => o.isCorrect).length;
    if (d.type === "multiple" ? ticks < 1 : ticks !== 1) errors.add("correct");
  }
  const m = body.marks;
  if (!d.marks.trim() || !Number.isFinite(m) || m <= 0 || m > 1000 || Number(m.toFixed(2)) !== m) errors.add("marks");
  return errors;
}

/** The field a refusal from the API belongs to, or null for anything else. */
export function refusalField(e: unknown): QuestionField | null {
  const reason = e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;
  return reason === "INVALID_OPTION_COUNT" ? "options" : reason === "INVALID_CORRECT_OPTION_COUNT" ? "correct" : null;
}

export type QuestionChange =
  | { kind: "create"; bankId: string; draft: QuestionDraft }
  | { kind: "edit"; id: string; draft: QuestionDraft }
  | { kind: "delete"; id: string }
  | { kind: "bank"; title: string; courseId: string | null };

/** Every change to banks and questions; the banks (with their counts) and the questions reload after it. */
export function useQuestionChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: QuestionChange) => {
      if (c.kind === "bank") return fetchApi<QuestionBank>("/question-banks", { title: c.title, courseId: c.courseId });
      if (c.kind === "create") return fetchApi<Question>(`/question-banks/${c.bankId}/questions`, questionBody(c.draft));
      if (c.kind === "edit") return fetchApi<Question>(`/questions/${c.id}`, questionBody(c.draft), "PATCH");
      return fetchApi(`/questions/${c.id}`, undefined, "DELETE");
    },
    onSettled: () => client.invalidateQueries({ queryKey: BANKS_KEY }),
  });
}
