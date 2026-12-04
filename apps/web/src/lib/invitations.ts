"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "./browser-api";

// The Invitations tab (step 6.4): GET/POST /api/invitations, resend and cancel.

export type InviteRole = "teacher" | "assistant" | "student";

export type Invitation = {
  id: string;
  email: string;
  role: InviteRole;
  courses: { id: string; title: string }[];
  expiresAt: string;
  redeemedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type InviteState = "waiting" | "accepted" | "cancelled" | "expired";

/** What the row's status chip says; the API keeps the dates, not a status. */
export function inviteState(i: Pick<Invitation, "expiresAt" | "redeemedAt" | "revokedAt">, now = Date.now()): InviteState {
  if (i.redeemedAt) return "accepted";
  if (i.revokedAt) return "cancelled";
  return new Date(i.expiresAt).getTime() <= now ? "expired" : "waiting";
}

type Page = { items: Invitation[]; nextCursor: string | null };

export const INVITATIONS_KEY = ["invitations"] as const;

export function useInvitations() {
  return useInfiniteQuery({
    queryKey: INVITATIONS_KEY,
    queryFn: ({ pageParam }) => fetchApi<Page>(`/invitations${pageParam ? `?cursor=${pageParam}` : ""}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export type InviteChange =
  | { kind: "create"; email: string; role: InviteRole; courseIds: string[] }
  | { kind: "resend" | "revoke"; id: string };

/** Send, resend or cancel; the list refreshes either way. */
export function useInviteChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: InviteChange) =>
      c.kind === "create"
        ? fetchApi("/invitations", { email: c.email, role: c.role, courseIds: c.courseIds })
        : fetchApi(`/invitations/${c.id}/${c.kind}`, {}),
    onSettled: () => client.invalidateQueries({ queryKey: INVITATIONS_KEY }),
  });
}
