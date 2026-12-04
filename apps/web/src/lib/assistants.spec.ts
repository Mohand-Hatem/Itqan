import { describe, expect, it } from "vitest";
import { staffRequest, staffState } from "./assistants";

describe("staff helpers (step 6.10b)", () => {
  it("sends add and remove to the assistants endpoints", () => {
    expect(staffRequest({ kind: "create", name: "Nour", email: "n@example.com", temporaryPassword: "x".repeat(12) })).toEqual([
      "/assistants",
      { name: "Nour", email: "n@example.com", temporaryPassword: "x".repeat(12) },
      "POST",
    ]);
    expect(staffRequest({ kind: "remove", id: "m1" })).toEqual(["/assistants/m1", undefined, "DELETE"]);
  });

  it("puts suspended before a password still to change", () => {
    expect(staffState({ status: "suspended", mustChangePassword: true })).toBe("suspended");
    expect(staffState({ status: "active", mustChangePassword: true })).toBe("mustChange");
    expect(staffState({ status: "active", mustChangePassword: false })).toBe("active");
  });
});
