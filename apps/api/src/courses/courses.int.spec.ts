import { systemPrisma } from "@itqan/database";
import { AccessReasonCode } from "@itqan/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "CourseTestPassword123!";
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
const reasonOf = (body: unknown) => (body as { reason?: string }).reason;
const auditOf = (tenantId: string, targetId: string) =>
  systemPrisma.auditLog.findMany({ where: { tenantId, targetId } });

describe("Courses API", () => {
  describe("POST /api/courses", () => {
    it("teacher and assistant can create a course in draft status with audit logging", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");

      // Teacher creates
      const res1 = await as(t, teacher.cookie, "POST", "/courses", {
        title: "Introduction to Biology",
        description: "Foundational concepts in biology",
      });
      expect(res1.status).toBe(201);
      expect(res1.body).toMatchObject({
        title: "Introduction to Biology",
        description: "Foundational concepts in biology",
        status: "draft",
        deletedAt: null,
      });
      const course1Id = (res1.body as { id: string }).id;

      const [audit1] = await auditOf(t.id, course1Id);
      expect(audit1).toMatchObject({
        action: "course.create",
        actorUserId: teacher.user.id,
        targetType: "course",
      });

      // Assistant creates
      const res2 = await as(t, assistant.cookie, "POST", "/courses", {
        title: "Advanced Chemistry",
      });
      expect(res2.status).toBe(201);
      expect(res2.body).toMatchObject({
        title: "Advanced Chemistry",
        status: "draft",
      });
    });

    it("rejects invalid payloads with 400 INVALID_BODY", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      const res = await as(t, teacher.cookie, "POST", "/courses", {
        title: "   ",
      });
      expect(res.status).toBe(400);
      expect(reasonOf(res.body)).toBe("INVALID_BODY");
    });

    it("students receive 403 ROLE_FORBIDDEN", async () => {
      const t = await fx.tenant();
      const { user } = await fx.member(t.id, "student");
      const student = await fx.studentLogin(t, user.email);

      const res = await as(t, student.cookies, "POST", "/courses", {
        title: "Student Trying to Create",
      });
      expect(res.status).toBe(403);
      expect(reasonOf(res.body)).toBe(AccessReasonCode.ROLE_FORBIDDEN);
    });
  });

  describe("GET /api/courses & pagination / filters", () => {
    it("lists courses with cursor pagination and status filtering, excluding soft-deleted", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");

      // Create 3 courses
      const c1 = await as(t, teacher.cookie, "POST", "/courses", { title: "Course 1" });
      const c2 = await as(t, teacher.cookie, "POST", "/courses", { title: "Course 2" });
      const c3 = await as(t, teacher.cookie, "POST", "/courses", { title: "Course 3" });

      const c1Id = (c1.body as { id: string }).id;
      const c2Id = (c2.body as { id: string }).id;
      const c3Id = (c3.body as { id: string }).id;

      // Publish course 2
      await as(t, teacher.cookie, "PATCH", `/courses/${c2Id}`, { status: "published" });
      // Soft-delete course 1
      await as(t, teacher.cookie, "DELETE", `/courses/${c1Id}`);

      // List all: should return c3 (draft) and c2 (published), but not c1 (deleted)
      const listAll = await as(t, teacher.cookie, "GET", "/courses");
      expect(listAll.status).toBe(200);
      const itemsAll = (listAll.body as { items: Array<{ id: string }> }).items;
      expect(itemsAll.map((i) => i.id)).toEqual([c3Id, c2Id]);

      // Filter by status=published
      const listPublished = await as(t, teacher.cookie, "GET", "/courses?status=published");
      expect(listPublished.status).toBe(200);
      const itemsPublished = (listPublished.body as { items: Array<{ id: string }> }).items;
      expect(itemsPublished.map((i) => i.id)).toEqual([c2Id]);

      // Pagination with limit=1
      const page1 = await as(t, teacher.cookie, "GET", "/courses?limit=1");
      expect(page1.status).toBe(200);
      const p1Body = page1.body as { items: Array<{ id: string }>; nextCursor: string | null };
      expect(p1Body.items.map((i) => i.id)).toEqual([c3Id]);
      expect(p1Body.nextCursor).toBe(c3Id);

      // Page 2
      const page2 = await as(
        t,
        teacher.cookie,
        "GET",
        `/courses?limit=1&cursor=${p1Body.nextCursor}`,
      );
      expect(page2.status).toBe(200);
      const p2Body = page2.body as { items: Array<{ id: string }>; nextCursor: string | null };
      expect(p2Body.items.map((i) => i.id)).toEqual([c2Id]);
      expect(p2Body.nextCursor).toBeNull();
    });

    it("gives each course its card numbers, the total, and finds courses by name (6.2)", async () => {
      const [t, other] = [await fx.tenant(), await fx.tenant()];
      const teacher = await fx.staffLogin(t, "teacher");
      const otherTeacher = await fx.staffLogin(other, "teacher");
      const physics = (await as(t, teacher.cookie, "POST", "/courses", { title: "Physics, term 1" })).body as { id: string };
      const review = (await as(t, teacher.cookie, "POST", "/courses", { title: "Night review" })).body as { id: string };
      await as(other, otherTeacher.cookie, "POST", "/courses", { title: "Physics elsewhere" });

      let order = 0;
      const item = (kind: "chapter" | "lecture" | "video" | "file", extra: { publishedAt?: Date; deletedAt?: Date } = {}) =>
        systemPrisma.contentItem.create({
          data: { tenantId: t.id, courseId: physics.id, kind, title: kind, sortOrder: ++order, depth: 1, ...extra },
        });
      await item("chapter", { publishedAt: new Date() });
      await item("lecture", { publishedAt: new Date() });
      await item("video");
      await item("file", { publishedAt: new Date() });
      await item("file", { deletedAt: new Date() }); // deleted: not counted
      const enroll = async (status: "active" | "terminated") => {
        const { membership } = await fx.member(t.id, "student");
        await systemPrisma.enrollment.create({
          data: { tenantId: t.id, membershipId: membership.id, courseId: physics.id, status, source: "manual", grantedBy: teacher.user.id },
        });
      };
      await enroll("active");
      await enroll("active");
      await enroll("terminated");

      type Body = { items: { id: string; stats: Record<string, number> }[]; counts: Record<string, number> };
      await as(t, teacher.cookie, "PATCH", `/courses/${review.id}`, { status: "published" });
      const all = (await as(t, teacher.cookie, "GET", "/courses?limit=1&status=draft")).body as Body;
      expect(all.counts).toEqual({ draft: 1, published: 1, archived: 0 });
      const found = (await as(t, teacher.cookie, "GET", "/courses?q=PHYSICS")).body as Body;
      expect(found.items.map((c) => c.id)).toEqual([physics.id]);
      expect(found.counts).toEqual({ draft: 1, published: 0, archived: 0 });
      const stats = { chapters: 1, lectures: 1, videos: 1, files: 1, students: 2, items: 4, published: 3 };
      expect(found.items[0]!.stats).toEqual(stats);
      expect(((await as(t, teacher.cookie, "GET", `/courses/${physics.id}`)).body as { stats: unknown }).stats).toEqual(stats);
      const empty = (await as(t, teacher.cookie, "GET", `/courses/${review.id}`)).body as { stats: unknown };
      expect(empty.stats).toEqual({ chapters: 0, lectures: 0, videos: 0, files: 0, students: 0, items: 0, published: 0 });
    });

    it("students receive 403 ROLE_FORBIDDEN in step 6.1", async () => {
      const t = await fx.tenant();
      const { user } = await fx.member(t.id, "student");
      const student = await fx.studentLogin(t, user.email);

      const res = await as(t, student.cookies, "GET", "/courses");
      expect(res.status).toBe(403);
      expect(reasonOf(res.body)).toBe(AccessReasonCode.ROLE_FORBIDDEN);
    });
  });

  describe("GET /api/courses/:id", () => {
    it("returns course details for staff, 404 if deleted or other tenant", async () => {
      const t1 = await fx.tenant();
      const t2 = await fx.tenant();
      const teacher1 = await fx.staffLogin(t1, "teacher");
      const teacher2 = await fx.staffLogin(t2, "teacher");

      const created = await as(t1, teacher1.cookie, "POST", "/courses", { title: "T1 Course" });
      const id = (created.body as { id: string }).id;

      // Same tenant teacher succeeds
      const getOwn = await as(t1, teacher1.cookie, "GET", `/courses/${id}`);
      expect(getOwn.status).toBe(200);
      expect(getOwn.body).toMatchObject({ id, title: "T1 Course" });

      // Cross-tenant gets 404
      const getCross = await as(t2, teacher2.cookie, "GET", `/courses/${id}`);
      expect(getCross.status).toBe(404);

      // Soft-delete and verify 404
      await as(t1, teacher1.cookie, "DELETE", `/courses/${id}`);
      const getDeleted = await as(t1, teacher1.cookie, "GET", `/courses/${id}`);
      expect(getDeleted.status).toBe(404);
    });
  });

  describe("PATCH /api/courses/:id", () => {
    it("updates course fields and status with audit logging", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");

      const created = await as(t, teacher.cookie, "POST", "/courses", {
        title: "Original Title",
        description: "Original Description",
      });
      const id = (created.body as { id: string }).id;

      // Assistant can update
      const res = await as(t, assistant.cookie, "PATCH", `/courses/${id}`, {
        title: "Updated Title",
        status: "published",
      });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id,
        title: "Updated Title",
        status: "published",
        description: "Original Description",
      });

      const audits = await auditOf(t.id, id);
      const updateAudit = audits.find((a) => a.action === "course.update");
      expect(updateAudit).toMatchObject({
        actorUserId: assistant.user.id,
        targetType: "course",
      });
    });
  });

  describe("DELETE /api/courses/:id", () => {
    it("teacher can soft-delete, assistant and student receive 403", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");
      const { user } = await fx.member(t.id, "student");
      const student = await fx.studentLogin(t, user.email);

      const created = await as(t, teacher.cookie, "POST", "/courses", { title: "To Delete" });
      const id = (created.body as { id: string }).id;

      // Student gets 403
      const studentRes = await as(t, student.cookies, "DELETE", `/courses/${id}`);
      expect(studentRes.status).toBe(403);
      expect(reasonOf(studentRes.body)).toBe(AccessReasonCode.ROLE_FORBIDDEN);

      // Assistant gets 403
      const assistantRes = await as(t, assistant.cookie, "DELETE", `/courses/${id}`);
      expect(assistantRes.status).toBe(403);
      expect(reasonOf(assistantRes.body)).toBe(AccessReasonCode.ROLE_FORBIDDEN);

      // Teacher succeeds
      const teacherRes = await as(t, teacher.cookie, "DELETE", `/courses/${id}`);
      expect(teacherRes.status).toBe(200);
      expect(teacherRes.body).toMatchObject({ id, deleted: true });

      // Verify soft delete in db
      const dbCourse = await systemPrisma.course.findUniqueOrThrow({ where: { id } });
      expect(dbCourse.deletedAt).not.toBeNull();

      // Audit log exists
      const audits = await auditOf(t.id, id);
      const deleteAudit = audits.find((a) => a.action === "course.delete");
      expect(deleteAudit).toMatchObject({
        actorUserId: teacher.user.id,
        targetType: "course",
      });
    });
  });

  describe("thumbnailAssetId ownership & readiness (Step 11.5)", () => {
    it("rejects cross-tenant, private, or pending thumbnailAssetId and accepts a ready public asset of the same tenant", async () => {
      const [tA, tB] = [await fx.tenant(), await fx.tenant()];
      const teacherA = await fx.staffLogin(tA, "teacher");
      const teacherB = await fx.staffLogin(tB, "teacher");

      const mkAsset = (
        tenantId: string,
        uploadedBy: string,
        purpose: "public" | "content",
        status: "ready" | "pending",
      ) =>
        systemPrisma.mediaAsset.create({
          data: {
            tenantId,
            uploadedBy,
            purpose,
            status,
            storageKey: `${tenantId}/thumb-${Math.random().toString(36).slice(2)}.png`,
            originalName: "thumb.png",
            mimeType: "image/png",
            fileSize: BigInt(1024),
          },
        });

      const otherTenantPublic = await mkAsset(tB.id, teacherB.user.id, "public", "ready");
      const privateReady = await mkAsset(tA.id, teacherA.user.id, "content", "ready");
      const publicPending = await mkAsset(tA.id, teacherA.user.id, "public", "pending");
      const ownPublicReady = await mkAsset(tA.id, teacherA.user.id, "public", "ready");

      for (const badId of [otherTenantPublic.id, privateReady.id, publicPending.id]) {
        const createBad = await as(tA, teacherA.cookie, "POST", "/courses", {
          title: "Bad Thumb",
          thumbnailAssetId: badId,
        });
        expect(createBad.status).toBe(400);
        expect(reasonOf(createBad.body)).toBe("ASSET_NOT_USABLE");
      }

      const createGood = await as(tA, teacherA.cookie, "POST", "/courses", {
        title: "Good Thumb",
        thumbnailAssetId: ownPublicReady.id,
      });
      expect(createGood.status).toBe(201);
      const courseId = (createGood.body as { id: string }).id;

      const patchBad = await as(tA, teacherA.cookie, "PATCH", `/courses/${courseId}`, {
        thumbnailAssetId: otherTenantPublic.id,
      });
      expect(patchBad.status).toBe(400);
      expect(reasonOf(patchBad.body)).toBe("ASSET_NOT_USABLE");
    });
  });
});
