// Step 4.9b: the dashboard's query client asks for "me" again after a refusal, and only then.
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./browser-api";
import { makeQueryClient, ME_KEY } from "./query";

const failWith = (e: unknown) => () => Promise.reject(e);

function setup() {
  const client = makeQueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
  const meInvalidated = () => invalidate.mock.calls.some(([f]) => JSON.stringify(f?.queryKey) === JSON.stringify(ME_KEY));
  return { client, meInvalidated };
}

describe("makeQueryClient (step 4.9b)", () => {
  it.each([401, 403])("asks for me again after a %i on any query", async (status) => {
    const { client, meInvalidated } = setup();
    await client.fetchQuery({ queryKey: ["courses"], queryFn: failWith(new ApiError(status, null)) }).catch(() => undefined);
    expect(meInvalidated()).toBe(true);
  });

  it("asks for me again after a refused mutation", async () => {
    const { client, meInvalidated } = setup();
    await client
      .getMutationCache()
      .build(client, { mutationFn: failWith(new ApiError(403, { reason: "TENANT_PAUSED" })) })
      .execute(undefined)
      .catch(() => undefined);
    expect(meInvalidated()).toBe(true);
  });

  it("leaves me alone for other errors, and for me's own refusal (no loop)", async () => {
    const { client, meInvalidated } = setup();
    await client.fetchQuery({ queryKey: ["courses", "x"], queryFn: failWith(new ApiError(404, null)) }).catch(() => undefined);
    await client.fetchQuery({ queryKey: ME_KEY, queryFn: failWith(new ApiError(401, null)) }).catch(() => undefined);
    expect(meInvalidated()).toBe(false);
  });

  it("retries server and network errors, never a 4xx", () => {
    const retry = makeQueryClient().getDefaultOptions().queries!.retry as (n: number, e: unknown) => boolean;
    expect(retry(0, new ApiError(403, null))).toBe(false);
    expect(retry(0, new ApiError(404, null))).toBe(false);
    expect(retry(0, new ApiError(502, null))).toBe(true);
    expect(retry(0, new TypeError("Failed to fetch"))).toBe(true);
    expect(retry(2, new TypeError("Failed to fetch"))).toBe(false);
  });
});
