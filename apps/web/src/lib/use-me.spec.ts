// Step 4.9b: the live "me" starts from the server's answer and turns refusals into a sign-in path.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClientProvider } from "@tanstack/react-query";
import { computePermissions } from "@itqan/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./browser-api";
import { makeQueryClient } from "./query";
import type { ShellData } from "./shell-data";
import { signInPath } from "./sign-in";
import { fetchMe, useMe } from "./use-me";

const shell: ShellData = {
  academy: { name: "أكاديمية النور", slug: "a", logoUrl: null },
  person: { id: "00000000-0000-4000-8000-000000000003", name: "منى علي", email: "mona@example.com", role: "assistant" },
  permissions: computePermissions(false, "assistant"),
};

const meBody = (over: { mustChangePassword?: boolean } = {}) => ({
  user: {
    id: "00000000-0000-4000-8000-000000000003",
    email: "mona@example.com",
    name: "منى علي",
    emailVerified: true,
    status: "active",
    isSuperAdmin: false,
    mustChangePassword: over.mustChangePassword ?? false,
    createdAt: "2026-01-01",
  },
  tenant: { id: "00000000-0000-4000-8000-000000000001", slug: "a", name: "أكاديمية النور", logoUrl: null, settings: {} },
  membership: { id: "00000000-0000-4000-8000-000000000002", role: "assistant", status: "active", createdAt: "2026-01-01" },
  memberships: [],
  permissions: computePermissions(false, "assistant"),
});

const answer = (status: number, body: unknown) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.restoreAllMocks());

describe("fetchMe", () => {
  it("gives the shell data for active staff", async () => {
    answer(200, meBody());
    expect(await fetchMe()).toEqual(shell);
  });

  it.each([
    [401, null, "/login?reason=expired"],
    [403, { reason: "TENANT_PAUSED" }, "/login?reason=paused"],
    [403, { reason: "NO_ACCESS" }, "/login?reason=suspended"],
    [200, meBody({ mustChangePassword: true }), "/login"],
  ])("throws on %i %j, which sends the person to %s", async (status, body, path) => {
    answer(status, body);
    const e = await fetchMe().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(signInPath(e as ApiError, true)).toBe(path);
  });
});

describe("useMe", () => {
  it("shows the server's answer at once, without asking the API again", () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const Who = () => useMe(shell).person.name;
    const html = renderToStaticMarkup(h(QueryClientProvider, { client: makeQueryClient() }, h(Who)));
    expect(html).toBe("منى علي");
    expect(fetch).not.toHaveBeenCalled();
  });
});
