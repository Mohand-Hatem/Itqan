import type { MyQuizItem } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import {
  canNavigateToQuestion,
  computeRemainingSeconds,
  formatCountdown,
  groupQuizzes,
  optionLetter,
} from "./exams";

function makeQuiz(overrides: Partial<MyQuizItem> & { id: string }): MyQuizItem {
  return {
    courseId: "00000000-0000-0000-0000-000000000001",
    courseTitle: "Calculus",
    title: "Exam",
    description: null,
    durationMin: 30,
    passMark: 60,
    maxAttempts: 1,
    questionCount: 10,
    navigation: "free",
    gradeRelease: "on_submit",
    reviewMode: "full",
    opensAt: "2026-06-01T10:00:00.000Z",
    closesAt: "2026-06-01T12:00:00.000Z",
    reviewReleaseAt: null,
    windowState: "open",
    attemptsUsed: 0,
    canStart: true,
    inProgressAttempt: null,
    attempts: [],
    ...overrides,
  };
}

describe("groupQuizzes", () => {
  it("groups open, upcoming, and past/exhausted quizzes accurately", () => {
    const grouped = groupQuizzes([
      makeQuiz({ id: "open-1", windowState: "open", attemptsUsed: 0, maxAttempts: 2 }),
      makeQuiz({
        id: "resume-1",
        windowState: "closed",
        attemptsUsed: 1,
        maxAttempts: 1,
        inProgressAttempt: {
          id: "att-1",
          attemptNo: 1,
          deadlineAt: "2026-06-01T12:15:00.000Z",
          remainingSeconds: 600,
          otherDevice: false,
        },
      }),
      makeQuiz({ id: "upcoming-1", windowState: "upcoming", canStart: false }),
      makeQuiz({ id: "done-open", windowState: "open", attemptsUsed: 1, maxAttempts: 1, canStart: false }),
      makeQuiz({ id: "closed-1", windowState: "closed", canStart: false }),
    ]);

    expect(grouped.open.map((q) => q.id)).toEqual(["open-1", "resume-1"]);
    expect(grouped.upcoming.map((q) => q.id)).toEqual(["upcoming-1"]);
    expect(grouped.past.map((q) => q.id)).toEqual(["done-open", "closed-1"]);
  });
});

describe("formatCountdown", () => {
  it("formats MM:SS and H:MM:SS cleanly", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(75)).toBe("01:15");
    expect(formatCountdown(3661)).toBe("1:01:01");
  });
});

describe("computeRemainingSeconds", () => {
  it("computes remaining seconds anchored to serverTime regardless of local clock skew", () => {
    const serverTime = "2026-06-01T10:00:00.000Z";
    const deadline = "2026-06-01T10:15:00.000Z";
    // Local clock is 2 hours off, synced at localMs = 1_000_000, now is 30s later
    expect(computeRemainingSeconds(deadline, serverTime, 1_000_000, 1_030_000)).toBe(870);
    // Past deadline clamps to 0
    expect(computeRemainingSeconds(deadline, serverTime, 1_000_000, 2_000_000)).toBe(0);
  });
});

describe("canNavigateToQuestion", () => {
  it("allows any valid index in free navigation", () => {
    expect(canNavigateToQuestion(0, 3, 5, "free")).toBe(true);
    expect(canNavigateToQuestion(4, 0, 5, "free")).toBe(true);
    expect(canNavigateToQuestion(5, 0, 5, "free")).toBe(false);
  });

  it("blocks backtracking and skipping in linear navigation", () => {
    expect(canNavigateToQuestion(2, 2, 5, "linear")).toBe(true);
    expect(canNavigateToQuestion(3, 2, 5, "linear")).toBe(true);
    expect(canNavigateToQuestion(1, 2, 5, "linear")).toBe(false);
    expect(canNavigateToQuestion(4, 2, 5, "linear")).toBe(false);
  });
});

describe("optionLetter", () => {
  it("returns localized letters", () => {
    expect(optionLetter(0, "ar")).toBe("أ");
    expect(optionLetter(1, "ar")).toBe("ب");
    expect(optionLetter(0, "en")).toBe("A");
  });
});
