import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AccessReasonCode,
  AdminDomainListResponseSchema,
  AdminMemberListResponseSchema,
  AdminTenantListItemSchema,
  DomainReason,
  PASSWORD_MIN_LENGTH,
  PASSWORD_TOO_SHORT,
  ProvisioningReason,
  type AdminDomain,
  type AdminDomainCreateDto,
  type AdminDomainListResponse,
  type AdminMember,
  type AdminMemberCreateInput,
  type AdminMemberListResponse,
  type AdminMemberUpdate,
  type AdminTenantListItem,
  type AdminTenantSoftDeleteResponse,
  type AdminTenantUpdateDto,
  type AdminUserUpdateResponse,
  type ProvisionResult,
} from "@itqan/shared";
import { ADMIN_TENANTS_KEY } from "./admin-tenants";
import { ApiError, fetchApi } from "./browser-api";

export type PausedRole = "teacher" | "assistant" | "student";
export type MemberRoleFilter = "staff" | "teacher" | "assistant" | "student" | "all";
export type MemberStatusFilter = "all" | "active" | "suspended";

export const adminTenantKey = (tenantId: string) => ["admin", "tenant", tenantId] as const;
export const adminDomainsKey = (tenantId: string) => ["admin", "tenant", tenantId, "domains"] as const;
export const adminMembersBaseKey = (tenantId: string) => ["admin", "tenant", tenantId, "members"] as const;

export type DomainErrorKey = "domainNotAllowed" | "domainTaken" | "invalidHost" | "generic";

export type MemberErrorKey =
  | "lastTeacher"
  | "emailNotAvailable"
  | "alreadyMember"
  | "passwordRequired"
  | "passwordTooShort"
  | "nameRequired"
  | "cannotSuspendSelf"
  | "superAdminProtected"
  | "notStaff"
  | "generic";

const PAUSED_ROLE_ORDER: readonly PausedRole[] = ["teacher", "assistant", "student"];

/** Returns the next `pausedRoles` array after toggling a single role, kept in canonical order. */
export function togglePausedRole(current: readonly PausedRole[], role: PausedRole): PausedRole[] {
  const next = new Set(current);
  if (next.has(role)) next.delete(role);
  else next.add(role);
  return PAUSED_ROLE_ORDER.filter((r) => next.has(r));
}

/** Minimum password length enforced by FR-A09 for a given membership role. */
export function minPasswordForRole(role: "teacher" | "assistant" | "student"): number {
  return role === "student" ? PASSWORD_MIN_LENGTH.student : PASSWORD_MIN_LENGTH.staff;
}

/** Builds query parameters for GET /api/admin/tenants/:id/members. */
export function buildMembersQueryString(opts: {
  role: MemberRoleFilter;
  status: MemberStatusFilter;
  q: string;
  cursor?: string;
  limit?: number;
}): string {
  const qs = new URLSearchParams();
  const roleParam =
    opts.role === "staff"
      ? "teacher,assistant"
      : opts.role === "all"
        ? "teacher,assistant,student"
        : opts.role;
  qs.set("role", roleParam);
  if (opts.status !== "all") qs.set("status", opts.status);
  if (opts.q.trim()) qs.set("q", opts.q.trim());
  if (opts.cursor) qs.set("cursor", opts.cursor);
  qs.set("limit", String(opts.limit ?? 20));
  return qs.toString();
}

const reasonOf = (error: unknown): string => {
  if (!(error instanceof ApiError)) return "";
  const body = error.body as { reason?: unknown; code?: unknown } | null;
  return String(body?.reason ?? body?.code ?? "");
};

/** Maps custom-domain API errors to localized keys. */
export function mapDomainError(error: unknown): DomainErrorKey {
  if (!(error instanceof ApiError)) return "generic";
  const reason = reasonOf(error);
  if (reason === DomainReason.DOMAIN_NOT_ALLOWED) return "domainNotAllowed";
  if (reason === DomainReason.DOMAIN_TAKEN) return "domainTaken";
  if (error.status === 400) return "invalidHost";
  return "generic";
}

/** Maps member / invitation / user-action API errors to localized keys. */
export function mapMemberError(error: unknown): MemberErrorKey {
  if (!(error instanceof ApiError)) return "generic";
  const reason = reasonOf(error);
  if (reason === ProvisioningReason.LAST_TEACHER) return "lastTeacher";
  if (reason === ProvisioningReason.EMAIL_NOT_AVAILABLE) return "emailNotAvailable";
  if (reason === ProvisioningReason.MEMBERSHIP_ALREADY_EXISTS || reason === "ALREADY_MEMBER") return "alreadyMember";
  if (reason === ProvisioningReason.PASSWORD_REQUIRED) return "passwordRequired";
  if (reason === PASSWORD_TOO_SHORT) return "passwordTooShort";
  if (reason === ProvisioningReason.NAME_REQUIRED) return "nameRequired";
  if (reason === "CANNOT_SUSPEND_SELF") return "cannotSuspendSelf";
  if (reason === AccessReasonCode.ROLE_FORBIDDEN) return "superAdminProtected";
  if (reason === ProvisioningReason.NOT_STAFF) return "notStaff";
  return "generic";
}

/** Fetches a single academy's live summary from GET /api/admin/tenants/:id. */
export function useAdminTenant(tenantId: string) {
  return useQuery<AdminTenantListItem>({
    queryKey: adminTenantKey(tenantId),
    queryFn: async () => {
      const raw = await fetchApi<unknown>(`/admin/tenants/${tenantId}`);
      return AdminTenantListItemSchema.parse(raw);
    },
  });
}

/** Updates academy metadata, template, audience, or pausedRoles via PATCH /api/admin/tenants/:id. */
export function useUpdateAdminTenant(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminTenantListItem, unknown, AdminTenantUpdateDto>({
    mutationFn: (payload) => fetchApi<AdminTenantListItem>(`/admin/tenants/${tenantId}`, payload, "PATCH"),
    onSuccess: (updated) => {
      qc.setQueryData(adminTenantKey(tenantId), updated);
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}

/** Soft-deletes an academy via DELETE /api/admin/tenants/:id. */
export function useDeleteAdminTenant(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminTenantSoftDeleteResponse, unknown, void>({
    mutationFn: () => fetchApi<AdminTenantSoftDeleteResponse>(`/admin/tenants/${tenantId}`, undefined, "DELETE"),
    onSuccess: () => {
      qc.removeQueries({ queryKey: adminTenantKey(tenantId) });
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}

/** Fetches custom domains for an academy (GET /api/admin/tenants/:id/domains). */
export function useAdminDomains(tenantId: string) {
  return useQuery<AdminDomainListResponse>({
    queryKey: adminDomainsKey(tenantId),
    queryFn: async () => {
      const raw = await fetchApi<unknown>(`/admin/tenants/${tenantId}/domains`);
      return AdminDomainListResponseSchema.parse(raw);
    },
  });
}

/** Adds a custom domain (POST /api/admin/tenants/:id/domains). */
export function useAddAdminDomain(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminDomain, unknown, AdminDomainCreateDto>({
    mutationFn: (payload) => fetchApi<AdminDomain>(`/admin/tenants/${tenantId}/domains`, payload, "POST"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminDomainsKey(tenantId) });
    },
  });
}

/** Promotes a custom domain to primary (PATCH /api/admin/tenants/:id/domains/:domainId). */
export function useSetPrimaryAdminDomain(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminDomain, unknown, string>({
    mutationFn: (domainId) =>
      fetchApi<AdminDomain>(`/admin/tenants/${tenantId}/domains/${domainId}`, { isPrimary: true }, "PATCH"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminDomainsKey(tenantId) });
    },
  });
}

/** Removes a custom domain (DELETE /api/admin/tenants/:id/domains/:domainId). */
export function useRemoveAdminDomain(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<{ id: string; removed: true }, unknown, string>({
    mutationFn: (domainId) =>
      fetchApi<{ id: string; removed: true }>(`/admin/tenants/${tenantId}/domains/${domainId}`, undefined, "DELETE"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminDomainsKey(tenantId) });
    },
  });
}

/** Fetches cursor-paginated academy members (GET /api/admin/tenants/:id/members). */
export function useAdminMembers(
  tenantId: string,
  filter: { role: MemberRoleFilter; status: MemberStatusFilter; q: string },
) {
  return useInfiniteQuery<AdminMemberListResponse>({
    queryKey: [...adminMembersBaseKey(tenantId), filter.role, filter.status, filter.q],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const qs = buildMembersQueryString({
        role: filter.role,
        status: filter.status,
        q: filter.q,
        cursor: typeof pageParam === "string" ? pageParam : undefined,
      });
      const raw = await fetchApi<unknown>(`/admin/tenants/${tenantId}/members?${qs}`);
      return AdminMemberListResponseSchema.parse(raw);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

/** Directly creates or links a member (POST /api/admin/tenants/:id/members). */
export function useCreateAdminMember(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<ProvisionResult, unknown, Omit<AdminMemberCreateInput, "courseIds" | "requirePasswordChange"> & { requirePasswordChange?: boolean }>({
    mutationFn: (payload) => fetchApi<ProvisionResult>(`/admin/tenants/${tenantId}/members`, payload, "POST"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminTenantKey(tenantId) });
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}

/** Sends a staff invitation email (POST /api/admin/tenants/:id/invitations). */
export function useInviteAdminMember(tenantId: string) {
  return useMutation<{ id: string; email: string; role: string }, unknown, { email: string; role: "teacher" | "assistant" }>({
    mutationFn: (payload) =>
      fetchApi<{ id: string; email: string; role: string }>(
        `/admin/tenants/${tenantId}/invitations`,
        { email: payload.email, role: payload.role, courseIds: [] },
        "POST",
      ),
  });
}

/** Updates a member's role (teacher <-> assistant) or status (active <-> suspended). */
export function useUpdateAdminMember(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminMember, unknown, { membershipId: string; patch: AdminMemberUpdate }>({
    mutationFn: ({ membershipId, patch }) =>
      fetchApi<AdminMember>(`/admin/tenants/${tenantId}/members/${membershipId}`, patch, "PATCH"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminTenantKey(tenantId) });
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}

/** Removes a staff member from the academy (DELETE /api/admin/tenants/:id/members/:membershipId). */
export function useRemoveAdminMember(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<{ membershipId: string; deleted: true; sessionsEnded: number }, unknown, string>({
    mutationFn: (membershipId) =>
      fetchApi<{ membershipId: string; deleted: true; sessionsEnded: number }>(
        `/admin/tenants/${tenantId}/members/${membershipId}`,
        undefined,
        "DELETE",
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminTenantKey(tenantId) });
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}

/** Suspends or reactivates a user globally (PATCH /api/admin/users/:userId). */
export function useUpdateAdminUserStatus(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<AdminUserUpdateResponse, unknown, { userId: string; status: "active" | "suspended" }>({
    mutationFn: ({ userId, status }) =>
      fetchApi<AdminUserUpdateResponse>(`/admin/users/${userId}`, { status }, "PATCH"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminTenantKey(tenantId) });
    },
  });
}

/** Sets a temporary password and ends all sessions for a user (POST /api/admin/users/:userId/password). */
export function useSetAdminUserPassword(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<{ sessionsEnded: number }, unknown, { userId: string; newPassword: string }>({
    mutationFn: ({ userId, newPassword }) =>
      fetchApi<{ sessionsEnded: number }>(`/admin/users/${userId}/password`, { newPassword }, "POST"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
    },
  });
}
