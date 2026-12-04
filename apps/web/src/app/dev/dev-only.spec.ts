// Step 3.4: the /dev component gallery never ships in a production build.
import { describe, expect, it } from "vitest";
import { devOnly } from "./dev-only";

describe("devOnly", () => {
  it("answers 404 in production", () => {
    expect(() => devOnly("production")).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
  });

  it("lets the page render in development and tests", () => {
    expect(() => devOnly("development")).not.toThrow();
    expect(() => devOnly("test")).not.toThrow();
  });
});
