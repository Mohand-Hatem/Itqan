// Step 11.5: Security backlog hardening regression tests.
import { createHash, randomUUID } from "node:crypto";
import { systemPrisma } from "@itqan/database";
import { AttemptReasonCode } from "@itqan/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "./app.module.js";
import { hashAccessCode } from "./code-batches/crypto.js";
import { JobsService } from "./jobs/jobs.service.js";
import { StorageService } from "./storage/storage.service.js";
import { createHttpTestApp } from "./testing/http.js";
import { studentFixtures } from "./testing/students.js";

const PASSWORD = "SecHardeningPassword123!";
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
const studentHost = (t: Tenant) => `${t.slug}.localhost`;
const dashboardHost = "dashboard.localhost";

const reasonOf = (body: unknown) => (body as { reason?: string } | null)?.reason;

describe("Step 11.5: Security Hardening Regressions", () => {
  it("caps announcement body length at 4000 characters", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");

    const res = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "Long announcement", body: "a".repeat(4001) },
      { cookie: teacher.cookie },
    );
    expect(res.status).toBe(400);

    const ok = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "Valid announcement", body: "a".repeat(4000) },
      { cookie: teacher.cookie },
    );
    expect(ok.status).toBe(201);
  });

  it("blocks student replies to hidden parent comments and omits replies of hidden parents from student list", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const { user: studentUser, membership: studentMem } = await fx.member(t.id, "student");
    const student = await fx.studentLogin(t, studentUser.email);

    const course = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Q&A Course", status: "published" },
    });
    await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: studentMem.id,
        courseId: course.id,
        source: "manual",
        grantedBy: teacher.user.id,
      },
    });
    const item = await systemPrisma.contentItem.create({
      data: {
        tenantId: t.id,
        courseId: course.id,
        kind: "video",
        title: "Lesson 1",
        sortOrder: 1,
        depth: 0,
        publishedAt: new Date(),
      },
    });

    // Student posts a parent question and a reply before moderation
    const qRes = await http.send(
      studentHost(t),
      "POST",
      `/api/content-items/${item.id}/comments`,
      { body: "Original question" },
      { cookie: student.cookies },
    );
    expect(qRes.status).toBe(201);
    const parentId = (qRes.body as { id: string }).id;

    const rRes = await http.send(
      studentHost(t),
      "POST",
      `/api/content-items/${item.id}/comments`,
      { body: "Reply before hiding", parentId },
      { cookie: student.cookies },
    );
    expect(rRes.status).toBe(201);
    const replyId = (rRes.body as { id: string }).id;

    // Staff hides the parent comment
    const hideRes = await http.send(
      dashboardHost,
      "PATCH",
      `/api/comments/${parentId}`,
      { hidden: true },
      { cookie: teacher.cookie },
    );
    expect(hideRes.status).toBe(200);

    // Student can no longer reply to the hidden parent
    const blockedReply = await http.send(
      studentHost(t),
      "POST",
      `/api/content-items/${item.id}/comments`,
      { body: "Sneaky reply", parentId },
      { cookie: student.cookies },
    );
    expect(blockedReply.status).toBe(400);

    // Student list hides BOTH the hidden parent and its child reply
    const studentList = await http.send(
      studentHost(t),
      "GET",
      `/api/content-items/${item.id}/comments`,
      undefined,
      { cookie: student.cookies },
    );
    expect(studentList.status).toBe(200);
    const studentIds = ((studentList.body as { items: { id: string }[] }).items).map((c) => c.id);
    expect(studentIds).not.toContain(parentId);
    expect(studentIds).not.toContain(replyId);

    // Staff still sees both for moderation
    const staffList = await http.send(
      dashboardHost,
      "GET",
      `/api/content-items/${item.id}/comments`,
      undefined,
      { cookie: teacher.cookie },
    );
    expect(staffList.status).toBe(200);
    const staffIds = ((staffList.body as { items: { id: string }[] }).items).map((c) => c.id);
    expect(staffIds).toContain(parentId);
    expect(staffIds).toContain(replyId);
  });

  it("clears terminatedAt and terminatedBy when code redemption or invitation accept reactivates an enrollment", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const { user: studentUser, membership: studentMem } = await fx.member(t.id, "student");
    const student = await fx.studentLogin(t, studentUser.email);

    const courseCode = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Code Reactivate Course", status: "published" },
    });
    const courseInv = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Invite Reactivate Course", status: "published" },
    });

    const termCode = await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: studentMem.id,
        courseId: courseCode.id,
        status: "terminated",
        source: "manual",
        grantedBy: teacher.user.id,
        terminatedAt: new Date(),
        terminatedBy: teacher.user.id,
      },
    });
    const termInv = await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: studentMem.id,
        courseId: courseInv.id,
        status: "terminated",
        source: "manual",
        grantedBy: teacher.user.id,
        terminatedAt: new Date(),
        terminatedBy: teacher.user.id,
      },
    });

    // 1. Reactivate via access code
    const batch = await systemPrisma.accessCodeBatch.create({
      data: {
        tenantId: t.id,
        courseId: courseCode.id,
        name: "Reactivate Batch",
        codeCount: 1,
        createdById: teacher.user.id,
      },
    });
    const normalizedCode = "ABCD2345EFGH";
    await systemPrisma.accessCode.create({
      data: {
        tenantId: t.id,
        batchId: batch.id,
        courseId: courseCode.id,
        codeHash: hashAccessCode(normalizedCode),
        codePrefix: "ABCD",
        serialNumber: 1,
      },
    });

    const redeemRes = await http.send(
      studentHost(t),
      "POST",
      "/api/codes/redeem",
      { code: "ABCD-2345-EFGH" },
      { cookie: student.cookies },
    );
    expect(redeemRes.status).toBe(200);

    const reactivatedCode = await systemPrisma.enrollment.findUniqueOrThrow({ where: { id: termCode.id } });
    expect(reactivatedCode.status).toBe("active");
    expect(reactivatedCode.terminatedAt).toBeNull();
    expect(reactivatedCode.terminatedBy).toBeNull();

    // 2. Reactivate via invitation accept
    const rawToken = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    await systemPrisma.invitation.create({
      data: {
        tenantId: t.id,
        email: studentUser.email,
        role: "student",
        tokenHash: createHash("sha256").update(rawToken).digest("hex"),
        courseIds: [courseInv.id],
        expiresAt: new Date(Date.now() + 3600_000),
        createdBy: teacher.user.id,
      },
    });

    const acceptRes = await http.send(
      studentHost(t),
      "POST",
      "/api/invitations/accept",
      { token: rawToken },
      { cookie: student.cookies },
    );
    expect(acceptRes.status).toBe(200);

    const reactivatedInv = await systemPrisma.enrollment.findUniqueOrThrow({ where: { id: termInv.id } });
    expect(reactivatedInv.status).toBe("active");
    expect(reactivatedInv.terminatedAt).toBeNull();
    expect(reactivatedInv.terminatedBy).toBeNull();
  });

  it("handles concurrent enrollment termination atomically with exactly one audit entry", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const { membership: studentMem } = await fx.member(t.id, "student");
    const course = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Race Term Course", status: "published" },
    });
    const enrollment = await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: studentMem.id,
        courseId: course.id,
        status: "active",
        source: "manual",
        grantedBy: teacher.user.id,
      },
    });

    const [a, b] = await Promise.all([
      http.send(dashboardHost, "DELETE", `/api/enrollments/${enrollment.id}`, undefined, {
        cookie: teacher.cookie,
      }),
      http.send(dashboardHost, "DELETE", `/api/enrollments/${enrollment.id}`, undefined, {
        cookie: teacher.cookie,
      }),
    ]);

    const statuses = [a.status, b.status].sort((x, y) => x - y);
    expect(statuses).toEqual([200, 400]);

    const audits = await systemPrisma.auditLog.findMany({
      where: { tenantId: t.id, targetId: enrollment.id, action: "enrollment.terminate" },
    });
    expect(audits).toHaveLength(1);
  });

  it("rejects cross-tenant cursor UUID on GET /api/students with 400 INVALID_CURSOR", async () => {
    const [tA, tB] = [await fx.tenant(), await fx.tenant()];
    const teacherA = await fx.staffLogin(tA, "teacher");
    const { membership: studentB } = await fx.member(tB.id, "student");

    const res = await http.send(
      dashboardHost,
      "GET",
      `/api/students?cursor=${studentB.id}`,
      undefined,
      { cookie: teacherA.cookie },
    );
    expect(res.status).toBe(400);
    expect(reasonOf(res.body)).toBe("INVALID_CURSOR");
  });

  it("returns 404 on staff GET /api/content-items/:id/access when parent course is soft-deleted", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const course = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Deleted Access Course", deletedAt: new Date() },
    });
    const asset = await systemPrisma.mediaAsset.create({
      data: {
        tenantId: t.id,
        uploadedBy: teacher.user.id,
        purpose: "content",
        status: "ready",
        storageKey: `${t.id}/deleted-course-doc.pdf`,
        originalName: "doc.pdf",
        mimeType: "application/pdf",
        fileSize: BigInt(1024),
      },
    });
    const item = await systemPrisma.contentItem.create({
      data: {
        tenantId: t.id,
        courseId: course.id,
        kind: "file",
        title: "Doc",
        assetId: asset.id,
        sortOrder: 1,
        depth: 0,
        publishedAt: new Date(),
      },
    });

    const res = await http.send(
      dashboardHost,
      "GET",
      `/api/content-items/${item.id}/access`,
      undefined,
      { cookie: teacher.cookie },
    );
    expect(res.status).toBe(404);
  });

  it("blocks attempt save/submit/review after enrollment termination or quiz deletion, enforces device tie in grace window, and scopes moveDevice session deletion to tenant", async () => {
    const [tA, tB] = [await fx.tenant(), await fx.tenant()];
    const teacherA = await fx.staffLogin(tA, "teacher");
    const { user: studentUser, membership: studentMemA } = await fx.member(tA.id, "student");
    await systemPrisma.user.update({ where: { id: studentUser.id }, data: { maxDevices: 2 } });

    // Login on Device 1 in Tenant A
    const { device: dev1Row, cookie: dev1Cookie } = await fx.device(studentUser.id);
    const dev1Login = await fx.studentLogin(tA, studentUser.email, dev1Cookie);
    expect(dev1Login.status).toBe(200);

    // Also create a second active device + a session on Tenant B using Device 1
    const { device: dev2Row } = await fx.device(studentUser.id);
    const tenantBSession = await fx.session(studentUser.id, dev1Row.id, tB.id, 3600_000);

    const course = await systemPrisma.course.create({
      data: { tenantId: tA.id, title: "Exam Security Course", status: "published" },
    });
    const enrollment = await systemPrisma.enrollment.create({
      data: {
        tenantId: tA.id,
        membershipId: studentMemA.id,
        courseId: course.id,
        status: "active",
        source: "manual",
        grantedBy: teacherA.user.id,
      },
    });

    const bank = await systemPrisma.questionBank.create({
      data: { tenantId: tA.id, title: "Bank", courseId: course.id },
    });
    const question = await systemPrisma.question.create({
      data: {
        tenantId: tA.id,
        bankId: bank.id,
        text: "2 + 2 = ?",
        type: "single",
        marks: 1,
        options: {
          create: [
            { tenantId: tA.id, text: "4", isCorrect: true, sortOrder: 0 },
            { tenantId: tA.id, text: "5", isCorrect: false, sortOrder: 1 },
          ],
        },
      },
      include: { options: true },
    });

    const quiz = await systemPrisma.quiz.create({
      data: {
        tenantId: tA.id,
        courseId: course.id,
        title: "Hardened Exam",
        durationMin: 30,
        passMark: 50,
        maxAttempts: 2,
        gradeRelease: "on_submit",
        reviewMode: "full",
        opensAt: new Date(Date.now() - 60_000),
        closesAt: new Date(Date.now() + 3600_000),
        publishedAt: new Date(Date.now() - 60_000),
        quizQuestions: { create: [{ tenantId: tA.id, questionId: question.id, sortOrder: 0 }] },
      },
    });

    // Start attempt on Device 1
    const startRes = await http.send(
      studentHost(tA),
      "POST",
      `/api/quizzes/${quiz.id}/attempts`,
      {},
      { cookie: dev1Login.cookies },
    );
    expect(startRes.status).toBe(201);
    const attemptId = (startRes.body as { id: string }).id;
    const correctOptionId = question.options.find((o) => o.isCorrect)!.id;

    // 1. Move attempt to Device 2 -> deletes Device 1 session on Tenant A, preserves Tenant B session
    const moveRes = await http.send(
      dashboardHost,
      "POST",
      `/api/attempts/${attemptId}/move-device`,
      { deviceId: dev2Row.id, reason: "Lost laptop" },
      { cookie: teacherA.cookie },
    );
    expect(moveRes.status).toBe(200);
    expect(
      await systemPrisma.session.findUnique({ where: { id: tenantBSession.id } }),
    ).not.toBeNull();

    // 2. Grace-window device tie on GET /api/attempts/:id:
    // Move deadline 3s into the past (still inside the 10s grace window). Device 1 (not attempt.deviceId)
    // must get 403 ATTEMPT_DEVICE_MISMATCH.
    const freshDev1Session = await fx.studentLogin(tA, studentUser.email, dev1Cookie);
    expect(freshDev1Session.status).toBe(200);
    await systemPrisma.attempt.update({
      where: { id: attemptId },
      data: { deadlineAt: new Date(Date.now() - 3_000) },
    });
    const graceRead = await http.send(
      studentHost(tA),
      "GET",
      `/api/attempts/${attemptId}`,
      undefined,
      { cookie: freshDev1Session.cookies },
    );
    expect(graceRead.status).toBe(403);
    expect(reasonOf(graceRead.body)).toBe(AttemptReasonCode.ATTEMPT_DEVICE_MISMATCH);

    // Restore deadline & tie attempt back to Device 1 so we can test enrollment termination & deletion
    await systemPrisma.attempt.update({
      where: { id: attemptId },
      data: { deadlineAt: new Date(Date.now() + 30 * 60_000), deviceId: dev1Row.id },
    });

    // 3. Terminate enrollment mid-attempt -> saveAnswer & submit must both fail with 403
    await systemPrisma.enrollment.update({
      where: { id: enrollment.id },
      data: { status: "terminated", terminatedAt: new Date(), terminatedBy: teacherA.user.id },
    });

    const saveAfterTerm = await http.send(
      studentHost(tA),
      "PUT",
      `/api/attempts/${attemptId}/answers/${question.id}`,
      { selectedOptionIds: [correctOptionId] },
      { cookie: freshDev1Session.cookies },
    );
    expect(saveAfterTerm.status).toBe(403);

    const submitAfterTerm = await http.send(
      studentHost(tA),
      "POST",
      `/api/attempts/${attemptId}/submit`,
      {},
      { cookie: freshDev1Session.cookies },
    );
    expect(submitAfterTerm.status).toBe(403);

    // Re-activate enrollment, submit normally, then terminate -> getReview must fail with 403
    await systemPrisma.enrollment.update({
      where: { id: enrollment.id },
      data: { status: "active", terminatedAt: null, terminatedBy: null },
    });
    expect(
      (
        await http.send(
          studentHost(tA),
          "POST",
          `/api/attempts/${attemptId}/submit`,
          {},
          { cookie: freshDev1Session.cookies },
        )
      ).status,
    ).toBe(200);

    await systemPrisma.enrollment.update({
      where: { id: enrollment.id },
      data: { status: "terminated", terminatedAt: new Date(), terminatedBy: teacherA.user.id },
    });
    const reviewAfterTerm = await http.send(
      studentHost(tA),
      "GET",
      `/api/attempts/${attemptId}/review`,
      undefined,
      { cookie: freshDev1Session.cookies },
    );
    expect(reviewAfterTerm.status).toBe(403);

    // Re-activate enrollment but soft-delete the quiz -> getReview must return 404
    await systemPrisma.enrollment.update({
      where: { id: enrollment.id },
      data: { status: "active", terminatedAt: null, terminatedBy: null },
    });
    await systemPrisma.quiz.update({
      where: { id: quiz.id },
      data: { deletedAt: new Date() },
    });
    const reviewAfterQuizDelete = await http.send(
      studentHost(tA),
      "GET",
      `/api/attempts/${attemptId}/review`,
      undefined,
      { cookie: freshDev1Session.cookies },
    );
    expect(reviewAfterQuizDelete.status).toBe(404);
  });

  it("hardens scheduled jobs: skips soft-deleted courses & terminated/suspended recipients, and claims pending uploads before R2 delete", async () => {
    const jobs = http.app.get(JobsService);
    const storage = http.app.get(StorageService);
    const t = await fx.tenant();
    const teacher = await fx.member(t.id, "teacher");
    const activeStudent = await fx.member(t.id, "student");
    const suspendedStudent = await fx.member(t.id, "student");
    const terminatedStudent = await fx.member(t.id, "student");

    await systemPrisma.membership.update({
      where: { id: suspendedStudent.membership.id },
      data: { status: "suspended" },
    });

    // 1. Quiz in a soft-deleted course must NOT trigger exam-opening or grade-release notifications
    const deletedCourse = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Deleted Jobs Course", deletedAt: new Date() },
    });
    await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: activeStudent.membership.id,
        courseId: deletedCourse.id,
        source: "manual",
        grantedBy: teacher.user.id,
      },
    });
    const deletedCourseQuiz = await systemPrisma.quiz.create({
      data: {
        tenantId: t.id,
        courseId: deletedCourse.id,
        title: "Deleted Course Quiz",
        durationMin: 30,
        passMark: 50,
        gradeRelease: "on_close",
        opensAt: new Date(Date.now() - 3600_000),
        closesAt: new Date(Date.now() - 60_000),
        publishedAt: new Date(Date.now() - 7200_000),
      },
    });
    const { device: activeDev } = await fx.device(activeStudent.user.id);
    await systemPrisma.attempt.create({
      data: {
        tenantId: t.id,
        quizId: deletedCourseQuiz.id,
        membershipId: activeStudent.membership.id,
        deviceId: activeDev.id,
        attemptNo: 1,
        deadlineAt: new Date(Date.now() - 120_000),
        submittedAt: new Date(Date.now() - 120_000),
        maxScore: 10,
        score: 9,
        passed: true,
        snapshot: {},
      },
    });

    // 2. Live course quiz with active, suspended, and terminated students who all submitted
    const liveCourse = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Live Jobs Course", status: "published" },
    });
    await systemPrisma.enrollment.createMany({
      data: [
        {
          tenantId: t.id,
          membershipId: activeStudent.membership.id,
          courseId: liveCourse.id,
          status: "active",
          source: "manual",
          grantedBy: teacher.user.id,
        },
        {
          tenantId: t.id,
          membershipId: suspendedStudent.membership.id,
          courseId: liveCourse.id,
          status: "active",
          source: "manual",
          grantedBy: teacher.user.id,
        },
        {
          tenantId: t.id,
          membershipId: terminatedStudent.membership.id,
          courseId: liveCourse.id,
          status: "terminated",
          source: "manual",
          grantedBy: teacher.user.id,
          terminatedAt: new Date(),
          terminatedBy: teacher.user.id,
        },
      ],
    });
    const liveQuiz = await systemPrisma.quiz.create({
      data: {
        tenantId: t.id,
        courseId: liveCourse.id,
        title: "Live Eligibility Quiz",
        durationMin: 30,
        passMark: 50,
        gradeRelease: "on_close",
        opensAt: new Date(Date.now() - 3600_000),
        closesAt: new Date(Date.now() - 60_000),
        publishedAt: new Date(Date.now() - 7200_000),
        openingNotifiedAt: new Date(Date.now() - 3600_000),
      },
    });
    const { device: suspDev } = await fx.device(suspendedStudent.user.id);
    const { device: termDev } = await fx.device(terminatedStudent.user.id);
    await systemPrisma.attempt.createMany({
      data: [
        {
          tenantId: t.id,
          quizId: liveQuiz.id,
          membershipId: activeStudent.membership.id,
          deviceId: activeDev.id,
          attemptNo: 1,
          deadlineAt: new Date(Date.now() - 120_000),
          submittedAt: new Date(Date.now() - 120_000),
          maxScore: 10,
          score: 8,
          passed: true,
          snapshot: {},
        },
        {
          tenantId: t.id,
          quizId: liveQuiz.id,
          membershipId: suspendedStudent.membership.id,
          deviceId: suspDev.id,
          attemptNo: 1,
          deadlineAt: new Date(Date.now() - 120_000),
          submittedAt: new Date(Date.now() - 120_000),
          maxScore: 10,
          score: 8,
          passed: true,
          snapshot: {},
        },
        {
          tenantId: t.id,
          quizId: liveQuiz.id,
          membershipId: terminatedStudent.membership.id,
          deviceId: termDev.id,
          attemptNo: 1,
          deadlineAt: new Date(Date.now() - 120_000),
          submittedAt: new Date(Date.now() - 120_000),
          maxScore: 10,
          score: 8,
          passed: true,
          snapshot: {},
        },
      ],
    });

    await jobs.notifyExamOpenings();
    await jobs.notifyGradeReleases();

    // Deleted course quiz stayed un-notified
    const refreshedDeleted = await systemPrisma.quiz.findUniqueOrThrow({
      where: { id: deletedCourseQuiz.id },
    });
    expect(refreshedDeleted.openingNotifiedAt).toBeNull();
    expect(refreshedDeleted.releaseNotifiedAt).toBeNull();

    // Live quiz notified ONLY the active enrolled student
    const activeNotes = await systemPrisma.notification.findMany({
      where: { userId: activeStudent.user.id, type: "grade_released" },
    });
    const suspNotes = await systemPrisma.notification.findMany({
      where: { userId: suspendedStudent.user.id, type: "grade_released" },
    });
    const termNotes = await systemPrisma.notification.findMany({
      where: { userId: terminatedStudent.user.id, type: "grade_released" },
    });
    expect(activeNotes).toHaveLength(1);
    expect(suspNotes).toHaveLength(0);
    expect(termNotes).toHaveLength(0);

    // 3. failStalePendingUploads claims DB before storage.delete: simulate racing confirm()
    const staleAsset = await systemPrisma.mediaAsset.create({
      data: {
        tenantId: t.id,
        uploadedBy: teacher.user.id,
        purpose: "content",
        status: "pending",
        storageKey: `${t.id}/race-upload-${randomUUID().slice(0, 8)}.pdf`,
        originalName: "race.pdf",
        mimeType: "application/pdf",
        fileSize: BigInt(512),
        createdAt: new Date(Date.now() - 48 * 3600_000),
      },
    });
    const deleteSpy = vi.spyOn(storage, "delete").mockResolvedValue(undefined);
    const origUpdateMany = systemPrisma.mediaAsset.updateMany.bind(systemPrisma.mediaAsset);
    const updateSpy = vi
      .spyOn(systemPrisma.mediaAsset, "updateMany")
      .mockImplementation(async (args) => {
        // Flip the asset to ready right before the job's conditional pending->failed claim runs
        if (args?.where && "id" in args.where && args.where.id === staleAsset.id) {
          await systemPrisma.mediaAsset.update({
            where: { id: staleAsset.id },
            data: { status: "ready" },
          });
        }
        return origUpdateMany(args);
      });
    try {
      await jobs.failStalePendingUploads();
      expect(deleteSpy).not.toHaveBeenCalledWith("private", staleAsset.storageKey);
      const after = await systemPrisma.mediaAsset.findUniqueOrThrow({ where: { id: staleAsset.id } });
      expect(after.status).toBe("ready");
    } finally {
      updateSpy.mockRestore();
      deleteSpy.mockRestore();
    }
  });
});

describe("Step 11.8: Full Security Audit Hardening Regressions", () => {
  const adminHost = "admin.localhost";

  it("rejects same-site / cross-site Sec-Fetch-Site and foreign Origin on unsafe NestJS routes (CSRF)", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");

    const sameSite = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "CSRF test", body: "body" },
      { cookie: teacher.cookie, "sec-fetch-site": "same-site", origin: `http://${t.slug}.localhost:8080` },
    );
    expect(sameSite.status).toBe(403);
    expect(reasonOf(sameSite.body)).toBe("CSRF_ORIGIN_MISMATCH");

    const crossSite = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "CSRF test", body: "body" },
      { cookie: teacher.cookie, "sec-fetch-site": "cross-site", origin: "https://evil.example" },
    );
    expect(crossSite.status).toBe(403);
    expect(reasonOf(crossSite.body)).toBe("CSRF_ORIGIN_MISMATCH");

    const foreignOrigin = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "CSRF test", body: "body" },
      { cookie: teacher.cookie, origin: "http://evil.localhost:8080" },
    );
    expect(foreignOrigin.status).toBe(403);
    expect(reasonOf(foreignOrigin.body)).toBe("CSRF_ORIGIN_MISMATCH");

    const sameOrigin = await http.send(
      dashboardHost,
      "POST",
      "/api/announcements",
      { title: "Legit post", body: "body" },
      { cookie: teacher.cookie, "sec-fetch-site": "same-origin", origin: "http://dashboard.localhost:8080" },
    );
    expect(sameOrigin.status).toBe(201);
  });

  it("fails closed on admin.<root> for tenant routes while permitting GET /api/me", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");

    const tenantRouteOnAdmin = await http.send(
      adminHost,
      "GET",
      "/api/code-batches",
      undefined,
      { cookie: teacher.cookie },
    );
    expect(tenantRouteOnAdmin.status).toBe(403);
    expect(reasonOf(tenantRouteOnAdmin.body)).toBe("NO_ACCESS");

    const superAdmin = await fx.staffLogin(t, "teacher", { superAdmin: true });
    const meOnAdmin = await http.send(adminHost, "GET", "/api/me", undefined, {
      cookie: superAdmin.cookie,
    });
    expect(meOnAdmin.status).toBe(200);
  });

  it("restricts decrypted access codes to teachers only and wipes codeEncrypted on redemption", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const assistant = await fx.staffLogin(t, "assistant");
    const { user: studentUser } = await fx.member(t.id, "student");
    const student = await fx.studentLogin(t, studentUser.email);

    const course = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Code Sec Course", status: "published" },
    });

    const createRes = await http.send(
      dashboardHost,
      "POST",
      "/api/code-batches",
      { courseId: course.id, name: "Sec Batch", count: 1 },
      { cookie: teacher.cookie },
    );
    expect(createRes.status).toBe(201);
    const batchId = (createRes.body as { batch: { id: string } }).batch.id;

    // Teacher receives decrypted plaintext on unredeemed code
    const teacherList = await http.send(
      dashboardHost,
      "GET",
      `/api/code-batches/${batchId}/codes`,
      undefined,
      { cookie: teacher.cookie },
    );
    expect(teacherList.status).toBe(200);
    const teacherCode = (teacherList.body as { items: { id: string; code: string | null }[] }).items[0]!;
    expect(typeof teacherCode.code).toBe("string");

    // Assistant receives code: null (masked only)
    const assistantList = await http.send(
      dashboardHost,
      "GET",
      `/api/code-batches/${batchId}/codes`,
      undefined,
      { cookie: assistant.cookie },
    );
    expect(assistantList.status).toBe(200);
    const assistantCode = (assistantList.body as { items: { code: string | null }[] }).items[0]!;
    expect(assistantCode.code).toBeNull();

    // Redeeming wipes codeEncrypted at rest
    const redeemRes = await http.send(
      studentHost(t),
      "POST",
      "/api/codes/redeem",
      { code: teacherCode.code! },
      { cookie: student.cookies },
    );
    expect(redeemRes.status).toBe(200);
    const redeemedRow = await systemPrisma.accessCode.findUniqueOrThrow({
      where: { id: teacherCode.id },
    });
    expect(redeemedRow.codeEncrypted).toBeNull();
  });

  it("keeps manual-grade quiz review locked past closesAt until grades are explicitly released", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const { user: studentUser, membership: studentMem } = await fx.member(t.id, "student");
    const student = await fx.studentLogin(t, studentUser.email);
    const { device: dev } = await fx.device(studentUser.id);

    const course = await systemPrisma.course.create({
      data: { tenantId: t.id, title: "Manual Release Course", status: "published" },
    });
    await systemPrisma.enrollment.create({
      data: {
        tenantId: t.id,
        membershipId: studentMem.id,
        courseId: course.id,
        source: "manual",
        grantedBy: teacher.user.id,
      },
    });
    const quiz = await systemPrisma.quiz.create({
      data: {
        tenantId: t.id,
        courseId: course.id,
        title: "Manual Hold Exam",
        durationMin: 30,
        passMark: 50,
        gradeRelease: "manual",
        reviewMode: "full",
        opensAt: new Date(Date.now() - 7200_000),
        closesAt: new Date(Date.now() - 60_000), // already closed
        gradesReleasedAt: null, // NOT yet released
        publishedAt: new Date(Date.now() - 7200_000),
      },
    });
    const attempt = await systemPrisma.attempt.create({
      data: {
        tenantId: t.id,
        quizId: quiz.id,
        membershipId: studentMem.id,
        deviceId: dev.id,
        attemptNo: 1,
        deadlineAt: new Date(Date.now() - 120_000),
        submittedAt: new Date(Date.now() - 120_000),
        maxScore: 10,
        score: 9,
        passed: true,
        snapshot: { questions: [] },
      },
    });

    const listRes = await http.send(studentHost(t), "GET", "/api/me/quizzes", undefined, {
      cookie: student.cookies,
    });
    expect(listRes.status).toBe(200);
    const entry = (
      listRes.body as {
        items: {
          id: string;
          attempts: { id: string; reviewReleased: boolean; gradesReleased: boolean; score: number | null }[];
        }[];
      }
    ).items.find((q) => q.id === quiz.id);
    const attemptSummary = entry?.attempts.find((a) => a.id === attempt.id);
    expect(attemptSummary?.gradesReleased).toBe(false);
    expect(attemptSummary?.reviewReleased).toBe(false);
    expect(attemptSummary?.score).toBeNull();

    const reviewRes = await http.send(
      studentHost(t),
      "GET",
      `/api/attempts/${attempt.id}/review`,
      undefined,
      { cookie: student.cookies },
    );
    expect(reviewRes.status).toBe(403);
    expect(reasonOf(reviewRes.body)).toBe(AttemptReasonCode.REVIEW_NOT_RELEASED);
  });

  it("rate-limits resend-verification to 5 requests per minute", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const { user: pendingStudent, membership: pendingMem } = await fx.member(t.id, "student");
    await systemPrisma.user.update({
      where: { id: pendingStudent.id },
      data: { status: "pending", emailVerified: false },
    });

    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await http.send(
        dashboardHost,
        "POST",
        `/api/students/${pendingMem.id}/resend-verification`,
        {},
        { cookie: teacher.cookie },
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it("enforces 12-char staff password on query-token reset-password, hardens change-password & update-user, and evicts sessions/push tokens on admin suspend", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const superAdmin = await fx.staffLogin(t, "teacher", { superAdmin: true });

    // 1. Query-string reset-password token still enforces 12-char staff policy
    const rawResetToken = `sec-reset-${randomUUID().replace(/-/g, "")}`;
    await systemPrisma.verification.create({
      data: {
        id: randomUUID(),
        identifier: `reset-password:${rawResetToken}`,
        value: teacher.user.id,
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    const weakReset = await http.send(
      dashboardHost,
      "POST",
      `/api/auth/reset-password?token=${encodeURIComponent(rawResetToken)}`,
      { newPassword: "Short123" },
    );
    expect(weakReset.status).toBe(400);

    // 2. change-password rejects SAME_PASSWORD and revokes other sessions unconditionally
    const secondStaffSession = await systemPrisma.session.create({
      data: {
        userId: teacher.user.id,
        token: randomUUID(),
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });
    const samePw = await http.send(
      dashboardHost,
      "POST",
      "/api/auth/change-password",
      { currentPassword: PASSWORD, newPassword: PASSWORD },
      { cookie: teacher.cookie },
    );
    expect(samePw.status).toBe(400);

    const newStaffPw = "NewHardenedStaffPass123!";
    const okChange = await http.send(
      dashboardHost,
      "POST",
      "/api/auth/change-password",
      { currentPassword: PASSWORD, newPassword: newStaffPw, revokeOtherSessions: false },
      { cookie: teacher.cookie },
    );
    expect(okChange.status).toBe(200);
    expect(
      await systemPrisma.session.findUnique({ where: { id: secondStaffSession.id } }),
    ).toBeNull();

    // 3. update-user validates name length and image origin, and requires device cookie for students
    const badName = await http.send(
      dashboardHost,
      "POST",
      "/api/auth/update-user",
      { name: "x".repeat(121) },
      { cookie: teacher.cookie },
    );
    expect(badName.status).toBe(400);

    const badImg = await http.send(
      dashboardHost,
      "POST",
      "/api/auth/update-user",
      { image: "javascript:alert(1)" },
      { cookie: teacher.cookie },
    );
    expect(badImg.status).toBe(400);

    const { user: stuUser } = await fx.member(t.id, "student");
    const stuLogin = await fx.studentLogin(t, stuUser.email);
    expect(stuLogin.status).toBe(200);
    // Strip the device cookie, keeping only the session cookie
    const sessionOnlyCookie = stuLogin.cookies
      .split(";")
      .map((s) => s.trim())
      .filter((c) => !c.startsWith("__Secure-lms_device=") && !c.startsWith("lms_device="))
      .join("; ");
    const noDeviceUpdate = await http.send(
      studentHost(t),
      "POST",
      "/api/auth/update-user",
      { name: "No Device" },
      { cookie: sessionOnlyCookie },
    );
    expect(noDeviceUpdate.status).toBe(403);

    // Student voluntary password change with revokeOtherSessions: true succeeds without stripping deviceId
    const stuChange = await http.send(
      studentHost(t),
      "POST",
      "/api/auth/change-password",
      { currentPassword: PASSWORD, newPassword: "NewStudentPass123!", revokeOtherSessions: true },
      { cookie: stuLogin.cookies },
    );
    expect(stuChange.status).toBe(200);
    const stuSessions = await systemPrisma.session.findMany({ where: { userId: stuUser.id } });
    expect(stuSessions.length).toBeGreaterThanOrEqual(1);
    expect(stuSessions.every((s) => s.deviceId !== null)).toBe(true);

    // 4. Admin suspending a membership evicts its sessions and push tokens
    const assistant = await fx.staffLogin(t, "assistant");
    const assistantMem = await systemPrisma.membership.findUniqueOrThrow({
      where: { tenantId_userId: { tenantId: t.id, userId: assistant.user.id } },
    });
    await systemPrisma.pushToken.create({
      data: {
        tenantId: t.id,
        userId: assistant.user.id,
        token: `fcm-suspend-test-${randomUUID()}`,
      },
    });
    const suspendRes = await http.send(
      adminHost,
      "PATCH",
      `/api/admin/tenants/${t.id}/members/${assistantMem.id}`,
      { status: "suspended" },
      { cookie: superAdmin.cookie },
    );
    expect(suspendRes.status).toBe(200);

    expect(
      await systemPrisma.session.count({ where: { userId: assistant.user.id } }),
    ).toBe(0);
    expect(
      await systemPrisma.pushToken.count({ where: { userId: assistant.user.id, tenantId: t.id } }),
    ).toBe(0);
  });
});
