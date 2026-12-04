// Step 4.5: which banner each API answer shows on the staff sign-in page.
import { describe, expect, it } from "vitest";
import { bannerFromUrl, hasSessionCookie, meOutcome, signInOutcome, signInPath } from "./sign-in";

const me = (over: { mustChangePassword?: boolean; role?: string; status?: string; tenant?: boolean } = {}) => ({
  user: {
    id: "00000000-0000-4000-8000-000000000003",
    email: "a@b.co",
    name: "A",
    emailVerified: true,
    status: "active",
    isSuperAdmin: false,
    mustChangePassword: over.mustChangePassword ?? false,
    createdAt: "2026-01-01",
  },
  tenant: over.tenant === false ? null : { id: "00000000-0000-4000-8000-000000000001", slug: "a", name: "A", logoUrl: null, settings: {} },
  membership:
    over.tenant === false
      ? null
      : { id: "00000000-0000-4000-8000-000000000002", role: over.role ?? "teacher", status: over.status ?? "active", createdAt: "2026-01-01" },
  memberships: [],
  permissions: {
    canManageTenants: false,
    canManageSettings: true,
    canManageAssistants: true,
    canManageCourses: true,
    canManageStudents: true,
    canManageDevices: true,
    canDeleteCourse: true,
    canLearn: false,
  },
});

describe("signInOutcome: POST /api/auth/sign-in/email", () => {
  it("is null when the sign-in worked", () => {
    expect(signInOutcome(200, { token: "x" })).toBeNull();
  });

  it.each([
    [401, { code: "INVALID_EMAIL_OR_PASSWORD" }, "wrong"],
    [400, { code: "INVALID_EMAIL" }, "wrong"],
    [403, { code: "USER_SUSPENDED" }, "suspended"],
    [403, { code: "EMAIL_NOT_VERIFIED" }, "pending"],
    [403, { code: "DASHBOARD_STAFF_ONLY" }, "staffOnly"],
    [403, { code: "USE_STUDENT_SIGN_IN" }, "staffOnly"],
    [429, { message: "Too many requests." }, "limited"],
    [500, null, "failed"],
    [403, { code: "SOMETHING_NEW" }, "failed"],
  ])("%i %j → %s", (status, body, banner) => {
    expect(signInOutcome(status, body)).toBe(banner);
  });
});

describe("meOutcome: GET /api/me right after signing in", () => {
  it("opens the dashboard for active staff", () => {
    expect(meOutcome(200, me())).toBe("open");
    expect(meOutcome(200, me({ role: "assistant" }))).toBe("open");
  });

  it("asks for a new password on a first sign-in", () => {
    expect(meOutcome(200, me({ mustChangePassword: true }))).toBe("changePassword");
    expect(meOutcome(403, { reason: "PASSWORD_CHANGE_REQUIRED" })).toBe("changePassword");
  });

  it("explains a paused academy, a removed membership and a non-staff account", () => {
    expect(meOutcome(403, { reason: "TENANT_PAUSED" })).toBe("paused");
    expect(meOutcome(403, { reason: "NO_ACCESS" })).toBe("suspended");
    expect(meOutcome(403, { reason: "USER_SUSPENDED" })).toBe("suspended");
    expect(meOutcome(403, { reason: "DASHBOARD_STAFF_ONLY" })).toBe("staffOnly");
    expect(meOutcome(200, me({ status: "suspended" }))).toBe("suspended");
    expect(meOutcome(200, me({ tenant: false }))).toBe("suspended");
  });

  it("fails on anything it cannot read", () => {
    expect(meOutcome(500, null)).toBe("failed");
    expect(meOutcome(200, { nope: true })).toBe("failed");
  });
});

describe("signInPath: where the dashboard layout sends someone it cannot show", () => {
  it("says the session ended only when one was sent", () => {
    expect(signInPath({ status: 401, body: null }, true)).toBe("/login?reason=expired");
    expect(signInPath({ status: 401, body: null }, false)).toBe("/login");
  });

  it("knows a session cookie by its name, in dev and in production", () => {
    expect(hasSessionCookie("better-auth.session_token=abc")).toBe(true);
    expect(hasSessionCookie("__Host-itqan.session_token=abc")).toBe(true);
    expect(hasSessionCookie("NEXT_LOCALE=en")).toBe(false);
    expect(hasSessionCookie(null)).toBe(false);
  });

  it("carries the refusal's banner", () => {
    expect(signInPath({ status: 403, body: { reason: "TENANT_PAUSED" } }, true)).toBe("/login?reason=paused");
    expect(signInPath({ status: 403, body: { reason: "NO_ACCESS" } }, true)).toBe("/login?reason=suspended");
    expect(signInPath({ status: 403, body: { reason: "DASHBOARD_STAFF_ONLY" } }, true)).toBe("/login?reason=staffOnly");
  });

  it("sends a first sign-in and an API failure to plain /login", () => {
    expect(signInPath({ status: 200, body: me({ mustChangePassword: true }) }, true)).toBe("/login");
    expect(signInPath({ status: 502, body: null }, true)).toBe("/login");
  });
});

describe("bannerFromUrl: ?reason= on /login", () => {
  it("accepts only the banners another page may ask for", () => {
    expect(bannerFromUrl("paused")).toBe("paused");
    expect(bannerFromUrl("revoked")).toBe("revoked");
    expect(bannerFromUrl("ok")).toBeNull(); // nobody may claim "welcome back"
    expect(bannerFromUrl("wrong")).toBeNull();
    expect(bannerFromUrl(["paused"])).toBeNull();
    expect(bannerFromUrl(undefined)).toBeNull();
  });
});
