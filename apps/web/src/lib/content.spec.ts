import { describe, expect, it } from "vitest";
import {
  addParent,
  applyMove,
  contentRequest,
  findNode,
  flatten,
  hiddenAbove,
  moveTargets,
  projectDrop,
  questionCount,
  type TreeNode,
} from "./content";

let seq = 0;
function n(kind: TreeNode["kind"], children: TreeNode[] = [], over: Partial<TreeNode> = {}): TreeNode {
  const id = over.id ?? `n${++seq}`;
  return {
    id,
    courseId: "c",
    parentId: null,
    kind,
    title: id,
    sortOrder: 0,
    depth: 1,
    assetId: null,
    quizId: null,
    publishedAt: "2026-12-01T00:00:00.000Z",
    deletedAt: null,
    asset: null,
    quiz: null,
    ...over,
    children,
  };
}

/** Sets parentId, depth and sortOrder from the nesting, as the API sends them. */
function tree(roots: TreeNode[]) {
  const fix = (list: TreeNode[], parentId: string | null, depth: number) =>
    list.forEach((x, i) => {
      Object.assign(x, { parentId, depth, sortOrder: i });
      fix(x.children, x.id, depth + 1);
    });
  fix(roots, null, 1);
  return roots;
}

// ch1 > (l1 > (v1, f1), l2), ch2
function sample() {
  return tree([
    n("chapter", [n("lecture", [n("video", [], { id: "v1" }), n("file", [], { id: "f1" })], { id: "l1" }), n("lecture", [], { id: "l2" })], { id: "ch1" }),
    n("chapter", [], { id: "ch2" }),
  ]);
}

describe("findNode and hiddenAbove (step 7.5)", () => {
  it("finds a node with the containers above it, top first", () => {
    const hit = findNode(sample(), "f1")!;
    expect(hit.node.id).toBe("f1");
    expect(hit.parents.map((p) => p.id)).toEqual(["ch1", "l1"]);
    expect(findNode(sample(), "nope")).toBeNull();
  });

  it("marks a published item hidden when something above it is not published", () => {
    const t = sample();
    const { node, parents } = findNode(t, "v1")!;
    expect(hiddenAbove(node, parents)).toBe(false);
    parents[0]!.publishedAt = null;
    expect(hiddenAbove(node, parents)).toBe(true);
    node.publishedAt = null; // not published itself: the switch already says so
    expect(hiddenAbove(node, parents)).toBe(false);
  });
});

describe("addParent (courses.html Add menu)", () => {
  it("adds chapters at the top, others inside the picked container or beside the picked leaf", () => {
    const t = sample();
    expect(addParent(t, "l1", "chapter")).toBeNull();
    expect(addParent(t, "l1", "folder")).toBe("l1");
    expect(addParent(t, "f1", "lecture")).toBe("l1");
    expect(addParent(t, null, "lecture")).toBeNull();
  });
});

describe("moveTargets (Move to…)", () => {
  it("offers the top and every container outside the item, skipping its own parent and too-deep places", () => {
    const t = tree([
      n("chapter", [n("lecture", [n("folder", [n("folder", [n("folder", [], { id: "d5" })], { id: "d4" })], { id: "d3" })], { id: "l1" })], { id: "ch1" }),
      n("chapter", [n("lecture", [], { id: "l2" })], { id: "ch2" }),
    ]);
    // l2 (one level) can go anywhere except its own parent ch2, down to d4 (level 4 → it lands on 5).
    expect(moveTargets(t, "l2").map((x) => x.id)).toEqual([null, "ch1", "l1", "d3", "d4"]);
    // ch2 holds two levels: d4 would put l2 on level 6; the top is its own place.
    expect(moveTargets(t, "ch2").map((x) => x.id)).toEqual(["ch1", "l1", "d3"]);
    // never into itself or below itself
    expect(moveTargets(t, "l1").map((x) => x.id)).toEqual([null, "ch2"]);
  });
});

describe("flatten", () => {
  it("lists visible rows in order, skipping closed containers and the dragged item's children", () => {
    const t = sample();
    expect(flatten(t, new Set()).map((r) => r.node.id)).toEqual(["ch1", "l1", "v1", "f1", "l2", "ch2"]);
    expect(flatten(t, new Set(["l1"])).map((r) => r.node.id)).toEqual(["ch1", "l1", "l2", "ch2"]);
    expect(flatten(t, new Set(), "ch1").map((r) => r.node.id)).toEqual(["ch1", "ch2"]);
  });
});

describe("projectDrop (drag and drop)", () => {
  const rows = (closed: string[] = [], active?: string) => flatten(sample(), new Set(closed), active);

  it("reorders among siblings", () => {
    // v1 dropped on f1, no sideways move: v1 goes after f1 in l1
    expect(projectDrop(rows([], "v1"), "v1", "f1", 0)).toEqual({ parentId: "l1", position: 1, depth: 3 });
  });

  it("moves into the container above when dragged inwards, but never inside a file", () => {
    // l2 dropped in place and pulled one level in: last inside l1
    expect(projectDrop(rows([], "l2"), "l2", "l2", 1)).toEqual({ parentId: "l1", position: 2, depth: 3 });
    // f1 pulled one level in: the row above (v1) is a video, so f1 stays where it is
    expect(projectDrop(rows([], "f1"), "f1", "f1", 1)).toBeNull();
  });

  it("drops into a closed container at its end", () => {
    // l1 is closed: l2 pulled in under it goes after v1 and f1
    expect(projectDrop(rows(["l1"], "l2"), "l2", "l2", 1)).toEqual({ parentId: "l1", position: 2, depth: 3 });
  });

  it("moves out when dragged outwards, and to the top when dropped above the first row", () => {
    // l2 pulled one level out: top level, after ch1
    expect(projectDrop(rows([], "l2"), "l2", "l2", -1)).toEqual({ parentId: null, position: 1, depth: 1 });
    expect(projectDrop(rows([], "ch2"), "ch2", "ch1", 0)).toEqual({ parentId: null, position: 0, depth: 1 });
  });

  it("returns null when nothing changes", () => {
    expect(projectDrop(rows([], "f1"), "f1", "f1", 0)).toBeNull();
  });
});

describe("applyMove (the tree shown while a move saves)", () => {
  it("moves the branch, renumbers both sibling lists and sets depths below it", () => {
    const t = sample();
    const next = applyMove(t, "l1", "ch2", 0);
    expect(next.map((x) => [x.id, x.children.map((c) => c.id)])).toEqual([["ch1", ["l2"]], ["ch2", ["l1"]]]);
    const l1 = findNode(next, "l1")!.node;
    expect(l1).toMatchObject({ parentId: "ch2", depth: 2, sortOrder: 0 });
    expect(l1.children.map((c) => c.depth)).toEqual([3, 3]);
    expect(findNode(next, "l2")!.node.sortOrder).toBe(0);
    expect(findNode(t, "l1")!.parents[0]!.id).toBe("ch1"); // the old tree is untouched
  });

  it("puts a position past the end last, and moves to the top level", () => {
    const next = applyMove(sample(), "v1", null, 99);
    expect(next.map((x) => x.id)).toEqual(["ch1", "ch2", "v1"]);
    expect(findNode(next, "v1")!.node).toMatchObject({ parentId: null, depth: 1, sortOrder: 2 });
  });
});

describe("contentRequest", () => {
  it("maps each change to its 7.4 endpoint", () => {
    expect(contentRequest({ kind: "add", courseId: "c", parentId: null, itemKind: "chapter", title: "Ch" })).toEqual([
      "/content-items",
      { courseId: "c", parentId: null, kind: "chapter", title: "Ch" },
      "POST",
    ]);
    expect(
      contentRequest({ kind: "add", courseId: "c", parentId: "l1", itemKind: "quiz", title: "Q", quizId: "q1" }),
    ).toEqual(["/content-items", { courseId: "c", parentId: "l1", kind: "quiz", title: "Q", quizId: "q1" }, "POST"]);
    expect(
      contentRequest({ kind: "add", courseId: "c", parentId: "l1", itemKind: "video", title: "V", assetId: "a1" }),
    ).toEqual(["/content-items", { courseId: "c", parentId: "l1", kind: "video", title: "V", assetId: "a1" }, "POST"]);
    expect(contentRequest({ kind: "rename", id: "x", title: "T" })).toEqual(["/content-items/x", { title: "T" }, "PATCH"]);
    expect(contentRequest({ kind: "publish", id: "x", published: false })).toEqual([
      "/content-items/x",
      { published: false },
      "PATCH",
    ]);
    expect(contentRequest({ kind: "move", id: "x", parentId: null, position: 2 })).toEqual([
      "/content-items/x",
      { parentId: null, position: 2 },
      "PATCH",
    ]);
    expect(contentRequest({ kind: "delete", id: "x" })).toEqual(["/content-items/x", undefined, "DELETE"]);
    expect(contentRequest({ kind: "restore", id: "x" })).toEqual(["/content-items/x/restore", undefined, "POST"]);
    expect(contentRequest({ kind: "policy", assetId: "a", downloadPolicy: "downloadable" })).toEqual([
      "/uploads/a",
      { downloadPolicy: "downloadable" },
      "PATCH",
    ]);
  });
});

describe("questionCount (Quiz link list)", () => {
  it("counts the random draw for a random quiz, else the picked questions", () => {
    const base = { id: "q", title: "Q", durationMin: 10, randomCount: null, questions: [] };
    expect(questionCount({ ...base, selection: "manual", questions: [{}, {}] as never })).toBe(2);
    expect(questionCount({ ...base, selection: "random", randomCount: 15 })).toBe(15);
  });
});
