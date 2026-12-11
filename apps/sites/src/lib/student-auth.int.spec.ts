// Step 11.2.3c: real API integration test for student sign-in, DEVICE_LIMIT -> device request,
// forced password change, and staff-on-student-site refusal.
import { systemPrisma } from "@itqan/database";
import { AccessReasonCode, SupportRequestReason } from "@itqan/shared";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../../api/src/app.module.js";
import { createHttpTestApp } from "../../../api/src/testing/http.js";
import { studentFixtures } from "../../../api/src/testing/students.js";
import { getFromApi } from "./api";
import { reasonOf, redirectPathFor, studentMeOutcome, studentSignInOutcome } from "./sign-in";

const PASSWORD = "StudentPass123!";
const fx = studentFixtures(PASSWORD);
let http: Awaited<ReturnType<typeof createHttpTestApp>>;
let apiBase = "";
const prevApiUrl = process.env["API_URL"];

beforeAll(async () => {
  http = await createHttpTestApp(AppModule);
  apiBase = `http://127.0.0.1:${(http.app.getHttpServer().address() as AddressInfo).port}`;
  process.env["API_URL"] = apiBase;
});

afterAll(async () => {
  if (prevApiUrl === undefined) delete process.env["API_URL"];
  else process.env["API_URL"] = prevApiUrl;
  await http?.close();
  await fx.cleanup();
  await systemPrisma.$disconnect();
});

async function postJson(host: string, path: string, body: unknown, cookie?: string) {
  const { request } = await import("node:http");
  const url = new URL(`/api${path}`, apiBase);
  const payload = JSON.stringify(body);
  return new Promise<{ status: number; body: unknown; cookies: string }>((resolve, reject) => {
    const req = request(
      url,
      {
        method: "POST",
        headers: {
          host,
          accept: "application/json",
          "content-type": "application/json",
          "content-length": Buffer.byteLength(payload),
          ...(cookie ? { cookie } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", (c: string) => (raw += c));
        res.on("end", () => {
          const setCookies = (res.headers["set-cookie"] ?? [])
            .map((c) => c.split(";")[0]!.trim())
            .join("; ");
          resolve({ status: res.statusCode ?? 0, body: raw ? JSON.parse(raw) : null, cookies: setCookies });
        });
      },
    );
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

describe("student auth & blocked flows integration (step 11.2.3c)", () => {
  it("signs in a student, enforces DEVICE_LIMIT on a second browser, and submits a device request", async () => {
    const t = await fx.tenant();
    const host = `${t.slug}.localhost`;
    const { user } = await fx.member(t.id, "student");

    // 1. First browser signs in -> 200 and GET /me opens /learn
    const first = await postJson(host, "/auth/sign-in/student", { email: user.email, password: PASSWORD });
    expect(studentSignInOutcome(first.status, first.body)).toEqual({ kind: "ok" });
    const meRes = await getFromApi("/me", { host, cookie: first.cookies });
    expect(studentMeOutcome(meRes.status, meRes.body, true).kind).toBe("ok");

    // 2. Second browser (no device cookie) -> 403 DEVICE_LIMIT -> blocked view
    const second = await postJson(host, "/auth/sign-in/student", { email: user.email, password: PASSWORD });
    expect(studentSignInOutcome(second.status, second.body)).toEqual({
      kind: "blocked",
      blocked: "deviceLimit",
    });

    // 3. Second browser submits a device-change request -> 201, second attempt -> 409 REQUEST_ALREADY_OPEN
    const req1 = await postJson(host, "/device-requests", {
      email: user.email,
      password: PASSWORD,
      message: "New laptop",
    });
    expect(req1.status).toBe(201);

    const req2 = await postJson(host, "/device-requests", {
      email: user.email,
      password: PASSWORD,
    });
    expect(req2.status).toBe(409);
    expect(reasonOf(req2.body)).toBe(SupportRequestReason.REQUEST_ALREADY_OPEN);
  });

  it("refuses staff on student sign-in and routes mustChangePassword students to /change-password", async () => {
    const t = await fx.tenant();
    const host = `${t.slug}.localhost`;
    const { user: teacher } = await fx.member(t.id, "teacher");
    const { user: forcedStudent } = await fx.member(t.id, "student");
    await systemPrisma.user.update({ where: { id: forcedStudent.id }, data: { mustChangePassword: true } });

    const staffTry = await postJson(host, "/auth/sign-in/student", { email: teacher.email, password: PASSWORD });
    expect(studentSignInOutcome(staffTry.status, staffTry.body)).toEqual({
      kind: "banner",
      banner: "useDashboard",
    });

    const studentSignIn = await postJson(host, "/auth/sign-in/student", {
      email: forcedStudent.email,
      password: PASSWORD,
    });
    expect(studentSignIn.status).toBe(200);
    const meRes = await getFromApi("/me", { host, cookie: studentSignIn.cookies });
    const meOut = studentMeOutcome(meRes.status, meRes.body, true);
    expect(meOut.kind).toBe("changePassword");
    expect(redirectPathFor(meOut)).toBe("/change-password");
    // Ensure a guarded route refuses with PASSWORD_CHANGE_REQUIRED while flag is true
    const devicesRes = await getFromApi("/me/devices", { host, cookie: studentSignIn.cookies });
    expect(devicesRes.status).toBe(403);
    expect(reasonOf(devicesRes.body)).toBe(AccessReasonCode.PASSWORD_CHANGE_REQUIRED);
  });
});
