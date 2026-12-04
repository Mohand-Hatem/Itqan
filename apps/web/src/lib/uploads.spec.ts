import { describe, expect, it } from "vitest";
import { ApiError } from "./browser-api";
import { flatten, type TreeNode } from "./content";
import { accept, checkFile, fileMime, placeUploads, runUpload, sendFile, titleOf, type Upload, UploadFailure, uploadKind } from "./uploads";

const MB = 1024 * 1024;
const file = (name: string, size: number, type = "") => ({ name, size, type }) as File;

describe("fileMime", () => {
  it("takes the browser's type, lowercased", () => {
    expect(fileMime(file("a.pdf", 1, "Application/PDF"))).toBe("application/pdf");
  });

  it("falls back on the extension when the browser gives no type", () => {
    expect(fileMime(file("notes.DOCX", 1))).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(fileMime(file("slides.pptx", 1))).toBe("application/vnd.openxmlformats-officedocument.presentationml.presentation");
    expect(fileMime(file("talk.mp4", 1))).toBe("video/mp4");
    expect(fileMime(file("photo.jpg", 1))).toBe("image/jpeg");
    expect(fileMime(file("README", 1))).toBe("");
  });
});

describe("checkFile (refused before anything is sent)", () => {
  it("allows a type within its limit", () => {
    expect(checkFile(file("a.pdf", 100 * MB, "application/pdf"))).toBeNull();
    expect(checkFile(file("v.mp4", 5017 * MB, "video/mp4"))).toBeNull();
    expect(checkFile(file("v.mp4", 5 * 1024 * MB, "video/mp4"))).toBe("UPLOAD_TOO_LARGE");
  });

  it("refuses a file over its type's limit, a type not on the list and an empty file", () => {
    expect(checkFile(file("big.png", 10 * MB + 1, "image/png"))).toBe("UPLOAD_TOO_LARGE");
    expect(checkFile(file("x.svg", 10, "image/svg+xml"))).toBe("UPLOAD_TYPE_NOT_ALLOWED");
    expect(checkFile(file("x.zip", 10))).toBe("UPLOAD_TYPE_NOT_ALLOWED");
    expect(checkFile(file("a.pdf", 0, "application/pdf"))).toBe("UPLOAD_EMPTY");
  });

  it("takes only images for the academy's public images (step 7.12)", () => {
    expect(checkFile(file("logo.png", 2 * MB, "image/png"), "public")).toBeNull();
    expect(checkFile(file("about.pdf", 10, "application/pdf"), "public")).toBe("UPLOAD_TYPE_NOT_ALLOWED");
  });
});

describe("accept (the file picker)", () => {
  it("offers only MP4 for a video, everything else for a file, and both in the drop zone", () => {
    expect(accept("video")).toBe(".mp4,video/mp4");
    expect(accept("file")).not.toContain("mp4");
    expect(accept("file")).toContain(".docx");
    expect(accept()).toContain(".pdf");
    expect(accept()).toContain("video/mp4");
  });
});

describe("uploadKind and titleOf", () => {
  it("makes an MP4 a video and anything else a file", () => {
    expect(uploadKind("video/mp4")).toBe("video");
    expect(uploadKind("application/pdf")).toBe("file");
  });

  it("titles the item with the file name, without its extension", () => {
    expect(titleOf("lecture-03.mp4")).toBe("lecture-03");
    expect(titleOf("summary.v2.pdf")).toBe("summary.v2");
    expect(titleOf("notes")).toBe("notes");
    expect(titleOf(".pdf")).toBe(".pdf");
  });
});

/** A fake API and R2 that record each call in order. */
function fakes(over: { confirm?: () => unknown; put?: () => Promise<void> } = {}) {
  const calls: string[] = [];
  const api = async (path: string, body?: unknown) => {
    calls.push(`${path} ${JSON.stringify(body ?? null)}`);
    if (path === "/uploads") return { asset: { id: "a1" }, uploadUrl: "https://r2/put", expiresAt: "" };
    if (path === "/uploads/a1/confirm") return over.confirm ? over.confirm() : { id: "a1", status: "ready" };
    return { id: "item1", parentId: "l1" };
  };
  const put = async (url: string, _f: File, type: string, progress: (p: number) => void) => {
    calls.push(`PUT ${url} ${type}`);
    progress(0.5);
    progress(1);
    return over.put?.();
  };
  return { calls, io: { api: api as never, put } };
}

describe("runUpload (step 7.3)", () => {
  const job = { courseId: "c1", parentId: "l1", file: file("Lecture 3.mp4", 2048, "video/mp4") };

  it("asks for a link, sends the file to R2, confirms, then adds the item", async () => {
    const { calls, io } = fakes();
    const seen: number[] = [];
    const item = await runUpload(job, io, (p) => seen.push(p), new AbortController().signal);
    expect(calls).toEqual([
      `/uploads ${JSON.stringify({ fileName: "Lecture 3.mp4", mimeType: "video/mp4", size: 2048, purpose: "content" })}`,
      "PUT https://r2/put video/mp4",
      "/uploads/a1/confirm null",
      `/content-items ${JSON.stringify({ courseId: "c1", parentId: "l1", kind: "video", title: "Lecture 3", assetId: "a1" })}`,
    ]);
    expect(seen).toEqual([0.5, 1]);
    expect(item).toEqual({ id: "item1", parentId: "l1" });
  });

  it("names a stored file that did not match as a mismatch", async () => {
    const { io } = fakes({
      confirm: () => {
        throw new ApiError(409, { reason: "UPLOAD_MISMATCH" });
      },
    });
    await expect(runUpload(job, io, () => {}, new AbortController().signal)).rejects.toEqual(new UploadFailure("mismatch"));
  });

  it("names a send to R2 that broke off as stopped", async () => {
    const { io } = fakes({ put: () => Promise.reject(new Error("network")) });
    await expect(runUpload(job, io, () => {}, new AbortController().signal)).rejects.toEqual(new UploadFailure("stopped"));
  });

  it("stops without adding the item once cancelled", async () => {
    const stop = new AbortController();
    const { calls, io } = fakes({ put: async () => stop.abort() });
    await expect(runUpload(job, io, () => {}, stop.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(calls.some((c) => c.startsWith("/content-items"))).toBe(false);
  });
});

describe("sendFile (step 7.12)", () => {
  it("sends a public image and returns the confirmed asset, adding no item", async () => {
    const { calls, io } = fakes();
    const asset = await sendFile(file("logo.png", 10, "image/png"), "public", io, () => {}, new AbortController().signal);
    expect(calls).toEqual([
      `/uploads ${JSON.stringify({ fileName: "logo.png", mimeType: "image/png", size: 10, purpose: "public" })}`,
      "PUT https://r2/put image/png",
      "/uploads/a1/confirm null",
    ]);
    expect(asset).toEqual({ id: "a1", status: "ready" });
  });
});

describe("placeUploads (uploading rows in the tree)", () => {
  const n = (id: string, kind: TreeNode["kind"], parentId: string | null, depth: number, sortOrder: number, children: TreeNode[] = []): TreeNode => ({
    id,
    courseId: "c",
    parentId,
    kind,
    title: id,
    sortOrder,
    depth,
    assetId: null,
    quizId: null,
    publishedAt: null,
    deletedAt: null,
    asset: null,
    quiz: null,
    children,
  });
  // ch1 > (l1 > v1), ch2
  const tree = [n("ch1", "chapter", null, 1, 0, [n("l1", "lecture", "ch1", 2, 0, [n("v1", "video", "l1", 3, 0)])]), n("ch2", "chapter", null, 1, 1)];
  const up = (id: string, parentId: string | null) => ({ id, parentId }) as Upload;
  const ids = (out: ReturnType<typeof placeUploads>) => out.map((x) => ("upload" in x ? `${x.upload.id}@${x.depth}` : x.node.id));

  it("puts each upload last inside its place, one level in", () => {
    const rows = flatten(tree, new Set());
    expect(ids(placeUploads(rows, [up("u1", "ch1"), up("u2", "l1"), up("u3", null)]))).toEqual([
      "ch1",
      "l1",
      "v1",
      "u2@3",
      "u1@2",
      "ch2",
      "u3@1",
    ]);
  });

  it("hides an upload whose place is inside a closed container", () => {
    const rows = flatten(tree, new Set(["ch1"]));
    expect(ids(placeUploads(rows, [up("u1", "l1")]))).toEqual(["ch1", "ch2"]);
  });
});
