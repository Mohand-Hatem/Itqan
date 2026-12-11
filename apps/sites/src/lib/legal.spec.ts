import { describe, expect, it } from "vitest";
import { loadLegalDocument } from "./legal";

describe("legal markdown loader (step 10.5 / 11.2.3b)", () => {
  it.each([
    ["privacy", "ar"],
    ["privacy", "en"],
    ["terms", "ar"],
    ["terms", "en"],
  ] as const)("loads and parses %s (%s) with title, sections and rewritten internal links", (kind, locale) => {
    const blocks = loadLegalDocument(kind, locale);
    expect(blocks.length).toBeGreaterThan(5);
    expect(blocks.some((b) => b.type === "h1")).toBe(true);
    expect(blocks.some((b) => b.type === "h2")).toBe(true);

    // Relative .md links between privacy & terms must rewrite to /privacy or /terms.
    const serialized = JSON.stringify(blocks);
    expect(serialized).not.toContain("privacy-policy.ar.md");
    expect(serialized).not.toContain("privacy-policy.en.md");
    expect(serialized).not.toContain("terms.ar.md");
    expect(serialized).not.toContain("terms.en.md");
  });

  it("parses the privacy policy's markdown table", () => {
    const blocks = loadLegalDocument("privacy", "ar");
    const table = blocks.find((b) => b.type === "table");
    expect(table).toBeDefined();
    if (table && table.type === "table") {
      expect(table.headers.length).toBe(2);
      expect(table.rows.length).toBeGreaterThanOrEqual(5);
    }
  });
});
