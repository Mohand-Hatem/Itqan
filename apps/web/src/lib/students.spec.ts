import { describe, expect, it } from "vitest";
import {
  academySiteHost,
  changeRequest,
  clock,
  generateStudentPassword,
  passwordStrength,
  percentOf,
  releasedAverage,
  studentsPath,
} from "./students";

describe("students (step 6.8b)", () => {
  it("builds the list path from the filter, the search and the cursor", () => {
    expect(studentsPath("all", "")).toBe("/students");
    expect(studentsPath("attention", "  omar ")).toBe("/students?status=attention&q=omar");
    expect(studentsPath("suspended", "", "c1")).toBe("/students?status=suspended&cursor=c1");
  });

  it("sends each change to its endpoint", () => {
    expect(changeRequest("m1", { kind: "status", status: "suspended" })).toEqual(["PATCH", "/students/m1", { status: "suspended" }]);
    expect(changeRequest("m1", { kind: "maxDevices", maxDevices: 2 })).toEqual(["PATCH", "/students/m1", { maxDevices: 2 }]);
    expect(changeRequest("m1", { kind: "signOut" })).toEqual(["POST", "/students/m1/force-signout", {}]);
    expect(changeRequest("m1", { kind: "revokeDevice", deviceId: "d1" })).toEqual(["POST", "/devices/d1/revoke", {}]);
    expect(changeRequest("m1", { kind: "addCourse", courseId: "c1" })).toEqual(["POST", "/students/m1/enrollments", { courseId: "c1" }]);
    expect(changeRequest("m1", { kind: "endCourse", enrollmentId: "e1" })).toEqual(["DELETE", "/enrollments/e1"]);
    expect(changeRequest("m1", { kind: "approveRequest", requestId: "r1" })).toEqual(["POST", "/support-requests/r1/approve", {}]);
  });

  it("sends the quiz rescues to the attempt endpoints (step 6.8c)", () => {
    expect(changeRequest("m1", { kind: "extendAttempt", attemptId: "a1" })).toEqual(["POST", "/attempts/a1/extend", { extraMinutes: 10 }]);
    expect(changeRequest("m1", { kind: "moveAttempt", attemptId: "a1", deviceId: "d2" })).toEqual([
      "POST",
      "/attempts/a1/move-device",
      { newDeviceId: "d2" },
    ]);
  });

  it("works out percentages, the released average and video positions", () => {
    expect(percentOf(38, 50)).toBe(76);
    expect(percentOf(null, 50)).toBeNull();
    expect(percentOf(0, 0)).toBe(100);
    expect(
      releasedAverage([
        { score: 17, maxScore: 20, released: true },
        { score: 8, maxScore: 10, released: true },
        { score: 1, maxScore: 10, released: false },
      ]),
    ).toEqual({ percent: 83, count: 2 });
    expect(releasedAverage([{ score: 5, maxScore: 10, released: false }])).toBeNull();
    expect(clock(760)).toBe("12:40");
    expect(clock(3725)).toBe("1:02:05");
  });

  it("generates readable passwords, scores strength, and derives academy site host (step 10R.4)", () => {
    const pw = generateStudentPassword();
    expect(pw).toMatch(/^[A-Za-z]+-[A-Za-z]+-\d{2}$/);
    expect(pw.length).toBeGreaterThanOrEqual(8);
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("short")).toBe(1);
    expect(passwordStrength("Student123")).toBe(2);
    expect(passwordStrength("Tesla-Faraday-48")).toBe(3);
    expect(academySiteHost("phys", "dashboard.itqan.example")).toBe("phys.itqan.example");
    expect(academySiteHost("phys", "dashboard.localhost:8080")).toBe("phys.localhost:8080");
  });
});
