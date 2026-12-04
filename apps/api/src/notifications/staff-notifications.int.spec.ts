// Step 9.3: the academy's active staff get a notification (bell + SSE, no email) when a student
// opens a request or asks on a lesson. Paused staff, students and other academies get nothing.
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "StaffNotesPass123!";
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
let ip = 0;
const post = (t: Tenant, path: string, body: unknown, cookie?: string) =>
  http.send(`${t.slug}.localhost`, "POST", `/api${path}`, body, {
    "x-forwarded-for": `203.0.113.${++ip}`,
    ...(cookie ? { cookie } : {}),
  });
const notesOf = (userId: string, type: string) =>
  systemPrisma.notification.findMany({ where: { userId, type } });

/** An academy with a teacher, an assistant, a paused assistant, plus a teacher of another academy. */
async function academy() {
  const t = await fx.tenant();
  const teacher = await fx.member(t.id, "teacher");
  const assistant = await fx.member(t.id, "assistant");
  const paused = await fx.member(t.id, "assistant");
  await systemPrisma.membership.update({ where: { id: paused.membership.id }, data: { status: "suspended" } });
  const other = await fx.tenant();
  const otherTeacher = await fx.member(other.id, "teacher");
  /** Each active staff member has exactly one note of this type; the others have none. */
  const expectStaffNote = async (type: string, data: Record<string, unknown>, noneFor: string[] = []) => {
    for (const staff of [teacher, assistant]) {
      const notes = await notesOf(staff.user.id, type);
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatchObject({ tenantId: t.id, readAt: null, data });
    }
    for (const id of [paused.user.id, otherTeacher.user.id, ...noneFor]) {
      expect(await notesOf(id, type)).toHaveLength(0);
    }
  };
  return { t, teacher, assistant, expectStaffNote };
}

describe("device_request_opened (step 9.3)", () => {
  it("a device change request tells every active staff member, with the student's name and message", async () => {
    const a = await academy();
    const { user } = await fx.member(a.t.id, "student", { maxDevices: 1 });
    await fx.device(user.id);
    const res = await post(a.t, "/device-requests", { email: user.email, password: PASSWORD, message: "My phone broke" });
    expect(res.status).toBe(201);
    await a.expectStaffNote(
      "device_request_opened",
      { requestId: (res.body as { requestId: string }).requestId, requestType: "device_change", studentName: user.name, message: "My phone broke" },
      [user.id],
    );
  });

  it("a sign-out request does the same", async () => {
    const a = await academy();
    const { user } = await fx.member(a.t.id, "student", { maxDevices: 2 });
    const phone = await fx.device(user.id);
    await fx.session(user.id, phone.device.id, a.t.id);
    const res = await post(a.t, "/signout-requests", { email: user.email, password: PASSWORD });
    expect(res.status).toBe(201);
    await a.expectStaffNote(
      "device_request_opened",
      { requestId: (res.body as { requestId: string }).requestId, requestType: "sign_out_other", studentName: user.name, message: null },
      [user.id],
    );
  });

  it("a general request does the same", async () => {
    const a = await academy();
    const { user } = await fx.member(a.t.id, "student");
    const login = await fx.studentLogin(a.t, user.email);
    const res = await post(a.t, "/support-requests", { message: "The video does not play" }, login.cookies);
    expect(res.status).toBe(201);
    await a.expectStaffNote(
      "device_request_opened",
      { requestId: (res.body as { id: string }).id, requestType: "general", studentName: user.name, message: "The video does not play" },
      [user.id],
    );
  });
});

describe("lesson_question (step 9.3)", () => {
  it("a student's question tells staff with the lesson and an excerpt; a staff reply tells nobody", async () => {
    const a = await academy();
    const course = await systemPrisma.course.create({ data: { tenantId: a.t.id, title: "Physics", status: "published" } });
    const lesson = await systemPrisma.contentItem.create({
      data: { tenantId: a.t.id, courseId: course.id, kind: "lecture", title: "Lecture 2: Ohm's law", publishedAt: new Date(), sortOrder: 0, depth: 0 },
    });
    const { user, membership } = await fx.member(a.t.id, "student");
    await systemPrisma.enrollment.create({
      data: { tenantId: a.t.id, courseId: course.id, membershipId: membership.id, source: "manual", grantedBy: a.teacher.user.id, status: "active" },
    });
    const login = await fx.studentLogin(a.t, user.email);
    const long = `Why does resistance go up when the wire heats up? ${"x".repeat(300)}`;
    const res = await post(a.t, `/content-items/${lesson.id}/comments`, { body: long }, login.cookies);
    expect(res.status).toBe(201);
    await a.expectStaffNote(
      "lesson_question",
      {
        commentId: (res.body as { id: string }).id,
        contentItemId: lesson.id,
        courseId: course.id,
        lessonTitle: "Lecture 2: Ohm's law",
        studentName: user.name,
        excerpt: `${long.slice(0, 200)}…`,
      },
      [user.id],
    );

    const teacher = await fx.staffLogin(a.t, "teacher");
    expect((await post(a.t, `/content-items/${lesson.id}/comments`, { body: "Good question" }, teacher.cookie)).status).toBe(201);
    expect(await notesOf(a.assistant.user.id, "lesson_question")).toHaveLength(1);
  });
});
