// 10S.18 (ADR-015 §11): Better Auth served by the API through its own Node handler. Every call
// here goes over HTTP to the API's real /api/auth/* mount (the same configureApp as main.ts), on
// the dashboard, the Admin Dashboard and teacher hosts.
import { randomUUID } from "node:crypto";
import { clearTestMailbox, getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode } from "@itqan/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp, KEEP_HOST } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "AuthMountPassword123!";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});
beforeEach(() => clearTestMailbox());
afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

// Each test gets its own client address, so Better Auth's per-IP limits never mix tests.
const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const cookieOf = (setCookie: string[] | undefined) => (setCookie ?? []).map((c) => c.split(";")[0]!.trim()).join("; ");
const codeOf = (body: unknown) => (body as { code?: string } | null)?.code;

function authCall(host: string, method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
  return http.send(host, method, `/api/auth${path}`, body, { "x-real-ip": ip(), ...KEEP_HOST, ...extra });
}

describe("Better Auth mounted in the API (10S.18)", () => {
  it("serves sign-in, session retrieval and sign-out over HTTP, reading the raw JSON body itself", async () => {
    expect((await authCall("dashboard.localhost", "GET", "/get-session")).body).toBeNull();

    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "teacher");
    const signIn = await authCall("dashboard.localhost", "POST", "/sign-in/email", { email: user.email, password: PASSWORD });
    expect(signIn.status, JSON.stringify(signIn.body)).toBe(200);
    const cookie = cookieOf(signIn.setCookie);
    expect(cookie).toContain("better-auth.session_token=");

    const session = await authCall("dashboard.localhost", "GET", "/get-session", undefined, { cookie });
    expect(session.body).toMatchObject({ user: { id: user.id }, session: { tenantId: t.id } });

    // Nest routes still parse JSON and the guards still run with this session.
    const me = await http.send("dashboard.localhost", "GET", "/api/me", undefined, { cookie });
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ tenant: { id: t.id } });

    expect((await authCall("dashboard.localhost", "POST", "/sign-out", {}, { cookie })).status).toBe(200);
    expect((await http.send("dashboard.localhost", "GET", "/api/me", undefined, { cookie })).status).toBe(401);
  });

  it("signs each role in only on its own site", async () => {
    const t = await fx.tenant();
    const teacher = await fx.member(t.id, "teacher");
    const assistant = await fx.member(t.id, "assistant");
    const student = await fx.member(t.id, "student");
    const admin = await fx.user();
    await systemPrisma.user.update({ where: { id: admin.id }, data: { isSuperAdmin: true } });
    const site = `${t.slug}.localhost`;
    const staffIn = (host: string, email: string) => authCall(host, "POST", "/sign-in/email", { email, password: PASSWORD });

    for (const { user } of [teacher, assistant]) {
      const res = await staffIn("dashboard.localhost", user.email);
      expect(res.status).toBe(200);
      expect((await systemPrisma.session.findFirstOrThrow({ where: { userId: user.id } })).tenantId).toBe(t.id);
      expect(codeOf((await staffIn(site, user.email)).body)).toBe(AccessReasonCode.USE_DASHBOARD);
    }
    expect((await staffIn("admin.localhost", admin.email)).status).toBe(200);
    expect(codeOf((await staffIn(site, admin.email)).body)).toBe(AccessReasonCode.ADMIN_DASHBOARD_ONLY);
    expect(codeOf((await staffIn("dashboard.localhost", admin.email)).body)).toBe(AccessReasonCode.DASHBOARD_STAFF_ONLY);

    const studentIn = (host: string) =>
      authCall(host, "POST", "/sign-in/student", { email: student.user.email, password: PASSWORD });
    expect(codeOf((await studentIn("dashboard.localhost")).body)).toBe(AccessReasonCode.DASHBOARD_STAFF_ONLY);
    const ok = await studentIn(site);
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect((ok.setCookie ?? []).some((c) => c.startsWith("__Secure-lms_device="))).toBe(true);

    // Device protection through the mount: a second browser hits the limit.
    expect(codeOf((await studentIn(site)).body)).toBe(AccessReasonCode.DEVICE_LIMIT);
  });

  it("serves password reset and email verification, with links on the person's own site", async () => {
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "student");
    // A self-registered account waiting for its link (10R.3): the case where a resend needs no session.
    await systemPrisma.user.update({ where: { id: user.id }, data: { emailVerified: false, status: "pending" } });

    expect((await authCall(`${t.slug}.localhost`, "POST", "/send-verification-email", { email: user.email })).status).toBe(200);
    const verify = new URL(getLastSentEmail(user.email)!.url!);
    expect(verify.hostname).toBe(`${t.slug}.localhost`);
    const opened = await http.send(verify.hostname, "GET", `${verify.pathname}${verify.search}`, undefined, KEEP_HOST);
    expect(opened.status).toBeLessThan(400);
    expect(await systemPrisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      emailVerified: true,
      status: "active",
    });

    clearTestMailbox();
    const asked = await authCall(`${t.slug}.localhost`, "POST", "/request-password-reset", {
      email: user.email,
      redirectTo: "/reset-password",
    });
    expect(asked.status).toBe(200);
    const link = new URL(getLastSentEmail(user.email)!.url!);
    expect(link.hostname).toBe(`${t.slug}.localhost`);
    const token = link.pathname.split("/").pop()!;
    const reset = await authCall(`${t.slug}.localhost`, "POST", "/reset-password", {
      token,
      newPassword: "BrandNewPassword456!",
    });
    expect(reset.status).toBe(200);
  });

  it("keeps Better Auth's rate limit on sign-in (per client address)", async () => {
    const address = ip();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await authCall(
        "dashboard.localhost",
        "POST",
        "/sign-in/email",
        { email: `nobody-${randomUUID().slice(0, 6)}@example.com`, password: "WrongPassword123!" },
        { "x-real-ip": address },
      );
      statuses.push(res.status);
    }
    expect(statuses.at(-1)).toBe(429);
  });

  it("restores JSON and form parsing for every other API route", async () => {
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "student");
    // A form body reaches the Nest route parsed: the service answers about the account
    // (no device to change), not 400 for an empty body.
    const form = await http.send(`${t.slug}.localhost`, "POST", "/api/device-requests", undefined, {
      "content-type": "application/x-www-form-urlencoded",
    });
    expect(form.status).toBe(400);
    const parsed = await new Promise<number>((resolve, reject) => {
      // Raw form request: http.send always sends JSON.
      import("node:http").then(({ request }) => {
        const body = `email=${encodeURIComponent(user.email)}&password=${encodeURIComponent(PASSWORD)}`;
        const address = http.app.getHttpServer().address() as { port: number };
        const req = request(
          {
            port: address.port,
            path: "/api/device-requests",
            method: "POST",
            headers: {
              host: `${t.slug}.localhost`,
              "content-type": "application/x-www-form-urlencoded",
              "content-length": Buffer.byteLength(body),
            },
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res.statusCode ?? 0));
          },
        );
        req.on("error", reject);
        req.end(body);
      }, reject);
    });
    expect(parsed).not.toBe(400);

    const json = await http.send(`${t.slug}.localhost`, "POST", "/api/device-requests", {
      email: user.email,
      password: PASSWORD,
    });
    expect(json.status).not.toBe(400);
  });
});
