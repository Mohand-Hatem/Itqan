"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// The Staff tab (step 6.10b): GET/POST /api/assistants and DELETE /api/assistants/:id, teacher only.

export type StaffMember = {
  id: string; // membershipId
  userId: string;
  name: string;
  email: string;
  role: "teacher" | "assistant";
  status: "active" | "suspended";
  mustChangePassword: boolean;
  lastSignInAt: string | null;
  createdAt: string;
};

type Page = { items: StaffMember[]; nextCursor: string | null; teachers: StaffMember[] };

export const ASSISTANTS_KEY = ["assistants"] as const;

export function useStaff() {
  return useInfiniteQuery({
    queryKey: ASSISTANTS_KEY,
    queryFn: ({ pageParam }) => fetchApi<Page>(`/assistants${pageParam ? `?cursor=${pageParam}` : ""}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export type StaffChange =
  | { kind: "create"; name: string; email: string; temporaryPassword: string }
  | { kind: "remove"; id: string };

export function staffRequest(c: StaffChange): [path: string, body: unknown, method: "POST" | "DELETE"] {
  return c.kind === "create"
    ? ["/assistants", { name: c.name, email: c.email, temporaryPassword: c.temporaryPassword }, "POST"]
    : [`/assistants/${c.id}`, undefined, "DELETE"];
}

export function useStaffChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (c: StaffChange) => fetchApi(...staffRequest(c)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ASSISTANTS_KEY }),
  });
}

/** The account chip: suspended first, then a password still to change, else active. */
export function staffState(m: Pick<StaffMember, "status" | "mustChangePassword">) {
  return m.status === "suspended" ? "suspended" : m.mustChangePassword ? "mustChange" : "active";
}
