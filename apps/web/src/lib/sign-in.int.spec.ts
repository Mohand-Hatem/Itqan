// Step 4.5: the staff sign-in page's decisions against the real API on the dashboard host
// (Docker Postgres). The browser posts to /api/auth/* and reads /api/me; these tests send the same
// requests and check which banner or next step the page would show.
import { auth, clearTestMailbox, getLastSentEmail } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../../api/src/app.module.js";
import { createHttpTestApp } from "../../../api/src/testing/http.js";
import { studentFixtures } from "../../../api/src/testing/students.js";
import { getFromApi } from "./api";
import { hasSessionCookie, meOutcome, signInOutcome, signInPath } from "./sign-in";

const PASSWORD = "SignInPassword123!";
const DASHBOARD = "dashboard.localhost";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
  process.env["API_URL"] = `http://127.0.0.1:${(http.app.getHttpServer().address() as AddressInfo).port}`;
});

afterAll(async () => {
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

const host = () => new Headers({ host: DASHBOARD });
const cookieOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0]!.trim())
    .join("; ");

/** POST /api/auth/sign-in/email on the dashboard, as the page does. */
async function signIn(email: string, password = PASSWORD) {
  const res = await auth.api.signInEmail({ body: { email, password }, headers: host(), asResponse: true });
  return { outcome: signInOutcome(res.status, await res.json().catch(() => null)), cookie: cookieOf(res) };
}

/** GET /api/me with that session, then what the page does with the answer. */
async function next(cookie: string) {
  const me = await getFromApi("/me", { host: DASHBOARD, cookie });
  return { outcome: meOutcome(me.status, me.body), path: signInPath(me, hasSessionCookie(cookie)) };
}

describe("staff sign-in on the dashboard (step 4.5)", () => {
  it("opens the dashboard for an active teacher and an active assistant", async () => {
    const t = await fx.tenant();
    for (const role of ["teacher", "assistant"] as const) {
      const { user } = await fx.member(t.id, role);
      const s = await signIn(user.email);
      expect(s.outcome).toBeNull();
      expect((await next(s.cookie)).outcome).toBe("open");
    }
  });

  it("shows 'wrong' for a wrong password and an unknown email alike", async () => {
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "teacher");
    expect((await signIn(user.email, "NotThePassword123!")).outcome).toBe("wrong");
    expect((await signIn("nobody-4-5@example.com")).outcome).toBe("wrong");
  });

  it("refuses a suspended account, an unconfirmed email and a student", async () => {
    const t = await fx.tenant();
    const suspended = await fx.member(t.id, "teacher", { suspended: true });
    expect((await signIn(suspended.user.email)).outcome).toBe("suspended");

    const pending = await fx.member(t.id, "assistant");
    await systemPrisma.user.update({ where: { id: pending.user.id }, data: { status: "pending", emailVerified: false } });
    expect((await signIn(pending.user.email)).outcome).toBe("pending");

    const student = await fx.member(t.id, "student");
    expect((await signIn(student.user.email)).outcome).toBe("staffOnly");
  });

  it("lets staff of a paused academy sign in, then shows 'paused' (and so does the layout)", async () => {
    const t = await fx.tenant(["teacher", "assistant"]);
    const { user } = await fx.member(t.id, "teacher");
    const s = await signIn(user.email);
    expect(s.outcome).toBeNull();
    expect(await next(s.cookie)).toEqual({ outcome: "paused", path: "/login?reason=paused" });
  });

  it("shows 'not active' for a suspended membership", async () => {
    const t = await fx.tenant();
    const { user, membership } = await fx.member(t.id, "assistant");
    await systemPrisma.membership.update({ where: { id: membership.id }, data: { status: "suspended" } });
    const s = await signIn(user.email);
    expect(s.outcome).toBeNull();
    expect(await next(s.cookie)).toEqual({ outcome: "suspended", path: "/login?reason=suspended" });
  });

  it("asks for a new password on a first sign-in, then opens the dashboard", async () => {
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "assistant");
    await systemPrisma.user.update({ where: { id: user.id }, data: { mustChangePassword: true } });
    const s = await signIn(user.email);
    expect(s.outcome).toBeNull();
    expect(await next(s.cookie)).toEqual({ outcome: "changePassword", path: "/login" });

    // POST /api/auth/change-password through the HTTP handler, as the browser sends it.
    const change = (newPassword: string) =>
      auth.handler(
        new Request(`http://${DASHBOARD}/api/auth/change-password`, {
          method: "POST",
          headers: { host: DASHBOARD, origin: `http://${DASHBOARD}`, cookie: s.cookie, "content-type": "application/json" },
          body: JSON.stringify({ currentPassword: PASSWORD, newPassword }),
        }),
      );
    const short = await change("Short12345");
    expect(short.status).toBe(400);
    expect(((await short.json()) as { code?: string }).code).toBe("PASSWORD_TOO_SHORT");

    expect((await change("MyOwnPassword2026")).status).toBe(200);
    expect((await next(s.cookie)).outcome).toBe("open");
  });

  it("sends an ended session to 'session ended', and no session to plain sign-in", async () => {
    expect((await next("better-auth.session_token=not-a-real-token")).path).toBe("/login?reason=expired");
    expect(signInPath(await getFromApi("/me", { host: DASHBOARD, cookie: null }), false)).toBe("/login");
  });
});

describe("forgot and reset password on the dashboard (step 4.5)", () => {
  it("emails a link that opens /reset-password, which sets the new password once", async () => {
    clearTestMailbox();
    const t = await fx.tenant();
    const { user } = await fx.member(t.id, "teacher");

    const asked = await auth.api.requestPasswordReset({ body: { email: user.email, redirectTo: `http://${DASHBOARD}:8080/reset-password` }, headers: host(), asResponse: true });
    expect(asked.status).toBe(200);
    const mail = getLastSentEmail(user.email);
    expect(new URL(mail!.url!).host).toMatch(/^dashboard\.localhost(:\d+)?$/);

    // The emailed link redirects to the page with the token.
    const opened = await auth.handler(new Request(mail!.url!, { headers: { host: new URL(mail!.url!).host } }));
    // The page sends its own address: Better Auth would resolve a relative one against BETTER_AUTH_URL.
    const landing = new URL(opened.headers.get("location")!);
    expect(landing.origin).toBe(`http://${DASHBOARD}:8080`);
    expect(landing.pathname).toBe("/reset-password");
    const token = landing.searchParams.get("token")!;
    expect(token).toBeTruthy();

    const reset = await auth.api.resetPassword({ body: { newPassword: "BrandNewPassword9", token }, headers: host(), asResponse: true });
    expect(reset.status).toBe(200);
    expect((await signIn(user.email, "BrandNewPassword9")).outcome).toBeNull();

    // Used once: the page shows "this link no longer works".
    const again = await auth.api.resetPassword({ body: { newPassword: "AnotherPassword9", token }, headers: host(), asResponse: true });
    expect(((await again.json()) as { code?: string }).code).toBe("INVALID_TOKEN");
  });

  it("answers the same for an unknown email, so the page never says who has an account", async () => {
    clearTestMailbox();
    const res = await auth.api.requestPasswordReset({
      body: { email: "nobody-reset-4-5@example.com", redirectTo: `http://${DASHBOARD}:8080/reset-password` },
      headers: host(),
      asResponse: true,
    });
    expect(res.status).toBe(200);
    expect(getLastSentEmail("nobody-reset-4-5@example.com")).toBeUndefined();
  });
});
