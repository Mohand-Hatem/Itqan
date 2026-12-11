"use client";

import type {
  ContentAccessResponse,
  CourseProgressResponse,
  ProgressUpdateInput,
  StudentTreeNode,
} from "@itqan/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";
import { MY_COURSES_KEY } from "./student-courses";

export const courseTreeKey = (courseId: string) => ["student-course-tree", courseId] as const;
export const courseProgressKey = (courseId: string) => ["student-course-progress", courseId] as const;
export const itemAccessKey = (itemId: string) => ["student-item-access", itemId] as const;

export type FlatLeaf = {
  node: StudentTreeNode;
  breadcrumb: string[];
};

export function isLeafKind(kind: StudentTreeNode["kind"]): boolean {
  return kind === "video" || kind === "file" || kind === "quiz";
}

/** Depth-first list of playable/openable leaf items (video, file, quiz) with their container breadcrumbs. */
export function flattenLeaves(nodes: readonly StudentTreeNode[], trail: string[] = []): FlatLeaf[] {
  const out: FlatLeaf[] = [];
  for (const node of nodes) {
    if (isLeafKind(node.kind)) {
      out.push({ node, breadcrumb: trail });
    } else if (node.children.length > 0) {
      out.push(...flattenLeaves(node.children, [...trail, node.title]));
    }
  }
  return out;
}

/** Picks which item to open: requested URL id -> API resume item -> first leaf in tree. */
export function pickActiveLeaf(
  leaves: readonly FlatLeaf[],
  requestedId: string | null | undefined,
  resumeItemId: string | null | undefined,
): FlatLeaf | null {
  if (leaves.length === 0) return null;
  if (requestedId) {
    const exact = leaves.find((l) => l.node.id === requestedId);
    if (exact) return exact;
  }
  if (resumeItemId) {
    const resumed = leaves.find((l) => l.node.id === resumeItemId);
    if (resumed) return resumed;
  }
  return leaves[0] ?? null;
}

/**
 * Computes milliseconds until a signed URL should be silently refreshed (FR-C06 / step 7.9):
 * refreshes 5 minutes before `expiresAt` (or at 75% of remaining lifetime for short links),
 * clamped to at least 10 seconds so we never tight-loop.
 */
export function msUntilRefresh(expiresAtIso: string, nowMs = Date.now()): number {
  const expMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expMs)) return 60_000;
  const remaining = expMs - nowMs;
  if (remaining <= 15_000) return 10_000;
  const lead = Math.min(5 * 60_000, Math.floor(remaining * 0.25));
  return Math.max(10_000, remaining - lead);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function useCourseTree(courseId: string) {
  return useQuery({
    queryKey: courseTreeKey(courseId),
    queryFn: () => fetchApi<StudentTreeNode[]>(`/courses/${courseId}/tree`),
  });
}

export function useCourseProgress(courseId: string) {
  return useQuery({
    queryKey: courseProgressKey(courseId),
    queryFn: () => fetchApi<CourseProgressResponse>(`/courses/${courseId}/progress`),
  });
}

export function useItemAccess(itemId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: itemAccessKey(itemId ?? ""),
    queryFn: () => fetchApi<ContentAccessResponse>(`/content-items/${itemId}/access`),
    enabled: Boolean(itemId) && enabled,
    staleTime: 120_000,
    refetchOnWindowFocus: false,
  });
}

export function useSaveProgress(courseId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, input }: { itemId: string; input: ProgressUpdateInput }) =>
      fetchApi(`/progress/${itemId}`, input, "PUT"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: courseProgressKey(courseId) });
      void client.invalidateQueries({ queryKey: MY_COURSES_KEY });
    },
  });
}
