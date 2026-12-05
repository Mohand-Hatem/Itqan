import { describe, expect, it } from "vitest";
import { batchCodesPath, codeBatchesPath, csvFilename, normalizeDigits, splitMaskedCode } from "./codes";

describe("codes helpers", () => {
  it("builds list path with default limit and optional cursor", () => {
    expect(codeBatchesPath()).toBe("/code-batches?limit=20");
    expect(codeBatchesPath("abc-123")).toBe("/code-batches?limit=20&cursor=abc-123");
  });

  it("builds batch codes path omitting default status and blank query", () => {
    expect(batchCodesPath("b-1", { status: "all", q: "   " })).toBe("/code-batches/b-1/codes?limit=50");
    expect(batchCodesPath("b-1", { status: "redeemed", q: "  Sara " }, "cur-2")).toBe(
      "/code-batches/b-1/codes?limit=50&status=redeemed&q=Sara&cursor=cur-2",
    );
  });

  it("normalizes Arabic-Indic and Extended Arabic-Indic digits", () => {
    expect(normalizeDigits("٢٠٠")).toBe("200");
    expect(normalizeDigits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789");
    expect(normalizeDigits("A1٢3")).toBe("A123");
  });

  it("splits masked codes into prefix and muted remainder", () => {
    expect(splitMaskedCode("K9P4-••••-••••")).toEqual({ prefix: "K9P4", rest: "-••••-••••" });
    expect(splitMaskedCode("PLAIN")).toEqual({ prefix: "PLAIN", rest: "" });
  });

  it("produces safe CSV filenames from batch name or course title", () => {
    expect(csvFilename("November booklet", "Physics")).toBe("November-booklet-codes.csv");
    expect(csvFilename("ملزمة نوفمبر", "الفيزياء")).toBe("ملزمة-نوفمبر-codes.csv");
    expect(csvFilename("   ", "Term 1: Mechanics!")).toBe("Term-1-Mechanics-codes.csv");
    expect(csvFilename(null, "!!!")).toBe("access-codes.csv");
  });
});
