// 10S.16 (ADR-015 §4): the Admin (super admin) does student support from the Admin Dashboard, by
// academy id. Each route runs the academy's own service in that academy's scope and is audited with
// the admin as actor; none of them reaches another academy's records.
import { randomUUID } from "node:crypto";
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const fx = studentFixtures("AdminSupportPassword123!");
let http: Awaited<ReturnType<typeof createHttpTestApp>>;
let admin: Awaited<ReturnType<typeof fx.staffLogin>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
  admin = await fx.staffLogin(await fx.tenant(), "teacher", { superAdmin: true });
});

afterAll(async () => {
  await http?.close();
  await systemPrisma.auditLog.deleteMany({ where: { actorUserId: admin?.user.id } });
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const send = (method: string, path: string, body?: unknown) =>
  http.send("admin.localhost", method, `/api/admin${path}`, body, { cookie: admin.cookie });
const auditBy = (tenantId: string, action: string) =>
  systemPrisma.auditLog.findFirst({ where: { tenantId, action, actorUserId: admin.user.id } });

/** An academy with a student, a device, an open device request and an enrollment. */
async function academy() {
  const t = await fx.tenant();
  const teacher = await fx.member(t.id, "teacher");
  const { user, membership } = await fx.member(t.id, "student", { maxDevices: 1 });
  const { device } = await fx.device(user.id);
  const pending = await fx.device(user.id, "pending");
  const request = await systemPrisma.supportRequest.create({
    data: {
      tenantId: t.id,
      membershipId: membership.id,
      type: "device_change",
      status: "open",
      pendingDeviceId: pending.device.id,
    },
  });
  const course = await systemPrisma.course.create({ data: { tenantId: t.id, title: `Course ${randomUUID().slice(0, 6)}` } });
  const enrollment = await systemPrisma.enrollment.create({
    data: { tenantId: t.id, membershipId: membership.id, courseId: course.id, source: "manual", grantedBy: teacher.user.id },
  });
  return { t, user, membership, device, request, enrollment };
}

describe("Admin Dashboard student support (10S.16)", () => {
  it("each action works on the admin host, by academy id, with the admin as the audited actor", async () => {
    const a = await academy();
    const base = `/tenants/${a.t.id}`;

    const detail = await send("GET", `${base}/students/${a.membership.id}`);
    expect(detail.status, JSON.stringify(detail.body)).toBe(200);
    expect(JSON.stringify(detail.body)).toContain(a.device.id);

    const limit = await send("PATCH", `${base}/students/${a.membership.id}`, { maxDevices: 3 });
    expect(limit.status).toBe(200);
    expect(limit.body).toMatchObject({ maxDevices: 3 });

    const list = await send("GET", `${base}/support-requests?status=open`);
    expect(list.status).toBe(200);
    expect((list.body as { items: { id: string }[] }).items.map((r) => r.id)).toContain(a.request.id);

    expect((await send("POST", `${base}/support-requests/${a.request.id}/approve`)).status).toBe(200);
    expect((await send("POST", `${base}/devices/${a.device.id}/revoke`)).status).toBe(200);
    expect((await send("POST", `${base}/students/${a.membership.id}/force-signout`)).status).toBe(200);
    const ended = await send("DELETE", `${base}/enrollments/${a.enrollment.id}`);
    expect(ended.status).toBe(200);
    expect(ended.body).toMatchObject({ status: "terminated" });

    const logs = await send("GET", `${base}/audit-logs?actorUserId=${admin.user.id}`);
    expect(logs.status, JSON.stringify(logs.body)).toBe(200);
    const actions = (logs.body as { items: { action: string; actor: { id: string } | null }[] }).items;
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.every((e) => e.actor?.id === admin.user.id)).toBe(true);

    // The academy's own rules ran, and the audit names the admin inside that academy.
    expect((await systemPrisma.enrollment.findUniqueOrThrow({ where: { id: a.enrollment.id } })).status).toBe("terminated");
    expect((await systemPrisma.device.findUniqueOrThrow({ where: { id: a.device.id } })).status).toBe("revoked");
    expect(await auditBy(a.t.id, "enrollment.terminate")).not.toBeNull();
  });

  it("never reaches another academy's student, device, request or enrollment", async () => {
    const [a, b] = [await academy(), await academy()];
    const viaA = `/tenants/${a.t.id}`;
    for (const [method, path] of [
      ["GET", `${viaA}/students/${b.membership.id}`],
      ["PATCH", `${viaA}/students/${b.membership.id}`],
      ["POST", `${viaA}/students/${b.membership.id}/force-signout`],
      ["POST", `${viaA}/devices/${b.device.id}/revoke`],
      ["POST", `${viaA}/support-requests/${b.request.id}/approve`],
      ["POST", `${viaA}/support-requests/${b.request.id}/reject`],
      ["DELETE", `${viaA}/enrollments/${b.enrollment.id}`],
    ] as const) {
      const res = await send(method, path, method === "PATCH" ? { maxDevices: 2 } : undefined);
      expect(res.status, `${method} ${path}`).toBe(404);
    }
    // B is untouched.
    expect((await systemPrisma.enrollment.findUniqueOrThrow({ where: { id: b.enrollment.id } })).status).toBe("active");
    expect((await systemPrisma.device.findUniqueOrThrow({ where: { id: b.device.id } })).status).toBe("active");
    expect((await systemPrisma.supportRequest.findUniqueOrThrow({ where: { id: b.request.id } })).status).toBe("open");
    const list = await send("GET", `${viaA}/support-requests`);
    expect((list.body as { items: { id: string }[] }).items.map((r) => r.id)).not.toContain(b.request.id);
  });

  it("an unknown academy is 404, and only the admin may call these routes", async () => {
    expect((await send("GET", `/tenants/${randomUUID()}/support-requests`)).status).toBe(404);
    const a = await academy();
    const teacher = await fx.staffLogin(a.t, "teacher");
    const res = await http.send("admin.localhost", "GET", `/api/admin/tenants/${a.t.id}/support-requests`, undefined, {
      cookie: teacher.cookie,
    });
    expect(res.status).toBe(403);
  });
});
