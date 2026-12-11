import type { MyQuizItem } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import {
  formatDeviceLabel,
  isMobileDevice,
  summarizeStudentGrades,
} from "./student-profile";

function makeQuiz(overrides: Partial<MyQuizItem> & { id: string }): MyQuizItem {
  return {
    courseId: "00000000-0000-0000-0000-000000000001",
    courseTitle: "Calculus",
    title: "Exam",
    description: null,
    durationMin: 30,
    passMark: 60,
    maxAttempts: 1,
    questionCount: 5,
    navigation: "free",
    gradeRelease: "on_submit",
    reviewMode: "full",
    opensAt: "2026-06-01T10:00:00.000Z",
    closesAt: null,
    reviewReleaseAt: null,
    windowState: "open",
    attemptsUsed: 0,
    canStart: true,
    inProgressAttempt: null,
    attempts: [],
    ...overrides,
  };
}

describe("device helpers", () => {
  it("detects mobile vs desktop devices", () => {
    expect(isMobileDevice("iPhone 15", null)).toBe(true);
    expect(isMobileDevice(null, "Mozilla/5.0 (Linux; Android 14)")).toBe(true);
    expect(isMobileDevice(null, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0")).toBe(false);
  });

  it("formats readable labels from explicit name or User-Agent", () => {
    expect(formatDeviceLabel("My Laptop", "Chrome", "Browser")).toBe("My Laptop");
    expect(
      formatDeviceLabel(
        null,
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Browser",
      ),
    ).toBe("Chrome · Windows");
    expect(formatDeviceLabel(null, null, "Registered browser")).toBe("Registered browser");
  });
});

describe("summarizeStudentGrades", () => {
  it("sorts submitted quizzes newest-first and averages only released grades", () => {
    const summary = summarizeStudentGrades([
      makeQuiz({
        id: "q1",
        title: "Older Exam",
        attempts: [
          {
            id: "a1",
            attemptNo: 1,
            submittedAt: "2026-06-01T10:00:00.000Z",
            gradesReleased: true,
            reviewReleased: true,
            score: 8,
            maxScore: 10,
            percentage: 80,
            passed: true,
          },
        ],
      }),
      makeQuiz({
        id: "q2",
        title: "Pending Grade Exam",
        attempts: [
          {
            id: "a2",
            attemptNo: 1,
            submittedAt: "2026-06-05T10:00:00.000Z",
            gradesReleased: false,
            reviewReleased: false,
            score: null,
            maxScore: 10,
            percentage: null,
            passed: null,
          },
        ],
      }),
      makeQuiz({
        id: "q3",
        title: "Newer Exam",
        attempts: [
          {
            id: "a3",
            attemptNo: 1,
            submittedAt: "2026-06-03T10:00:00.000Z",
            gradesReleased: true,
            reviewReleased: false,
            score: 6,
            maxScore: 10,
            percentage: 60,
            passed: true,
          },
        ],
      }),
    ]);

    expect(summary.rows.map((r) => r.quizId)).toEqual(["q2", "q3", "q1"]);
    expect(summary.averagePercent).toBe(70);
  });
});
