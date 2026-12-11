import { describe, expect, it } from "vitest";
import { formatAccessCode, isCompleteAccessCode } from "./code-format";

describe("access code formatting (step 6.6b / 11.2.3c)", () => {
  it("normalizes lowercase, spaces, and punctuation into XXXX-XXXX-XXXX", () => {
    expect(formatAccessCode("ab12 cd34 ef56")).toBe("AB12-CD34-EF56");
    expect(formatAccessCode("ab12-cd34-ef56-extra")).toBe("AB12-CD34-EF56");
    expect(formatAccessCode("a1b2c")).toBe("A1B2-C");
    expect(formatAccessCode("")).toBe("");
  });

  it("validates complete 12-character access codes", () => {
    expect(isCompleteAccessCode("AB12-CD34-EF56")).toBe(true);
    expect(isCompleteAccessCode("ab12cd34ef56")).toBe(true);
    expect(isCompleteAccessCode("AB12-CD34-EF5")).toBe(false);
    expect(isCompleteAccessCode("")).toBe(false);
  });
});
