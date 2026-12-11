import { randomUUID } from "node:crypto";
import { auth, getLastSentEmail } from "@itqan/auth";
import { runWithContext, systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { FcmService } from "./fcm.service.js";
import { NotificationsService } from "./notifications.service.js";

let http: Awaited<ReturnType<typeof createHttpTestApp>>;
let fcmService: FcmService;
let notificationsService: NotificationsService;

let tenantIdA: string;
let tenantSlugA: string;
let tenantHostA: string;

let tenantIdB: string;
let tenantSlugB: string;
let tenantHostB: string;

const createdUserIds: string[] = [];

function toCookieHeader(headers: Headers): string {
  const setCookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie") || ""];

  return setCookies
    .map((header) => header.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

async function createStudentSession(opts: {
  name: string;
  tenantId: string;
  tenantHost: string;
}): Promise<{ userId: string; membershipId: string; deviceId: string; cookie: string }> {
  const email = `push-student-${randomUUID().slice(0, 8)}@example.com`;
  const password = "StrongPassword123!";
  const signUp = await auth.api.signUpEmail({
    body: { email, password, name: opts.name },
  });
  createdUserIds.push(signUp.user.id);

  const verificationEmail = getLastSentEmail(email);
  if (verificationEmail) {
    const token = new URL(verificationEmail.url).searchParams.get("token");
    if (token) await auth.api.verifyEmail({ query: { token } });
  }

  const membership = await systemPrisma.membership.create({
    data: { tenantId: opts.tenantId, userId: signUp.user.id, role: "student" },
  });

  const signIn = await auth.api.signInStudent({
    body: { email, password },
    headers: new Headers({ host: opts.tenantHost }),
    returnHeaders: true,
  });

  const device = await systemPrisma.device.findFirstOrThrow({
    where: { userId: signUp.user.id, status: "active" },
    select: { id: true },
  });

  return {
    userId: signUp.user.id,
    membershipId: membership.id,
    deviceId: device.id,
    cookie: toCookieHeader(signIn.headers),
  };
}

async function createTeacherSession(opts: {
  name: string;
  tenantId: string;
}): Promise<{ userId: string; cookie: string }> {
  const email = `push-teacher-${randomUUID().slice(0, 8)}@example.com`;
  const password = "StrongTeacherPassword123!";
  const signUp = await auth.api.signUpEmail({
    body: { email, password, name: opts.name },
  });
  createdUserIds.push(signUp.user.id);

  const verificationEmail = getLastSentEmail(email);
  if (verificationEmail) {
    const token = new URL(verificationEmail.url).searchParams.get("token");
    if (token) await auth.api.verifyEmail({ query: { token } });
  }

  await systemPrisma.membership.create({
    data: { tenantId: opts.tenantId, userId: signUp.user.id, role: "teacher" },
  });

  const signIn = await auth.api.signInEmail({
    body: { email, password },
    headers: new Headers({ host: "dashboard.localhost" }),
    returnHeaders: true,
  });

  return {
    userId: signUp.user.id,
    cookie: toCookieHeader(signIn.headers),
  };
}

describe("Push Tokens & FCM Web Push (integration)", () => {
  beforeAll(async () => {
    http = await createHttpTestApp(AppModule);
    fcmService = http.app.get(FcmService);
    notificationsService = http.app.get(NotificationsService);

    tenantSlugA = `push-t-a-${randomUUID().slice(0, 8)}`;
    tenantHostA = `${tenantSlugA}.localhost`;
    const tA = await systemPrisma.tenant.create({
      data: { name: `Push Tenant A`, slug: tenantSlugA },
    });
    tenantIdA = tA.id;

    tenantSlugB = `push-t-b-${randomUUID().slice(0, 8)}`;
    tenantHostB = `${tenantSlugB}.localhost`;
    const tB = await systemPrisma.tenant.create({
      data: { name: `Push Tenant B`, slug: tenantSlugB },
    });
    tenantIdB = tB.id;
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await http.close();
    await systemPrisma.tenant.deleteMany({
      where: { id: { in: [tenantIdA, tenantIdB] } },
    });
    if (createdUserIds.length > 0) {
      await systemPrisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  it("registers a student token bound to their device, dispatches FCM on important notifications, and prunes invalid tokens", async () => {
    const student = await createStudentSession({
      name: "Student Push",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    const token1 = `fcm-student-token-${randomUUID()}`;
    const reg = await http.send(
      tenantHostA,
      "POST",
      "/api/push-tokens",
      { token: token1 },
      { cookie: student.cookie, "user-agent": "Mozilla/5.0 TestBrowser" },
    );
    expect(reg.status).toBe(201);
    expect((reg.body as { deviceId: string | null }).deviceId).toBe(student.deviceId);

    const sendSpy = vi.spyOn(fcmService, "sendToTokens").mockResolvedValue({
      sent: 1,
      invalidTokens: [],
    });

    await runWithContext({ kind: "tenant", tenantId: tenantIdA, tenantSlug: tenantSlugA }, async () => {
      await notificationsService.notify([
        {
          userId: student.userId,
          type: "grade_released",
          title: "Algebra Quiz",
          body: "Your grade is available.",
          data: { quizId: "quiz-123" },
        },
      ]);
    });

    // Wait for fire-and-forget post-commit promise to settle.
    await vi.waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(1));
    expect(sendSpy).toHaveBeenCalledWith(
      [token1],
      expect.objectContaining({
        type: "grade_released",
        title: "Algebra Quiz",
        url: "/learn/exams/quiz-123",
      }),
    );

    // Non-FR-N03 announcement does NOT trigger FCM push.
    sendSpy.mockClear();
    await runWithContext({ kind: "tenant", tenantId: tenantIdA, tenantSlug: tenantSlugA }, async () => {
      await notificationsService.notify([
        {
          userId: student.userId,
          type: "announcement",
          title: "General news",
          body: "Hello",
        },
      ]);
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(sendSpy).not.toHaveBeenCalled();

    // Permanently invalid tokens returned by FCM are automatically deleted from Postgres.
    sendSpy.mockResolvedValueOnce({ sent: 0, invalidTokens: [token1] });
    await runWithContext({ kind: "tenant", tenantId: tenantIdA, tenantSlug: tenantSlugA }, async () => {
      await notificationsService.notify([
        {
          userId: student.userId,
          type: "course_access",
          title: "Calculus",
          body: "Unlocked",
          data: { courseId: "course-9" },
        },
      ]);
    });

    await vi.waitFor(async () => {
      const remaining = await systemPrisma.pushToken.count({ where: { token: token1 } });
      expect(remaining).toBe(0);
    });
  });

  it("deletes push tokens immediately when a student device is revoked and stops further pushes", async () => {
    const teacher = await createTeacherSession({ name: "Teacher Revoke", tenantId: tenantIdA });
    const student = await createStudentSession({
      name: "Student Revoke",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    const token = `fcm-revoked-device-${randomUUID()}`;
    const regRes = await http.send(
      tenantHostA,
      "POST",
      "/api/push-tokens",
      { token },
      { cookie: student.cookie },
    );
    expect(regRes.status).toBe(201);

    expect(await systemPrisma.pushToken.count({ where: { deviceId: student.deviceId } })).toBe(1);

    // Staff revokes the device from the dashboard host.
    const revRes = await http.send(
      "dashboard.localhost",
      "POST",
      `/api/devices/${student.deviceId}/revoke`,
      undefined,
      { cookie: teacher.cookie },
    );
    expect(revRes.status).toBe(200);

    // Push token is gone right away.
    expect(await systemPrisma.pushToken.count({ where: { deviceId: student.deviceId } })).toBe(0);

    const sendSpy = vi.spyOn(fcmService, "sendToTokens").mockResolvedValue({
      sent: 0,
      invalidTokens: [],
    });

    await runWithContext({ kind: "tenant", tenantId: tenantIdA, tenantSlug: tenantSlugA }, async () => {
      await notificationsService.notify([
        {
          userId: student.userId,
          type: "grade_released",
          title: "Should Not Push",
          body: "Device revoked",
        },
      ]);
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it("does not dispatch push when a transaction rolls back", async () => {
    const student = await createStudentSession({
      name: "Student Rollback",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });
    const token = `fcm-rollback-token-${randomUUID()}`;
    const regRes = await http.send(
      tenantHostA,
      "POST",
      "/api/push-tokens",
      { token },
      { cookie: student.cookie },
    );
    expect(regRes.status).toBe(201);

    const sendSpy = vi.spyOn(fcmService, "sendToTokens").mockResolvedValue({
      sent: 1,
      invalidTokens: [],
    });

    await expect(
      runWithContext({ kind: "tenant", tenantId: tenantIdA, tenantSlug: tenantSlugA }, async () => {
        await notificationsService.withTransaction(async (tx, postCommit) => {
          await notificationsService.create(
            {
              userId: student.userId,
              type: "grade_released",
              title: "Rolled Back",
              body: "Never committed",
            },
            tx,
            postCommit,
          );
          throw new Error("Simulated rollback");
        });
      }),
    ).rejects.toThrow("Simulated rollback");

    await new Promise((r) => setTimeout(r, 40));
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it("supports staff registration on dashboard host and enforces tenant & user isolation on DELETE", async () => {
    const teacherA = await createTeacherSession({ name: "Teacher A Push", tenantId: tenantIdA });
    const studentB = await createStudentSession({
      name: "Student B Push",
      tenantId: tenantIdB,
      tenantHost: tenantHostB,
    });

    const staffToken = `fcm-staff-token-${randomUUID()}`;
    const res = await http.send(
      "dashboard.localhost",
      "POST",
      "/api/push-tokens",
      { token: staffToken },
      { cookie: teacherA.cookie },
    );
    expect(res.status).toBe(201);
    expect((res.body as { deviceId: string | null }).deviceId).toBeNull();

    // Student in tenant B cannot delete teacher A's token.
    const crossDel = await http.send(
      tenantHostB,
      "POST",
      "/api/push-tokens/remove",
      { token: staffToken },
      { cookie: studentB.cookie },
    );
    expect(crossDel.status).toBe(200);
    expect(crossDel.body).toEqual({ deleted: false });
    expect(await systemPrisma.pushToken.count({ where: { token: staffToken } })).toBe(1);

    // Owner deletes their own token.
    const ownDel = await http.send(
      "dashboard.localhost",
      "POST",
      "/api/push-tokens/remove",
      { token: staffToken },
      { cookie: teacherA.cookie },
    );
    expect(ownDel.status).toBe(200);
    expect(ownDel.body).toEqual({ deleted: true });
    expect(await systemPrisma.pushToken.count({ where: { token: staffToken } })).toBe(0);
  });

  it("validates payloads and serves GET /api/push-tokens/config", async () => {
    const student = await createStudentSession({
      name: "Student Config",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    const cfg = await http.send(tenantHostA, "GET", "/api/push-tokens/config", undefined, {
      cookie: student.cookie,
    });
    expect(cfg.status).toBe(200);
    expect(typeof (cfg.body as { enabled: boolean }).enabled).toBe("boolean");

    const bad = await http.send(
      tenantHostA,
      "POST",
      "/api/push-tokens",
      { token: "too-short" },
      { cookie: student.cookie },
    );
    expect(bad.status).toBe(400);

    const unauth = await http.send(tenantHostA, "POST", "/api/push-tokens", {
      token: "a".repeat(30),
    });
    expect(unauth.status).toBe(401);
  });
});
