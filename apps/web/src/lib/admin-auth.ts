import { AccessReasonCode, MeResponseSchema } from "@itqan/shared";

/** What the Super Admin console shell shows about the signed-in platform administrator. */
export type AdminData = {
  user: {
    id: string;
    name: string;
    email: string;
  };
};

/** Banners shown on the Super Admin sign-in page (/login on admin.<root>). */
export type AdminBanner = "wrong" | "suspended" | "limited" | "notAdmin" | "expired" | "signedOut" | "ok";

const FROM_URL: readonly AdminBanner[] = ["suspended", "notAdmin", "expired", "signedOut"];

export const adminBannerFromUrl = (value: unknown): AdminBanner | null =>
  FROM_URL.includes(value as AdminBanner) ? (value as AdminBanner) : null;

const reasonOf = (body: unknown) => {
  const b = body as { reason?: unknown; code?: unknown } | null;
  return String(b?.reason ?? b?.code ?? "");
};

const SIGN_IN_REFUSALS: Record<string, AdminBanner> = {
  INVALID_EMAIL_OR_PASSWORD: "wrong",
  INVALID_EMAIL: "wrong",
  [AccessReasonCode.USER_SUSPENDED]: "suspended",
  [AccessReasonCode.NO_ACCESS]: "notAdmin",
  [AccessReasonCode.ROLE_FORBIDDEN]: "notAdmin",
  [AccessReasonCode.USE_STUDENT_SIGN_IN]: "notAdmin",
  [AccessReasonCode.USE_DASHBOARD]: "notAdmin",
  [AccessReasonCode.DASHBOARD_STAFF_ONLY]: "notAdmin",
};

/**
 * Maps GET /api/me to AdminData, or null when the person must (re)sign in: no session, refusal,
 * not an active Super Admin, or a first sign-in that must change its password first.
 */
export function adminFrom(res: { status: number; body: unknown }): AdminData | null {
  if (res.status !== 200) return null;
  const parsed = MeResponseSchema.safeParse(res.body);
  if (!parsed.success) return null;
  const { user, permissions } = parsed.data;
  if (!user.isSuperAdmin || user.status !== "active" || user.mustChangePassword || !permissions.canManageTenants) {
    return null;
  }
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  };
}

/** POST /api/auth/sign-in/email on admin.<root>: null on success, else its banner or "failed". */
export function adminSignInOutcome(status: number, body: unknown): AdminBanner | "failed" | null {
  if (status >= 200 && status < 300) return null;
  if (status === 429) return "limited";
  return SIGN_IN_REFUSALS[reasonOf(body)] ?? "failed";
}

/** GET /api/me right after signing in on admin.<root>. */
export function adminMeOutcome(status: number, body: unknown): "open" | "changePassword" | AdminBanner | "failed" {
  if (status === 200) {
    const me = MeResponseSchema.safeParse(body);
    if (!me.success) return "failed";
    if (!me.data.user.isSuperAdmin) return "notAdmin";
    if (me.data.user.mustChangePassword) return "changePassword";
    if (me.data.user.status === "suspended") return "suspended";
    return adminFrom({ status, body }) ? "open" : "notAdmin";
  }
  if (status === 403) {
    const reason = reasonOf(body);
    if (reason === AccessReasonCode.PASSWORD_CHANGE_REQUIRED) return "changePassword";
    if (reason === AccessReasonCode.USER_SUSPENDED) return "suspended";
    return SIGN_IN_REFUSALS[reason] ?? "notAdmin";
  }
  return "failed";
}

/** Where a GET /api/me the Admin Console cannot use redirects the person: /login with ?reason=. */
export function adminSignInPath(me: { status: number; body: unknown }, hadSession: boolean): string {
  const outcome = me.status === 401 ? (hadSession ? "expired" : null) : adminMeOutcome(me.status, me.body);
  const banner = adminBannerFromUrl(outcome);
  return banner ? `/login?reason=${banner}` : "/login";
}
