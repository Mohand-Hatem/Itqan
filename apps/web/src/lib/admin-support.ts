import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuditLogCategory, StudentAccessPatch } from "@itqan/shared";
import { adminMembersBaseKey, adminTenantKey } from "./admin-tenant-detail";
import { dateRangeBounds, type AuditLogItem } from "./audit-log";
import { ApiError, fetchApi } from "./browser-api";
import type { RequestItem, RequestType } from "./requests";
import type { StudentDetail } from "./students";

export type AdminSupportStatusFilter = "open" | "done" | "all";
export type AdminSupportFilters = {
  status: AdminSupportStatusFilter;
  type: RequestType | "all";
  q: string;
};

export type AdminAuditFilters = {
  category: AuditLogCategory | "all";
  action: string;
  from: string;
  to: string;
};

export type SupportActionErrorKey = "requestStale" | "alreadyDecided" | "generic";

export const adminSupportKey = (tenantId: string) => ["admin", "tenant", tenantId, "support-requests"] as const;
export const adminStudentKey = (tenantId: string, membershipId: string | null) =>
  ["admin", "tenant", tenantId, "student", membershipId] as const;
export const adminAuditKey = (tenantId: string) => ["admin", "tenant", tenantId, "audit-logs"] as const;

/** Builds GET /admin/tenants/:tenantId/support-requests path with active filters. */
export function adminSupportRequestsPath(
  tenantId: string,
  filters: AdminSupportFilters,
  cursor?: string,
): string {
  const qs = new URLSearchParams();
  if (filters.status !== "all") qs.set("status", filters.status);
  if (filters.type !== "all") qs.set("type", filters.type);
  if (filters.q.trim()) qs.set("q", filters.q.trim());
  if (cursor) qs.set("cursor", cursor);
  const query = qs.toString();
  return `/admin/tenants/${tenantId}/support-requests${query ? `?${query}` : ""}`;
}

/** Builds GET /admin/tenants/:tenantId/audit-logs path with active filters. */
export function adminAuditLogsPath(
  tenantId: string,
  filters: AdminAuditFilters,
  cursor?: string,
  limit = 25,
): string {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (filters.category !== "all") qs.set("category", filters.category);
  if (filters.action.trim()) qs.set("action", filters.action.trim());
  const { fromIso, toIso } = dateRangeBounds(filters.from, filters.to);
  if (fromIso) qs.set("from", fromIso);
  if (toIso) qs.set("to", toIso);
  if (cursor) qs.set("cursor", cursor);
  return `/admin/tenants/${tenantId}/audit-logs?${qs.toString()}`;
}

/** Maps support request decision API errors to localized keys. */
export function mapSupportActionError(error: unknown): SupportActionErrorKey {
  if (!(error instanceof ApiError)) return "generic";
  const body = error.body as { reason?: unknown; code?: unknown } | null;
  const reason = String(body?.reason ?? body?.code ?? "");
  if (reason === "REQUEST_STALE") return "requestStale";
  if (reason === "REQUEST_ALREADY_DECIDED" || error.status === 409) return "alreadyDecided";
  return "generic";
}

/** Fetches cursor-paginated support requests for a specific academy (10S.16). */
export function useAdminSupportRequests(tenantId: string, filters: AdminSupportFilters) {
  return useInfiniteQuery<{ items: RequestItem[]; nextCursor: string | null }>({
    queryKey: [...adminSupportKey(tenantId), filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      fetchApi<{ items: RequestItem[]; nextCursor: string | null }>(
        adminSupportRequestsPath(tenantId, filters, typeof pageParam === "string" ? pageParam : undefined),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Approves or rejects a student support request inside the academy's scope (10S.16). */
export function useAdminDecideRequest(tenantId: string) {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, { requestId: string; verdict: "approve" | "reject" }>({
    mutationFn: ({ requestId, verdict }) =>
      fetchApi(`/admin/tenants/${tenantId}/support-requests/${requestId}/${verdict}`, {}, "POST"),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminSupportKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminAuditKey(tenantId) });
    },
  });
}

/** Fetches full student detail (enrollments, devices, sessions, grades) for Student Rescue (10S.16). */
export function useAdminStudent(tenantId: string, membershipId: string | null) {
  return useQuery<StudentDetail>({
    queryKey: adminStudentKey(tenantId, membershipId),
    queryFn: () => fetchApi<StudentDetail>(`/admin/tenants/${tenantId}/students/${membershipId}`),
    enabled: Boolean(membershipId),
  });
}

/** Updates student access (`status` or `maxDevices`) inside the academy's scope. */
export function useAdminStudentPatch(tenantId: string, membershipId: string | null) {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, StudentAccessPatch>({
    mutationFn: (patch) => fetchApi(`/admin/tenants/${tenantId}/students/${membershipId}`, patch, "PATCH"),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminStudentKey(tenantId, membershipId) });
      void qc.invalidateQueries({ queryKey: adminMembersBaseKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminAuditKey(tenantId) });
    },
  });
}

/** Forces sign-out of all active sessions for a student in the academy. */
export function useAdminStudentForceSignOut(tenantId: string, membershipId: string | null) {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, void>({
    mutationFn: () =>
      fetchApi(`/admin/tenants/${tenantId}/students/${membershipId}/force-signout`, {}, "POST"),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminStudentKey(tenantId, membershipId) });
      void qc.invalidateQueries({ queryKey: adminAuditKey(tenantId) });
    },
  });
}

/** Revokes a registered student device in the academy. */
export function useAdminRevokeDevice(tenantId: string, membershipId: string | null) {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, string>({
    mutationFn: (deviceId) =>
      fetchApi(`/admin/tenants/${tenantId}/devices/${deviceId}/revoke`, {}, "POST"),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminStudentKey(tenantId, membershipId) });
      void qc.invalidateQueries({ queryKey: adminSupportKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminAuditKey(tenantId) });
    },
  });
}

/** Terminates a student's course enrollment in the academy. */
export function useAdminTerminateEnrollment(tenantId: string, membershipId: string | null) {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, string>({
    mutationFn: (enrollmentId) =>
      fetchApi(`/admin/tenants/${tenantId}/enrollments/${enrollmentId}`, undefined, "DELETE"),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: adminStudentKey(tenantId, membershipId) });
      void qc.invalidateQueries({ queryKey: adminTenantKey(tenantId) });
      void qc.invalidateQueries({ queryKey: adminAuditKey(tenantId) });
    },
  });
}

/** Fetches cursor-paginated academy audit logs (GET /api/admin/tenants/:tenantId/audit-logs). */
export function useAdminAuditLogs(tenantId: string, filters: AdminAuditFilters) {
  return useInfiniteQuery<{ items: AuditLogItem[]; nextCursor: string | null }>({
    queryKey: [...adminAuditKey(tenantId), filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      fetchApi<{ items: AuditLogItem[]; nextCursor: string | null }>(
        adminAuditLogsPath(tenantId, filters, typeof pageParam === "string" ? pageParam : undefined),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
