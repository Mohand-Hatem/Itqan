// Step 11.2.3d: GET /api/me/courses — signed-in student's active enrolled courses with progress & resume.
import { systemPrisma } from "@itqan/database";
import type { MyCoursesResponse } from "@itqan/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "MyCoursesPassword123!";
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
  http.send(`${slug}.localhost`, "GET", "/api/me/courses", undefined, cookie ? { cookie } : {});

describe("GET /api/me/courses (step 11.2.3d)", () => {
  it("returns only the caller's active published courses with progress and resume point", async () => {
    const tA = await fx.tenant();
    const tB = await fx.tenant();
    const { user: teacherA } = await fx.member(tA.id, "teacher");
    const { user: studentA, membership: memA } = await fx.member(tA.id, "student");
    const { user: otherStudent, membership: memOther } = await fx.member(tA.id, "student");

    const pubCourse = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Calculus I", description: "Limits", status: "published" },
    });
    const draftCourse = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Hidden Draft", status: "draft" },
    });
    const terminatedCourse = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Old Course", status: "published" },
    });
    await systemPrisma.course.create({
      data: { tenantId: tB.id, title: "Tenant B Course", status: "published" },
    });

    await systemPrisma.enrollment.createMany({
      data: [
        { tenantId: tA.id, membershipId: memA.id, courseId: pubCourse.id, status: "active", source: "manual", grantedBy: teacherA.id },
        { tenantId: tA.id, membershipId: memA.id, courseId: draftCourse.id, status: "active", source: "manual", grantedBy: teacherA.id },
        { tenantId: tA.id, membershipId: memA.id, courseId: terminatedCourse.id, status: "terminated", source: "manual", grantedBy: teacherA.id },
        { tenantId: tA.id, membershipId: memOther.id, courseId: terminatedCourse.id, status: "active", source: "manual", grantedBy: teacherA.id },
      ],
    });

    const now = new Date();
    // Containers (folder/lecture) and quiz links must not inflate trackable lesson count.
    const lectureContainer = await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, kind: "lecture", title: "Lecture 1", publishedAt: now, sortOrder: 0, depth: 0 },
    });
    const item1 = await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, parentId: lectureContainer.id, kind: "video", title: "Lesson 1", publishedAt: now, sortOrder: 1, depth: 1 },
    });
    const item2 = await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, parentId: lectureContainer.id, kind: "file", title: "Notes 1", publishedAt: now, sortOrder: 2, depth: 1 },
    });
    await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, kind: "quiz", title: "Quiz Link", publishedAt: now, sortOrder: 3, depth: 0 },
    });
    // Unpublished item and published child under an unpublished folder must not count toward progress total.
    await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, kind: "video", title: "Draft Video", publishedAt: null, sortOrder: 4, depth: 0 },
    });
    const hiddenFolder = await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, kind: "folder", title: "Hidden Folder", publishedAt: null, sortOrder: 5, depth: 0 },
    });
    await systemPrisma.contentItem.create({
      data: { tenantId: tA.id, courseId: pubCourse.id, parentId: hiddenFolder.id, kind: "video", title: "Published Under Draft", publishedAt: now, sortOrder: 1, depth: 1 },
    });

    await systemPrisma.lessonProgress.create({
      data: {
        tenantId: tA.id,
        membershipId: memA.id,
        contentItemId: item1.id,
        completedAt: now,
        videoPositionSec: 345,
      },
    });
    // Other student's progress must never leak.
    await systemPrisma.lessonProgress.create({
      data: {
        tenantId: tA.id,
        membershipId: memOther.id,
        contentItemId: item2.id,
        completedAt: now,
        videoPositionSec: 99,
      },
    });

    const login = await fx.studentLogin(tA, studentA.email);
    expect(login.status).toBe(200);

    const res = await list(tA.slug, login.cookies);
    expect(res.status).toBe(200);
    const body = res.body as MyCoursesResponse;
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      id: pubCourse.id,
      title: "Calculus I",
      description: "Limits",
      progress: { totalItems: 2, completedItems: 1, percent: 50 },
      resumeItem: { id: item1.id, title: "Lesson 1", type: "video", positionSec: 345 },
    });

    // Other student sees only their own active published course.
    const otherLogin = await fx.studentLogin(tA, otherStudent.email);
    const otherRes = await list(tA.slug, otherLogin.cookies);
    expect(otherRes.status).toBe(200);
    expect((otherRes.body as MyCoursesResponse).items.map((c) => c.id)).toEqual([terminatedCourse.id]);
  });

  it("refuses anonymous callers (401) and staff (403)", async () => {
    const t = await fx.tenant();
    expect((await list(t.slug)).status).toBe(401);
    const staff = await fx.staffLogin(t);
    expect((await list(t.slug, staff.cookie)).status).toBe(403);
  });
});
