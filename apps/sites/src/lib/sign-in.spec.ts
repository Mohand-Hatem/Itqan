import { AccessReasonCode } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import {
  bannerFromUrl,
  blockedFromUrl,
  redirectPathFor,
  retryAfterSeconds,
  studentMeOutcome,
  studentSignInOutcome,
} from "./sign-in";

const validStudentMe = {
  user: {
    id: "0194e7a0-0000-7000-8000-000000000001",
    email: "student@example.com",
    name: "Nour",
    emailVerified: true,
    isSuperAdmin: false,
    mustChangePassword: false,
    status: "active",
    createdAt: "2026-12-01T00:00:00.000Z",
  },
  tenant: {
    id: "0194e7a0-0000-7000-8000-000000000002",
    slug: "alawal",
    name: "Al-Awal",
    logoUrl: null,
    settings: {},
  },
  membership: {
    id: "0194e7a0-0000-7000-8000-000000000003",
    role: "student",
    status: "active",
    createdAt: "2026-12-01T00:00:00.000Z",
  },
  memberships: [],
  permissions: {
    canManageTenants: false,
    canManageSettings: false,
    canManageAssistants: false,
    canManageCourses: false,
    canManageStudents: false,
    canManageDevices: false,
    canDeleteCourse: false,
    canLearn: true,
  },
};

describe("student sign-in & /me state mapping (step 11.2.3c)", () => {
  it("maps sign-in success, blocked states, primary domain, rate limit and refusal banners", () => {
    expect(studentSignInOutcome(200, { token: "t" })).toEqual({ kind: "ok" });
    expect(studentSignInOutcome(429, {})).toEqual({ kind: "banner", banner: "limited" });
    expect(studentSignInOutcome(401, { code: "INVALID_EMAIL_OR_PASSWORD" })).toEqual({
      kind: "banner",
      banner: "wrong",
    });
    expect(studentSignInOutcome(403, { code: AccessReasonCode.EMAIL_NOT_VERIFIED })).toEqual({
      kind: "banner",
      banner: "pending",
    });
    expect(studentSignInOutcome(403, { code: AccessReasonCode.USE_STAFF_SIGN_IN })).toEqual({
      kind: "banner",
      banner: "useDashboard",
    });
    expect(studentSignInOutcome(403, { code: AccessReasonCode.ADMIN_DASHBOARD_ONLY })).toEqual({
      kind: "banner",
      banner: "adminOnly",
    });
    expect(
      studentSignInOutcome(403, { code: AccessReasonCode.USE_PRIMARY_DOMAIN, primaryHost: "al-awal.com" }),
    ).toEqual({ kind: "banner", banner: "primaryDomain", primaryHost: "al-awal.com" });
    expect(studentSignInOutcome(403, { code: AccessReasonCode.DEVICE_LIMIT })).toEqual({
      kind: "blocked",
      blocked: "deviceLimit",
    });
    expect(studentSignInOutcome(403, { code: AccessReasonCode.SESSION_ON_OTHER_DEVICE })).toEqual({
      kind: "blocked",
      blocked: "sessionOther",
    });
    expect(studentSignInOutcome(500, {})).toEqual({ kind: "failed" });
  });

  it("maps GET /me outcomes and computes redirect paths", () => {
    expect(studentMeOutcome(200, validStudentMe, true).kind).toBe("ok");

    const forced = studentMeOutcome(
      200,
      { ...validStudentMe, user: { ...validStudentMe.user, mustChangePassword: true } },
      true,
    );
    expect(forced.kind).toBe("changePassword");
    expect(redirectPathFor(forced)).toBe("/change-password");

    expect(redirectPathFor(studentMeOutcome(401, {}, true))).toBe("/login?reason=expired");
    expect(redirectPathFor(studentMeOutcome(401, {}, false))).toBe("/login");
    expect(redirectPathFor(studentMeOutcome(403, { reason: AccessReasonCode.DEVICE_NOT_REGISTERED }, true))).toBe(
      "/blocked?reason=deviceRevoked",
    );
    expect(redirectPathFor(studentMeOutcome(403, { reason: AccessReasonCode.TENANT_PAUSED }, true))).toBe(
      "/blocked?reason=paused",
    );
    expect(redirectPathFor(studentMeOutcome(403, { reason: AccessReasonCode.USER_SUSPENDED }, true))).toBe(
      "/blocked?reason=suspended",
    );
    expect(redirectPathFor(studentMeOutcome(403, { reason: AccessReasonCode.PASSWORD_CHANGE_REQUIRED }, true))).toBe(
      "/change-password",
    );
  });

  it("whitelists URL banner & blocked parameters and parses Retry-After", () => {
    expect(bannerFromUrl("verified")).toBe("verified");
    expect(bannerFromUrl("evil")).toBeNull();
    expect(blockedFromUrl("deviceLimit")).toBe("deviceLimit");
    expect(blockedFromUrl("unknown")).toBeNull();
    expect(retryAfterSeconds(new Headers({ "x-retry-after": "45" }))).toBe(45);
    expect(retryAfterSeconds(new Headers())).toBe(60);
  });
});
