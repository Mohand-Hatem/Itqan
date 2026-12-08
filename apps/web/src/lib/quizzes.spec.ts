import type { QuizResponse } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import { ApiError } from "./browser-api";
import {
  type QuizDraft,
  draftOfQuiz,
  emptyQuiz,
  fromLocal,
  partsOf,
  quizBody,
  quizErrors,
  quizPatch,
  quizRefusal,
  quizStatus,
  toLocal,
  toggleTarget,
} from "./quizzes";

const NOW = new Date("2026-12-04T12:00:00Z");
const quiz = (over: Partial<QuizResponse> = {}): QuizResponse => ({
  id: "q1",
  tenantId: "t1",
  courseId: "c1",
  title: "Magnetism test",
  description: null,
  durationMin: 40,
  passMark: 50,
  maxAttempts: 1,
  selection: "manual",
  randomCount: null,
  randomBankIds: [],
  shuffleQuestions: true,
  shuffleOptions: false,
  navigation: "free",
  graceSec: 10,
  gradeRelease: "on_submit",
  reviewMode: "full",
  opensAt: "2026-12-05T17:00:00.000Z",
  closesAt: "2026-12-05T21:00:00.000Z",
  gradesReleasedAt: null,
  reviewReleaseAt: null,
  publishedAt: "2026-12-01T10:00:00.000Z",
  deletedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  targets: [],
  questions: [{ id: "qq1", questionId: "x1", sortOrder: 0 }],
  ...over,
});
const good = (over: Partial<QuizDraft> = {}): QuizDraft => ({
  ...emptyQuiz(),
  courseId: "c1",
  title: "Magnetism test",
  opensAt: "2026-12-05T19:00",
  closesAt: "2026-12-05T23:00",
  questionIds: ["x1"],
  ...over,
});

describe("quizStatus (the list's chip)", () => {
  it("draft, scheduled, open now, waiting for you, grades out", () => {
    expect(quizStatus(quiz({ publishedAt: null }), NOW)).toBe("draft");
    expect(quizStatus(quiz(), NOW)).toBe("scheduled");
    expect(quizStatus(quiz({ opensAt: "2026-12-04T11:00:00Z" }), NOW)).toBe("live");
    expect(quizStatus(quiz({ opensAt: "2026-12-04T11:00:00Z", closesAt: null }), NOW)).toBe("live");
    const closed = { opensAt: "2026-12-03T10:00:00Z", closesAt: "2026-12-03T12:00:00Z" };
    expect(quizStatus(quiz({ ...closed, gradeRelease: "manual" }), NOW)).toBe("awaiting");
    expect(quizStatus(quiz({ ...closed, gradeRelease: "manual", gradesReleasedAt: "2026-12-03T13:00:00Z" }), NOW)).toBe("released");
    expect(quizStatus(quiz({ ...closed, gradeRelease: "on_close" }), NOW)).toBe("released");
  });
});

describe("toLocal and fromLocal (the datetime-local fields, in the teacher's own clock)", () => {
  it("round-trips a time and leaves an empty field empty", () => {
    const iso = "2026-12-05T17:30:00.000Z";
    expect(fromLocal(toLocal(iso))).toBe(iso);
    expect(toLocal(null)).toBe("");
    expect(fromLocal("")).toBeNull();
  });
});

describe("quizBody and quizPatch (what POST and PATCH send)", () => {
  it("sends the whole quiz, times in UTC, no targets for the whole course", () => {
    const body = quizBody(good({ scope: "course", targets: ["ch1"], randomBankIds: ["b1"] }));
    expect(body).toMatchObject({
      courseId: "c1",
      title: "Magnetism test",
      durationMin: 30,
      passMark: 50,
      maxAttempts: 1,
      graceSec: 10,
      selection: "manual",
      questionIds: ["x1"],
      randomBankIds: [],
      targetContentItemIds: [],
      opensAt: fromLocal("2026-12-05T19:00"),
      closesAt: fromLocal("2026-12-05T23:00"),
      reviewReleaseAt: null,
    });
    expect(body).not.toHaveProperty("randomCount");
  });

  it("random sends the banks and the count, no picked questions", () => {
    const body = quizBody(good({ selection: "random", randomBankIds: ["b1"], randomCount: "10" }));
    expect(body).toMatchObject({ selection: "random", randomBankIds: ["b1"], randomCount: 10, questionIds: [] });
  });

  it("a published quiz sends only its times; a draft everything but the course", () => {
    expect(Object.keys(quizPatch(good(), true))).toEqual(["opensAt", "closesAt"]);
    const draft = quizPatch(good(), false);
    expect(draft).not.toHaveProperty("courseId");
    expect(draft).toHaveProperty("questionIds");
  });

  it("opens an existing quiz in the builder", () => {
    const d = draftOfQuiz(quiz({ targets: [{ id: "t", contentItemId: "ch1" }], selection: "random", randomBankIds: ["b1"], randomCount: 12 }));
    expect(d).toMatchObject({ scope: "parts", targets: ["ch1"], selection: "random", randomCount: "12", durationMin: "40", shuffleQuestions: true });
    expect(fromLocal(d.opensAt)).toBe("2026-12-05T17:00:00.000Z");
    expect(draftOfQuiz(quiz()).scope).toBe("course");
  });
});

describe("quizErrors (the API's rules, checked first)", () => {
  it("is empty for a good quiz", () => {
    expect([...quizErrors(good(), { available: 0, publishing: true })]).toEqual([]);
  });

  it("names the missing name, course, opening time and a too-short window", () => {
    expect([...quizErrors(good({ title: " ", courseId: "", opensAt: "" }), { available: 0, publishing: false })]).toEqual(["title", "course", "opensAt"]);
    // 30 minutes do not fit between 19:00 and 19:20.
    expect([...quizErrors(good({ closesAt: "2026-12-05T19:20" }), { available: 0, publishing: false })]).toEqual(["closesAt"]);
  });

  it("checks each number against the API's limits", () => {
    const bad = good({ durationMin: "0", graceSec: "301", maxAttempts: "11", passMark: "101" });
    expect([...quizErrors(bad, { available: 0, publishing: false })]).toEqual(["durationMin", "graceSec", "maxAttempts", "passMark"]);
  });

  it("chosen parts need one ticked; hand-picked questions are needed only to publish", () => {
    expect([...quizErrors(good({ scope: "parts", targets: [] }), { available: 0, publishing: false })]).toEqual(["targets"]);
    expect([...quizErrors(good({ questionIds: [] }), { available: 0, publishing: false })]).toEqual([]);
    expect([...quizErrors(good({ questionIds: [] }), { available: 0, publishing: true })]).toEqual(["questions"]);
  });

  it("random needs a bank and a count within the questions available", () => {
    const random = good({ selection: "random", questionIds: [], randomBankIds: ["b1"], randomCount: "10" });
    expect([...quizErrors(random, { available: 12, publishing: true })]).toEqual([]);
    expect([...quizErrors({ ...random, randomBankIds: [] }, { available: 0, publishing: false })]).toEqual(["banks"]);
    expect([...quizErrors({ ...random, randomCount: "13" }, { available: 12, publishing: false })]).toEqual(["randomCount"]);
  });
});

describe("quizRefusal", () => {
  it("maps the API's reasons to the field they belong to", () => {
    expect(quizRefusal(new ApiError(400, { reason: "INVALID_TIMING_WINDOW" }))).toBe("closesAt");
    expect(quizRefusal(new ApiError(400, { reason: "INSUFFICIENT_BANK_QUESTIONS" }))).toBe("randomCount");
    expect(quizRefusal(new ApiError(400, { reason: "INVALID_QUIZ" }))).toBe("questions");
    expect(quizRefusal(new ApiError(400, { reason: "QUIZ_MUTATION_LOCKED" }))).toBeNull();
  });
});

describe("partsOf and toggleTarget (who the quiz is for)", () => {
  const node = (id: string, kind: string, children: unknown[] = []) => ({ id, kind, title: id, children }) as never;
  const tree = [
    node("ch1", "chapter", [
      node("l1", "lecture", [node("v1", "video")]),
      node("l2", "lecture"),
      node("f1", "folder", [node("l4", "lecture"), node("file1", "file")]),
    ]),
    node("l3", "lecture"),
  ];

  it("lists chapters, folders, and lectures in tree order, skipping leaf items", () => {
    expect(partsOf(tree)).toEqual([
      { id: "ch1", title: "ch1", kind: "chapter", parentId: null, depth: 0, subParts: 3 },
      { id: "l1", title: "l1", kind: "lecture", parentId: "ch1", depth: 1, subParts: 0 },
      { id: "l2", title: "l2", kind: "lecture", parentId: "ch1", depth: 1, subParts: 0 },
      { id: "f1", title: "f1", kind: "folder", parentId: "ch1", depth: 1, subParts: 1 },
      { id: "l4", title: "l4", kind: "lecture", parentId: "f1", depth: 2, subParts: 0 },
      { id: "l3", title: "l3", kind: "lecture", parentId: null, depth: 0, subParts: 0 },
    ]);
  });

  it("a container ticks and unticks its descendants; unticking a child unticks its ancestors", () => {
    const parts = partsOf(tree);
    expect(toggleTarget(parts, [], "ch1").sort()).toEqual(["ch1", "f1", "l1", "l2", "l4"]);
    expect(toggleTarget(parts, ["ch1", "l1", "l2", "f1", "l4", "l3"], "ch1")).toEqual(["l3"]);
    expect(toggleTarget(parts, ["ch1", "l1", "l2", "f1", "l4"], "l4").sort()).toEqual(["l1", "l2"]);
    expect(toggleTarget(parts, [], "f1").sort()).toEqual(["f1", "l4"]);
    expect(toggleTarget(parts, [], "l3")).toEqual(["l3"]);
  });
});
