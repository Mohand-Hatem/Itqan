"use client";

import type { ListAnnouncementsResponseDto } from "@itqan/shared";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

export const ANNOUNCEMENTS_KEY = ["student-announcements"] as const;

export function useRecentAnnouncements(limit = 3) {
  return useQuery({
    queryKey: [...ANNOUNCEMENTS_KEY, "recent", limit],
    queryFn: () => fetchApi<ListAnnouncementsResponseDto>(`/announcements?limit=${limit}`),
  });
}

export function useStudentAnnouncements(scope: "all" | "academy" | "course") {
  return useInfiniteQuery({
    queryKey: [...ANNOUNCEMENTS_KEY, "list", scope],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (scope !== "all") params.set("scope", scope);
      if (pageParam) params.set("cursor", pageParam);
      return fetchApi<ListAnnouncementsResponseDto>(`/announcements?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
