import { describe, expect, it } from "vitest";
import { activityPercent, dotCountFor, dotStepFor, recentPublishedQuizzes } from "./analytics";
import type { Quiz } from "./quizzes";

const makeQuiz = (id: string, title: string, published: boolean, submitted = 0, live = 0): Quiz =>
  ({
    id,
    title,
    publishedAt: published ? "2026-12-01T10:00:00.000Z" : null,
    attempts: { enrolled: 50, submitted, live },
  }) as unknown as Quiz;

describe("activityPercent", () => {
  it("returns 0 for empty academies and clamps to 0–100", () => {
    expect(activityPercent(0, 0)).toBe(0);
    expect(activityPercent(184, 312)).toBe(59);
    expect(activityPercent(12, 10)).toBe(100);
  });
});

describe("dotStepFor and dotCountFor", () => {
  it("picks clean steps that keep tall columns readable and small academies granular", () => {
    expect(dotStepFor(0)).toBe(1);
    expect(dotStepFor(6)).toBe(1);
    expect(dotStepFor(15)).toBe(2);
    expect(dotStepFor(40)).toBe(5);
    expect(dotStepFor(80)).toBe(10);
    expect(dotStepFor(201)).toBe(25);
    expect(dotStepFor(400)).toBe(50);
    expect(dotStepFor(900)).toBe(100);
  });

  it("returns 0 dots for 0 attempts and ceiling count otherwise", () => {
    expect(dotCountFor(0, 1)).toBe(0);
    expect(dotCountFor(37, 25)).toBe(2);
    expect(dotCountFor(201, 25)).toBe(9);
  });
});

describe("recentPublishedQuizzes", () => {
  it("excludes drafts, caps at 6, sums submitted + live, and orders chronologically", () => {
    const input = [
      makeQuiz("q8", "Draft", false, 0, 0),
      makeQuiz("q7", "Quiz 7", true, 10, 2),
      makeQuiz("q6", "Quiz 6", true, 20, 0),
      makeQuiz("q5", "Quiz 5", true, 30, 0),
      makeQuiz("q4", "Quiz 4", true, 40, 0),
      makeQuiz("q3", "Quiz 3", true, 50, 0),
      makeQuiz("q2", "Quiz 2", true, 60, 0),
      makeQuiz("q1", "Quiz 1", true, 70, 0),
    ];
    expect(recentPublishedQuizzes(input)).toEqual([
      { id: "q2", title: "Quiz 2", attempts: 60 },
      { id: "q3", title: "Quiz 3", attempts: 50 },
      { id: "q4", title: "Quiz 4", attempts: 40 },
      { id: "q5", title: "Quiz 5", attempts: 30 },
      { id: "q6", title: "Quiz 6", attempts: 20 },
      { id: "q7", title: "Quiz 7", attempts: 12 },
    ]);
  });
});
