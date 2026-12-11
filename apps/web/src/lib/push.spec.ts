import { describe, expect, it } from "vitest";
import { derivePushStatus } from "./push";

describe("derivePushStatus", () => {
  it("returns unsupported when browser lacks push support", () => {
    expect(
      derivePushStatus({
        supported: false,
        configLoading: false,
        serverEnabled: true,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("unsupported");
  });

  it("returns loading while push config is fetching", () => {
    expect(
      derivePushStatus({
        supported: true,
        configLoading: true,
        serverEnabled: false,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("loading");
  });

  it("returns unavailable when server Firebase credentials are not configured", () => {
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: false,
        permission: "default",
        hasStoredToken: false,
      }),
    ).toBe("unavailable");
  });

  it("returns denied when browser notification permission is denied", () => {
    expect(
      derivePushStatus({
        supported: true,
        configLoading: false,
        serverEnabled: true,
        permission: "denied",
        hasStoredToken: false,
      }),
    ).toBe("denied");
  });

  it("returns enabled only when permission is granted and token is stored", () => {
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
        permission: "granted",
        hasStoredToken: false,
      }),
    ).toBe("off");
  });
});
