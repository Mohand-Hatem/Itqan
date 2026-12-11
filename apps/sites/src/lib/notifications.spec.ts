import { describe, expect, it } from "vitest";
import { groupKeyOf, notificationHref } from "./notifications";

describe("student notifications helpers (step 9.3 / 11.2.3d)", () => {
  it("groups dates into today, yesterday, week, and older", () => {
    const now = new Date(2026, 11, 9, 14, 0, 0);
    expect(groupKeyOf(new Date(2026, 11, 9, 8, 0, 0), now)).toBe("today");
    expect(groupKeyOf(new Date(2026, 11, 8, 23, 0, 0), now)).toBe("yesterday");
    expect(groupKeyOf(new Date(2026, 11, 5, 10, 0, 0), now)).toBe("week");
    expect(groupKeyOf(new Date(2026, 10, 20, 10, 0, 0), now)).toBe("older");
  });

  it("maps every student notification type to its target route", () => {
    expect(notificationHref({ type: "announcement", data: {} })).toBe("/learn/announcements");
    expect(notificationHref({ type: "course_access", data: { courseId: "c1" } })).toBe("/learn/courses/c1");
    expect(notificationHref({ type: "lesson_reply", data: { courseId: "c1", contentItemId: "i2" } })).toBe(
      "/learn/courses/c1/i2",
    );
    expect(notificationHref({ type: "grade_released", data: { quizId: "q1" } })).toBe("/learn/results");
    expect(notificationHref({ type: "exam_opening", data: { quizId: "q1" } })).toBe("/learn/exams/q1");
    expect(notificationHref({ type: "device_request_decided", data: {} })).toBe("/learn/profile");
    expect(notificationHref({ type: "support_request_decided", data: {} })).toBe("/learn/support");
    expect(notificationHref({ type: "other", data: {} })).toBe("/learn/notifications");
  });
});
