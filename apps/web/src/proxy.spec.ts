import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const at = (host: string, path = "/") => proxy(new NextRequest(`http://${host}${path}`, { headers: { host } }));

describe("proxy: apps/web answers only on the dashboard host (step 3.6)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["dashboard.localhost:8080", "dashboard.localhost", "Dashboard.localhost:3000"])("lets %s through", (host) => {
    expect(at(host, "/courses").status).toBe(200);
    expect(at(host, "/courses").headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    "admin.localhost:8080", // the Admin Dashboard: its screens come in 11.2 part (2)
    "demo.localhost:8080", // a teacher site: apps/sites (ADR-018)
    "drahmed-physics.com", // a teacher's own domain
    "localhost:3000",
    "dashboard.evil.com",
    "a.dashboard.localhost",
  ])("answers 404 on %s", (host) => {
    expect(at(host).status).toBe(404);
  });

  it("answers 404 with no host", () => {
    expect(proxy(new NextRequest("http://dashboard.localhost/")).status).toBe(404);
  });

  it("uses PLATFORM_ROOT_DOMAIN", () => {
    vi.stubEnv("PLATFORM_ROOT_DOMAIN", "itqan.com");
    expect(at("dashboard.itqan.com").status).toBe(200);
    expect(at("dashboard.localhost").status).toBe(404);
  });
});
