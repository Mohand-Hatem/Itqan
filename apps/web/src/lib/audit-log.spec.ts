import { describe, expect, it } from "vitest";
import {
  auditActionKey,
  auditLogPath,
  dateRangeBounds,
  formatMetaEntries,
  isFailureAction,
  isImpossibleAuditFilter,
} from "./audit-log";

describe("auditLogPath and dateRangeBounds", () => {
  it("builds default query with limit only", () => {
    expect(auditLogPath({ who: "all", about: "all", from: "", to: "" })).toBe("/audit-logs?limit=25");
  });

  it("maps actorUserId, category, date bounds, and cursor", () => {
    const uid = "11111111-1111-4111-8111-111111111111";
    const cur = "22222222-2222-4222-8222-222222222222";
    const path = auditLogPath({ who: uid, about: "quiz", from: "2026-11-11", to: "2026-11-18" }, cur);
    const params = new URLSearchParams(path.split("?")[1]);
    expect(params.get("actorUserId")).toBe(uid);
    expect(params.get("category")).toBe("quiz");
    expect(params.get("cursor")).toBe(cur);
    const { fromIso, toIso } = dateRangeBounds("2026-11-11", "2026-11-18");
    expect(params.get("from")).toBe(fromIso);
    expect(params.get("to")).toBe(toIso);
    expect(Date.parse(fromIso!)).toBeLessThan(Date.parse(toIso!));
  });

  it("maps Sign-in attempts to category=auth and flags impossible combinations", () => {
    expect(auditLogPath({ who: "signin", about: "all", from: "", to: "" })).toBe(
      "/audit-logs?limit=25&category=auth",
    );
    expect(isImpossibleAuditFilter({ who: "signin", about: "all", from: "", to: "" })).toBe(false);
    expect(isImpossibleAuditFilter({ who: "signin", about: "people", from: "", to: "" })).toBe(false);
    expect(isImpossibleAuditFilter({ who: "signin", about: "quiz", from: "", to: "" })).toBe(true);
  });
});

describe("auditActionKey, isFailureAction, and formatMetaEntries", () => {
  it("maps known actions and falls back to other", () => {
    expect(auditActionKey("support_request.approve")).toBe("support_request_approve");
    expect(auditActionKey("auth.sign_in.failure")).toBe("auth_sign_in_failure");
    expect(auditActionKey("custom.unknown.verb")).toBe("other");
    expect(isFailureAction("auth.sign_in.failure")).toBe(true);
    expect(isFailureAction("auth.sign_in.success")).toBe(false);
  });

  it("filters empty meta values and formats primitives and arrays", () => {
    expect(
      formatMetaEntries({
        title: "Physics",
        count: 12,
        empty: "",
        nil: null,
        tags: ["a", "b"],
        blankObj: {},
      }),
    ).toEqual([
      { key: "title", value: "Physics" },
      { key: "count", value: "12" },
      { key: "tags", value: "a, b" },
    ]);
  });
});
