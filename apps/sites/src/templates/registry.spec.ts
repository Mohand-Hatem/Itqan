import { describe, expect, it } from "vitest";
import { getTemplateMeta, REGISTERED_TEMPLATES, resolveTemplateId } from "./registry";

describe("template registry (step 11.2.3a)", () => {
  it("resolves registered templates", () => {
    expect(resolveTemplateId("classic")).toBe("classic");
    expect(resolveTemplateId("al-awal")).toBe("al-awal");
    expect(getTemplateMeta("al-awal").kind).toBe("bespoke");
    expect(getTemplateMeta("classic").kind).toBe("shared");
  });

  it("falls back safely to classic for unknown, null, or empty template ids", () => {
    for (const unknown of [undefined, null, "", "unknown-template", "../al-awal"]) {
      expect(resolveTemplateId(unknown)).toBe("classic");
      expect(getTemplateMeta(unknown)).toEqual(REGISTERED_TEMPLATES.classic);
    }
  });
});
