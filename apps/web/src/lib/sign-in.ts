import { AccessReasonCode, MeResponseSchema } from "@itqan/shared";
import { shellFrom } from "./shell-data";

/** The sign-in page's banners (login.html states, docs/11-design.md §6). */
export type Banner =
  | "wrong"
  | "suspended"
  | "pending"
  | "limited"
  | "paused"
  | "staffOnly"
  | "expired"
  | "revoked"
  | "ok";

/** The banners another page may send someone to /login with (`?reason=`). */
const FROM_URL: readonly Banner[] = ["suspended", "paused", "staffOnly", "expired", "revoked"];

export const bannerFromUrl = (value: unknown): Banner | null =>
  FROM_URL.includes(value as Banner) ? (value as Banner) : null;

// Nest answers `{ reason }`, Better Auth `{ code }`.
const reasonOf = (body: unknown) => {
  const b = body as { reason?: unknown; code?: unknown } | null;
  return String(b?.reason ?? b?.code ?? "");
};

const REFUSALS: Record<string, Banner> = {
  INVALID_EMAIL_OR_PASSWORD: "wrong",
  INVALID_EMAIL: "wrong",
  [AccessReasonCode.USER_SUSPENDED]: "suspended",
  [AccessReasonCode.NO_ACCESS]: "suspended",
  EMAIL_NOT_VERIFIED: "pending",
  [AccessReasonCode.TENANT_PAUSED]: "paused",
  [AccessReasonCode.DASHBOARD_STAFF_ONLY]: "staffOnly",
  [AccessReasonCode.USE_STUDENT_SIGN_IN]: "staffOnly",
};

/** POST /api/auth/sign-in/email: null when it worked, else its banner ("failed": no reason we know). */
export function signInOutcome(status: number, body: unknown): Banner | "failed" | null {
  if (status >= 200 && status < 300) return null;
  if (status === 429) return "limited";
  return REFUSALS[reasonOf(body)] ?? "failed";
}

/** GET /api/me right after signing in: may this person open the dashboard? */
export function meOutcome(status: number, body: unknown): "open" | "changePassword" | Banner | "failed" {
  if (status === 200) {
    const me = MeResponseSchema.safeParse(body);
    if (!me.success) return "failed";
    if (me.data.user.mustChangePassword) return "changePassword";
    // Signed in, but not active staff of an academy.
    return shellFrom({ status, body }) ? "open" : "suspended";
  }
  if (status === 403) {
    if (reasonOf(body) === AccessReasonCode.PASSWORD_CHANGE_REQUIRED) return "changePassword";
    return REFUSALS[reasonOf(body)] ?? "failed";
  }
  return "failed";
}

/**
 * Where a GET /api/me the dashboard cannot use sends the person: /login, with the banner that
 * explains why. `hadSession`: a session was sent, so a 401 means it ended ("session ended").
 */
export function signInPath(me: { status: number; body: unknown }, hadSession: boolean): string {
  const outcome = me.status === 401 ? (hadSession ? "expired" : null) : meOutcome(me.status, me.body);
  const banner = bannerFromUrl(outcome);
  return banner ? `/login?reason=${banner}` : "/login";
}

/** A Cookie header that carries a session (dev name or the production `__Host-` one). */
export const hasSessionCookie = (cookie: string | null) => Boolean(cookie?.includes("session_token"));
