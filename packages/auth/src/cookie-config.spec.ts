// 10S.18: session cookies are "__Host-" in production only; development on http keeps its names.
// Checked with Better Auth's own cookie builder, so the test sees the names it will really set.
import { getCookies } from "better-auth/cookies";
import { describe, expect, it } from "vitest";
import { authCookieOptions, HOST_SESSION_COOKIE } from "./cookie-config.js";

const cookiesFor = (baseURL: string, production: boolean) =>
  getCookies({ baseURL, session: { expiresIn: 30 * 24 * 3600 }, advanced: authCookieOptions(production) });

describe("auth cookie configuration (10S.18)", () => {
  it("production: the session cookie is __Host- (Secure, Path=/, no Domain) and every auth cookie is Secure", () => {
    const c = cookiesFor("https://dashboard.itqan.example", true);
    expect(c.sessionToken.name).toBe(HOST_SESSION_COOKIE);
    expect(c.sessionToken.name.startsWith("__Host-")).toBe(true);
    expect(c.sessionToken.attributes).toMatchObject({ secure: true, path: "/", httpOnly: true, sameSite: "lax" });
    expect(c.sessionToken.attributes).not.toHaveProperty("domain");
    // No double prefix, and the other auth cookies are Secure too.
    expect(c.sessionToken.name).not.toContain("__Secure-");
    expect(c.dontRememberToken.attributes.secure).toBe(true);
    expect(c.sessionData.attributes.secure).toBe(true);
  });

  it("development on http keeps the existing names and attributes", () => {
    expect(authCookieOptions(false)).toEqual({});
    const c = cookiesFor("http://localhost:8080", false);
    expect(c.sessionToken.name).toBe("better-auth.session_token");
    expect(c.sessionToken.attributes.secure).toBe(false);
    expect(c.sessionToken.attributes).not.toHaveProperty("domain");
  });
});
