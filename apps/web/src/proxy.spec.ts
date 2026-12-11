import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const at = (host: string, path = "/") => proxy(new NextRequest(`http://${host}${path}`, { headers: { host } }));

describe("proxy: apps/web routes dashboard.<root> and admin.<root> (steps 3.6 & 11.2.2a)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["dashboard.localhost:8080", "dashboard.localhost", "Dashboard.localhost:3000"])("lets %s through", (host) => {
    const res = at(host, "/courses");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    "/admin",
    "/admin/",
    "/admin/login",
    "/admin/tenants/123",
    "/%61dmin/login",
    "//admin/login",
    "/ADMIN/login",
    "/%ZZ",
  ])(
    "answers 404 on dashboard.<root> for %s",
    (path) => {
      expect(at("dashboard.localhost:8080", path).status).toBe(404);
    },
  );

  it.each([
    ["/", "http://admin.localhost:8080/admin"],
    ["/login", "http://admin.localhost:8080/admin/login"],
    ["/login?reason=expired", "http://admin.localhost:8080/admin/login?reason=expired"],
    ["/tenants/abc-123", "http://admin.localhost:8080/admin/tenants/abc-123"],
  ])("rewrites admin.<root> %s -> %s", (path, expectedRewrite) => {
    const res = at("admin.localhost:8080", path);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-rewrite")).toBe(expectedRewrite);
  });

  it.each(["/admin", "/admin/login", "/forgot-password", "/reset-password", "/avatars/teacher.svg", "/favicon.ico"])(
    "passes admin.<root> %s through without double prefix",
    (path) => {
      const res = at("admin.localhost:8080", path);
      expect(res.status).toBe(200);
      expect(res.headers.get("x-middleware-next")).toBe("1");
      expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    },
  );

  it.each([
    "demo.localhost:8080", // a teacher site: apps/sites (ADR-018)
    "drahmed-physics.com", // a teacher's own domain
    "localhost:3000",
    "dashboard.evil.com",
    "admin.evil.com",
    "a.dashboard.localhost",
    "a.admin.localhost",
  ])("answers 404 on %s", (host) => {
    expect(at(host).status).toBe(404);
  });

  it("answers 404 with no host", () => {
    expect(proxy(new NextRequest("http://dashboard.localhost/")).status).toBe(404);
  });

  it("uses PLATFORM_ROOT_DOMAIN for both dashboard and admin hosts", () => {
    vi.stubEnv("PLATFORM_ROOT_DOMAIN", "itqan.com");
    expect(at("dashboard.itqan.com").status).toBe(200);
    expect(at("admin.itqan.com").headers.get("x-middleware-rewrite")).toBe("http://admin.itqan.com/admin");
    expect(at("dashboard.localhost").status).toBe(404);
    expect(at("admin.localhost").status).toBe(404);
  });

  it("attaches a unique per-request nonce Content-Security-Policy and X-Frame-Options: DENY (step 11.3)", () => {
    const first = at("dashboard.localhost:8080", "/courses");
    const second = at("dashboard.localhost:8080", "/courses");
    const csp1 = first.headers.get("content-security-policy");
    const csp2 = second.headers.get("content-security-policy");
    expect(csp1).toContain("script-src 'self' 'nonce-");
    expect(csp1).toContain("'strict-dynamic'");
    expect(csp1).toContain("frame-ancestors 'none'");
    expect(csp1).toContain("https://fcm.googleapis.com");
    expect(csp1).not.toBe(csp2);
    expect(first.headers.get("x-frame-options")).toBe("DENY");

    const adminRes = at("admin.localhost:8080", "/");
    expect(adminRes.headers.get("content-security-policy")).toContain("script-src 'self' 'nonce-");
    expect(adminRes.headers.get("x-frame-options")).toBe("DENY");

    const notFound = at("dashboard.localhost:8080", "/admin");
    expect(notFound.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
});
