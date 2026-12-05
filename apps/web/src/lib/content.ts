"use client";

import {
  type ContentItemResponse,
  type ContentKind,
  type ContentTreeNode,
  isContainerKind,
  MAX_TREE_DEPTH,
  type QuizResponse,
} from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi, type Method } from "./browser-api";
import { COURSES_KEY } from "./courses";

// The course tree editor (step 7.5): GET /courses/:id/tree and the 7.4 content-item endpoints.

export type TreeNode = ContentTreeNode;
export type DeletedItem = ContentItemResponse;
export type Kind = ContentKind;

const KEY = (courseId: string) => ["content", courseId] as const;

export function useTree(courseId: string) {
  return useQuery({ queryKey: [...KEY(courseId), "live"], queryFn: () => fetchApi<TreeNode[]>(`/courses/${courseId}/tree`) });
}

export function useDeleted(courseId: string) {
  return useQuery({
    queryKey: [...KEY(courseId), "deleted"],
    queryFn: () => fetchApi<DeletedItem[]>(`/courses/${courseId}/tree?deleted=true`),
  });
}

export type QuizOption = Pick<QuizResponse, "id" | "title" | "durationMin" | "selection" | "randomCount" | "questions">;

/** Questions a student gets: the random draw size, or the hand-picked list. */
export const questionCount = (q: QuizOption) => (q.selection === "random" ? (q.randomCount ?? 0) : q.questions.length);

/** This course's quizzes, for "Quiz link"; asked only when the picker opens. */
export function useCourseQuizzes(courseId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["quizzes", "course", courseId],
    queryFn: () => fetchApi<QuizOption[]>(`/quizzes?courseId=${courseId}`),
    enabled,
  });
}

export type ContentChange =
  | { kind: "add"; courseId: string; parentId: string | null; itemKind: Kind; title: string; quizId?: string; assetId?: string }
  | { kind: "rename"; id: string; title: string }
  | { kind: "publish"; id: string; published: boolean }
  | { kind: "move"; id: string; parentId: string | null; position: number }
  | { kind: "delete"; id: string }
  | { kind: "restore"; id: string }
  | { kind: "policy"; assetId: string; downloadPolicy: "view_only" | "downloadable" }
  | { kind: "replaceAsset"; id: string; assetId: string };

export function contentRequest(c: ContentChange): [path: string, body: unknown, method: Method] {
  switch (c.kind) {
    case "add": {
      const body = { courseId: c.courseId, parentId: c.parentId, kind: c.itemKind, title: c.title };
      return ["/content-items", { ...body, ...(c.quizId && { quizId: c.quizId }), ...(c.assetId && { assetId: c.assetId }) }, "POST"];
    }
    case "rename":
      return [`/content-items/${c.id}`, { title: c.title }, "PATCH"];
    case "publish":
      return [`/content-items/${c.id}`, { published: c.published }, "PATCH"];
    case "move":
      return [`/content-items/${c.id}`, { parentId: c.parentId, position: c.position }, "PATCH"];
    case "delete":
      return [`/content-items/${c.id}`, undefined, "DELETE"];
    case "restore":
      return [`/content-items/${c.id}/restore`, undefined, "POST"];
    case "policy":
      return [`/uploads/${c.assetId}`, { downloadPolicy: c.downloadPolicy }, "PATCH"];
    case "replaceAsset":
      return [`/content-items/${c.id}`, { assetId: c.assetId }, "PATCH"];
  }
}

/**
 * Every tree change; the tree, the deleted list and the course numbers reload after it.
 * A move shows at once (TanStack optimistic update via the cache) and goes back if the API refuses it.
 */
export function useContentChange(courseId: string) {
  const client = useQueryClient();
  const live = [...KEY(courseId), "live"];
  return useMutation({
    mutationFn: (c: ContentChange) => fetchApi<ContentItemResponse>(...contentRequest(c)),
    onMutate: async (c) => {
      if (c.kind !== "move") return undefined;
      await client.cancelQueries({ queryKey: live });
      const before = client.getQueryData<TreeNode[]>(live);
      if (before) client.setQueryData(live, applyMove(before, c.id, c.parentId, c.position));
      return { before };
    },
    onError: (_e, _c, result) => {
      if (result?.before) client.setQueryData(live, result.before);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: KEY(courseId) }),
        client.invalidateQueries({ queryKey: COURSES_KEY }),
      ]),
  });
}

// ---------- pure tree helpers ----------

export const isContainer = (node: Pick<TreeNode, "kind">) => isContainerKind(node.kind);

/** How many live items in this course point to the same uploaded file (`assetId`). */
export function countAssetUses(tree: readonly TreeNode[], assetId: string | null): number {
  if (!assetId) return 0;
  let count = 0;
  const walk = (list: readonly TreeNode[]) => {
    for (const n of list) {
      if (n.assetId === assetId) count++;
      walk(n.children);
    }
  };
  walk(tree);
  return count;
}

/** The node and the containers above it, top first. */
export function findNode(tree: readonly TreeNode[], id: string): { node: TreeNode; parents: TreeNode[] } | null {
  for (const node of tree) {
    if (node.id === id) return { node, parents: [] };
    const hit = findNode(node.children, id);
    if (hit) return { node: hit.node, parents: [node, ...hit.parents] };
  }
  return null;
}

/** Published itself, but students still miss it because something above is not. */
export const hiddenAbove = (node: TreeNode, parents: readonly TreeNode[]) =>
  !!node.publishedAt && parents.some((p) => !p.publishedAt);

/** courses.html: a chapter goes at the top; anything else inside the picked container, or beside the picked leaf. */
export function addParent(tree: readonly TreeNode[], selectedId: string | null, kind: Kind): string | null {
  if (kind === "chapter" || !selectedId) return null;
  const hit = findNode(tree, selectedId);
  if (!hit) return null;
  return isContainer(hit.node) ? hit.node.id : (hit.parents.at(-1)?.id ?? null);
}

/** Levels the node takes up: 1 for itself, plus its deepest branch. */
const height = (node: TreeNode): number => 1 + Math.max(0, ...node.children.map(height));

export type MoveTarget = { id: string | null; node: TreeNode | null; path: TreeNode[] };

/** "Move to…": the top and every container the item fits in, outside itself and other than where it is. */
export function moveTargets(tree: readonly TreeNode[], id: string): MoveTarget[] {
  const hit = findNode(tree, id);
  if (!hit) return [];
  const levels = height(hit.node);
  const out: MoveTarget[] = [];
  if (hit.node.parentId !== null) out.push({ id: null, node: null, path: [] });
  const walk = (list: readonly TreeNode[], path: TreeNode[]) => {
    for (const node of list) {
      if (node.id === id || !isContainer(node)) continue;
      if (node.id !== hit.node.parentId && node.depth + levels <= MAX_TREE_DEPTH) out.push({ id: node.id, node, path });
      walk(node.children, [...path, node]);
    }
  };
  walk(tree, []);
  return out;
}

/** The tree after a move, as the API will store it; the given tree is left untouched. */
export function applyMove(tree: readonly TreeNode[], id: string, parentId: string | null, position: number): TreeNode[] {
  const node = findNode(tree, id)?.node;
  if (!node) return [...tree];
  const without = (list: readonly TreeNode[]): TreeNode[] =>
    list.filter((n) => n.id !== id).map((n) => ({ ...n, children: without(n.children) }));
  const place = (list: TreeNode[], under: string | null, depth: number): TreeNode[] => {
    const out = under === parentId ? [...list.slice(0, position), node, ...list.slice(position)] : list;
    return out.map((n, i) => ({ ...n, parentId: under, depth, sortOrder: i, children: place(n.children, n.id, depth + 1) }));
  };
  return place(without(tree), null, 1);
}

export type FlatRow = { node: TreeNode; parentId: string | null; depth: number };

/** The rows on screen, in order: children of closed containers and of the dragged item (`skip`) are left out. */
export function flatten(tree: readonly TreeNode[], closed: ReadonlySet<string>, skip?: string): FlatRow[] {
  const out: FlatRow[] = [];
  const walk = (list: readonly TreeNode[]) => {
    for (const node of list) {
      out.push({ node, parentId: node.parentId, depth: node.depth });
      if (!closed.has(node.id) && node.id !== skip) walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/**
 * Where a drop lands (dnd-kit's sortable tree pattern): the row moves to `overId`'s place, and the
 * sideways drag (`levels`, positive = inwards) picks its depth within what the rows around allow.
 * Only folders, chapters and lectures take children. Null when nothing would change.
 */
export function projectDrop(
  rows: readonly FlatRow[],
  activeId: string,
  overId: string,
  levels: number,
): { parentId: string | null; position: number; depth: number } | null {
  const from = rows.findIndex((r) => r.node.id === activeId);
  const to = rows.findIndex((r) => r.node.id === overId);
  if (from < 0 || to < 0) return null;
  const moved = [...rows];
  const [active] = moved.splice(from, 1);
  moved.splice(to, 0, active!);
  const prev = moved[to - 1];
  const next = moved[to + 1];

  const max = prev ? prev.depth + (isContainer(prev.node) ? 1 : 0) : 1;
  const min = next ? next.depth : 1;
  const depth = Math.max(1, Math.min(Math.max(active!.depth + levels, min), max));

  let parentId: string | null = null;
  if (prev && depth > 1) {
    if (depth === prev.depth) parentId = prev.parentId;
    else if (depth > prev.depth) parentId = prev.node.id;
    else parentId = moved.slice(0, to).reverse().find((r) => r.depth === depth)?.parentId ?? null;
  }

  const siblings = moved.filter((r) => r.node.id === activeId || r.parentId === parentId);
  // Into a closed container: its children are not on screen, so it goes last.
  const shut = parentId ? moved.find((r) => r.node.id === parentId) : undefined;
  const position =
    shut && siblings.length === 1 ? shut.node.children.filter((c) => c.id !== activeId).length : siblings.findIndex((r) => r.node.id === activeId);
  if (parentId === active!.parentId && position === active!.node.sortOrder) return null;
  return { parentId, position, depth };
}
