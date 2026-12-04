import { randomUUID } from "node:crypto";
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "StudentDirPassword123!";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

type Tenant = { id: string; slug: string };
const host = (t: Tenant) => `${t.slug}.localhost`;
const as = (t: Tenant, cookie: string, method: string, path: string, body?: unknown) =>
  http.send(host(t), method, `/api${path}`, body, { cookie });
const anon = (t: Tenant, method: string, path: string, body?: unknown) =>
  http.send(host(t), method, `/api${path}`, body);

const reasonOf = (body: unknown) => (body as { reason?: string }).reason;

async function createAndLoginStudent(t: Tenant, name = "Test Student", phone = "+201000000000") {
  const { user, membership } = await fx.member(t.id, "student");
  // Update details
  await systemPrisma.user.update({
    where: { id: user.id },
    data: { name },
  });
  await systemPrisma.membership.update({
    where: { id: membership.id },
    data: { phone },
  });
  const login = await fx.studentLogin(t, user.email);
  return { user, membership, cookie: login.cookies };
}

describe("Students API (Integration — Step 6.8a)", () => {
  describe("GET /api/students (Directory Search & Filtering)", () => {
    it("allows teacher and assistant to list students on tenant", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");
      const student1 = await createAndLoginStudent(t, "Ziad Mostafa", "+201111111111");

      const resTeacher = await as(t, teacher.cookie, "GET", "/students");
      expect(resTeacher.status).toBe(200);
      const bodyTeacher = resTeacher.body as {
        items: Array<{ membershipId: string; name: string }>;
      };
      expect(bodyTeacher.items.some((s) => s.membershipId === student1.membership.id)).toBe(true);

      const resAssistant = await as(t, assistant.cookie, "GET", "/students");
      expect(resAssistant.status).toBe(200);
    });

    it("filters students by search query q across name, email, and phone", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      const uniquePrefix = randomUUID().slice(0, 6);
      const student1 = await createAndLoginStudent(
        t,
        `UniqueName_${uniquePrefix}`,
        "+201200000001",
      );
      const student2 = await createAndLoginStudent(t, "Normal Name", "+201200000002");

      // Search by unique name
      const resName = await as(t, teacher.cookie, "GET", `/students?q=${uniquePrefix}`);
      expect(resName.status).toBe(200);
      const bodyName = resName.body as { items: Array<{ membershipId: string }> };
      expect(bodyName.items).toHaveLength(1);
      expect(bodyName.items[0]?.membershipId).toBe(student1.membership.id);

      // Search by unique phone
      const resPhone = await as(t, teacher.cookie, "GET", `/students?q=00000002`);
      expect(resPhone.status).toBe(200);
      const bodyPhone = resPhone.body as { items: Array<{ membershipId: string }> };
      expect(bodyPhone.items).toHaveLength(1);
      expect(bodyPhone.items[0]?.membershipId).toBe(student2.membership.id);
    });

    it("filters students by membership status: active vs suspended", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      const activeStudent = await createAndLoginStudent(t, "Active Student");
      const suspendedStudent = await createAndLoginStudent(t, "Suspended Student");

      // Suspend second student's membership
      await systemPrisma.membership.update({
        where: { id: suspendedStudent.membership.id },
        data: { status: "suspended" },
      });

      // Filter active
      const resActive = await as(t, teacher.cookie, "GET", "/students?status=active");
      expect(resActive.status).toBe(200);
      const bodyActive = resActive.body as { items: Array<{ membershipId: string }> };
      expect(bodyActive.items.some((s) => s.membershipId === activeStudent.membership.id)).toBe(
        true,
      );
      expect(bodyActive.items.some((s) => s.membershipId === suspendedStudent.membership.id)).toBe(
        false,
      );

      // Filter suspended
      const resSuspended = await as(t, teacher.cookie, "GET", "/students?status=suspended");
      expect(resSuspended.status).toBe(200);
      const bodySuspended = resSuspended.body as { items: Array<{ membershipId: string }> };
      expect(bodySuspended.items.some((s) => s.membershipId === activeStudent.membership.id)).toBe(
        false,
      );
      expect(
        bodySuspended.items.some((s) => s.membershipId === suspendedStudent.membership.id),
      ).toBe(true);
    });

    it("filters students by courseId", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      const courseA = await systemPrisma.course.create({
        data: { tenantId: t.id, title: "Course Alpha" },
      });
      const courseB = await systemPrisma.course.create({
        data: { tenantId: t.id, title: "Course Beta" },
      });

      const studentA = await createAndLoginStudent(t, "Alpha Student");
      const studentB = await createAndLoginStudent(t, "Beta Student");

      // Enroll studentA in courseA
      await systemPrisma.enrollment.create({
        data: {
          tenantId: t.id,
          membershipId: studentA.membership.id,
          courseId: courseA.id,
          status: "active",
          source: "manual",
          grantedBy: teacher.user.id,
        },
      });

      // Enroll studentB in courseB
      await systemPrisma.enrollment.create({
        data: {
          tenantId: t.id,
          membershipId: studentB.membership.id,
          courseId: courseB.id,
          status: "active",
          source: "manual",
          grantedBy: teacher.user.id,
        },
      });

      // Query courseA students
      const resCourseA = await as(t, teacher.cookie, "GET", `/students?courseId=${courseA.id}`);
      expect(resCourseA.status).toBe(200);
      const bodyA = resCourseA.body as {
        items: Array<{ membershipId: string; enrolledCoursesCount: number }>;
      };
      expect(bodyA.items.some((s) => s.membershipId === studentA.membership.id)).toBe(true);
      expect(bodyA.items.some((s) => s.membershipId === studentB.membership.id)).toBe(false);
      expect(bodyA.items[0]?.enrolledCoursesCount).toBe(1);

      // An ended enrollment is not counted (step 6.8b).
      await systemPrisma.enrollment.create({
        data: {
          tenantId: t.id,
          membershipId: studentA.membership.id,
          courseId: courseB.id,
          status: "terminated",
          source: "manual",
          grantedBy: teacher.user.id,
        },
      });
      const again = await as(t, teacher.cookie, "GET", `/students?courseId=${courseA.id}`);
      expect((again.body as typeof bodyA).items[0]?.enrolledCoursesCount).toBe(1);
    });

    it("supports cursor pagination", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      await createAndLoginStudent(t, "Page 1 Student");
      await createAndLoginStudent(t, "Page 2 Student");
      await createAndLoginStudent(t, "Page 3 Student");

      const page1 = await as(t, teacher.cookie, "GET", "/students?limit=2");
      expect(page1.status).toBe(200);
      const body1 = page1.body as {
        items: Array<{ membershipId: string }>;
        nextCursor: string | null;
      };
      expect(body1.items).toHaveLength(2);
      expect(body1.nextCursor).not.toBeNull();

      const page2 = await as(
        t,
        teacher.cookie,
        "GET",
        `/students?cursor=${body1.nextCursor}&limit=2`,
      );
      expect(page2.status).toBe(200);
      const body2 = page2.body as { items: Array<{ membershipId: string }> };
      expect(body2.items.length).toBeGreaterThanOrEqual(1);
      expect(body2.items.some((i) => i.membershipId === body1.items[0]?.membershipId)).toBe(false);
    });
  });

  describe("GET /api/students: the screen's fields (step 6.8b)", () => {
    type Item = {
      membershipId: string;
      emailVerified: boolean;
      activeDevices: number;
      deviceRequest: boolean;
      lastSeenAt: string | null;
    };
    type ListBody = { items: Item[]; counts: { all: number; attention: number } };

    it("says devices, open device request, last seen and email confirmed; filters and counts who needs attention", async () => {
      const t = await fx.tenant();
      const other = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const calm = await createAndLoginStudent(t, "Calm Student");
      const asking = await createAndLoginStudent(t, "Asking Student");
      const never = await fx.member(t.id, "student");
      await systemPrisma.user.update({ where: { id: never.user.id }, data: { emailVerified: false } });
      const pending = await fx.device(asking.user.id, "pending");
      await systemPrisma.supportRequest.create({
        data: {
          tenantId: t.id,
          membershipId: asking.membership.id,
          type: "device_change",
          pendingDeviceId: pending.device.id,
        },
      });
      // Another academy's open request counts there, not here.
      const elsewhere = await fx.member(other.id, "student");
      await systemPrisma.supportRequest.create({
        data: { tenantId: other.id, membershipId: elsewhere.membership.id, type: "device_change" },
      });

      const res = await as(t, teacher.cookie, "GET", "/students");
      expect(res.status).toBe(200);
      const body = res.body as ListBody;
      expect(body.counts).toEqual({ all: 3, attention: 1 });
      const row = (id: string) => body.items.find((i) => i.membershipId === id)!;
      expect(row(calm.membership.id)).toMatchObject({ activeDevices: 1, deviceRequest: false, emailVerified: true });
      expect(row(calm.membership.id).lastSeenAt).not.toBeNull();
      expect(row(asking.membership.id)).toMatchObject({ activeDevices: 1, deviceRequest: true });
      expect(row(never.membership.id)).toMatchObject({
        activeDevices: 0,
        deviceRequest: false,
        emailVerified: false,
        lastSeenAt: null,
      });

      const attention = await as(t, teacher.cookie, "GET", "/students?status=attention");
      expect(attention.status).toBe(200);
      expect((attention.body as ListBody).items.map((i) => i.membershipId)).toEqual([asking.membership.id]);
    });
  });

  describe("GET /api/students/:membershipId (Detail Aggregate)", () => {
    it("lists each device's browser and last seen, and the open device request (step 6.8b)", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const student = await createAndLoginStudent(t, "Device Student");
      const pending = await fx.device(student.user.id, "pending");
      await systemPrisma.device.update({ where: { id: pending.device.id }, data: { userAgent: "Mozilla/5.0 (iPhone)" } });
      const request = await systemPrisma.supportRequest.create({
        data: {
          tenantId: t.id,
          membershipId: student.membership.id,
          type: "device_change",
          message: "My phone broke",
          pendingDeviceId: pending.device.id,
        },
      });

      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}`);
      expect(res.status).toBe(200);
      const body = res.body as {
        devices: Array<{ id: string; status: string; userAgent: string | null; lastSeenAt: string | null; revokedAt: string | null }>;
        deviceRequest: { id: string; message: string | null; createdAt: string; pendingDevice: { userAgent: string | null } | null } | null;
      };
      const active = body.devices.find((d) => d.status === "active")!;
      expect(active.lastSeenAt).not.toBeNull();
      expect(active).toHaveProperty("userAgent");
      expect(active).toHaveProperty("revokedAt", null);
      expect(body.deviceRequest).toMatchObject({
        id: request.id,
        message: "My phone broke",
        pendingDevice: { userAgent: "Mozilla/5.0 (iPhone)" },
      });
    });

    it("has no device request when none is open", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const student = await createAndLoginStudent(t, "Quiet Student");
      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}`);
      expect((res.body as { deviceRequest: unknown }).deviceRequest).toBeNull();
    });

    it("returns full detail aggregate (profile, courses, devices, sessions, grades; no payments, 10S.4)", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const student = await createAndLoginStudent(t, "Full Detail Student", "+201099999999");

      // Bind a device to student
      const { device } = await fx.device(student.user.id, "active");

      // Open a session on this tenant
      const sess = await fx.session(student.user.id, device.id, t.id);

      // Create a course and enrollment
      const course = await systemPrisma.course.create({
        data: { tenantId: t.id, title: "Quantum Mechanics" },
      });
      await systemPrisma.enrollment.create({
        data: {
          tenantId: t.id,
          membershipId: student.membership.id,
          courseId: course.id,
          status: "active",
          source: "code",
          grantedBy: teacher.user.id,
        },
      });

      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}`);
      expect(res.status).toBe(200);
      const body = res.body as {
        profile: {
          membershipId: string;
          userId: string;
          name: string;
          email: string;
          phone: string;
          status: string;
          maxDevices: number;
        };
        courses: Array<{ title: string; status: string; source: string }>;
        devices: Array<{ status: string }>;
        sessions: Array<{ id: string }>;
        grades: unknown[];
      };

      expect(body.profile.membershipId).toBe(student.membership.id);
      expect(body.profile.name).toBe("Full Detail Student");
      expect(body.profile.phone).toBe("+201099999999");
      expect(body.profile.status).toBe("active");
      expect(body.profile.maxDevices).toBe(1);

      expect(body.courses).toHaveLength(1);
      expect(body.courses[0]?.title).toBe("Quantum Mechanics");
      expect(body.courses[0]?.status).toBe("active");
      expect(body.courses[0]?.source).toBe("code");

      expect(body.devices.length).toBeGreaterThanOrEqual(1);
      expect(body.sessions.some((s) => s.id === sess.id)).toBe(true);
      expect(body.grades).toEqual([]);
      expect(body).not.toHaveProperty("payments");
    });
  });

  describe("Isolation & Security", () => {
    it("returns 404 when querying a student belonging to another tenant (Tenant Isolation)", async () => {
      const tenantA = await fx.tenant();
      const tenantB = await fx.tenant();
      const teacherA = await fx.staffLogin(tenantA, "teacher");
      const studentB = await createAndLoginStudent(tenantB, "Tenant B Student");

      // Teacher A queries Student B on Tenant A's host
      const res = await as(tenantA, teacherA.cookie, "GET", `/students/${studentB.membership.id}`);
      expect(res.status).toBe(404);
      expect(reasonOf(res.body)).toBe("STUDENT_NOT_FOUND");
    });

    it("returns 404 when querying a staff membership on /students/:id", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const { membership: assistantMem } = await fx.member(t.id, "assistant");

      const res = await as(t, teacher.cookie, "GET", `/students/${assistantMem.id}`);
      expect(res.status).toBe(404);
      expect(reasonOf(res.body)).toBe("STUDENT_NOT_FOUND");
    });

    it("rejects student caller attempting to list or view students with 403 ROLE_FORBIDDEN", async () => {
      const t = await fx.tenant();
      const student1 = await createAndLoginStudent(t, "Student One");
      const student2 = await createAndLoginStudent(t, "Student Two");

      // Student tries GET /students
      const listRes = await as(t, student1.cookie, "GET", "/students");
      expect(listRes.status).toBe(403);

      // Student tries GET /students/:id
      const detailRes = await as(t, student1.cookie, "GET", `/students/${student2.membership.id}`);
      expect(detailRes.status).toBe(403);
    });

    it("rejects unauthenticated request with 401", async () => {
      const t = await fx.tenant();
      const listRes = await anon(t, "GET", "/students");
      expect(listRes.status).toBe(401);

      const detailRes = await anon(t, "GET", `/students/${randomUUID()}`);
      expect(detailRes.status).toBe(401);
    });
  });

  describe("Grades, progress, code and history (step 6.8c)", () => {
    async function courseWith(t: Tenant, title = "Physics") {
      return systemPrisma.course.create({ data: { tenantId: t.id, title, status: "published" } });
    }
    const item = (
      t: Tenant,
      courseId: string,
      kind: "chapter" | "file" | "video",
      title: string,
      opts: { parentId?: string; published?: boolean; sortOrder?: number } = {},
    ) =>
      systemPrisma.contentItem.create({
        data: {
          tenantId: t.id,
          courseId,
          kind,
          title,
          parentId: opts.parentId ?? null,
          depth: opts.parentId ? 1 : 0,
          sortOrder: opts.sortOrder ?? 0,
          publishedAt: opts.published === false ? null : new Date(),
        },
      });
    const enroll = (t: Tenant, membershipId: string, courseId: string, grantedBy: string, source: "code" | "manual" = "manual") =>
      systemPrisma.enrollment.create({
        data: { tenantId: t.id, membershipId, courseId, status: "active", source, grantedBy },
      });

    it("gives each course the student's progress on what they can see, and the code they joined with", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const student = await createAndLoginStudent(t, "Progress Student");
      const course = await courseWith(t);
      await enroll(t, student.membership.id, course.id, teacher.user.id, "code");
      const chapter = await item(t, course.id, "chapter", "Chapter 1");
      const v1 = await item(t, course.id, "video", "Lecture 1 video", { parentId: chapter.id });
      const f1 = await item(t, course.id, "file", "Sheet 1", { parentId: chapter.id, sortOrder: 1 });
      await item(t, course.id, "file", "Draft sheet", { published: false });
      const hidden = await item(t, course.id, "chapter", "Hidden chapter", { published: false });
      await item(t, course.id, "video", "Under hidden", { parentId: hidden.id });
      await systemPrisma.lessonProgress.create({
        data: { tenantId: t.id, membershipId: student.membership.id, contentItemId: f1.id, completedAt: new Date() },
      });
      await systemPrisma.lessonProgress.create({
        data: { tenantId: t.id, membershipId: student.membership.id, contentItemId: v1.id, videoPositionSec: 760 },
      });
      const batch = await systemPrisma.accessCodeBatch.create({
        data: { tenantId: t.id, courseId: course.id, name: "September trial", codeCount: 20, createdById: teacher.user.id },
      });
      await systemPrisma.accessCode.create({
        data: {
          tenantId: t.id,
          batchId: batch.id,
          courseId: course.id,
          serialNumber: 17,
          codeHash: randomUUID(),
          codePrefix: "ABCD",
          redeemedAt: new Date(),
          redeemedBy: student.user.id,
        },
      });

      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}`);
      expect(res.status).toBe(200);
      const [c] = (res.body as {
        courses: Array<{
          progress: { done: number; total: number; lastOpenedAt: string | null; next: { title: string; videoPositionSec: number | null } | null };
          code: { batchId: string; batchName: string | null; serialNumber: number } | null;
        }>;
      }).courses;
      expect(c!.progress).toMatchObject({ done: 1, total: 2, next: { title: "Lecture 1 video", videoPositionSec: 760 } });
      expect(c!.progress.lastOpenedAt).not.toBeNull();
      expect(c!.code).toEqual({ batchId: batch.id, batchName: "September trial", serialNumber: 17 });
    });

    it("lists the student's attempts with the grade, whether the student sees it, and the one running now", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const student = await createAndLoginStudent(t, "Quiz Student");
      const course = await courseWith(t, "Physics term 1");
      const { device } = await fx.device(student.user.id, "active");
      const quiz = (title: string, gradeRelease: "on_submit" | "manual") =>
        systemPrisma.quiz.create({
          data: { tenantId: t.id, courseId: course.id, title, durationMin: 30, passMark: 50, gradeRelease, opensAt: new Date(Date.now() - 86_400_000), publishedAt: new Date() },
        });
      const released = await quiz("Ohm's law", "on_submit");
      const held = await quiz("Chapter 2 exam", "manual");
      const live = await quiz("November exam", "on_submit");
      const attempt = (quizId: string, done: boolean, score?: number) =>
        systemPrisma.attempt.create({
          data: {
            tenantId: t.id,
            quizId,
            membershipId: student.membership.id,
            deviceId: device.id,
            attemptNo: 1,
            startedAt: new Date(Date.now() - 9 * 60_000),
            deadlineAt: new Date(Date.now() + 21 * 60_000),
            extraTimeSec: done ? 0 : 60,
            maxScore: 10,
            score: done ? score : null,
            submittedAt: done ? new Date() : null,
            snapshot: {},
          },
        });
      await attempt(released.id, true, 8);
      await attempt(held.id, true, 6);
      const running = await attempt(live.id, false);

      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}`);
      expect(res.status).toBe(200);
      const grades = (res.body as {
        grades: Array<{ attemptId: string; quizTitle: string; courseTitle: string; score: number | null; maxScore: number; released: boolean; live: boolean; deadlineAt: string; deviceId: string }>;
      }).grades;
      expect(grades).toHaveLength(3);
      const byTitle = (title: string) => grades.find((g) => g.quizTitle === title)!;
      expect(byTitle("Ohm's law")).toMatchObject({ score: 8, maxScore: 10, released: true, live: false, courseTitle: "Physics term 1" });
      expect(byTitle("Chapter 2 exam")).toMatchObject({ score: 6, released: false, live: false });
      expect(byTitle("November exam")).toMatchObject({ attemptId: running.id, live: true, score: null, deviceId: device.id });
      // The deadline shown includes the extra time.
      expect(Date.parse(byTitle("November exam").deadlineAt)).toBe(running.deadlineAt.getTime() + 60_000);
    });

    it("GET /students/:id/history: this student's entries only, for the teacher and assistants", async () => {
      const t = await fx.tenant();
      const other = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");
      const student = await createAndLoginStudent(t, "History Student");
      const neighbour = await createAndLoginStudent(t, "Neighbour");
      const course = await courseWith(t, "Revision camp");
      const enrollment = await enroll(t, student.membership.id, course.id, teacher.user.id);
      const audit = (tenantId: string, action: string, targetType: string, targetId: string, at: number) =>
        systemPrisma.auditLog.create({
          data: { tenantId, action, targetType, targetId, actorUserId: teacher.user.id, createdAt: new Date(Date.now() - at * 60_000) },
        });
      await audit(t.id, "enrollment.grant", "enrollment", enrollment.id, 30);
      await audit(t.id, "student.force_signout", "membership", student.membership.id, 10);
      await audit(t.id, "student.force_signout", "membership", neighbour.membership.id, 5);
      await audit(other.id, "student.force_signout", "membership", student.membership.id, 1);
      // Sign-ins are activity, not history: they would bury everything else.
      await audit(t.id, "auth.sign_in.success", "user", student.user.id, 2);
      await audit(t.id, "auth.sign_in.failure", "user", student.user.id, 3);

      type History = { items: Array<{ action: string; actor: { name: string } | null; course: { title: string } | null }>; nextCursor: string | null };
      const res = await as(t, teacher.cookie, "GET", `/students/${student.membership.id}/history`);
      expect(res.status).toBe(200);
      const body = res.body as History;
      expect(body.items.map((i) => i.action)).toEqual(["student.force_signout", "enrollment.grant"]);
      expect(body.items[1]).toMatchObject({ actor: { name: teacher.user.name }, course: { title: "Revision camp" } });

      const page = await as(t, assistant.cookie, "GET", `/students/${student.membership.id}/history?limit=1`);
      expect(page.status).toBe(200);
      const first = page.body as History;
      expect(first.items).toHaveLength(1);
      const rest = await as(t, assistant.cookie, "GET", `/students/${student.membership.id}/history?limit=1&cursor=${first.nextCursor}`);
      expect((rest.body as History).items.map((i) => i.action)).toEqual(["enrollment.grant"]);

      // Another academy's staff cannot read it; students cannot either.
      const otherTeacher = await fx.staffLogin(other, "teacher");
      const foreign = await as(other, otherTeacher.cookie, "GET", `/students/${student.membership.id}/history`);
      expect(foreign.status).toBe(404);
      expect(reasonOf(foreign.body)).toBe("STUDENT_NOT_FOUND");
      const asStudent = await as(t, neighbour.cookie, "GET", `/students/${student.membership.id}/history`);
      expect(asStudent.status).toBe(403);
    });
  });
});
