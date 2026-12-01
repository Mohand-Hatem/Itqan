// 10S.14 (ADR-015 §9): verification and reset links open on the person's own site. Tests run with
// the development root `localhost`; teacher domains are test hosts (`.test`).
import { randomUUID } from "node:crypto";
import { systemPrisma } from "@itqan/database";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { auth, clearTestMailbox, getLastSentEmail, siteHostFor } from "./index.js";

const userIds: string[] = [];
const tenantIds: string[] = [];
const PASSWORD = "SiteLinksPassword123!";

beforeEach(() => clearTestMailbox());

afterAll(async () => {
  await systemPrisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await systemPrisma.user.deleteMany({ where: { id: { in: userIds } } });
  await systemPrisma.$disconnect();
});

async function tenant(primaryDomain?: string) {
  const t = await systemPrisma.tenant.create({
    data: { slug: `sl-${randomUUID().slice(0, 8)}`, name: "Site Links Academy" },
  });
  tenantIds.push(t.id);
  if (primaryDomain) {
    await systemPrisma.tenantDomain.create({ data: { tenantId: t.id, host: primaryDomain, isPrimary: true } });
    await systemPrisma.tenantDomain.create({ data: { tenantId: t.id, host: `www.${primaryDomain}` } });
  }
  return t;
}

/** A signed-up account (unverified), optionally in an academy with a role, or an admin. */
async function person(opts: { tenantId?: string; role?: "teacher" | "assistant" | "student"; admin?: boolean } = {}) {
  const email = `sl-${randomUUID().slice(0, 8)}@example.com`;
  const { user } = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: "Site Links" } });
  userIds.push(user.id);
  if (opts.tenantId && opts.role) {
    await systemPrisma.membership.create({ data: { tenantId: opts.tenantId, userId: user.id, role: opts.role } });
  }
  if (opts.admin) await systemPrisma.user.update({ where: { id: user.id }, data: { isSuperAdmin: true } });
  clearTestMailbox();
  return { id: user.id, email };
}

const hostOf = (url: string | undefined) => new URL(url!).hostname;

describe("emailed auth links open on the person's own site (10S.14)", () => {
  it("chooses the right host for every role", async () => {
    const plain = await tenant();
    const withDomain = await tenant(`academy-${randomUUID().slice(0, 8)}.test`);
    const primary = (await systemPrisma.tenantDomain.findFirstOrThrow({
      where: { tenantId: withDomain.id, isPrimary: true },
    })).host;

    const cases = [
      [await person({ tenantId: plain.id, role: "student" }), `${plain.slug}.localhost`],
      [await person({ tenantId: withDomain.id, role: "student" }), primary],
      [await person({ tenantId: plain.id, role: "teacher" }), "dashboard.localhost"],
      [await person({ tenantId: withDomain.id, role: "assistant" }), "dashboard.localhost"],
      [await person({ admin: true }), "admin.localhost"],
    ] as const;
    for (const [p, expected] of cases) {
      expect(await siteHostFor(p.id)).toBe(expected);
      await auth.api.sendVerificationEmail({ body: { email: p.email } });
      const mail = getLastSentEmail(p.email)!;
      expect(hostOf(mail.url), p.email).toBe(expected);
      expect(mail.url).toContain("/api/auth/verify-email");
    }

    // No academy yet: the link keeps the default address.
    const loose = await person();
    expect(await siteHostFor(loose.id)).toBeNull();
    await auth.api.sendVerificationEmail({ body: { email: loose.email } });
    expect(hostOf(getLastSentEmail(loose.email)!.url)).toBe(
      new URL(process.env["BETTER_AUTH_URL"] || "http://localhost:3000").hostname,
    );
  });

  it("the verification link still verifies through the student's own site", async () => {
    const t = await tenant();
    const student = await person({ tenantId: t.id, role: "student" });
    await auth.api.sendVerificationEmail({ body: { email: student.email } });
    const url = getLastSentEmail(student.email)!.url!;
    expect(hostOf(url)).toBe(`${t.slug}.localhost`);

    const res = await auth.handler(new Request(url, { headers: { host: new URL(url).host } }));
    expect(res.status).toBeLessThan(400);
    expect((await systemPrisma.user.findUniqueOrThrow({ where: { id: student.id } })).emailVerified).toBe(true);
  });

  it("the reset link opens on the staff dashboard and its token still resets the password", async () => {
    const t = await tenant();
    const teacher = await person({ tenantId: t.id, role: "teacher" });
    await systemPrisma.user.update({ where: { id: teacher.id }, data: { emailVerified: true } });

    await auth.api.requestPasswordReset({ body: { email: teacher.email, redirectTo: "/reset-password" } });
    const mail = getLastSentEmail(teacher.email)!;
    expect(mail.type).toBe("reset");
    expect(hostOf(mail.url)).toBe("dashboard.localhost");

    // The token in the link's path is the one Better Auth made and still accepts.
    const token = new URL(mail.url!).pathname.split("/").pop()!;
    const reset = await auth.api.resetPassword({ body: { token, newPassword: "BrandNewPassword456!" } });
    expect(reset.status).toBe(true);
  });

  it("in production the link is https with no port", async () => {
    const t = await tenant();
    const student = await person({ tenantId: t.id, role: "student" });
    const { linkOnOwnSite } = await import("./site-links.js");
    const saved = { env: process.env["NODE_ENV"], root: process.env["PLATFORM_ROOT_DOMAIN"] };
    process.env["NODE_ENV"] = "production";
    process.env["PLATFORM_ROOT_DOMAIN"] = "localhost";
    try {
      const link = await linkOnOwnSite(student.id, "http://localhost:3000/api/auth/verify-email?token=abc");
      expect(link).toBe(`https://${t.slug}.localhost/api/auth/verify-email?token=abc`);
    } finally {
      process.env["NODE_ENV"] = saved.env;
      if (saved.root === undefined) delete process.env["PLATFORM_ROOT_DOMAIN"];
      else process.env["PLATFORM_ROOT_DOMAIN"] = saved.root;
    }
  });
});
