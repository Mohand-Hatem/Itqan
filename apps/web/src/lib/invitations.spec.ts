import { describe, expect, it } from "vitest";
import { inviteState } from "./invitations";

describe("inviteState (step 6.4)", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const later = "2026-12-05T12:00:00Z";
  const earlier = "2026-12-01T12:00:00Z";

  it("reads the row's status from its dates", () => {
    expect(inviteState({ expiresAt: later, redeemedAt: null, revokedAt: null }, now)).toBe("waiting");
    expect(inviteState({ expiresAt: earlier, redeemedAt: null, revokedAt: null }, now)).toBe("expired");
    expect(inviteState({ expiresAt: earlier, redeemedAt: earlier, revokedAt: null }, now)).toBe("accepted");
    expect(inviteState({ expiresAt: later, redeemedAt: null, revokedAt: earlier }, now)).toBe("cancelled");
  });
});
