import { describe, expect, it } from "vitest";
import { AccessReasonCode, DomainReason, PASSWORD_TOO_SHORT, ProvisioningReason } from "@itqan/shared";
import { ApiError } from "./browser-api";
import {
  buildMembersQueryString,
  mapDomainError,
  mapMemberError,
  minPasswordForRole,
  togglePausedRole,
} from "./admin-tenant-detail";

describe("admin-tenant-detail helpers (11.2.2b)", () => {
  it("toggles paused roles in canonical order", () => {
    expect(togglePausedRole([], "student")).toEqual(["student"]);
    expect(togglePausedRole(["student"], "teacher")).toEqual(["teacher", "student"]);
    expect(togglePausedRole(["teacher", "student"], "teacher")).toEqual(["student"]);
    expect(togglePausedRole(["student"], "student")).toEqual([]);
  });

  it("returns role-appropriate minimum password lengths", () => {
    expect(minPasswordForRole("teacher")).toBe(12);
    expect(minPasswordForRole("assistant")).toBe(12);
    expect(minPasswordForRole("student")).toBe(8);
  });

  it("builds member query strings for every filter combination", () => {
    expect(buildMembersQueryString({ role: "staff", status: "all", q: "" })).toBe(
      "role=teacher%2Cassistant&limit=20",
    );
    expect(buildMembersQueryString({ role: "all", status: "suspended", q: " sara " })).toBe(
      "role=teacher%2Cassistant%2Cstudent&status=suspended&q=sara&limit=20",
    );
    expect(
      buildMembersQueryString({
        role: "student",
        status: "active",
        q: "",
        cursor: "11111111-1111-4111-8111-111111111111",
      }),
    ).toBe("role=student&status=active&cursor=11111111-1111-4111-8111-111111111111&limit=20");
  });

  it("maps custom domain errors accurately", () => {
    expect(mapDomainError(new ApiError(400, { reason: DomainReason.DOMAIN_NOT_ALLOWED }))).toBe("domainNotAllowed");
    expect(mapDomainError(new ApiError(409, { reason: DomainReason.DOMAIN_TAKEN }))).toBe("domainTaken");
    expect(mapDomainError(new ApiError(400, { reason: "INVALID_BODY" }))).toBe("invalidHost");
    expect(mapDomainError(new ApiError(500, {}))).toBe("generic");
  });

  it("maps member and user-action errors accurately", () => {
    expect(mapMemberError(new ApiError(409, { reason: ProvisioningReason.LAST_TEACHER }))).toBe("lastTeacher");
    expect(mapMemberError(new ApiError(409, { reason: ProvisioningReason.EMAIL_NOT_AVAILABLE }))).toBe("emailNotAvailable");
    expect(mapMemberError(new ApiError(409, { reason: ProvisioningReason.MEMBERSHIP_ALREADY_EXISTS }))).toBe("alreadyMember");
    expect(mapMemberError(new ApiError(400, { reason: ProvisioningReason.PASSWORD_REQUIRED }))).toBe("passwordRequired");
    expect(mapMemberError(new ApiError(400, { reason: PASSWORD_TOO_SHORT }))).toBe("passwordTooShort");
    expect(mapMemberError(new ApiError(400, { reason: "CANNOT_SUSPEND_SELF" }))).toBe("cannotSuspendSelf");
    expect(mapMemberError(new ApiError(403, { reason: AccessReasonCode.ROLE_FORBIDDEN }))).toBe("superAdminProtected");
    expect(mapMemberError(new ApiError(400, { reason: ProvisioningReason.NOT_STAFF }))).toBe("notStaff");
    expect(mapMemberError(new Error("network"))).toBe("generic");
  });
});
