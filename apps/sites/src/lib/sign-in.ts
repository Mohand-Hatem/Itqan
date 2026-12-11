// Step 11.2.3c (4.5, 5.5, 10R.3, 10S.9, 10S.15): maps student sign-in & /me responses to UI states.
import { AccessReasonCode, MeResponseSchema, type MeResponse } from "@itqan/shared";

export type StudentBanner =
  | "wrong"
  | "pending"
  | "limited"
  | "useDashboard"
  | "adminOnly"
  | "primaryDomain"
  | "suspended"
  | "paused"
  | "deviceNotRegistered"
  | "expired"
  | "revoked"
  | "signedOut"
  | "verified";

export type BlockedKind = "deviceLimit" | "sessionOther" | "deviceRevoked" | "suspended" | "paused";

const URL_BANNERS: readonly StudentBanner[] = [
  "suspended",
  "paused",
  "useDashboard",
  "adminOnly",
  "deviceNotRegistered",
  "expired",
  "revoked",
  "signedOut",
  "verified",
];

const URL_BLOCKED: readonly BlockedKind[] = [
  "deviceLimit",
  "sessionOther",
  "deviceRevoked",
  "suspended",
  "paused",
];

export function bannerFromUrl(value: unknown): StudentBanner | null {
  return URL_BANNERS.includes(value as StudentBanner) ? (value as StudentBanner) : null;
}

export function blockedFromUrl(value: unknown): BlockedKind | null {
  return URL_BLOCKED.includes(value as BlockedKind) ? (value as BlockedKind) : null;
}

/** Extracts NestJS `{ reason }` or Better Auth `{ code }` uniformly. */
export function reasonOf(body: unknown): string {
  const b = body as { reason?: unknown; code?: unknown; error?: { code?: unknown } } | null;
  return String(b?.reason ?? b?.code ?? b?.error?.code ?? "");
}

export function primaryHostOf(body: unknown): string | null {
  const b = body as { primaryHost?: unknown } | null;
  return typeof b?.primaryHost === "string" && b.primaryHost.trim() ? b.primaryHost.trim() : null;
}

export function retryAfterSeconds(headers: Headers): number {
  const raw = headers.get("x-retry-after") ?? headers.get("retry-after");
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export type SignInResult =
  | { kind: "ok" }
  | { kind: "blocked"; blocked: "deviceLimit" | "sessionOther" }
  | { kind: "banner"; banner: StudentBanner; primaryHost?: string | null }
  | { kind: "failed" };

const SIGN_IN_BANNERS: Record<string, StudentBanner> = {
  INVALID_EMAIL_OR_PASSWORD: "wrong",
  INVALID_EMAIL: "wrong",
  [AccessReasonCode.EMAIL_NOT_VERIFIED]: "pending",
  [AccessReasonCode.USE_STAFF_SIGN_IN]: "useDashboard",
  [AccessReasonCode.USE_DASHBOARD]: "useDashboard",
  [AccessReasonCode.ADMIN_DASHBOARD_ONLY]: "adminOnly",
  [AccessReasonCode.USER_SUSPENDED]: "suspended",
  [AccessReasonCode.NO_ACCESS]: "suspended",
  [AccessReasonCode.TENANT_PAUSED]: "paused",
  [AccessReasonCode.DEVICE_NOT_REGISTERED]: "deviceNotRegistered",
};

/** Maps POST /api/auth/sign-in/student outcome. */
export function studentSignInOutcome(status: number, body: unknown): SignInResult {
  if (status >= 200 && status < 300) return { kind: "ok" };
  if (status === 429) return { kind: "banner", banner: "limited" };
  const reason = reasonOf(body);
  if (reason === AccessReasonCode.DEVICE_LIMIT) return { kind: "blocked", blocked: "deviceLimit" };
  if (reason === AccessReasonCode.SESSION_ON_OTHER_DEVICE) return { kind: "blocked", blocked: "sessionOther" };
  if (reason === AccessReasonCode.USE_PRIMARY_DOMAIN) {
    return { kind: "banner", banner: "primaryDomain", primaryHost: primaryHostOf(body) };
  }
  const banner = SIGN_IN_BANNERS[reason];
  return banner ? { kind: "banner", banner } : { kind: "failed" };
}

export type StudentMeOutcome =
  | { kind: "ok"; me: MeResponse }
  | { kind: "changePassword"; me?: MeResponse }
  | { kind: "blocked"; blocked: BlockedKind }
  | { kind: "redirectLogin"; banner: StudentBanner | null }
  | { kind: "failed" };

/** Evaluates GET /api/me for a teacher site student area. */
export function studentMeOutcome(status: number, body: unknown, hadSession: boolean): StudentMeOutcome {
  if (status === 200) {
    const parsed = MeResponseSchema.safeParse(body);
    if (!parsed.success) return { kind: "failed" };
    const me = parsed.data;
    if (me.user.mustChangePassword) return { kind: "changePassword", me };
    if (me.membership?.role === "student" && me.membership.status === "active" && me.permissions.canLearn) {
      return { kind: "ok", me };
    }
    if (me.user.isSuperAdmin) return { kind: "redirectLogin", banner: "adminOnly" };
    if (me.membership?.role === "teacher" || me.membership?.role === "assistant") {
      return { kind: "redirectLogin", banner: "useDashboard" };
    }
    return { kind: "blocked", blocked: "suspended" };
  }

  if (status === 401) {
    return { kind: "redirectLogin", banner: hadSession ? "expired" : null };
  }

  if (status === 403) {
    const reason = reasonOf(body);
    if (reason === AccessReasonCode.PASSWORD_CHANGE_REQUIRED) return { kind: "changePassword" };
    if (reason === AccessReasonCode.DEVICE_NOT_REGISTERED) return { kind: "blocked", blocked: "deviceRevoked" };
    if (reason === AccessReasonCode.TENANT_PAUSED) return { kind: "blocked", blocked: "paused" };
    if (reason === AccessReasonCode.USER_SUSPENDED || reason === AccessReasonCode.NO_ACCESS) {
      return { kind: "blocked", blocked: "suspended" };
    }
    if (reason === AccessReasonCode.USE_DASHBOARD || reason === AccessReasonCode.USE_STAFF_SIGN_IN) {
      return { kind: "redirectLogin", banner: "useDashboard" };
    }
    if (reason === AccessReasonCode.ADMIN_DASHBOARD_ONLY) {
      return { kind: "redirectLogin", banner: "adminOnly" };
    }
  }

  return { kind: "failed" };
}

/** Destination path when a student session cannot open `/learn`. */
export function redirectPathFor(outcome: StudentMeOutcome): string {
  if (outcome.kind === "changePassword") return "/change-password";
  if (outcome.kind === "blocked") return `/blocked?reason=${outcome.blocked}`;
  if (outcome.kind === "redirectLogin") {
    return outcome.banner ? `/login?reason=${outcome.banner}` : "/login";
  }
  return "/login";
}

export const hasSessionCookie = (cookie: string | null) => Boolean(cookie?.includes("session_token"));
