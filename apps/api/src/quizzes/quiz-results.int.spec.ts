// Step 8.11: quiz results for staff, "open the review now" and the list's attempt counts.
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode, QuizReasonCode, type QuizResponse, type QuizResultsResponse } from "@itqan/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const fx = studentFixtures("ResultsPass123!");
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const reasonOf = (body: unknown) => (body as { reason?: string })?.reason;

/** A teacher of another academy, for the isolation checks. */
async function otherTeacher() {
  const t = await fx.tenant();
  const teacher = await fx.staffLogin(t, "teacher");
  return (method: string, path: string) => http.send(`${t.slug}.localhost`, method, `/api${path}`, undefined, { cookie: teacher.cookie });
}

async function setup() {
  const t = await fx.tenant();
  const teacher = await fx.staffLogin(t, "teacher");
  const assistant = await fx.staffLogin(t, "assistant");
  const as = (cookie: string) => (method: string, path: string, body?: unknown) =>
    http.send(`${t.slug}.localhost`, method, `/api${path}`, body, { cookie });
  const asTeacher = as(teacher.cookie);

  const course = (await asTeacher("POST", "/courses", { title: "Results Course" })).body as { id: string };
  await systemPrisma.course.update({ where: { id: course.id }, data: { status: "published" } });
  const bank = (await asTeacher("POST", "/question-banks", { courseId: course.id, title: "Bank" })).body as { id: string };
  const q = async (text: string) =>
    (
      (await asTeacher("POST", `/question-banks/${bank.id}/questions`, {
        type: "single",
        text,
        marks: 5,
        difficulty: "easy",
        options: [
          { text: "Wrong", isCorrect: false },
          { text: "Right", isCorrect: true },
        ],
      })).body as { id: string; options: { id: string; isCorrect: boolean }[] }
    );
  const q1 = await q("Question 1");
  const q2 = await q("Question 2");

  // Three enrolled students; each signs in on one device.
  const students = [];
  for (let i = 0; i < 3; i++) {
    const s = await fx.member(t.id, "student", { maxDevices: 2 });
    await systemPrisma.enrollment.create({
      data: { tenantId: t.id, membershipId: s.membership.id, courseId: course.id, status: "active", source: "invitation", grantedBy: teacher.user.id },
    });
    const login = await fx.studentLogin(t, s.user.email);
    students.push({ ...s, call: as(login.cookies) });
  }

  const quiz = async (extra: Record<string, unknown> = {}) => {
    const now = Date.now();
    const res = await asTeacher("POST", "/quizzes", {
      courseId: course.id,
      title: "Results Quiz",
      durationMin: 30,
      passMark: 50,
      selection: "manual",
      questionIds: [q1.id, q2.id],
      gradeRelease: "manual",
      opensAt: new Date(now - 60_000).toISOString(),
      closesAt: new Date(now + 3_600_000).toISOString(),
      ...extra,
    });
    const id = (res.body as { id: string }).id;
    expect((await asTeacher("POST", `/quizzes/${id}/publish`)).status).toBe(200);
    return id;
  };
  const right = (question: typeof q1) => question.options.find((o) => o.isCorrect)!.id;

  return { t, teacher, assistant, asTeacher, asAssistant: as(assistant.cookie), course, q1, q2, right, students, quiz };
}

describe("GET /quizzes/:id/results (step 8.11)", () => {
  it("gives staff every attempt with its state, score and the student's other devices, plus the numbers", async () => {
    const s = await setup();
    const quizId = await s.quiz();
    const [a, b, c] = s.students;

    // a: full marks, submitted.
    const aId = ((await a.call("POST", `/quizzes/${quizId}/attempts`)).body as { id: string }).id;
    await a.call("PUT", `/attempts/${aId}/answers/${s.q1.id}`, { selectedOptionIds: [s.right(s.q1)] });
    await a.call("PUT", `/attempts/${aId}/answers/${s.q2.id}`, { selectedOptionIds: [s.right(s.q2)] });
    expect((await a.call("POST", `/attempts/${aId}/submit`)).status).toBe(200);

    // b: started and ran out of time without submitting; the results hand it in at the deadline.
    const bId = ((await b.call("POST", `/quizzes/${quizId}/attempts`)).body as { id: string }).id;
    await b.call("PUT", `/attempts/${bId}/answers/${s.q1.id}`, { selectedOptionIds: [s.right(s.q1)] });
    const past = new Date(Date.now() - 5 * 60_000);
    await systemPrisma.attempt.update({ where: { id: bId }, data: { deadlineAt: past } });

    // c: answering now, with a second device to move to.
    const cId = ((await c.call("POST", `/quizzes/${quizId}/attempts`)).body as { id: string }).id;
    const spare = await fx.device(c.user.id, "active");

    const res = await s.asTeacher("GET", `/quizzes/${quizId}/results`);
    expect(res.status).toBe(200);
    const r = res.body as QuizResultsResponse;
    expect(r).toMatchObject({ enrolled: 3, submitted: 2, live: 1, passed: 2, average: 7.5, maxScore: 10 });

    const byId = new Map(r.attempts.map((x) => [x.attemptId, x]));
    expect(byId.get(aId)).toMatchObject({ state: "submitted", score: 10, maxScore: 10, passed: true, attemptNo: 1, otherDevices: [] });
    expect(byId.get(aId)!.student).toEqual({ name: a.user.name, email: a.user.email });
    // Staff see the score although the grades are not released yet (manual).
    expect(byId.get(bId)).toMatchObject({ state: "auto", score: 5, passed: true });
    expect(byId.get(bId)!.submittedAt).toBe(past.toISOString());
    expect(byId.get(cId)).toMatchObject({ state: "live", score: null, submittedAt: null });
    expect(byId.get(cId)!.otherDevices).toEqual([{ id: spare.device.id, userAgent: null }]);
    // Newest first.
    expect(r.attempts.map((x) => x.attemptId)).toEqual([cId, bId, aId]);

    // The assistant sees the same; students and other academies do not.
    expect((await s.asAssistant("GET", `/quizzes/${quizId}/results`)).status).toBe(200);
    const asStudent = await a.call("GET", `/quizzes/${quizId}/results`);
    expect(asStudent.status).toBe(403);
    expect(reasonOf(asStudent.body)).toBe(AccessReasonCode.ROLE_FORBIDDEN);
    const leak = await (await otherTeacher())("GET", `/quizzes/${quizId}/results`);
    expect(leak.status).toBe(404);
    expect(reasonOf(leak.body)).toBe(QuizReasonCode.QUIZ_NOT_FOUND);
  }, 60_000);

  it("is empty but complete for a quiz nobody has started", async () => {
    const s = await setup();
    const quizId = await s.quiz();
    const r = (await s.asTeacher("GET", `/quizzes/${quizId}/results`)).body as QuizResultsResponse;
    expect(r).toEqual({ quizId, enrolled: 3, submitted: 0, live: 0, passed: 0, average: null, maxScore: null, attempts: [] });
  });
});

describe("POST /quizzes/:id/open-review (step 8.11)", () => {
  it("opens the review now, writes the audit log and stays inside the academy", async () => {
    const s = await setup();
    const quizId = await s.quiz({ reviewReleaseAt: new Date(Date.now() + 86_400_000).toISOString() });
    const before = Date.now();
    const res = await s.asAssistant("POST", `/quizzes/${quizId}/open-review`);
    expect(res.status).toBe(200);
    const at = new Date((res.body as QuizResponse).reviewReleaseAt!).getTime();
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now());

    const log = await systemPrisma.auditLog.findFirst({ where: { tenantId: s.t.id, action: "quiz.open_review", targetId: quizId } });
    expect(log?.actorUserId).toBe(s.assistant.user.id);

    expect((await s.students[0].call("POST", `/quizzes/${quizId}/open-review`)).status).toBe(403);
    const leak = await (await otherTeacher())("POST", `/quizzes/${quizId}/open-review`);
    expect(leak.status).toBe(404);
    expect(reasonOf(leak.body)).toBe(QuizReasonCode.QUIZ_NOT_FOUND);
  });
});

describe("GET /quizzes attempt counts (step 8.11)", () => {
  it("counts enrolled students, students who submitted and attempts running now", async () => {
    const s = await setup();
    const quizId = await s.quiz();
    const idle = await s.quiz({ title: "Nobody yet" });
    const [a, b] = s.students;
    const aId = ((await a.call("POST", `/quizzes/${quizId}/attempts`)).body as { id: string }).id;
    await a.call("POST", `/attempts/${aId}/submit`);
    await b.call("POST", `/quizzes/${quizId}/attempts`);

    const list = (await s.asTeacher("GET", "/quizzes")).body as QuizResponse[];
    expect(list.find((z) => z.id === quizId)!.attempts).toEqual({ enrolled: 3, submitted: 1, live: 1 });
    expect(list.find((z) => z.id === idle)!.attempts).toEqual({ enrolled: 3, submitted: 0, live: 0 });
    // GET /quizzes/:id does not count.
    expect((await s.asTeacher("GET", `/quizzes/${quizId}`)).body).not.toHaveProperty("attempts");
  });
});
