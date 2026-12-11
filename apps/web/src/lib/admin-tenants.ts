import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AdminTenantListResponseSchema,
  PASSWORD_TOO_SHORT,
  ProvisioningReason,
  type AdminTenantCreateDto,
  type AdminTenantListItem,
  type AdminTenantListResponse,
} from "@itqan/shared";
import { ApiError, fetchApi } from "./browser-api";

export const ADMIN_TENANTS_KEY = ["admin", "tenants"] as const;

export const ADMIN_SITE_TEMPLATES = ["classic", "al-awal"] as const;
export type AdminSiteTemplate = (typeof ADMIN_SITE_TEMPLATES)[number];

export type AcademyStatusFilter = "all" | "active" | "paused" | "deleted";

export type CreateTenantErrorKey =
  | "slugTaken"
  | "emailNotAvailable"
  | "passwordRequired"
  | "passwordTooShort"
  | "nameRequired"
  | "invalidBody"
  | "generic";

/** Derives a valid lowercase slug suggestion from an academy name (Latin chars + digits). */
export function slugifyAcademy(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

/** Human-readable binary storage size for academy usage metrics. */
export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"] as const;
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${idx === 0 ? Math.round(value) : value.toFixed(value >= 100 ? 0 : 1)} ${units[idx]}`;
}

/** Classifies a tenant row into active / paused / deleted for filtering and badges. */
export function academyStatusOf(tenant: Pick<AdminTenantListItem, "status" | "pausedRoles">): "active" | "paused" | "deleted" {
  if (tenant.status === "deleted") return "deleted";
  if (tenant.pausedRoles.length > 0) return "paused";
  return "active";
}

/** Client-side search and status filtering across loaded academy pages. */
export function filterAdminTenants(
  items: readonly AdminTenantListItem[],
  status: AcademyStatusFilter,
  query: string,
): AdminTenantListItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((t) => {
    if (status !== "all" && academyStatusOf(t) !== status) return false;
    if (!q) return true;
    const haystack = [
      t.name,
      t.slug,
      t.template,
      t.audience,
      ...t.teachers.map((m) => `${m.name} ${m.email}`),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** KPI rollup across loaded academies. */
export function computeAcademyStats(items: readonly AdminTenantListItem[]) {
  let active = 0;
  let paused = 0;
  let students = 0;
  let storageBytes = 0;
  for (const t of items) {
    const state = academyStatusOf(t);
    if (state === "active") active += 1;
    else if (state === "paused") paused += 1;
    students += t.usage.studentCount;
    storageBytes += t.usage.storageBytes;
  }
  return { total: items.length, active, paused, students, storageBytes };
}

/** Public academy URL for opening a tenant site from the Admin Console. */
export function academySiteUrl(slug: string, rootHost: string, protocol: "http" | "https"): string {
  return `${protocol}://${slug}.${rootHost}`;
}

/** Maps API error payloads from POST /api/admin/tenants to localized error keys. */
export function mapCreateTenantError(error: unknown): CreateTenantErrorKey {
  if (!(error instanceof ApiError)) return "generic";
  const body = error.body as { reason?: unknown; code?: unknown } | null;
  const reason = String(body?.reason ?? body?.code ?? "");
  if (reason === "SLUG_ALREADY_EXISTS") return "slugTaken";
  if (reason === ProvisioningReason.EMAIL_NOT_AVAILABLE || reason === ProvisioningReason.MEMBERSHIP_ALREADY_EXISTS) {
    return "emailNotAvailable";
  }
  if (reason === ProvisioningReason.PASSWORD_REQUIRED) return "passwordRequired";
  if (reason === PASSWORD_TOO_SHORT) return "passwordTooShort";
  if (reason === ProvisioningReason.NAME_REQUIRED) return "nameRequired";
  if (error.status === 400) return "invalidBody";
  return "generic";
}

/** Generates a 14-character temporary staff password satisfying the 12-char rule (FR-A09). */
export function generateTempPassword(length = 14): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i]! % alphabet.length]!;
  }
  return out;
}

/** Fetches cursor-paginated academies from GET /api/admin/tenants. */
export function useAdminTenants(limit = 20) {
  return useInfiniteQuery<AdminTenantListResponse>({
    queryKey: [...ADMIN_TENANTS_KEY, limit],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: String(limit) });
      if (typeof pageParam === "string" && pageParam) qs.set("cursor", pageParam);
      const raw = await fetchApi<unknown>(`/admin/tenants?${qs.toString()}`);
      return AdminTenantListResponseSchema.parse(raw);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

/** Provisions a new academy + first teacher via POST /api/admin/tenants. */
export function useCreateAdminTenant() {
  const qc = useQueryClient();
  return useMutation<AdminTenantListItem, unknown, AdminTenantCreateDto>({
    mutationFn: (payload) => fetchApi<AdminTenantListItem>("/admin/tenants", payload, "POST"),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ADMIN_TENANTS_KEY });
    },
  });
}
