// Step 11.2.3f: GET /api/me/quizzes — student's published exams across active enrollments without leaking answers or unreleased grades.
import { systemPrisma } from "@itqan/database";
import type { MyQuizzesResponse } from "@itqan/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "MyQuizzesPassword123!";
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

const list = (slug: string, cookie?: string) =>
  http.send(`${slug}.localhost`, "GET", "/api/me/quizzes", undefined, cookie ? { cookie } : {});

describe("GET /api/me/quizzes (step 11.2.3f)", () => {
  it("lists only published quizzes for active enrollments and hides unreleased grades", async () => {
    const tA = await fx.tenant();
    const tB = await fx.tenant();
    const { user: teacherA } = await fx.member(tA.id, "teacher");
    const { user: studentA, membership: memA } = await fx.member(tA.id, "student");

    const course = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Calculus II", status: "published" },
    });
    const otherCourse = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Not Enrolled", status: "published" },
    });
    const otherTenantCourse = await systemPrisma.course.create({
      data: { tenantId: tB.id, title: "Tenant B Course", status: "published" },
    });

    await systemPrisma.enrollment.create({
      data: {
        tenantId: tA.id,
        membershipId: memA.id,
        courseId: course.id,
        status: "active",
        source: "manual",
        grantedBy: teacherA.id,
      },
    });

    const now = Date.now();
    const openQuiz = await systemPrisma.quiz.create({
      data: {
        tenantId: tA.id,
        courseId: course.id,
        title: "Open Exam",
        durationMin: 30,
        passMark: 60,
        maxAttempts: 2,
        selection: "manual",
        navigation: "free",
        gradeRelease: "manual",
        reviewMode: "full",
        opensAt: new Date(now - 3600_000),
        closesAt: new Date(now + 3600_000),
        publishedAt: new Date(now - 7200_000),
      },
    });
    // Draft quiz — must not appear
    await systemPrisma.quiz.create({
      data: {
        tenantId: tA.id,
        courseId: course.id,
        title: "Draft Exam",
        durationMin: 20,
        passMark: 50,
        opensAt: new Date(now - 3600_000),
        publishedAt: null,
      },
    });
    // Unenrolled course quiz — must not appear
    await systemPrisma.quiz.create({
      data: {
        tenantId: tA.id,
        courseId: otherCourse.id,
        title: "Other Course Exam",
        durationMin: 20,
        passMark: 50,
        opensAt: new Date(now - 3600_000),
        publishedAt: new Date(now - 3600_000),
      },
    });
    // Tenant B quiz — must not appear
    await systemPrisma.quiz.create({
      data: {
        tenantId: tB.id,
        courseId: otherTenantCourse.id,
        title: "Tenant B Exam",
        durationMin: 20,
        passMark: 50,
        opensAt: new Date(now - 3600_000),
        publishedAt: new Date(now - 3600_000),
      },
    });

    const login = await fx.studentLogin(tA, studentA.email);
    expect(login.status).toBe(200);

    // Seed a submitted attempt on the manual-release quiz: score must NOT leak before release
    const device = await systemPrisma.device.findFirstOrThrow({
      where: { userId: studentA.id },
    });
    await systemPrisma.attempt.create({
      data: {
        tenantId: tA.id,
        quizId: openQuiz.id,
        membershipId: memA.id,
        deviceId: device.id,
        attemptNo: 1,
        startedAt: new Date(now - 1800_000),
        deadlineAt: new Date(now - 600_000),
        submittedAt: new Date(now - 1200_000),
        maxScore: 10,
        score: 8,
        passed: true,
        snapshot: { questions: [] },
      },
    });

    const res = await list(tA.slug, login.cookies);
    expect(res.status).toBe(200);
    const body = res.body as MyQuizzesResponse;
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      id: openQuiz.id,
      title: "Open Exam",
      courseTitle: "Calculus II",
      windowState: "open",
      attemptsUsed: 1,
      canStart: true,
    });
    // Unreleased manual grade MUST remain null
    expect(body.items[0]?.attempts[0]).toMatchObject({
      attemptNo: 1,
      gradesReleased: false,
      reviewReleased: false,
      score: null,
      percentage: null,
      passed: null,
    });
    // Never include snapshot or answer keys
    expect(JSON.stringify(body)).not.toContain("snapshot");
    expect(JSON.stringify(body)).not.toContain("isCorrect");
  });

  it("refuses anonymous callers (401) and staff (403)", async () => {
    const t = await fx.tenant();
    expect((await list(t.slug)).status).toBe(401);
    const staff = await fx.staffLogin(t);
    expect((await list(t.slug, staff.cookie)).status).toBe(403);
  });
});
