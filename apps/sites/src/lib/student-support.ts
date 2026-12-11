"use client";

import type {
  StudentSupportRequestItemDto,
  StudentSupportRequestListResponseDto,
} from "@itqan/shared";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const MY_SUPPORT_REQUESTS_KEY = ["student-support-requests"] as const;

export function useMySupportRequests() {
  return useInfiniteQuery({
    queryKey: MY_SUPPORT_REQUESTS_KEY,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (pageParam) params.set("cursor", pageParam);
      return fetchApi<StudentSupportRequestListResponseDto>(
        `/support-requests?${params.toString()}`,
      );
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useCreateSupportRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      fetchApi<StudentSupportRequestItemDto>("/support-requests", { message }, "POST"),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: MY_SUPPORT_REQUESTS_KEY });
    },
  });
}
