import { describe, expect, it } from "vitest";
import { ApiError } from "./browser-api";
import { adminAuditLogsPath, adminSupportRequestsPath, mapSupportActionError } from "./admin-support";

const TENANT_ID = "11111111-1111-4111-8111-111111111111";

describe("admin-support helpers (11.2.2c)", () => {
  it("builds support requests query paths cleanly", () => {
    expect(
      adminSupportRequestsPath(TENANT_ID, { status: "all", type: "all", q: "" }),
    ).toBe(`/admin/tenants/${TENANT_ID}/support-requests`);

    expect(
      adminSupportRequestsPath(
        TENANT_ID,
        { status: "open", type: "device_change", q: " ahmed " },
        "22222222-2222-4222-8222-222222222222",
      ),
    ).toBe(
      `/admin/tenants/${TENANT_ID}/support-requests?status=open&type=device_change&q=ahmed&cursor=22222222-2222-4222-8222-222222222222`,
    );
  });

  it("builds audit log query paths with category, action, date range, and cursor", () => {
    expect(
      adminAuditLogsPath(TENANT_ID, { category: "all", action: "", from: "", to: "" }),
    ).toBe(`/admin/tenants/${TENANT_ID}/audit-logs?limit=25`);

    const filtered = adminAuditLogsPath(
      TENANT_ID,
      { category: "people", action: "device.revoke", from: "2026-12-01", to: "2026-12-10" },
      "33333333-3333-4333-8333-333333333333",
    );
    expect(filtered).toContain(`/admin/tenants/${TENANT_ID}/audit-logs?limit=25&category=people&action=device.revoke`);
    expect(filtered).toContain("&from=");
    expect(filtered).toContain("&to=");
    expect(filtered).toContain("&cursor=33333333-3333-4333-8333-333333333333");
  });

  it("maps support request errors accurately", () => {
    expect(mapSupportActionError(new ApiError(409, { reason: "REQUEST_STALE" }))).toBe("requestStale");
    expect(mapSupportActionError(new ApiError(409, { reason: "REQUEST_ALREADY_DECIDED" }))).toBe("alreadyDecided");
    expect(mapSupportActionError(new ApiError(500, {}))).toBe("generic");
    expect(mapSupportActionError(new Error("offline"))).toBe("generic");
  });
});
