// 10S.10 (FR-T01, FR-T09, ADR-015): a teacher's own domain serves that academy's student site.
// Hosts here end in `.test`, outside the platform's root (`localhost` in tests).
import { randomUUID } from "node:crypto";
import { auth, getLastSentEmail, trustedOriginsFor } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode, DomainReason } from "@itqan/shared";
import type { APIError } from "better-auth/api";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { createHttpTestApp } from "../testing/http.js";
import { studentFixtures } from "../testing/students.js";

const PASSWORD = "DomainsPassword123!";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;
let admin: Awaited<ReturnType<typeof fx.staffLogin>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
  admin = await fx.staffLogin(await fx.tenant(), "teacher", { superAdmin: true });
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const reasonOf = (body: unknown) => (body as { reason?: string } | null)?.reason;
const newHost = () => `academy-${randomUUID().slice(0, 8)}.test`;
const asAdmin = (method: string, path: string, body?: unknown) =>
  http.send("admin.localhost", method, `/api/admin${path}`, body, { cookie: admin.cookie });
type Domain = { id: string; host: string; isPrimary: boolean };

async function signInStudentOn(host: string, email: string, cookie?: string) {
  const headers = new Headers({ host });
  if (cookie) headers.set("cookie", cookie);
  try {
    const res = await auth.api.signInStudent({ body: { email, password: PASSWORD }, headers, returnHeaders: true });
    const setCookies = res.headers.getSetCookie();
    return { status: 200, code: undefined as string | undefined, setCookies };
  } catch (e) {
    const err = e as APIError;
    return { status: err.statusCode, code: (err.body as { code?: string })?.code, setCookies: [] as string[] };
  }
}
const cookieHeader = (setCookies: string[]) => setCookies.map((c) => c.split(";")[0]!.trim()).join("; ");

describe("teacher domains (10S.10)", () => {
  it("a student signs in and works on the academy's own domain, with a host-only device cookie", async () => {
    const t = await fx.tenant();
    const host = newHost();
    const added = await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    expect(added.body).toMatchObject({ host, isPrimary: true });

    const { user } = await fx.member(t.id, "student");
    const login = await signInStudentOn(host, user.email);
    expect(login.status).toBe(200);
    const device = login.setCookies.find((c) => c.startsWith("__Secure-lms_device="))!;
    expect(device).toBeDefined();
    expect(device.toLowerCase()).not.toContain("domain=");
    expect((await systemPrisma.session.findFirstOrThrow({ where: { userId: user.id } })).tenantId).toBe(t.id);

    const me = await http.send(host, "GET", "/api/me", undefined, { cookie: cookieHeader(login.setCookies) });
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ tenant: { id: t.id }, membership: { role: "student" } });

    // Device rules still hold on a custom domain: a second browser hits the limit.
    expect(await signInStudentOn(host, user.email)).toMatchObject({ status: 403, code: AccessReasonCode.DEVICE_LIMIT });

    const audit = await systemPrisma.auditLog.findFirst({ where: { action: "tenant.domain_add", targetId: t.id } });
    expect(audit?.meta).toMatchObject({ host, isPrimary: true });
  });

  it("an unknown domain gets 404, and a removed domain stops answering at once", async () => {
    expect((await http.send(newHost(), "GET", "/api/public/settings")).status).toBe(404);

    const t = await fx.tenant();
    const host = newHost();
    const { id } = (await asAdmin("POST", `/tenants/${t.id}/domains`, { host })).body as Domain;
    expect((await http.send(host, "GET", "/api/public/settings")).status).toBe(200);
    expect((await asAdmin("DELETE", `/tenants/${t.id}/domains/${id}`)).status).toBe(200);
    const gone = await http.send(host, "GET", "/api/public/settings");
    expect(gone.status).toBe(404);
  });

  it("refuses hosts under the platform, invalid hosts, and a domain already used by an academy", async () => {
    const [a, b] = [await fx.tenant(), await fx.tenant()];
    for (const host of ["x.localhost", "localhost"]) {
      const res = await asAdmin("POST", `/tenants/${a.id}/domains`, { host });
      expect(res.status, host).toBe(400);
    }
    expect(reasonOf((await asAdmin("POST", `/tenants/${a.id}/domains`, { host: "x.localhost" })).body)).toBe(
      DomainReason.DOMAIN_NOT_ALLOWED,
    );
    for (const host of ["https://alawal.com", "alawal.com:443", "alawal.com/path", "no-dot", "-bad.com"]) {
      expect((await asAdmin("POST", `/tenants/${a.id}/domains`, { host })).status, host).toBe(400);
    }

    const host = newHost();
    expect((await asAdmin("POST", `/tenants/${a.id}/domains`, { host: host.toUpperCase() })).status).toBe(201);
    const again = await asAdmin("POST", `/tenants/${b.id}/domains`, { host });
    expect(again.status).toBe(409);
    expect(reasonOf(again.body)).toBe(DomainReason.DOMAIN_TAKEN);

    // Two parallel adds of one host to two academies: exactly one wins.
    const shared = newHost();
    const results = await Promise.all(
      [a, b].map((t) => asAdmin("POST", `/tenants/${t.id}/domains`, { host: shared })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await systemPrisma.tenantDomain.count({ where: { host: shared } })).toBe(1);
  });

  it("keeps exactly one primary: first is primary, it can move, and removing it promotes the oldest", async () => {
    const t = await fx.tenant();
    const [h1, h2, h3] = [newHost(), newHost(), newHost()];
    const d1 = (await asAdmin("POST", `/tenants/${t.id}/domains`, { host: h1 })).body as Domain;
    const d2 = (await asAdmin("POST", `/tenants/${t.id}/domains`, { host: h2 })).body as Domain;
    expect([d1.isPrimary, d2.isPrimary]).toEqual([true, false]);
    const d3 = (await asAdmin("POST", `/tenants/${t.id}/domains`, { host: h3, isPrimary: true })).body as Domain;
    expect(d3.isPrimary).toBe(true);

    const primaries = async () =>
      (await systemPrisma.tenantDomain.findMany({ where: { tenantId: t.id, isPrimary: true } })).map((d) => d.host);
    expect(await primaries()).toEqual([h3]);

    expect((await asAdmin("PATCH", `/tenants/${t.id}/domains/${d2.id}`, { isPrimary: true })).status).toBe(200);
    expect(await primaries()).toEqual([h2]);

    await asAdmin("DELETE", `/tenants/${t.id}/domains/${d2.id}`);
    expect(await primaries()).toEqual([h1]);

    const list = await asAdmin("GET", `/tenants/${t.id}/domains`);
    expect((list.body as { items: Domain[] }).items.map((d) => d.host)).toEqual([h1, h3]);
  });

  it("student invitation links use the primary domain; staff still join on the dashboard", async () => {
    const t = await fx.tenant();
    const host = newHost();
    await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    const teacher = await fx.staffLogin(t, "teacher");
    const course = await systemPrisma.course.create({ data: { tenantId: t.id, title: "Domain course" } });
    const invite = async (role: "student" | "assistant") => {
      const email = `inv-${randomUUID().slice(0, 8)}@example.com`;
      const body = { email, role, courseIds: role === "student" ? [course.id] : [] };
      const res = await http.send("dashboard.localhost", "POST", "/api/invitations", body, { cookie: teacher.cookie });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return new URL(getLastSentEmail(email)!.url!).host;
    };
    expect(await invite("student")).toBe(host);
    expect(await invite("assistant")).toBe("dashboard.localhost");
  });

  // Better Auth skips its own origin check under NODE_ENV=test, so the rule is checked directly.
  it("trusts the origin of a registered teacher domain only, with no database work for calls without one", async () => {
    const t = await fx.tenant();
    const host = newHost();
    await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    const fromOrigin = (origin?: string) =>
      trustedOriginsFor(new Request("http://localhost/api/auth/ok", { headers: origin ? { origin } : {} }));

    expect(await fromOrigin(`https://${host}`)).toContain(`https://${host}`);
    const unknown = `https://${newHost()}`;
    expect(await fromOrigin(unknown)).not.toContain(unknown);
    expect(await fromOrigin()).not.toContain(`https://${host}`);
    expect(await trustedOriginsFor()).toEqual(await fromOrigin());
  });

  it("teachers cannot sign in on a teacher domain, and only the super admin manages domains", async () => {
    const t = await fx.tenant();
    const host = newHost();
    await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    const { user } = await fx.member(t.id, "teacher");
    const code = await auth.api
      .signInEmail({ body: { email: user.email, password: PASSWORD }, headers: new Headers({ host }) })
      .then(() => "signed in", (e: APIError) => (e.body as { code?: string })?.code);
    expect(code).toBe(AccessReasonCode.USE_DASHBOARD);

    const teacher = await fx.staffLogin(t, "teacher");
    const res = await http.send("admin.localhost", "GET", `/api/admin/tenants/${t.id}/domains`, undefined, {
      cookie: teacher.cookie,
    });
    expect(res.status).toBe(403);
  });
});

// 10S.15 (ADR-015 §10): with a primary domain, students use it, not the academy's slug address.
describe("one host per academy for students (10S.15)", () => {
  it("refuses student sign-in and both device-cookie requests on the slug address, naming the domain", async () => {
    const t = await fx.tenant();
    const host = newHost();
    await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    const { user } = await fx.member(t.id, "student");

    const onSlug = await signInStudentOn(`${t.slug}.localhost`, user.email);
    expect(onSlug).toMatchObject({ status: 403, code: AccessReasonCode.USE_PRIMARY_DOMAIN });
    expect(await systemPrisma.device.count({ where: { userId: user.id } })).toBe(0);

    const body = { email: user.email, password: PASSWORD };
    for (const path of ["/api/device-requests", "/api/signout-requests"]) {
      const res = await http.send(`${t.slug}.localhost`, "POST", path, body);
      expect(res.status, path).toBe(403);
      expect(res.body, path).toMatchObject({ reason: AccessReasonCode.USE_PRIMARY_DOMAIN, primaryHost: host });
    }

    expect((await signInStudentOn(host, user.email)).status).toBe(200);
    // On the domain the request routes answer normally (nothing to request here).
    const onDomain = await http.send(host, "POST", "/api/device-requests", body);
    expect(reasonOf(onDomain.body)).not.toBe(AccessReasonCode.USE_PRIMARY_DOMAIN);
  });

  it("the primary host is named in the sign-in refusal", async () => {
    const t = await fx.tenant();
    const host = newHost();
    await asAdmin("POST", `/tenants/${t.id}/domains`, { host });
    const { user } = await fx.member(t.id, "student");
    const err = await auth.api
      .signInStudent({ body: { email: user.email, password: PASSWORD }, headers: new Headers({ host: `${t.slug}.localhost` }) })
      .then(() => null, (e: APIError) => e.body as { code?: string; primaryHost?: string });
    expect(err).toMatchObject({ code: AccessReasonCode.USE_PRIMARY_DOMAIN, primaryHost: host });
  });

  it("an academy with no primary domain keeps its slug address open", async () => {
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "student");
    expect((await signInStudentOn(`${t.slug}.localhost`, user.email)).status).toBe(200);

    // Domain added then removed, with none left: the slug address is open again.
    const t2 = await fx.tenant();
    const { id } = (await asAdmin("POST", `/tenants/${t2.id}/domains`, { host: newHost() })).body as Domain;
    await asAdmin("DELETE", `/tenants/${t2.id}/domains/${id}`);
    const { user: u2 } = await fx.member(t2.id, "student");
    expect((await signInStudentOn(`${t2.slug}.localhost`, u2.email)).status).toBe(200);
    const res = await http.send(`${t2.slug}.localhost`, "POST", "/api/device-requests", {
      email: u2.email,
      password: PASSWORD,
    });
    expect(reasonOf(res.body)).not.toBe(AccessReasonCode.USE_PRIMARY_DOMAIN);
  });
});
