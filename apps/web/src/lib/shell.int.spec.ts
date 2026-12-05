// Step 3.5: the dashboard layout's data path against the real API. The web server calls GET /api/me
// as the browser's request (Host + Cookie); the academy comes from the staff session, never the client.
import { auth } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../../api/src/app.module.js";
import { createHttpTestApp } from "../../../api/src/testing/http.js";
import { studentFixtures } from "../../../api/src/testing/students.js";
import { getFromApi } from "./api";
import { shellFrom } from "./shell-data";

const PASSWORD = "ShellPassword123!";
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

/** Staff of a new academy called `name`, signed in on the dashboard host; returns its Cookie header. */
async function staffOf(name: string, role: "teacher" | "assistant") {
  const t = await fx.tenant();
  await systemPrisma.tenant.update({ where: { id: t.id }, data: { name } });
  const { user } = await fx.member(t.id, role);
  const res = await auth.api.signInEmail({
    body: { email: user.email, password: PASSWORD },
    headers: new Headers({ host: DASHBOARD }),
    returnHeaders: true,
  });
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0]!.trim())
    .join("; ");
  return { user, cookie, slug: t.slug };
}

const shellAs = async (cookie: string | null) => shellFrom(await getFromApi("/me", { host: DASHBOARD, cookie }));

describe("dashboard shell data (step 3.5)", () => {
  it("sends a request with no session to sign-in", async () => {
    expect(await shellAs(null)).toBeNull();
    expect(await shellAs("better-auth.session_token=not-a-real-token")).toBeNull();
  });

  it("shows each teacher their own academy, never another one", async () => {
    const a = await staffOf("Shell Academy A", "teacher");
    const b = await staffOf("Shell Academy B", "teacher");
    expect(await shellAs(a.cookie)).toEqual({
      academy: { name: "Shell Academy A", slug: a.slug, logoUrl: null },
      person: { id: a.user.id, name: a.user.name, email: a.user.email, role: "teacher" },
      permissions: expect.objectContaining({ canManageSettings: true, canManageAssistants: true }),
    });
    expect((await shellAs(b.cookie))?.academy.name).toBe("Shell Academy B");
  });

  it("gives an assistant the shell without the academy settings", async () => {
    const asst = await staffOf("Shell Academy C", "assistant");
    const shell = await shellAs(asst.cookie);
    expect(shell?.person.role).toBe("assistant");
    expect(shell?.permissions).toMatchObject({ canManageSettings: false, canManageAssistants: false });
  });

  it("forwards the browser's host: off the dashboard host the same session gets no shell", async () => {
    const d = await staffOf("Shell Academy D", "teacher");
    expect(await shellAs(d.cookie)).not.toBeNull();
    expect(shellFrom(await getFromApi("/me", { host: "localhost", cookie: d.cookie }))).toBeNull();
  });
});
