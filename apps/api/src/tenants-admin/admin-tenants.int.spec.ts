import { randomUUID } from "node:crypto";
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "SuperAdminPassword123!";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
});

afterAll(async () => {
  await http?.close();
  await systemPrisma.tenant.deleteMany({
    where: { slug: { startsWith: "alpha-" } },
  });
  await systemPrisma.tenant.deleteMany({
    where: { slug: { startsWith: "beta-" } },
  });
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const asAdmin = (cookie: string, method: string, path: string, body?: unknown) =>
  http.send("admin.localhost", method, `/api${path}`, body, { cookie });
const anon = (host: string, method: string, path: string, body?: unknown) =>
  http.send(host, method, `/api${path}`, body);

const reasonOf = (body: unknown) => (body as { reason?: string })?.reason;

describe("Super Admin Tenant API (Integration — Step 6.11a)", () => {
  describe("POST /api/admin/tenants (Creation & Instant Host Resolution)", () => {
    it("allows super admin to create a tenant and resolves its host immediately over HTTP (Done Condition)", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const slug = `alpha-${randomUUID().slice(0, 6)}`;
      const teacherEmail = `teacher-${randomUUID().slice(0, 8)}@example.com`;

      const res = await asAdmin(admin.cookie, "POST", "/admin/tenants", {
        audience: "school",
        name: "Alpha Physics Academy",
        slug,
        teacherEmail,
        teacherName: "Ustaz Alpha",
        temporaryPassword: "AlphaPassword123!",
      });

      expect(res.status).toBe(201);
      const body = res.body as {
        id: string;
        slug: string;
        name: string;
        status: string;
        teachers: { name: string; email: string; status: string }[];
        assistantCount: number;
        studentCount: number;
        usage: { studentCount: number; courseCount: number; storageBytes: number };
        existingUserLinked: boolean;
      };

      expect(body.slug).toBe(slug);
      expect(body.name).toBe("Alpha Physics Academy");
      expect(body.status).toBe("active");
      expect(body.teachers).toEqual([expect.objectContaining({ email: teacherEmail, status: "active" })]);
      expect(body.assistantCount).toBe(0);
      expect(body.studentCount).toBe(0);
      expect(body.teachers[0]!.name).toBe("Ustaz Alpha");
      expect(body.usage).toEqual({ studentCount: 0, courseCount: 0, storageBytes: 0 });
      expect(body.existingUserLinked).toBe(false);

      // Verify audit log
      const audit = await systemPrisma.auditLog.findFirst({
        where: {
          action: "tenant.create",
          targetId: body.id,
        },
      });
      expect(audit).not.toBeNull();
      expect(audit?.actorUserId).toBe(admin.user.id);

      // Done condition: Send HTTP request to the newly created tenant's host
      // and verify that the hostname resolves cleanly through TenantMiddleware
      const hostProbe = await http.send(`${slug}.localhost`, "GET", "/api/health");
      expect(hostProbe.status).toBe(200);

      // Clean up created tenant
      await systemPrisma.tenant.deleteMany({ where: { slug } });
      await systemPrisma.user.deleteMany({ where: { email: teacherEmail } });
    });

    it("links an existing account with no academy as primary teacher without altering credentials", async () => {
      const tA = await fx.tenant();
      const admin = await fx.staffLogin(tA, "teacher", { superAdmin: true });

      // 10S.3: only an account that belongs to no tenant can be linked (one email, one academy).
      const user = await fx.user();

      const slug = `beta-${randomUUID().slice(0, 6)}`;
      const res = await asAdmin(admin.cookie, "POST", "/admin/tenants", {
        audience: "school",
        name: "Beta Academy",
        slug,
        teacherEmail: user.email,
        temporaryPassword: "IrrelevantPassword999!",
      });

      expect(res.status).toBe(201);
      const body = res.body as { existingUserLinked: boolean; teachers: { id: string }[] };
      expect(body.existingUserLinked).toBe(true);
      expect(body.teachers[0]!.id).toBe(user.id);

      // Verify user has teacher membership on the new tenant
      const memberB = await systemPrisma.membership.findFirst({
        where: { tenant: { slug }, userId: user.id },
      });
      expect(memberB?.role).toBe("teacher");

      // Clean up
      await systemPrisma.tenant.deleteMany({ where: { slug } });
    });

    it("rejects duplicate slug with 409 SLUG_ALREADY_EXISTS", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const res = await asAdmin(admin.cookie, "POST", "/admin/tenants", {
        audience: "school",
        name: "Duplicate Academy",
        slug: t.slug,
        teacherEmail: "new-teacher@example.com",
        temporaryPassword: "Password123!",
      });

      expect(res.status).toBe(409);
      expect((res.body as { code?: string }).code).toBe("SLUG_ALREADY_EXISTS");
    });

    it("rejects reserved subdomains with 400 INVALID_BODY", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      for (const reserved of ["admin", "api", "app", "www", "localhost", "support"]) {
        const res = await asAdmin(admin.cookie, "POST", "/admin/tenants", {
          audience: "school",
          name: "Reserved Tenant",
          slug: reserved,
          teacherEmail: "teacher@example.com",
          temporaryPassword: "Password123!",
        });
        expect(res.status).toBe(400);
        expect(reasonOf(res.body)).toBe("INVALID_BODY");
      }
    });

    it("rejects invalid slug format with 400", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      for (const badSlug of ["-leading", "trailing-", "UPPERCASE", "ab", "a--b"]) {
        const res = await asAdmin(admin.cookie, "POST", "/admin/tenants", {
          audience: "school",
          name: "Bad Slug Tenant",
          slug: badSlug,
          teacherEmail: "teacher@example.com",
          temporaryPassword: "Password123!",
        });
        expect(res.status).toBe(400);
      }
    });
  });

  describe("GET /api/admin/tenants (Listing & Usage Metrics — FR-T05)", () => {
    it("lists tenants with accurate live usage: students, published courses, and storage", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      // Create students on t: 2 active, 1 suspended
      await fx.member(t.id, "student");
      await fx.member(t.id, "student");
      const s3 = await fx.member(t.id, "student");
      await systemPrisma.membership.update({
        where: { id: s3.membership.id },
        data: { status: "suspended" },
      });

      // Create courses on t: 2 published, 1 draft
      await systemPrisma.course.createMany({
        data: [
          { tenantId: t.id, title: "Course Pub 1", status: "published" },
          { tenantId: t.id, title: "Course Pub 2", status: "published" },
          { tenantId: t.id, title: "Course Draft 1", status: "draft" },
        ],
      });

      const res = await asAdmin(admin.cookie, "GET", "/admin/tenants");
      expect(res.status).toBe(200);

      const body = res.body as {
        items: Array<{
          id: string;
          slug: string;
          usage: { studentCount: number; courseCount: number; storageBytes: number };
        }>;
        nextCursor: unknown;
      };

      const found = body.items.find((item) => item.id === t.id);
      expect(found).toBeDefined();
      expect(found?.usage.studentCount).toBe(2);
      expect(found?.usage.courseCount).toBe(2);
      expect(found?.usage.storageBytes).toBe(0);
    });

    it("supports cursor pagination", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const page1 = await asAdmin(admin.cookie, "GET", "/admin/tenants?limit=1");
      expect(page1.status).toBe(200);
      const b1 = page1.body as { items: Array<{ id: string }>; nextCursor: string };
      expect(b1.items).toHaveLength(1);
      expect(b1.nextCursor).toBeTruthy();

      const page2 = await asAdmin(
        admin.cookie,
        "GET",
        `/admin/tenants?limit=1&cursor=${b1.nextCursor}`,
      );
      expect(page2.status).toBe(200);
      const b2 = page2.body as { items: Array<{ id: string }> };
      expect(b2.items).toHaveLength(1);
      expect(b2.items[0]!.id).not.toBe(b1.items[0]!.id);
    });
  });

  describe("GET /api/admin/tenants/:id (Single Tenant Detail)", () => {
    it("returns single tenant details with live usage", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const res = await asAdmin(admin.cookie, "GET", `/admin/tenants/${t.id}`);
      expect(res.status).toBe(200);

      const body = res.body as {
        id: string;
        slug: string;
        name: string;
        usage: { studentCount: number; courseCount: number; storageBytes: number };
      };
      expect(body.id).toBe(t.id);
      expect(body.slug).toBe(t.slug);
      expect(body.usage).toBeDefined();
    });

    it("returns 404 for non-existent tenant ID", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const res = await asAdmin(admin.cookie, "GET", `/admin/tenants/${randomUUID()}`);
      expect(res.status).toBe(404);
      expect((res.body as { code?: string }).code).toBe("TENANT_NOT_FOUND");
    });
  });

  describe("Role Barriers & Authorization", () => {
    it("rejects non-super-admin staff and students with 403 NO_ACCESS", async () => {
      const t = await fx.tenant();
      const teacher = await fx.staffLogin(t, "teacher");
      const assistant = await fx.staffLogin(t, "assistant");
      const student = await fx.member(t.id, "student");
      const studentLogin = await fx.studentLogin(t, student.user.email);

      // Teacher
      const tPost = await asAdmin(teacher.cookie, "POST", "/admin/tenants", {});
      expect(tPost.status).toBe(403);
      const tGet = await asAdmin(teacher.cookie, "GET", "/admin/tenants");
      expect(tGet.status).toBe(403);

      // Assistant
      const aPost = await asAdmin(assistant.cookie, "POST", "/admin/tenants", {});
      expect(aPost.status).toBe(403);

      // Student
      const sGet = await asAdmin(studentLogin.cookies, "GET", "/admin/tenants");
      expect(sGet.status).toBe(403);
    });

    it("rejects unauthenticated requests with 401", async () => {
      expect((await anon("admin.localhost", "GET", "/admin/tenants")).status).toBe(401);
      expect((await anon("admin.localhost", "POST", "/admin/tenants", {})).status).toBe(401);
      expect((await anon("admin.localhost", "GET", `/admin/tenants/${randomUUID()}`)).status).toBe(
        401,
      );
    });

    // 10S.9 (FR-T08): platform routes answer only on the admin host.
    it("refuses /api/admin/tenants on a tenant host, even for a super admin", async () => {
      const t = await fx.tenant();
      const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });

      const res = await http.send(`${t.slug}.localhost`, "GET", "/api/admin/tenants", undefined, {
        cookie: admin.cookie,
      });
      expect(res.status).toBe(403);
      const onAdmin = await http.send("admin.localhost", "GET", "/api/admin/tenants", undefined, {
        cookie: admin.cookie,
      });
      expect(onAdmin.status).toBe(200);
    });
  });
});

// 10S.7 (FR-T02): the audience label. A label only; set and changed by the super admin.
describe("tenant audience label (10S.7)", () => {
  const create = async (cookie: string, body: Record<string, unknown>) =>
    asAdmin(cookie, "POST", "/admin/tenants", {
      name: "Audience Academy",
      slug: `beta-${randomUUID().slice(0, 6)}`,
      teacherEmail: `teacher-${randomUUID().slice(0, 8)}@example.com`,
      temporaryPassword: "AudiencePassword123!",
      ...body,
    });

  it("saves each value and returns it on create, detail and list", async () => {
    const home = await fx.tenant();
    const admin = await fx.staffLogin(home, "teacher", { superAdmin: true });
    for (const audience of ["school", "college"] as const) {
      const res = await create(admin.cookie, { audience });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const { id } = res.body as { id: string; audience: string };
      expect(res.body).toMatchObject({ audience });

      const detail = await asAdmin(admin.cookie, "GET", `/admin/tenants/${id}`);
      expect(detail.body).toMatchObject({ audience });
      expect((await systemPrisma.tenant.findUniqueOrThrow({ where: { id } })).audience).toBe(audience);
    }
    const list = await asAdmin(admin.cookie, "GET", "/admin/tenants?limit=100");
    const items = (list.body as { items: { audience?: string }[] }).items;
    expect(items.every((i) => i.audience === "school" || i.audience === "college")).toBe(true);
  });

  it("refuses a missing or unknown audience on create (400) and creates nothing", async () => {
    const home = await fx.tenant();
    const admin = await fx.staffLogin(home, "teacher", { superAdmin: true });
    const slug = `beta-${randomUUID().slice(0, 6)}`;
    expect((await create(admin.cookie, { slug })).status).toBe(400);
    expect((await create(admin.cookie, { slug, audience: "university" })).status).toBe(400);
    expect(await systemPrisma.tenant.count({ where: { slug } })).toBe(0);
  });

  it("the super admin changes it, with an audit entry holding the old value", async () => {
    const t = await fx.tenant();
    const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });
    expect((await systemPrisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).audience).toBe("school");

    const res = await asAdmin(admin.cookie, "PATCH", `/admin/tenants/${t.id}`, { audience: "college" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ audience: "college" });

    const entry = await systemPrisma.auditLog.findFirstOrThrow({
      where: { targetId: t.id, action: "tenant.update" },
      orderBy: { createdAt: "desc" },
    });
    expect(entry.meta).toMatchObject({ audience: "college", previousAudience: "school" });
    expect(
      (await asAdmin(admin.cookie, "PATCH", `/admin/tenants/${t.id}`, { audience: "kindergarten" })).status,
    ).toBe(400);
  });

  it("a teacher cannot change it", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const res = await asAdmin(teacher.cookie, "PATCH", `/admin/tenants/${t.id}`, { audience: "college" });
    expect(res.status).toBe(403);
    expect((await systemPrisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).audience).toBe("school");
  });
});

// 10S.17 (ADR-018 §3): the academy's website template, chosen only by the Admin.
describe("website template (10S.17)", () => {
  const create = (cookie: string, body: Record<string, unknown>) =>
    asAdmin(cookie, "POST", "/admin/tenants", {
      name: "Template Academy",
      slug: `beta-${randomUUID().slice(0, 6)}`,
      audience: "school",
      teacherEmail: `teacher-${randomUUID().slice(0, 8)}@example.com`,
      temporaryPassword: "TemplatePassword123!",
      ...body,
    });

  it("defaults to classic, accepts a chosen template, and is returned to the public site", async () => {
    const admin = await fx.staffLogin(await fx.tenant(), "teacher", { superAdmin: true });
    const plain = await create(admin.cookie, {});
    expect(plain.status, JSON.stringify(plain.body)).toBe(201);
    expect(plain.body).toMatchObject({ template: "classic" });

    const bespoke = await create(admin.cookie, { template: "al-awal" });
    expect(bespoke.body).toMatchObject({ template: "al-awal" });
    const { id, slug } = bespoke.body as { id: string; slug: string };
    expect((await asAdmin(admin.cookie, "GET", `/admin/tenants/${id}`)).body).toMatchObject({ template: "al-awal" });

    const pub = await http.send(`${slug}.localhost`, "GET", "/api/public/settings");
    expect(pub.status).toBe(200);
    expect(pub.body).toMatchObject({ site: { template: "al-awal" } });

    for (const template of ["Bad Template", "-x", "a".repeat(60)]) {
      expect((await create(admin.cookie, { template })).status, template).toBe(400);
    }
  });

  it("the Admin changes it with an audit entry, keeping the teacher's other settings", async () => {
    const t = await fx.tenant();
    const admin = await fx.staffLogin(t, "teacher", { superAdmin: true });
    await systemPrisma.tenant.update({
      where: { id: t.id },
      data: { settings: { contact: { email: "keep@example.com", phone: "", whatsapp: "", address: "" } } },
    });

    const res = await asAdmin(admin.cookie, "PATCH", `/admin/tenants/${t.id}`, { template: "modern" });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body).toMatchObject({ template: "modern" });

    const stored = (await systemPrisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).settings as {
      site: { template: string };
      contact: { email: string };
    };
    expect(stored.site.template).toBe("modern");
    expect(stored.contact.email).toBe("keep@example.com");

    const entry = await systemPrisma.auditLog.findFirstOrThrow({
      where: { targetId: t.id, action: "tenant.update" },
      orderBy: { createdAt: "desc" },
    });
    expect(entry.meta).toMatchObject({ template: "modern", previousTemplate: "classic" });
  });

  it("a teacher cannot change the template", async () => {
    const t = await fx.tenant();
    const teacher = await fx.staffLogin(t, "teacher");
    const res = await http.send("dashboard.localhost", "PATCH", "/api/settings", { site: { template: "modern" } }, {
      cookie: teacher.cookie,
    });
    expect(res.status).toBe(400);
    const admin = await asAdmin(teacher.cookie, "PATCH", `/admin/tenants/${t.id}`, { template: "modern" });
    expect(admin.status).toBe(403);
  });
});
