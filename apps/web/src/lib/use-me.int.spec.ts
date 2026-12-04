// Step 4.9b: what the live "me" and the shared refusal handler see from the real API (Docker Postgres).
// A refusal of one page's data must not sign the person out; a refused session must, with its reason.
import { auth } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../../api/src/app.module.js";
import { createHttpTestApp } from "../../../api/src/testing/http.js";
import { studentFixtures } from "../../../api/src/testing/students.js";
import { getFromApi } from "./api";
import { shellFrom } from "./shell-data";
import { signInPath } from "./sign-in";

const PASSWORD = "UseMePassword123!";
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

async function signedIn(role: "teacher" | "assistant") {
  const t = await fx.tenant();
  const { user, membership } = await fx.member(t.id, role);
  const res = await auth.api.signInEmail({
    body: { email: user.email, password: PASSWORD },
    headers: new Headers({ host: DASHBOARD }),
    returnHeaders: true,
  });
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0]!.trim())
    .join("; ");
  return { tenant: t, user, membership, cookie };
}

const get = (path: string, cookie: string) => getFromApi(path, { host: DASHBOARD, cookie });

/** Where the shared handler sends the person after a refusal: it asks /me, and stays when /me still answers. */
async function afterRefusal(cookie: string) {
  const me = await get("/me", cookie);
  return shellFrom(me) ? "stay" : signInPath(me, true);
}

describe("live me and refusals on the dashboard (step 4.9b)", () => {
  it("keeps an assistant signed in when one page is refused (403 on a teacher-only route)", async () => {
    const a = await signedIn("assistant");
    expect((await get("/assistants", a.cookie)).status).toBe(403);
    expect(await afterRefusal(a.cookie)).toBe("stay");
  });

  it("sends staff to 'paused' once the academy is paused mid-session", async () => {
    const s = await signedIn("teacher");
    expect(await afterRefusal(s.cookie)).toBe("stay");
    await systemPrisma.tenant.update({ where: { id: s.tenant.id }, data: { pausedRoles: ["teacher", "assistant"] } });
    expect((await get("/assistants", s.cookie)).status).toBe(403);
    expect(await afterRefusal(s.cookie)).toBe("/login?reason=paused");
  });

  it("sends staff to 'suspended' once their membership is suspended mid-session", async () => {
    const s = await signedIn("assistant");
    await systemPrisma.membership.update({ where: { id: s.membership.id }, data: { status: "suspended" } });
    expect(await afterRefusal(s.cookie)).toBe("/login?reason=suspended");
  });

  it("sends staff to 'expired' once the session is gone (401)", async () => {
    const s = await signedIn("teacher");
    await systemPrisma.session.deleteMany({ where: { userId: s.user.id } });
    expect((await get("/assistants", s.cookie)).status).toBe(401);
    expect(await afterRefusal(s.cookie)).toBe("/login?reason=expired");
  });
});
