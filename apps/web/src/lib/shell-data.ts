import { MeResponseSchema, type Permissions } from "@itqan/shared";

/** What the dashboard shell shows about the signed-in person and their academy. */
export type ShellData = {
  academy: { name: string; slug: string; logoUrl: string | null };
  person: { id: string; name: string; email: string; role: "teacher" | "assistant" };
  /** What the role may do (GET /me), to hide what it cannot; the API still enforces every one. */
  permissions: Permissions;
};

/**
 * Maps GET /api/me to the shell, or null when the person must (re)sign in: no session, a refusal,
 * not active staff of an academy, or a first sign-in that must change its password first.
 */
export function shellFrom(res: { status: number; body: unknown }): ShellData | null {
  if (res.status !== 200) return null;
  const parsed = MeResponseSchema.safeParse(res.body);
  if (!parsed.success) return null;
  const { user, tenant, membership, permissions } = parsed.data;
  if (!tenant || !membership || membership.status !== "active" || user.mustChangePassword) return null;
  if (membership.role !== "teacher" && membership.role !== "assistant") return null;
  return {
    academy: { name: tenant.name, slug: tenant.slug, logoUrl: tenant.logoUrl },
    person: { id: user.id, name: user.name, email: user.email, role: membership.role },
    permissions,
  };
}
