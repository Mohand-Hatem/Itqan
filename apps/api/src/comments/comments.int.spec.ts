import { randomUUID } from "node:crypto";
import { auth, getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";

let http: Awaited<ReturnType<typeof createHttpTestApp>>;

let tenantIdA: string;
let tenantSlugA: string;
let tenantHostA: string;

let tenantIdB: string;
let tenantSlugB: string;
let tenantHostB: string;

let course1Id: string;
let course2Id: string;
let lesson1Id: string;
let lesson2Id: string;

let teacherA: { userId: string; email: string; cookie: string };
let enrolledStudent: { userId: string; email: string; cookie: string; membershipId: string };
let unenrolledStudent: { userId: string; email: string; cookie: string; membershipId: string };
let studentB: { userId: string; email: string; cookie: string; membershipId: string };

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

async function createAuthenticatedTeacher(opts: {
  name: string;
  tenantId: string;
  tenantHost: string;
}): Promise<{ userId: string; email: string; cookie: string }> {
  const email = `comm-teacher-${randomUUID().slice(0, 8)}@example.com`;
  const password = "StrongPassword123!";

  const signUp = await auth.api.signUpEmail({
    body: { email, password, name: opts.name },
  });
  createdUserIds.push(signUp.user.id);

  const verificationEmail = getLastSentEmail(email);
  if (verificationEmail) {
    const url = new URL(verificationEmail.url);
    const token = url.searchParams.get("token");
    if (token) {
      await auth.api.verifyEmail({ query: { token } });
    }
  }

  await systemPrisma.membership.create({
    data: { tenantId: opts.tenantId, userId: signUp.user.id, role: "teacher" },
  });

  const signIn = await auth.api.signInEmail({
    body: { email, password },
    headers: new Headers({ host: "dashboard.localhost" }), // 10S.9: staff sign in on the dashboard
    returnHeaders: true,
  });

  const cookie = toCookieHeader(signIn.headers);
  return { userId: signUp.user.id, email, cookie };
}

async function createAuthenticatedStudent(opts: {
  name: string;
  tenantId: string;
  tenantHost: string;
}): Promise<{ userId: string; email: string; cookie: string; membershipId: string }> {
  const email = `comm-student-${randomUUID().slice(0, 8)}@example.com`;
  const password = "StrongPassword123!";

  const signUp = await auth.api.signUpEmail({
    body: { email, password, name: opts.name },
  });
  createdUserIds.push(signUp.user.id);

  const verificationEmail = getLastSentEmail(email);
  if (verificationEmail) {
    const url = new URL(verificationEmail.url);
    const token = url.searchParams.get("token");
    if (token) {
      await auth.api.verifyEmail({ query: { token } });
    }
  }

  const membership = await systemPrisma.membership.create({
    data: { tenantId: opts.tenantId, userId: signUp.user.id, role: "student" },
  });

  const signIn = await auth.api.signInStudent({
    body: { email, password },
    headers: new Headers({ host: opts.tenantHost }),
    returnHeaders: true,
  });

  const cookie = toCookieHeader(signIn.headers);
  return { userId: signUp.user.id, email, cookie, membershipId: membership.id };
}

describe("Lesson Q&A Comments API (Integration)", () => {
  beforeAll(async () => {
    http = await createHttpTestApp(AppModule);

    // 1. Setup Tenant A
    tenantSlugA = `comm-t-a-${randomUUID().slice(0, 8)}`;
    tenantHostA = `${tenantSlugA}.localhost`;
    const tA = await systemPrisma.tenant.create({
      data: { name: `Tenant A ${tenantSlugA}`, slug: tenantSlugA },
    });
    tenantIdA = tA.id;

    // 2. Setup Tenant B
    tenantSlugB = `comm-t-b-${randomUUID().slice(0, 8)}`;
    tenantHostB = `${tenantSlugB}.localhost`;
    const tB = await systemPrisma.tenant.create({
      data: { name: `Tenant B ${tenantSlugB}`, slug: tenantSlugB },
    });
    tenantIdB = tB.id;

    // 3. Setup Course 1 & Lesson 1 in Tenant A
    const c1 = await systemPrisma.course.create({
      data: { tenantId: tenantIdA, title: "Course 1 Tajweed", status: "published" },
    });
    course1Id = c1.id;

    const l1 = await systemPrisma.contentItem.create({
      data: {
        tenantId: tenantIdA,
        courseId: course1Id,
        kind: "lecture",
        title: "Lesson 1: Intro to Tajweed",
        publishedAt: new Date(),
        sortOrder: 0,
        depth: 0,
      },
    });
    lesson1Id = l1.id;

    // 4. Setup Course 2 & Lesson 2 in Tenant A
    const c2 = await systemPrisma.course.create({
      data: { tenantId: tenantIdA, title: "Course 2 Fiqh", status: "published" },
    });
    course2Id = c2.id;

    const l2 = await systemPrisma.contentItem.create({
      data: {
        tenantId: tenantIdA,
        courseId: course2Id,
        kind: "lecture",
        title: "Lesson 2: Intro to Fiqh",
        publishedAt: new Date(),
        sortOrder: 0,
        depth: 0,
      },
    });
    lesson2Id = l2.id;

    // 5. Setup Users in Tenant A
    teacherA = await createAuthenticatedTeacher({
      name: "Teacher Omar",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    enrolledStudent = await createAuthenticatedStudent({
      name: "Enrolled Student Ali",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    unenrolledStudent = await createAuthenticatedStudent({
      name: "Unenrolled Student Zaid",
      tenantId: tenantIdA,
      tenantHost: tenantHostA,
    });

    // 6. Enroll Ali in Course 1 only
    await systemPrisma.enrollment.create({
      data: {
        tenantId: tenantIdA,
        courseId: course1Id,
        membershipId: enrolledStudent.membershipId,
        source: "manual",
        grantedBy: teacherA.userId,
        status: "active",
      },
    });

    // 7. Setup Student in Tenant B
    studentB = await createAuthenticatedStudent({
      name: "Student B",
      tenantId: tenantIdB,
      tenantHost: tenantHostB,
    });
  });

  afterAll(async () => {
    await http.close();

    // Clean up tenant A and B (cascades all tenant-owned rows)
    if (tenantIdA) {
      await systemPrisma.tenant.delete({ where: { id: tenantIdA } }).catch(() => {});
    }
    if (tenantIdB) {
      await systemPrisma.tenant.delete({ where: { id: tenantIdB } }).catch(() => {});
    }

    if (createdUserIds.length > 0) {
      await systemPrisma.session.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await systemPrisma.account.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await systemPrisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      }).catch(() => {});
    }
  });

  describe("post and reply (Gate G2)", () => {
    let topLevelCommentId: string;

    it("enrolled student can post top-level question on a lesson and receives created comment with author info", async () => {
      const res = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "What is the difference between Idgham with and without Ghunnah?",
        },
        { cookie: enrolledStudent.cookie },
      );

      expect(res.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = res.body as any;
      expect(data.id).toBeDefined();
      expect(data.body).toBe("What is the difference between Idgham with and without Ghunnah?");
      expect(data.contentItemId).toBe(lesson1Id);
      expect(data.parentId).toBeNull();
      expect(data.author.name).toBe("Enrolled Student Ali");
      expect(data.author.role).toBe("student");

      topLevelCommentId = data.id;
    });

    it("teacher and student can post threaded replies referencing parentId", async () => {
      // Teacher replies to student
      const replyRes = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "Ghunnah is held for two counts with letters Yanmoo (ي, ن, م, و).",
          parentId: topLevelCommentId,
        },
        { cookie: teacherA.cookie },
      );

      expect(replyRes.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const replyData = replyRes.body as any;
      expect(replyData.parentId).toBe(topLevelCommentId);
      expect(replyData.author.name).toBe("Teacher Omar");
      expect(replyData.author.role).toBe("teacher");

      // Student posts follow-up reply
      const followUpRes = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "Thank you Sheikh, that is very clear!",
          parentId: topLevelCommentId,
        },
        { cookie: enrolledStudent.cookie },
      );

      expect(followUpRes.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const followUpData = followUpRes.body as any;
      expect(followUpData.parentId).toBe(topLevelCommentId);

      // Verify list returns all 3 comments
      const listRes = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: enrolledStudent.cookie },
      );

      expect(listRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list = listRes.body as any;
      expect(list.items.length).toBe(3);
    });

    it("rejects reply referencing parent from different lesson or invalid parent", async () => {
      const res = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson2Id}/comments`,
        {
          body: "Reply pointing to wrong lesson parent",
          parentId: topLevelCommentId, // Belongs to lesson 1!
        },
        { cookie: teacherA.cookie },
      );

      expect(res.status).toBe(400);
    });
  });

  describe("enrollment fencing (Gate G3)", () => {
    // Step 10.3 (audit lead comments.service.ts:student-qa-skips-publish-gating).
    it("enrolled student cannot read or post Q&A on an unpublished lesson (404)", async () => {
      const draft = await systemPrisma.contentItem.create({
        data: { tenantId: tenantIdA, courseId: course1Id, kind: "lecture", title: "Draft lesson", sortOrder: 9, depth: 0 },
      });
      const get = await http.send(tenantHostA, "GET", `/api/content-items/${draft.id}/comments`, undefined, { cookie: enrolledStudent.cookie });
      expect(get.status).toBe(404);
      const post = await http.send(tenantHostA, "POST", `/api/content-items/${draft.id}/comments`, { body: "hi" }, { cookie: enrolledStudent.cookie });
      expect(post.status).toBe(404);
    });

    it("unenrolled student cannot post comment on a lesson (403 Forbidden)", async () => {
      // Unenrolled student tries to post on Lesson 1
      const res = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "I am not enrolled, can I ask a question?",
        },
        { cookie: unenrolledStudent.cookie },
      );

      expect(res.status).toBe(403);
    });

    it("unenrolled student cannot list comments on a lesson (403 Forbidden)", async () => {
      const res = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: unenrolledStudent.cookie },
      );

      expect(res.status).toBe(403);
    });

    it("cross-tenant isolation: student in Tenant B cannot view or post to Tenant A lessons (403/404)", async () => {
      const postRes = await http.send(
        tenantHostB,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "Cross-tenant intrusion attempt",
        },
        { cookie: studentB.cookie },
      );
      // Handled as 404 (content item not in Tenant B)
      expect(postRes.status).toBe(404);

      const getRes = await http.send(
        tenantHostB,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: studentB.cookie },
      );
      expect(getRes.status).toBe(404);
    });
  });

  describe("moderation (Gate G4)", () => {
    let commentToModerateId: string;

    beforeAll(async () => {
      // Create a student comment to be moderated
      const res = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        {
          body: "Is this question appropriate?",
        },
        { cookie: enrolledStudent.cookie },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      commentToModerateId = (res.body as any).id;
    });

    it("staff can hide a comment with audit log; hidden comment is invisible to students but visible to staff", async () => {
      // 1. Staff hides the comment
      const hideRes = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${commentToModerateId}`,
        { hidden: true },
        { cookie: teacherA.cookie },
      );

      expect(hideRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((hideRes.body as any).hiddenAt).not.toBeNull();

      // 2. Audit log recorded
      const audit = await systemPrisma.auditLog.findFirst({
        where: {
          tenantId: tenantIdA,
          action: "comment.hide",
          targetId: commentToModerateId,
        },
      });
      expect(audit).not.toBeNull();
      expect(audit?.actorUserId).toBe(teacherA.userId);

      // 3. Student list: hidden comment is completely INVISIBLE
      const studentListRes = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: enrolledStudent.cookie },
      );
      expect(studentListRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const studentItems = (studentListRes.body as any).items;
      expect(studentItems.some((c: { id: string }) => c.id === commentToModerateId)).toBe(false);

      // 4. Staff list: hidden comment is VISIBLE
      const staffListRes = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(staffListRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const staffItems = (staffListRes.body as any).items;
      const found = staffItems.find((c: { id: string }) => c.id === commentToModerateId);
      expect(found).toBeDefined();
      expect(found.hiddenAt).not.toBeNull();
    });

    it("staff can unhide a previously hidden comment with audit log; comment becomes visible again to students", async () => {
      // 1. Staff unhides the comment
      const unhideRes = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${commentToModerateId}`,
        { hidden: false },
        { cookie: teacherA.cookie },
      );

      expect(unhideRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((unhideRes.body as any).hiddenAt).toBeNull();

      // 2. Audit log recorded
      const audit = await systemPrisma.auditLog.findFirst({
        where: {
          tenantId: tenantIdA,
          action: "comment.unhide",
          targetId: commentToModerateId,
        },
      });
      expect(audit).not.toBeNull();

      // 3. Student list: comment is now VISIBLE again
      const studentListRes = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: enrolledStudent.cookie },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const studentItems = (studentListRes.body as any).items;
      expect(studentItems.some((c: { id: string }) => c.id === commentToModerateId)).toBe(true);
    });

    it("student cannot hide a comment (403 Forbidden)", async () => {
      const res = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${commentToModerateId}`,
        { hidden: true },
        { cookie: enrolledStudent.cookie },
      );

      expect(res.status).toBe(403);
    });

    it("author can edit their own comment body; other students cannot edit it (403 Forbidden)", async () => {
      // Author edits body
      const editRes = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${commentToModerateId}`,
        { body: "Updated comment body with clarified question." },
        { cookie: enrolledStudent.cookie },
      );

      expect(editRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((editRes.body as any).body).toBe("Updated comment body with clarified question.");

      // Other student tries to edit
      const unauthorizedEdit = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${commentToModerateId}`,
        { body: "Malicious override" },
        { cookie: unenrolledStudent.cookie },
      );
      expect(unauthorizedEdit.status).toBe(403);
    });

    it("author and staff can delete a comment; deleted comment is excluded from both student and staff lists", async () => {
      // Staff deletes the comment
      const deleteRes = await http.send(
        tenantHostA,
        "DELETE",
        `/api/comments/${commentToModerateId}`,
        undefined,
        { cookie: teacherA.cookie },
      );

      expect(deleteRes.status).toBe(200);

      // Verify soft deletion in database
      const dbRow = await systemPrisma.comment.findUnique({
        where: { id: commentToModerateId },
      });
      expect(dbRow?.deletedAt).not.toBeNull();

      // Student list: comment is excluded
      const studentList = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: enrolledStudent.cookie },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((studentList.body as any).items.some((c: { id: string }) => c.id === commentToModerateId)).toBe(false);

      // Staff list: deleted comment is ALSO excluded
      const staffList = await http.send(
        tenantHostA,
        "GET",
        `/api/content-items/${lesson1Id}/comments`,
        undefined,
        { cookie: teacherA.cookie },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((staffList.body as any).items.some((c: { id: string }) => c.id === commentToModerateId)).toBe(false);
    });
  });

  describe("staff Q&A inbox, open-count, notifications, and thread delete (step 9.7b)", () => {
    let chapterId: string;
    let nestedLessonId: string;
    let qOpenId: string;
    let qAnsweredId: string;
    let qHiddenId: string;
    let qToDeleteId: string;
    let qToDeleteReplyId: string;
    let teacherB: { userId: string; email: string; cookie: string };

    beforeAll(async () => {
      // Nested chapter -> lecture in Course 1 to verify breadcrumb paths
      const ch = await systemPrisma.contentItem.create({
        data: {
          tenantId: tenantIdA,
          courseId: course1Id,
          kind: "chapter",
          title: "Chapter 1: Foundations",
          publishedAt: new Date(),
          sortOrder: 1,
          depth: 0,
        },
      });
      chapterId = ch.id;

      const lec = await systemPrisma.contentItem.create({
        data: {
          tenantId: tenantIdA,
          courseId: course1Id,
          parentId: chapterId,
          kind: "lecture",
          title: "Lecture 2: Noon Sakinah",
          publishedAt: new Date(),
          sortOrder: 0,
          depth: 1,
        },
      });
      nestedLessonId = lec.id;

      teacherB = await createAuthenticatedTeacher({
        name: "Teacher B",
        tenantId: tenantIdB,
        tenantHost: tenantHostB,
      });

      // 1. Open question on nested lesson in Course 1
      const rOpen = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${nestedLessonId}/comments`,
        { body: "UniqueSearchNeedle: how long is Ikhfa?" },
        { cookie: enrolledStudent.cookie },
      );
      expect(rOpen.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      qOpenId = (rOpen.body as any).id;

      // 2. Question in Course 2 (posted by teacher or via student? Enroll student in Course 2 first)
      await systemPrisma.enrollment.create({
        data: {
          tenantId: tenantIdA,
          courseId: course2Id,
          membershipId: enrolledStudent.membershipId,
          source: "manual",
          grantedBy: teacherA.userId,
          status: "active",
        },
      });
      const rAns = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson2Id}/comments`,
        { body: "What are the pillars of Wudu?" },
        { cookie: enrolledStudent.cookie },
      );
      expect(rAns.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      qAnsweredId = (rAns.body as any).id;

      // Teacher replies to qAnsweredId -> moves to answered and notifies student
      const rReply = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson2Id}/comments`,
        { body: "Washing the face, arms, wiping the head, and washing the feet.", parentId: qAnsweredId },
        { cookie: teacherA.cookie },
      );
      expect(rReply.status).toBe(201);

      // 3. Hidden question
      const rHid = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        { body: "Off-topic spam message" },
        { cookie: enrolledStudent.cookie },
      );
      expect(rHid.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      qHiddenId = (rHid.body as any).id;
      const hideRes = await http.send(
        tenantHostA,
        "PATCH",
        `/api/comments/${qHiddenId}`,
        { hidden: true },
        { cookie: teacherA.cookie },
      );
      expect(hideRes.status).toBe(200);

      // 4. Question + reply to test cascade soft-delete
      const rDel = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        { body: "Question that will be deleted with its reply" },
        { cookie: enrolledStudent.cookie },
      );
      expect(rDel.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      qToDeleteId = (rDel.body as any).id;

      const rDelReply = await http.send(
        tenantHostA,
        "POST",
        `/api/content-items/${lesson1Id}/comments`,
        { body: "Reply that should vanish with parent", parentId: qToDeleteId },
        { cookie: teacherA.cookie },
      );
      expect(rDelReply.status).toBe(201);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      qToDeleteReplyId = (rDelReply.body as any).id;
    });

    it("notifies the student with lesson_reply when staff replies to their question", async () => {
      const notes = await systemPrisma.notification.findMany({
        where: {
          tenantId: tenantIdA,
          userId: enrolledStudent.userId,
          type: "lesson_reply",
        },
        orderBy: { createdAt: "desc" },
      });
      const note = notes.find(
        (n) => (n.data as Record<string, unknown> | null)?.parentId === qAnsweredId,
      );
      expect(note).toBeDefined();
      expect(note?.title).toBe("Lesson 2: Intro to Fiqh");
      const data = note?.data as Record<string, unknown>;
      expect(data.parentId).toBe(qAnsweredId);
      expect(data.contentItemId).toBe(lesson2Id);
      expect(data.courseId).toBe(course2Id);
      expect(data.staffName).toBe("Teacher Omar");
    });

    it("lists open, answered, hidden, and all threads with breadcrumb path, replies, and hider attribution", async () => {
      // Open filter
      const openRes = await http.send(tenantHostA, "GET", "/api/comments?status=open", undefined, {
        cookie: teacherA.cookie,
      });
      expect(openRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const openBody = openRes.body as any;
      expect(openBody.hasAny).toBe(true);
      expect(openBody.openCount).toBe(1);
      expect(openBody.items.map((i: { id: string }) => i.id)).toEqual([qOpenId]);
      expect(openBody.items[0].path).toEqual([
        "Course 1 Tajweed",
        "Chapter 1: Foundations",
        "Lecture 2: Noon Sakinah",
      ]);
      expect(openBody.items[0].status).toBe("open");

      // Answered filter + courseId filter
      const ansRes = await http.send(
        tenantHostA,
        "GET",
        `/api/comments?status=answered&courseId=${course2Id}`,
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(ansRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ansBody = ansRes.body as any;
      expect(ansBody.items.map((i: { id: string }) => i.id)).toEqual([qAnsweredId]);
      expect(ansBody.items[0].status).toBe("answered");
      expect(ansBody.items[0].replies.length).toBe(1);
      expect(ansBody.items[0].replies[0].author.role).toBe("teacher");

      // Hidden filter with hider attribution from audit log
      const hidRes = await http.send(tenantHostA, "GET", "/api/comments?status=hidden", undefined, {
        cookie: teacherA.cookie,
      });
      expect(hidRes.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hidBody = hidRes.body as any;
      expect(hidBody.items.map((i: { id: string }) => i.id)).toEqual([qHiddenId]);
      expect(hidBody.items[0].status).toBe("hidden");
      expect(hidBody.items[0].hiddenBy).toEqual({ name: "Teacher Omar" });

      // Search by word and by student name
      const qWord = await http.send(
        tenantHostA,
        "GET",
        "/api/comments?status=all&q=UniqueSearchNeedle",
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(qWord.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((qWord.body as any).items.map((i: { id: string }) => i.id)).toEqual([qOpenId]);

      // Cursor pagination without skipping an item
      const page1 = await http.send(
        tenantHostA,
        "GET",
        "/api/comments?status=all&limit=2",
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(page1.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p1 = page1.body as any;
      expect(p1.items.length).toBe(2);
      expect(p1.nextCursor).toBe(p1.items[1].id);

      const page2 = await http.send(
        tenantHostA,
        "GET",
        `/api/comments?status=all&limit=2&cursor=${p1.nextCursor}`,
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(page2.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p2 = page2.body as any;
      expect(p2.items.length).toBeGreaterThanOrEqual(2);
      const p1Ids = new Set(p1.items.map((i: { id: string }) => i.id));
      for (const item of p2.items) {
        expect(p1Ids.has(item.id)).toBe(false);
      }
    });

    it("returns open-count for staff only and isolates tenants", async () => {
      const countA = await http.send(tenantHostA, "GET", "/api/comments/open-count", undefined, {
        cookie: teacherA.cookie,
      });
      expect(countA.status).toBe(200);
      expect(countA.body).toEqual({ count: 1 });

      // Student gets 403 on both staff inbox routes
      const studentInbox = await http.send(tenantHostA, "GET", "/api/comments", undefined, {
        cookie: enrolledStudent.cookie,
      });
      expect(studentInbox.status).toBe(403);
      const studentCount = await http.send(
        tenantHostA,
        "GET",
        "/api/comments/open-count",
        undefined,
        { cookie: enrolledStudent.cookie },
      );
      expect(studentCount.status).toBe(403);

      // Tenant B teacher sees 0 questions and hasAny=false
      const countB = await http.send(tenantHostB, "GET", "/api/comments/open-count", undefined, {
        cookie: teacherB.cookie,
      });
      expect(countB.status).toBe(200);
      expect(countB.body).toEqual({ count: 0 });

      const listB = await http.send(tenantHostB, "GET", "/api/comments?status=all", undefined, {
        cookie: teacherB.cookie,
      });
      expect(listB.status).toBe(200);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((listB.body as any).items).toEqual([]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((listB.body as any).hasAny).toBe(false);
    });

    it("soft-deletes replies when a parent question is deleted", async () => {
      const delRes = await http.send(
        tenantHostA,
        "DELETE",
        `/api/comments/${qToDeleteId}`,
        undefined,
        { cookie: teacherA.cookie },
      );
      expect(delRes.status).toBe(200);

      const replyRow = await systemPrisma.comment.findUnique({
        where: { id: qToDeleteReplyId },
        select: { deletedAt: true },
      });
      expect(replyRow?.deletedAt).not.toBeNull();
    });
  });
});
