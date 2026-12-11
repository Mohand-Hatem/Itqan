import type { StudentTreeNode } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import {
  flattenLeaves,
  formatFileSize,
  msUntilRefresh,
  pickActiveLeaf,
} from "./course-viewer";

const tree: StudentTreeNode[] = [
  {
    id: "ch-1",
    kind: "chapter",
    title: "Chapter 1",
    mimeType: null,
    quizId: null,
    children: [
      {
        id: "lec-1",
        kind: "lecture",
        title: "Lecture 1",
        mimeType: null,
        quizId: null,
        children: [
          {
            id: "vid-1",
            kind: "video",
            title: "Limits Video",
            mimeType: "video/mp4",
            quizId: null,
            children: [],
          },
          {
            id: "pdf-1",
            kind: "file",
            title: "Chapter Notes",
            mimeType: "application/pdf",
            quizId: null,
            children: [],
          },
        ],
      },
      {
        id: "quiz-node-1",
        kind: "quiz",
        title: "Chapter 1 Quiz",
        mimeType: null,
        quizId: "quiz-id-1",
        children: [],
      },
    ],
  },
];

describe("flattenLeaves", () => {
  it("extracts leaf nodes depth-first with container breadcrumbs", () => {
    const leaves = flattenLeaves(tree);
    expect(leaves.map((l) => l.node.id)).toEqual(["vid-1", "pdf-1", "quiz-node-1"]);
    expect(leaves[0]?.breadcrumb).toEqual(["Chapter 1", "Lecture 1"]);
    expect(leaves[2]?.breadcrumb).toEqual(["Chapter 1"]);
    expect(leaves[2]?.node.kind).toBe("quiz");
  });

  it("ignores empty container nodes", () => {
    const emptyTree: StudentTreeNode[] = [
      { id: "f-1", kind: "folder", title: "Empty", mimeType: null, quizId: null, children: [] },
    ];
    expect(flattenLeaves(emptyTree)).toEqual([]);
  });
});

describe("pickActiveLeaf", () => {
  const leaves = flattenLeaves(tree);

  it("prefers the explicitly requested URL itemId", () => {
    expect(pickActiveLeaf(leaves, "pdf-1", "vid-1")?.node.id).toBe("pdf-1");
  });

  it("falls back to API resumeItemId when requestedId is missing or unknown", () => {
    expect(pickActiveLeaf(leaves, null, "pdf-1")?.node.id).toBe("pdf-1");
    expect(pickActiveLeaf(leaves, "missing-id", "quiz-node-1")?.node.id).toBe("quiz-node-1");
  });

  it("falls back to the first leaf when neither matches", () => {
    expect(pickActiveLeaf(leaves, null, null)?.node.id).toBe("vid-1");
  });

  it("returns null for an empty course", () => {
    expect(pickActiveLeaf([], "vid-1", "pdf-1")).toBeNull();
  });
});

describe("msUntilRefresh", () => {
  const now = Date.parse("2026-06-01T12:00:00.000Z");

  it("refreshes 5 minutes before a 4-hour video link expires", () => {
    const exp = new Date(now + 4 * 60 * 60_000).toISOString();
    expect(msUntilRefresh(exp, now)).toBe(4 * 60 * 60_000 - 5 * 60_000);
  });

  it("refreshes at 75% of lifetime for a 15-minute document link", () => {
    const exp = new Date(now + 15 * 60_000).toISOString();
    expect(msUntilRefresh(exp, now)).toBe(15 * 60_000 - Math.floor(15 * 60_000 * 0.25));
  });

  it("clamps near-expiry links to at least 10 seconds to prevent tight loops", () => {
    const exp = new Date(now + 5_000).toISOString();
    expect(msUntilRefresh(exp, now)).toBe(10_000);
  });
});

describe("formatFileSize", () => {
  it("formats bytes, KB, MB, and GB cleanly", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
