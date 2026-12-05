// Step 3.5: what the dashboard shell takes from GET /api/me, and when it sends the person to /login.
import { computePermissions, type MeResponse } from "@itqan/shared";
import { describe, expect, it } from "vitest";
import { shellFrom } from "./shell-data";

function me(role: "teacher" | "assistant" | "student", over: Partial<MeResponse> = {}): MeResponse {
  return {
    user: {
      id: "019441a0-0000-7000-8000-000000000001",
      email: "karim@example.com",
      name: "Karim Samy",
      image: null,
      emailVerified: true,
      isSuperAdmin: false,
      mustChangePassword: false,
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    tenant: { id: "019441a0-0000-7000-8000-000000000002", slug: "phys", name: "Physics Academy", logoUrl: null, settings: {} },
    membership: { id: "019441a0-0000-7000-8000-000000000003", role, status: "active", createdAt: "2026-01-01T00:00:00.000Z" },
    memberships: [],
    permissions: computePermissions(false, role),
    ...over,
  };
}

describe("shellFrom", () => {
  it("gives the shell the academy, the person and what the role may do", () => {
    expect(shellFrom({ status: 200, body: me("teacher") })).toEqual({
      academy: { name: "Physics Academy", slug: "phys", logoUrl: null },
      person: {
        id: "019441a0-0000-7000-8000-000000000001",
        name: "Karim Samy",
        email: "karim@example.com",
        role: "teacher",
      },
      permissions: me("teacher").permissions,
    });
    expect(shellFrom({ status: 200, body: me("assistant") })?.permissions.canManageSettings).toBe(false);
  });

  it("sends anyone else to sign-in", () => {
    expect(shellFrom({ status: 401, body: { reason: "UNAUTHENTICATED" } })).toBeNull();
    expect(shellFrom({ status: 403, body: { reason: "DASHBOARD_STAFF_ONLY" } })).toBeNull();
    expect(shellFrom({ status: 200, body: me("student") })).toBeNull();
    expect(shellFrom({ status: 200, body: me("teacher", { tenant: null }) })).toBeNull();
    expect(shellFrom({ status: 200, body: me("teacher", { membership: null }) })).toBeNull();
    const suspended = me("assistant");
    suspended.membership!.status = "suspended";
    expect(shellFrom({ status: 200, body: suspended })).toBeNull();
    const firstSignIn = me("teacher");
    firstSignIn.user.mustChangePassword = true;
    expect(shellFrom({ status: 200, body: firstSignIn })).toBeNull();
  });

  it("never trusts a body that does not match the contract", () => {
    expect(shellFrom({ status: 200, body: { user: { name: "x" } } })).toBeNull();
    expect(shellFrom({ status: 200, body: null })).toBeNull();
  });
});
