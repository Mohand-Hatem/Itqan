// Step 3.5: the dashboard nav, the current page, each route's title and the collapse cookie.
import { describe, expect, it } from "vitest";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";
import { currentHref, isCollapsed, NAV, NAV_FOOT, NEW_STUDENT, titleKeyOf } from "./nav";

const get = (msgs: object, key: string) =>
  key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], msgs);

describe("dashboard nav (step 3.5)", () => {
  it("lists the sections in the screens' order", () => {
    expect(NAV.map((i) => i.href)).toEqual([
      "/", "/courses", "/quizzes", "/requests", "/questions", "/announcements", "/accounts", "/notifications", "/profile",
    ]);
    expect(NEW_STUDENT.href).toBe("/students/new");
    expect(NAV_FOOT.href).toBe("/guide");
  });

  it("has a word for every item and title in both languages", () => {
    const keys = [...NAV, NEW_STUDENT, NAV_FOOT].map((i) => i.labelKey);
    for (const path of ["/", "/courses/1", "/students/1", "/students/new", "/codes/1", "/guide", "/nowhere"]) keys.push(titleKeyOf(path));
    for (const key of keys) {
      expect(get(ar, key), `ar ${key}`).toEqual(expect.any(String));
      expect(get(en, key), `en ${key}`).toEqual(expect.any(String));
    }
  });

  it("marks the section the page belongs to, and only one", () => {
    expect(currentHref("/")).toBe("/");
    expect(currentHref("/courses")).toBe("/courses");
    expect(currentHref("/courses/abc")).toBe("/courses");
    expect(currentHref("/quizzes/banks")).toBe("/quizzes");
    expect(currentHref("/students/abc")).toBe("/accounts");
    expect(currentHref("/codes/abc")).toBe("/accounts");
    expect(currentHref("/students/new")).toBe("/students/new");
    expect(currentHref("/guide")).toBe("/guide");
    expect(currentHref("/coursesx")).toBeNull();
    expect(currentHref("/nowhere")).toBeNull();
  });

  it("titles each page as the screens do", () => {
    expect(titleKeyOf("/")).toBe("titles.dashboard");
    expect(titleKeyOf("/courses/abc")).toBe("shell.nav.courses");
    expect(titleKeyOf("/students/abc")).toBe("shell.nav.accounts");
    expect(titleKeyOf("/students/new")).toBe("shell.nav.newStudent");
    expect(titleKeyOf("/guide")).toBe("titles.guide");
    expect(titleKeyOf("/nowhere")).toBe("shell.dashboard");
  });

  it("reads the collapse cookie, anything else means open", () => {
    expect(isCollapsed("mini")).toBe(true);
    for (const v of [undefined, "", "open", "MINI", "mini;"]) expect(isCollapsed(v)).toBe(false);
  });
});
