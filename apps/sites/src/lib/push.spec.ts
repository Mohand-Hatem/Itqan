import { describe, expect, it } from "vitest";
import { derivePushStatus } from "./push";

describe("derivePushStatus (sites)", () => {
  it("derives each browser push state accurately", () => {
    expect(
      derivePushStatus({
        supported: false,
        configLoading: false,
        serverEnabled: true,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("unsupported");
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: false,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("unavailable");
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: true,
        permission: "denied",
        hasStoredToken: false,
      }),
    ).toBe("denied");
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: true,
        permission: "granted",
        hasStoredToken: true,
      }),
    ).toBe("enabled");
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: true,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("off");
  });
});
