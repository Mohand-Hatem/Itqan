import { describe, expect, it } from "vitest";
import { questionsPath } from "./lesson-questions";

describe("questionsPath", () => {
  it("builds default open inbox query", () => {
    expect(questionsPath({ status: "open", courseId: "all", q: "" })).toBe("/comments?status=open&limit=20");
  });

  it("includes courseId, trimmed search query, and cursor when provided", () => {
    expect(
      questionsPath(
        { status: "answered", courseId: "11111111-1111-4111-8111-111111111111", q: "  Ohm's law  " },
        "22222222-2222-4222-8222-222222222222",
      ),
    ).toBe(
      "/comments?status=answered&limit=20&courseId=11111111-1111-4111-8111-111111111111&q=Ohm%27s+law&cursor=22222222-2222-4222-8222-222222222222",
    );
  });

  it("omits blank search query and all course filter", () => {
    expect(questionsPath({ status: "hidden", courseId: "all", q: "   " })).toBe("/comments?status=hidden&limit=20");
  });
});
