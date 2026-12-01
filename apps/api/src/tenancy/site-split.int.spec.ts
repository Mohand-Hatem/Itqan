// 10S.9 (FR-T08, ADR-015): every route answers only on its own kind of site. Staff act on the
// central dashboard, students on their academy's site, platform routes on the admin host. Super
// admins keep access to academy sites (owner, option A). Calls use KEEP_HOST, so the test helper
// never moves a staff call to the dashboard here.
import { randomUUID } from "node:crypto";
import { auth, getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode } from "@itqan/shared";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { APIError } from "better-auth/api";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { guardMetadata, handlerKey, nestOperations } from "../openapi/document.js";
import { createHttpTestApp, KEEP_HOST } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "SiteSplitPassword123!";
const fx = studentFixtures(PASSWORD);
const WITH_BODY = new Set(["post", "put", "patch"]);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const reasonOf = (body: unknown) => (body as { reason?: string } | null)?.reason;

describe("routes split by site (10S.9)", () => {
  it("staff on their academy's site, students on the dashboard and platform routes off the admin host are refused on every route", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });
    const { user: student } = await fx.member(t.id, "student");
    const studentLogin = await fx.studentLogin(t, student.email);
    expect(studentLogin.status).toBe(200);

    const guards = guardMetadata(http.app);
    const routes = nestOperations(SwaggerModule.createDocument(http.app, new DocumentBuilder().build()));
    const failures: string[] = [];
    let checked = 0;
    for (const [id, path, method] of routes) {
      const g = guards.get(handlerKey(id))!;
      if (g.isPublic) continue;
      const url = path.replace(/\{[^}]+\}/g, () => randomUUID());
      const body = WITH_BODY.has(method) ? {} : undefined;
      const send = (host: string, cookie: string) =>
        http.send(host, method.toUpperCase(), url, body, { cookie, ...KEEP_HOST });
      checked++;

      if (g.superAdminOnly || path.startsWith("/api/admin/")) {
        for (const host of [`${t.slug}.localhost`, "dashboard.localhost"]) {
          const res = await send(host, admin.cookie);
          if (res.status !== 403) failures.push(`${id}: super admin on ${host} gave ${res.status}`);
        }
        continue;
      }

      const staffOnSite = await send(`${t.slug}.localhost`, teacher.cookie);
      if (staffOnSite.status !== 403 || reasonOf(staffOnSite.body) !== AccessReasonCode.USE_DASHBOARD) {
        failures.push(`${id}: teacher on the academy site gave ${staffOnSite.status} ${reasonOf(staffOnSite.body) ?? ""}`);
      }
      // 10S.16: admins are refused on every academy-site route.
      const adminOnSite = await send(`${t.slug}.localhost`, admin.cookie);
      if (adminOnSite.status !== 403 || reasonOf(adminOnSite.body) !== AccessReasonCode.ADMIN_DASHBOARD_ONLY) {
        failures.push(`${id}: admin on the academy site gave ${adminOnSite.status} ${reasonOf(adminOnSite.body) ?? ""}`);
      }
      const studentOnDashboard = await send("dashboard.localhost", studentLogin.cookies);
      if (
        studentOnDashboard.status !== 403 ||
        reasonOf(studentOnDashboard.body) !== AccessReasonCode.DASHBOARD_STAFF_ONLY
      ) {
        failures.push(`${id}: student on the dashboard gave ${studentOnDashboard.status} ${reasonOf(studentOnDashboard.body) ?? ""}`);
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(failures).toEqual([]);
  }, 180_000);

  // 10S.16 (ADR-015 §4): option A is retired; admins work only from the Admin Dashboard.
  it("admins are refused on academy sites, at sign-in and on routes", async () => {
    const t = await fx.tenant();
    const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });
    const res = await http.send(`${t.slug}.localhost`, "GET", "/api/courses", undefined, {
      cookie: admin.cookie,
      ...KEEP_HOST,
    });
    expect(res.status).toBe(403);
    expect(reasonOf(res.body)).toBe(AccessReasonCode.ADMIN_DASHBOARD_ONLY);
    const code = await auth.api
      .signInEmail({ body: { email: admin.user.email, password: PASSWORD }, headers: new Headers({ host: `${t.slug}.localhost` }) })
      .then(() => "signed in", (e: APIError) => (e.body as { code?: string })?.code);
    expect(code).toBe(AccessReasonCode.ADMIN_DASHBOARD_ONLY);
  });

  it("teachers and assistants cannot sign in on an academy site", async () => {
    const t = await fx.tenant();
    for (const role of ["teacher", "assistant"] as const) {
      const { user } = await fx.member(t.id, role);
      const code = await auth.api
        .signInEmail({ body: { email: user.email, password: PASSWORD }, headers: new Headers({ host: `${t.slug}.localhost` }) })
        .then(() => "signed in", (e: APIError) => (e.body as { code?: string })?.code);
      expect(code).toBe(AccessReasonCode.USE_DASHBOARD);
    }
    expect(
      await systemPrisma.session.count({ where: { user: { memberships: { some: { tenantId: t.id } } } } }),
    ).toBe(0);
  });

  it("staff invitations link to the dashboard, student invitations to the academy's site", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const course = await systemPrisma.course.create({ data: { tenantId: t.id, title: "Invite course" } });
    const invite = async (role: "assistant" | "student") => {
      const email = `inv-${randomUUID().slice(0, 8)}@example.com`;
      const courseIds = role === "student" ? [course.id] : [];
      const res = await http.send(
        "dashboard.localhost",
        "POST",
        "/api/invitations",
        { email, role, courseIds },
        { cookie: teacher.cookie },
      );
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return new URL(getLastSentEmail(email)!.url!).host;
    };
    expect(await invite("assistant")).toBe("dashboard.localhost");
    expect(await invite("student")).toBe(`${t.slug}.localhost`);
  });
});
