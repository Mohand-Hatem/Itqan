// 10S.18 (ADR-015 §11): Better Auth runs in the API; the web app no longer serves /api/auth/*.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const appDir = join(__dirname);

describe("web app has no auth route (10S.18)", () => {
  it("has no app/api folder and no Better Auth handler", () => {
    expect(existsSync(join(appDir, "api"))).toBe(false);
    const files = readdirSync(appDir, { recursive: true }) as string[];
    expect(files.filter((f) => /route\.(t|j)sx?$/.test(f))).toEqual([]);
  });
});
