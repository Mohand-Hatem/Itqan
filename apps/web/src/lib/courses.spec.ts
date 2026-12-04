import { describe, expect, it } from "vitest";
import { coursesPath } from "./courses";

describe("coursesPath (step 6.2)", () => {
  it("sends only the filters that narrow the list", () => {
    expect(coursesPath({ status: "all", q: "" })).toBe("/courses");
    expect(coursesPath({ status: "draft", q: "  " })).toBe("/courses?status=draft");
    expect(coursesPath({ status: "archived", q: " جبر " }, "0193-cursor")).toBe(
      `/courses?status=archived&q=${encodeURIComponent("جبر")}&cursor=0193-cursor`,
    );
  });
});
