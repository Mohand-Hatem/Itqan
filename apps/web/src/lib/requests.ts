"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ANALYTICS_KEY } from "./analytics";
import { fetchApi } from "./browser-api";

// The requests page (step 5.8b): GET /api/support-requests, its open count, and the decisions.

export type RequestType = "device_change" | "sign_out_other" | "general";
export type RequestStatus = "open" | "approved" | "rejected" | "closed";
export type Verdict = "approve" | "reject" | "close";

export type RequestItem = {
  id: string;
  type: RequestType;
  status: RequestStatus;
  message: string | null;
  response: string | null;
  createdAt: string;
  decidedAt: string | null;
  decidedBy: { name: string } | null;
  student: { membershipId: string; name: string; email: string };
  pendingDevice: { id: string; userAgent: string | null; createdAt: string } | null;
  /** Open device changes: the limit and the devices approving revokes. */
  maxDevices?: number;
  replaces?: { userAgent: string | null; lastSeenAt: string | null }[];
  /** Open sign-out requests: the sessions approving ends. */
  sessions?: { userAgent: string | null; createdAt: string }[];
};

type Page = { items: RequestItem[]; nextCursor: string | null };

export type Filters = { status: "open" | "done" | "all"; type: RequestType | "all"; q: string };

export const REQUESTS_KEY = ["requests"] as const;
const OPEN_COUNT_KEY = [...REQUESTS_KEY, "open-count"] as const;

/** The list's API path for these filters (one page from `cursor`). */
export function listPath(f: Filters, cursor?: string) {
  const p = new URLSearchParams();
  if (f.status !== "all") p.set("status", f.status);
  if (f.type !== "all") p.set("type", f.type);
  if (f.q.trim()) p.set("q", f.q.trim());
  if (cursor) p.set("cursor", cursor);
  const s = p.toString();
  return `/support-requests${s ? `?${s}` : ""}`;
}

export function useRequestList(f: Filters) {
  return useInfiniteQuery({
    queryKey: [...REQUESTS_KEY, "list", f],
    queryFn: ({ pageParam }) => fetchApi<Page>(listPath(f, pageParam)),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: "always",
  });
}

/** Open requests (the Open tab and the side nav badge); starts from the layout's server answer. */
export function useOpenCount(initial?: number) {
  return useQuery({
    queryKey: OPEN_COUNT_KEY,
    queryFn: () => fetchApi<{ count: number }>("/support-requests/open-count").then((r) => r.count),
    initialData: initial,
    staleTime: 60_000, // the server answer is fresh; decisions and tab focus ask again
    refetchOnWindowFocus: "always",
  }).data;
}

/** Approve, reject or close (with an optional reply); the list and the count refresh either way. */
export function useDecide() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, verdict, response }: { id: string; verdict: Verdict; response?: string }) =>
      fetchApi(`/support-requests/${id}/${verdict}`, verdict === "close" ? { response } : {}),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: REQUESTS_KEY });
      void client.invalidateQueries({ queryKey: ANALYTICS_KEY });
    },
  });
}
