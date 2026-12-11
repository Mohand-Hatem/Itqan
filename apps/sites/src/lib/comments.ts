"use client";

import type { CommentItemDto, ListCommentsResponseDto } from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const itemCommentsKey = (itemId: string) => ["student-item-comments", itemId] as const;

export type CommentThread = {
  root: CommentItemDto;
  replies: CommentItemDto[];
};

/** Groups flat comments into top-level questions with chronological replies underneath. */
export function groupComments(items: readonly CommentItemDto[]): CommentThread[] {
  const byParent = new Map<string, CommentItemDto[]>();
  const roots: CommentItemDto[] = [];

  for (const item of items) {
    if (!item.parentId) {
      roots.push(item);
    } else {
      const list = byParent.get(item.parentId) ?? [];
      list.push(item);
      byParent.set(item.parentId, list);
    }
  }

  return roots.map((root) => ({
    root,
    replies: (byParent.get(root.id) ?? []).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    ),
  }));
}

export function useLessonComments(itemId: string | null) {
  return useInfiniteQuery({
    queryKey: itemCommentsKey(itemId ?? ""),
    enabled: Boolean(itemId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "50" });
      if (pageParam) params.set("cursor", pageParam);
      return fetchApi<ListCommentsResponseDto>(`/content-items/${itemId}/comments?${params.toString()}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useCreateComment(itemId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { body: string; parentId?: string | null }) =>
      fetchApi<CommentItemDto>(`/content-items/${itemId}/comments`, body, "POST"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: itemCommentsKey(itemId) });
    },
  });
}

export function useUpdateComment(itemId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      fetchApi<CommentItemDto>(`/comments/${commentId}`, { body }, "PATCH"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: itemCommentsKey(itemId) });
    },
  });
}

export function useDeleteComment(itemId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => fetchApi(`/comments/${commentId}`, undefined, "DELETE"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: itemCommentsKey(itemId) });
    },
  });
}
