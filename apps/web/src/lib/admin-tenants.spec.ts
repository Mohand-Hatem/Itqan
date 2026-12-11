import { describe, expect, it } from "vitest";
import { PASSWORD_TOO_SHORT, ProvisioningReason, type AdminTenantListItem } from "@itqan/shared";
import { ApiError } from "./browser-api";
import {
  academySiteUrl,
  academyStatusOf,
  computeAcademyStats,
  filterAdminTenants,
  formatStorageBytes,
  generateTempPassword,
  mapCreateTenantError,
  slugifyAcademy,
} from "./admin-tenants";

const makeTenant = (overrides?: Partial<AdminTenantListItem>): AdminTenantListItem => ({
  id: "11111111-1111-4111-8111-111111111111",
  slug: "alawal",
  name: "Al-Awal Math",
  status: "active",
  pausedRoles: [],
  audience: "school",
  template: "al-awal",
  teachers: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Mahmoud",
      email: "teacher@alawal.test",
      status: "active",
    },
  ],
  assistantCount: 1,
  studentCount: 42,
  usage: { studentCount: 42, courseCount: 3, storageBytes: 5 * 1024 * 1024 },
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

describe("admin-tenants helpers (11.2.2a)", () => {
  it("slugifies academy names cleanly", () => {
    expect(slugifyAcademy("Al-Awal Math Academy!")).toBe("al-awal-math-academy");
    expect(slugifyAcademy("  Dr. Ahmed -- Physics  ")).toBe("dr-ahmed-physics");
    expect(slugifyAcademy("أكاديمية الرياضيات")).toBe("");
  });

  it("formats storage bytes across scales", () => {
    expect(formatStorageBytes(0)).toBe("0 B");
    expect(formatStorageBytes(512)).toBe("512 B");
    expect(formatStorageBytes(1536)).toBe("1.5 KB");
    expect(formatStorageBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("classifies status, computes KPI stats, and filters academies", () => {
    const active = makeTenant();
    const paused = makeTenant({
      id: "33333333-3333-4333-8333-333333333333",
      slug: "chem-hub",
      name: "Chemistry Hub",
      pausedRoles: ["student"],
      audience: "college",
      template: "classic",
      teachers: [{ id: "44444444-4444-4444-8444-444444444444", name: "Sara", email: "sara@chem.test", status: "active" }],
      usage: { studentCount: 18, courseCount: 2, storageBytes: 1024 },
    });

    expect(academyStatusOf(active)).toBe("active");
    expect(academyStatusOf(paused)).toBe("paused");
    expect(academyStatusOf(makeTenant({ status: "deleted" }))).toBe("deleted");

    expect(computeAcademyStats([active, paused])).toEqual({
      total: 2,
      active: 1,
      paused: 1,
      students: 60,
      storageBytes: 5 * 1024 * 1024 + 1024,
    });

    expect(filterAdminTenants([active, paused], "paused", "")).toHaveLength(1);
    expect(filterAdminTenants([active, paused], "all", "sara@chem")).toEqual([paused]);
    expect(filterAdminTenants([active, paused], "active", "al-awal")).toEqual([active]);
  });

  it("builds academy URLs and maps API error codes", () => {
    expect(academySiteUrl("alawal", "localhost:8080", "http")).toBe("http://alawal.localhost:8080");
    expect(academySiteUrl("alawal", "itqan.com", "https")).toBe("https://alawal.itqan.com");

    expect(mapCreateTenantError(new ApiError(409, { reason: "SLUG_ALREADY_EXISTS" }))).toBe("slugTaken");
    expect(mapCreateTenantError(new ApiError(409, { reason: ProvisioningReason.EMAIL_NOT_AVAILABLE }))).toBe("emailNotAvailable");
    expect(mapCreateTenantError(new ApiError(400, { reason: ProvisioningReason.PASSWORD_REQUIRED }))).toBe("passwordRequired");
    expect(mapCreateTenantError(new ApiError(400, { reason: PASSWORD_TOO_SHORT }))).toBe("passwordTooShort");
    expect(mapCreateTenantError(new ApiError(500, {}))).toBe("generic");
  });

  it("generates strong temporary passwords of at least 12 characters", () => {
    const pw = generateTempPassword();
    expect(pw.length).toBeGreaterThanOrEqual(12);
  });
});
