// 10S.11 (FR-T10, owner 2026-12-01): teacher sites have informational public pages only. No route
// shows an academy's courses without a session. The one exception is the invitation check, which
// shows the holder of a valid link the titles of that invitation's courses only.
import { randomUUID } from "node:crypto";
import { getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { guardMetadata, handlerKey, nestOperations } from "../openapi/document.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const fx = studentFixtures("NoCatalogPassword123!");
const WITH_BODY = new Set(["post", "put", "patch"]);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

async function academyWithCourses() {
  const t = await fx.tenant();
  const tag = randomUUID().slice(0, 8);
  const course = (title: string, status: "published" | "draft" | "archived") =>
    systemPrisma.course.create({ data: { tenantId: t.id, title, status, description: `About ${title}` } });
  const invited = await course(`Invited course ${tag}`, "published");
  const other = await course(`Other course ${tag}`, "published");
  const draft = await course(`Draft course ${tag}`, "draft");
  const archived = await course(`Archived course ${tag}`, "archived");
  return { t, invited, other, all: [invited, other, draft, archived] };
}

const leaks = (body: unknown, courses: { id: string; title: string }[]) => {
  const text = JSON.stringify(body ?? null);
  return courses.filter((c) => text.includes(c.id) || text.includes(c.title)).map((c) => c.title);
};

describe("no public course data on teacher sites (10S.11)", () => {
  it("no public route shows any course of the academy without a session", async () => {
    const { t, all } = await academyWithCourses();
    const guards = guardMetadata(http.app);
    const routes = nestOperations(SwaggerModule.createDocument(http.app, new DocumentBuilder().build()));
    const failures: string[] = [];
    let checked = 0;
    for (const [id, path, method] of routes) {
      if (!guards.get(handlerKey(id))!.isPublic) continue;
      checked++;
      const url = path.replace(/\{[^}]+\}/g, () => randomUUID());
      const res = await http.send(`${t.slug}.localhost`, method.toUpperCase(), url, WITH_BODY.has(method) ? {} : undefined);
      const found = leaks(res.body, all);
      if (found.length) failures.push(`${id} (${res.status}) shows ${found.join(", ")}`);
    }
    expect(checked).toBeGreaterThan(8);
    expect(failures).toEqual([]);

    // The informational settings carry no course data either.
    const settings = await http.send(`${t.slug}.localhost`, "GET", "/api/public/settings");
    expect(settings.status).toBe(200);
    expect(leaks(settings.body, all)).toEqual([]);
  });

  it("the course list needs a staff session on the dashboard", async () => {
    const { t, all } = await academyWithCourses();
    const anon = await http.send(`${t.slug}.localhost`, "GET", "/api/courses");
    expect(anon.status).toBe(401);
    expect(leaks(anon.body, all)).toEqual([]);

    const { user } = await fx.member(t.id, "student");
    const login = await fx.studentLogin(t, user.email);
    expect(login.status).toBe(200);
    const asStudent = await http.send(`${t.slug}.localhost`, "GET", "/api/courses", undefined, {
      cookie: login.cookies,
    });
    expect(asStudent.status).toBe(403);
    expect(leaks(asStudent.body, all)).toEqual([]);

    const teacher = await fx.staffLogin(t, "teacher");
    const staff = await http.send("dashboard.localhost", "GET", "/api/courses", undefined, { cookie: teacher.cookie });
    expect(staff.status).toBe(200);
    expect(leaks(staff.body, all).length).toBe(4);
  });

  it("the invitation check shows only the titles of that invitation's courses, and only with its token", async () => {
    const { t, invited, all } = await academyWithCourses();
    const teacher = await fx.staffLogin(t, "teacher");
    const email = `inv-${randomUUID().slice(0, 8)}@example.com`;
    const created = await http.send(
      "dashboard.localhost",
      "POST",
      "/api/invitations",
      { email, role: "student", courseIds: [invited.id] },
      { cookie: teacher.cookie },
    );
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const token = getLastSentEmail(email)!.token!;

    const check = await http.send(`${t.slug}.localhost`, "GET", `/api/invitations/check?token=${token}`);
    expect(check.status).toBe(200);
    expect(leaks(check.body, all)).toEqual([invited.title]);

    const wrong = await http.send(`${t.slug}.localhost`, "GET", `/api/invitations/check?token=${randomUUID()}${randomUUID()}`);
    expect(leaks(wrong.body, all)).toEqual([]);
  });
});
