import { describe, expect, it } from "vitest";
import { UPLOAD_LIMITS, UploadCreateSchema, uploadRejection } from "./uploads.js";

const MB = 1024 * 1024;
const PDF = "application/pdf";

describe("uploadRejection", () => {
  it("allows each listed type up to its limit (PDF/DOCX/PPTX 100 MB, images 10 MB, MP4 4.9 GB)", () => {
    expect(UPLOAD_LIMITS[PDF]).toBe(100 * MB);
    expect(UPLOAD_LIMITS["image/png"]).toBe(10 * MB);
    expect(UPLOAD_LIMITS["video/mp4"]).toBe(5017 * MB);
    for (const [mimeType, limit] of Object.entries(UPLOAD_LIMITS)) {
      expect(uploadRejection({ mimeType, size: limit, purpose: "content" })).toBeNull();
      expect(uploadRejection({ mimeType, size: limit + 1, purpose: "content" })).toBe(
        "UPLOAD_TOO_LARGE",
      );
    }
  });

  it("keeps every limit within R2's single upload (5 GiB less 5 MiB), so R2 never refuses a file we allowed", () => {
    for (const limit of Object.values(UPLOAD_LIMITS)) expect(limit).toBeLessThanOrEqual(5 * 1024 * MB - 5 * MB);
  });

  it("refuses types not on the list, including SVG, GIF and HTML", () => {
    for (const mimeType of ["image/svg+xml", "image/gif", "text/html", "application/zip"]) {
      expect(uploadRejection({ mimeType, size: 10, purpose: "content" })).toBe(
        "UPLOAD_TYPE_NOT_ALLOWED",
      );
    }
  });

  it("allows only images in the public bucket", () => {
    expect(uploadRejection({ mimeType: "image/webp", size: 10, purpose: "public" })).toBeNull();
    expect(uploadRejection({ mimeType: PDF, size: 10, purpose: "public" })).toBe(
      "UPLOAD_TYPE_NOT_ALLOWED",
    );
    expect(uploadRejection({ mimeType: "video/mp4", size: 10, purpose: "public" })).toBe(
      "UPLOAD_TYPE_NOT_ALLOWED",
    );
  });
});

describe("UploadCreateSchema", () => {
  const valid = { fileName: "lesson.pdf", mimeType: PDF, size: 1000, purpose: "content" };

  it("defaults downloadPolicy to view_only and lowercases the type", () => {
    expect(UploadCreateSchema.parse({ ...valid, mimeType: "Application/PDF" })).toMatchObject({
      mimeType: PDF,
      downloadPolicy: "view_only",
    });
  });

  it("rejects empty or control-character names, zero or fractional sizes, unknown purposes", () => {
    for (const bad of [
      { fileName: "  " },
      { fileName: "a\nb.pdf" },
      { size: 0 },
      { size: 1.5 },
      { purpose: "private" },
    ]) {
      expect(UploadCreateSchema.safeParse({ ...valid, ...bad }).success).toBe(false);
    }
  });
});

// Step 10.3 (audit lead upload-mime-allowlist-prototype-key-bypass).
describe("uploadRejection with inherited object keys", () => {
  it.each(["constructor", "__proto__", "tostring", "hasownproperty"])("refuses mimeType %s", (mimeType) => {
    expect(uploadRejection({ mimeType, size: 10 * 1024 ** 3, purpose: "content" })).toBe("UPLOAD_TYPE_NOT_ALLOWED");
  });
});
