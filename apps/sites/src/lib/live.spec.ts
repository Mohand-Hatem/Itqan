import { describe, expect, it } from "vitest";
import { ANNOUNCEMENTS_KEY } from "./announcements";
import { studentRefreshFor } from "./live";
import { STUDENT_NOTES_KEY } from "./notifications";
import { MY_COURSES_KEY } from "./student-courses";

describe("student SSE event refresh mapping (step 9.3 / 11.2.3d)", () => {
  it("refreshes announcements and notifications on announcement events", () => {
    expect(studentRefreshFor({ type: "announcement" })).toEqual([STUDENT_NOTES_KEY, ANNOUNCEMENTS_KEY]);
  });

  it("refreshes courses and notifications on course_access events", () => {
    expect(studentRefreshFor({ type: "course_access" })).toEqual([STUDENT_NOTES_KEY, MY_COURSES_KEY]);
  });

  it("refreshes notifications on all other or malformed events", () => {
    expect(studentRefreshFor({ type: "grade_released" })).toEqual([STUDENT_NOTES_KEY]);
    expect(studentRefreshFor(null)).toEqual([STUDENT_NOTES_KEY]);
  });
});
