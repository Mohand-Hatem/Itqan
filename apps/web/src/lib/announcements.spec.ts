import { describe, expect, it } from "vitest";
import { announcementsPath, PREVIEW_MAX, previewBody, selectableCourses } from "./announcements";
import type { Course } from "./courses";

function makeCourse(overrides: Partial<Course>): Course {
  return {
    id: "018f2d5c-3f41-7b00-8000-000000000001",
    title: "Physics",
    description: null,
    status: "published",
    updatedAt: "2026-12-01T10:00:00.000Z",
    stats: { chapters: 1, lectures: 2, videos: 1, files: 0, students: 10, items: 3, published: 3 },
    ...overrides,
  };
}

describe("announcements helpers", () => {
  it("builds query paths with scope and cursor", () => {
    expect(announcementsPath("all")).toBe("/announcements?limit=20");
    expect(announcementsPath("academy")).toBe("/announcements?limit=20&scope=academy");
    expect(announcementsPath("course", "abc-123", 10)).toBe("/announcements?limit=10&scope=course&cursor=abc-123");
  });

  it("truncates preview body at 120 characters exactly like the API", () => {
    expect(previewBody("   Short note   ")).toEqual({ text: "Short note", truncated: false });

    const exact = "a".repeat(PREVIEW_MAX);
    expect(previewBody(exact)).toEqual({ text: exact, truncated: false });

    const over = "b".repeat(PREVIEW_MAX + 5);
    const res = previewBody(over);
    expect(res.truncated).toBe(true);
    expect(res.text).toBe(`${"b".repeat(PREVIEW_MAX - 3)}...`);
    expect(res.text.length).toBe(PREVIEW_MAX);
  });

  it("filters out archived courses and places courses with students before empty drafts", () => {
    const list = [
      makeCourse({ id: "2", status: "draft", stats: { chapters: 0, lectures: 0, videos: 0, files: 0, students: 0, items: 0, published: 0 } }),
      makeCourse({ id: "1", status: "published" }),
      makeCourse({ id: "3", status: "archived" }),
    ];
    expect(selectableCourses(list).map((c) => c.id)).toEqual(["1", "2"]);
  });
});
