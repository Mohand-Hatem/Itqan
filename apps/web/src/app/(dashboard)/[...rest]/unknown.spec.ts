import { describe, expect, it } from "vitest";
import UnknownPage from "./page";

describe("[...rest]: unknown dashboard URLs (step 3.7)", () => {
  it("throws Next's 404, so ../not-found.tsx shows inside the shell", () => {
    let thrown: unknown;
    try {
      UnknownPage();
    } catch (e) {
      thrown = e;
    }
    expect((thrown as { digest?: string }).digest).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});
