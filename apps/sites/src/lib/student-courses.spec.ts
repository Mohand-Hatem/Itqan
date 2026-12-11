import { describe, expect, it } from "vitest";
import { formatPosition } from "./student-courses";

describe("student course position formatting (step 11.2.3d)", () => {
  it("formats seconds as M:SS", () => {
    expect(formatPosition(0)).toBe("0:00");
    expect(formatPosition(65)).toBe("1:05");
    expect(formatPosition(754)).toBe("12:34");
    expect(formatPosition(-5)).toBe("0:00");
  });
});
