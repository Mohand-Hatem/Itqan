import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isTeacherSiteHost, proxy } from "./proxy";

const at = (host: string, path = "/") => proxy(new NextRequest(`http://${host}${path}`, { headers: { host } }));

describe("proxy: apps/sites answers only on teacher-site hosts (step 11.2.3a)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    "demo.localhost:8080",
    "demo.localhost",
    "Al-Awal.localhost:3001",
    "drahmed-physics.com",
    "learn.al-awal.edu.eg",
    "al-awal.com:8080",
  ])("lets teacher host %s through", (host) => {
    expect(at(host, "/about").status).toBe(200);
    expect(at(host, "/about").headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    "dashboard.localhost:8080",
    "dashboard.localhost",
    "admin.localhost:8080",
    "admin.localhost",
    "localhost:3001",
    "localhost",
    "a.b.localhost",
    "bad_slug.localhost",
    "127.0.0.1:3001",
    "singlelabel",
  ])("answers 404 on %s", (host) => {
    expect(at(host).status).toBe(404);
  });

  it("answers 404 with no host header", () => {
    expect(proxy(new NextRequest("http://demo.localhost/")).status).toBe(404);
  });

  it("uses PLATFORM_ROOT_DOMAIN", () => {
    vi.stubEnv("PLATFORM_ROOT_DOMAIN", "itqan.com");
    expect(isTeacherSiteHost("demo.itqan.com", "itqan.com")).toBe(true);
    expect(isTeacherSiteHost("al-awal.com", "itqan.com")).toBe(true);
    expect(isTeacherSiteHost("dashboard.itqan.com", "itqan.com")).toBe(false);
    expect(isTeacherSiteHost("admin.itqan.com", "itqan.com")).toBe(false);
    expect(isTeacherSiteHost("itqan.com", "itqan.com")).toBe(false);
    expect(isTeacherSiteHost("a.b.itqan.com", "itqan.com")).toBe(false);
  });

  it("attaches a unique per-request nonce Content-Security-Policy and X-Frame-Options: DENY (step 11.3)", () => {
    const first = at("demo.localhost:8080", "/learn");
    const second = at("demo.localhost:8080", "/learn");
    const csp1 = first.headers.get("content-security-policy");
    const csp2 = second.headers.get("content-security-policy");
    expect(csp1).toContain("script-src 'self' 'nonce-");
    expect(csp1).toContain("'strict-dynamic'");
    expect(csp1).toContain("frame-ancestors 'none'");
    expect(csp1).toContain("https://fcm.googleapis.com");
    expect(csp1).not.toBe(csp2);
    expect(first.headers.get("x-frame-options")).toBe("DENY");

    const notFound = at("dashboard.localhost:8080", "/");
    expect(notFound.headers.get("content-security-policy")).toContain("default-src 'none'");
  });
});
