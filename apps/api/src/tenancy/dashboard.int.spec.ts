// 10S.8 (FR-T07, ADR-015): the central staff dashboard. The tenant comes from the staff session the
// server stamped at sign-in (one email, one academy), never from the host or the client.
import { auth, getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode } from "@itqan/shared";
import type { APIError } from "better-auth/api";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "DashboardPassword123!";
const fx = studentFixtures(PASSWORD);
const DASHBOARD = "dashboard.localhost";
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
const cookiesOf = (headers: Headers) =>
  headers
    .getSetCookie()
    .map((c) => c.split(";")[0]!.trim())
    .join("; ");
const onDashboard = (cookie: string, method: string, path: string, body?: unknown, headers = {}) =>
  http.send(DASHBOARD, method, `/api${path}`, body, { cookie, ...headers });

/** Signs in through the stock staff sign-in as if on the dashboard host. */
async function dashboardSignIn(email: string) {
  try {
    const res = await auth.api.signInEmail({
      body: { email, password: PASSWORD },
      headers: new Headers({ host: DASHBOARD }),
      returnHeaders: true,
    });
    return { status: 200, code: undefined as string | undefined, cookie: cookiesOf(res.headers) };
  } catch (e) {
    const err = e as APIError;
    return { status: err.statusCode, code: (err.body as { code?: string })?.code, cookie: "" };
  }
}

/** An academy with one course and a teacher signed in on the dashboard. */
async function academy(title: string) {
  const t = await fx.tenant();
  const { user, membership } = await fx.member(t.id, "teacher");
  const course = await systemPrisma.course.create({ data: { tenantId: t.id, title } });
  const login = await dashboardSignIn(user.email);
  expect(login.status).toBe(200);
  return { t, user, membership, course, cookie: login.cookie };
}

const courseTitles = async (cookie: string, headers = {}) => {
  const res = await onDashboard(cookie, "GET", "/courses", undefined, headers);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { items: { title: string }[] }).items.map((c) => c.title);
};

describe("central dashboard (10S.8)", () => {
  it("two teachers of two academies sign in at the same host and each sees only their own data", async () => {
    const a = await academy("Course of A");
    const b = await academy("Course of B");

    expect(await courseTitles(a.cookie)).toEqual(["Course of A"]);
    expect(await courseTitles(b.cookie)).toEqual(["Course of B"]);

    // The server stamped each session with the teacher's own academy.
    const sessionsA = await systemPrisma.session.findMany({ where: { userId: a.user.id } });
    expect(sessionsA.map((s) => s.tenantId)).toEqual([a.t.id]);

    // B's course by id from A's dashboard: not found.
    expect((await onDashboard(a.cookie, "GET", `/courses/${b.course.id}`)).status).toBe(404);

    // The sign-in audit records the academy found from the membership.
    const audit = await systemPrisma.auditLog.findFirst({
      where: { action: "auth.sign_in.success", targetId: a.user.id },
    });
    expect(audit?.tenantId).toBe(a.t.id);
  });

  it("ignores any tenant the client sends", async () => {
    const a = await academy("Only A");
    const b = await academy("Only B");
    const forged = {
      "x-tenant-id": b.t.id,
      "x-forwarded-host": `${b.t.slug}.localhost`,
    };
    expect(await courseTitles(a.cookie, forged)).toEqual(["Only A"]);
    const query = await onDashboard(a.cookie, "GET", `/courses?tenantId=${b.t.id}`);
    expect((query.body as { items: { title: string }[] }).items.map((c) => c.title)).toEqual(["Only A"]);

    // A session cookie that was changed is not a session at all.
    const tampered = a.cookie.replace(/=([^;]{4})/, "=xxxx");
    expect((await onDashboard(tampered, "GET", "/courses")).status).toBe(401);
  });

  it("GET /me gives the sidebar the academy name and logo", async () => {
    const a = await academy("Me course");
    const me = await onDashboard(a.cookie, "GET", "/me");
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({
      tenant: { id: a.t.id, name: a.t.name, logoUrl: null },
      membership: { role: "teacher" },
    });
  });

  it("refuses students and super admins with DASHBOARD_STAFF_ONLY", async () => {
    const t = await fx.tenant();
    const { user: student } = await fx.member(t.id, "student");
    expect(await dashboardSignIn(student.email)).toMatchObject({
      status: 403,
      code: AccessReasonCode.DASHBOARD_STAFF_ONLY,
    });

    // The student sign-in route is refused on the dashboard host too.
    const studentRoute = await auth.api
      .signInStudent({ body: { email: student.email, password: PASSWORD }, headers: new Headers({ host: DASHBOARD }) })
      .then(() => null, (e: APIError) => (e.body as { code?: string })?.code);
    expect(studentRoute).toBe(AccessReasonCode.DASHBOARD_STAFF_ONLY);

    // A student session from the teacher site does not open the dashboard.
    const fromSite = await fx.studentLogin(t, student.email);
    expect(fromSite.status).toBe(200);
    const res = await onDashboard(fromSite.cookies, "GET", "/courses");
    expect(res.status).toBe(403);
    expect(reasonOf(res.body)).toBe(AccessReasonCode.DASHBOARD_STAFF_ONLY);

    // Option A: super admins use the admin site only.
    const admin = await fx.user();
    await systemPrisma.user.update({ where: { id: admin.id }, data: { isSuperAdmin: true } });
    expect(await dashboardSignIn(admin.email)).toMatchObject({
      status: 403,
      code: AccessReasonCode.DASHBOARD_STAFF_ONLY,
    });
    expect(await systemPrisma.session.count({ where: { userId: { in: [student.id, admin.id] }, tenantId: null } })).toBe(0);
  });

  it("without a session the dashboard has no tenant (401), and no query runs unscoped", async () => {
    expect((await http.send(DASHBOARD, "GET", "/api/courses")).status).toBe(401);
    expect((await http.send(DASHBOARD, "GET", "/api/me")).status).toBe(401);
  });

  it("a suspended membership or a paused role stops the dashboard at once", async () => {
    const a = await academy("Suspend me");
    await systemPrisma.membership.update({ where: { id: a.membership.id }, data: { status: "suspended" } });
    const suspended = await onDashboard(a.cookie, "GET", "/courses");
    expect(suspended.status).toBe(403);
    expect(reasonOf(suspended.body)).toBe(AccessReasonCode.NO_ACCESS);

    const b = await academy("Pause me");
    await systemPrisma.tenant.update({ where: { id: b.t.id }, data: { pausedRoles: ["teacher"] } });
    const paused = await onDashboard(b.cookie, "GET", "/courses");
    expect(paused.status).toBe(403);
    expect(reasonOf(paused.body)).toBe(AccessReasonCode.TENANT_PAUSED);
  });

  it("an assistant signs in too and works on their academy", async () => {
    const t = await fx.tenant();
    await systemPrisma.course.create({ data: { tenantId: t.id, title: "Assistant course" } });
    const { user } = await fx.member(t.id, "assistant");
    const login = await dashboardSignIn(user.email);
    expect(login.status).toBe(200);
    expect(await courseTitles(login.cookie)).toEqual(["Assistant course"]);
  });
});

// 10S.17: small fixes on the dashboard.
describe("dashboard sessions (10S.17)", () => {
  it("an account signed in before getting its first staff role uses the dashboard at once", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    await systemPrisma.course.create({ data: { tenantId: t.id, title: "Stamp course" } });

    // An account with no academy signs in (no host), so its session carries no academy yet.
    const person = await fx.user();
    const signIn = await auth.api.signInEmail({ body: { email: person.email, password: PASSWORD }, returnHeaders: true });
    const cookie = cookiesOf(signIn.headers);
    expect((await onDashboard(cookie, "GET", "/courses")).status).toBe(403);

    // It accepts an assistant invitation with that same session.
    const invited = await http.send(
      "dashboard.localhost",
      "POST",
      "/api/invitations",
      { email: person.email, role: "assistant" },
      { cookie: teacher.cookie },
    );
    expect(invited.status, JSON.stringify(invited.body)).toBe(201);
    const token = getLastSentEmail(person.email)!.token!;
    const accepted = await onDashboard(cookie, "POST", "/invitations/accept", { token });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);

    // Accepting stamped the open session: the dashboard knows the academy without a new sign-in.
    // (A first staff role must change its password first, FR-A09, so only GET /me answers yet.)
    expect((await systemPrisma.session.findMany({ where: { userId: person.id } })).map((s) => s.tenantId)).toEqual([t.id]);
    const me = await onDashboard(cookie, "GET", "/me");
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ tenant: { id: t.id }, membership: { role: "assistant" } });
    const blocked = await onDashboard(cookie, "GET", "/courses");
    expect(reasonOf(blocked.body)).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("reads the session once per dashboard request", async () => {
    const a = await academy("One read");
    const spy = vi.spyOn(auth.api, "getSession");
    try {
      expect(await courseTitles(a.cookie)).toEqual(["One read"]);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
});
