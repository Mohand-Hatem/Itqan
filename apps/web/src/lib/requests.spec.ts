import { describe, expect, it } from "vitest";
import { listPath } from "./requests";

describe("listPath (step 5.8b)", () => {
  it("sends only the filters that narrow the list", () => {
    expect(listPath({ status: "all", type: "all", q: "" })).toBe("/support-requests");
    expect(listPath({ status: "open", type: "all", q: "  " })).toBe("/support-requests?status=open");
    expect(listPath({ status: "done", type: "general", q: " Mariam " }, "0193-cursor")).toBe(
      "/support-requests?status=done&type=general&q=Mariam&cursor=0193-cursor",
    );
  });

  it("encodes the search", () => {
    expect(listPath({ status: "all", type: "all", q: "مريم & co" })).toBe(
      `/support-requests?q=${encodeURIComponent("مريم").replace(/%20/g, "+")}+%26+co`,
    );
  });
});
