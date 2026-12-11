import { describe, expect, it } from "vitest";
import { AccessReasonCode, computePermissions } from "@itqan/shared";
import { adminBannerFromUrl, adminFrom, adminMeOutcome, adminSignInOutcome, adminSignInPath } from "./admin-auth";

const UUID = "11111111-1111-4111-8111-111111111111";

const makeMe = (overrides?: Partial<{ isSuperAdmin: boolean; mustChangePassword: boolean; status: "active" | "suspended" | "pending" }>) => {
  const isSuperAdmin = overrides?.isSuperAdmin ?? true;
  return {
    user: {
      id: UUID,
      email: "admin@itqan.local",
      name: "Platform Admin",
      image: null,
      emailVerified: true,
      isSuperAdmin,
      mustChangePassword: overrides?.mustChangePassword ?? false,
      status: overrides?.status ?? "active",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    tenant: null,
    membership: null,
    memberships: [],
    permissions: computePermissions(isSuperAdmin, isSuperAdmin ? null : "teacher"),
  };
};

describe("admin-auth helpers (11.2.2a)", () => {
  it("accepts an active super admin from GET /api/me", () => {
    const data = adminFrom({ status: 200, body: makeMe() });
    expect(data).toEqual({
      user: { id: UUID, name: "Platform Admin", email: "admin@itqan.local" },
    });
  });

  it("rejects non-admin, suspended, or mustChangePassword accounts", () => {
    expect(adminFrom({ status: 200, body: makeMe({ isSuperAdmin: false }) })).toBeNull();
    expect(adminFrom({ status: 200, body: makeMe({ mustChangePassword: true }) })).toBeNull();
    expect(adminFrom({ status: 200, body: makeMe({ status: "suspended" }) })).toBeNull();
    expect(adminFrom({ status: 401, body: null })).toBeNull();
  });

  it("maps sign-in outcomes accurately", () => {
    expect(adminSignInOutcome(200, { ok: true })).toBeNull();
    expect(adminSignInOutcome(429, {})).toBe("limited");
    expect(adminSignInOutcome(401, { code: "INVALID_EMAIL_OR_PASSWORD" })).toBe("wrong");
    expect(adminSignInOutcome(403, { reason: AccessReasonCode.USER_SUSPENDED })).toBe("suspended");
    expect(adminSignInOutcome(403, { reason: AccessReasonCode.ROLE_FORBIDDEN })).toBe("notAdmin");
    expect(adminSignInOutcome(500, {})).toBe("failed");
  });

  it("maps post-sign-in /me outcomes accurately", () => {
    expect(adminMeOutcome(200, makeMe())).toBe("open");
    expect(adminMeOutcome(200, makeMe({ isSuperAdmin: false }))).toBe("notAdmin");
    expect(adminMeOutcome(200, makeMe({ mustChangePassword: true }))).toBe("changePassword");
    expect(adminMeOutcome(403, { reason: AccessReasonCode.PASSWORD_CHANGE_REQUIRED })).toBe("changePassword");
    expect(adminMeOutcome(403, { reason: AccessReasonCode.USER_SUSPENDED })).toBe("suspended");
    expect(adminMeOutcome(403, { reason: AccessReasonCode.NO_ACCESS })).toBe("notAdmin");
  });

  it("computes redirect paths with valid URL banners only", () => {
    expect(adminBannerFromUrl("expired")).toBe("expired");
    expect(adminBannerFromUrl("signedOut")).toBe("signedOut");
    expect(adminBannerFromUrl("wrong")).toBeNull();
    expect(adminSignInPath({ status: 401, body: null }, false)).toBe("/login");
    expect(adminSignInPath({ status: 401, body: null }, true)).toBe("/login?reason=expired");
    expect(adminSignInPath({ status: 200, body: makeMe({ isSuperAdmin: false }) }, true)).toBe("/login?reason=notAdmin");
  });
});
