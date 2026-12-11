import { describe, expect, it } from "vitest";
import { buildPageCsp, cspOptionsFromEnv, generateCspNonce } from "./csp.js";

describe("buildPageCsp (step 11.3)", () => {
  it("generates unique 128-bit base64 nonces", () => {
    const a = generateCspNonce();
    const b = generateCspNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/=]{22,24}$/);
  });

  it("produces a strict production policy with no unsafe-eval or unsafe-inline scripts", () => {
    const csp = buildPageCsp({
      nonce: "abc123==",
      isDev: false,
      isHttps: true,
      r2AccountId: "acct1234",
      r2PublicUrl: "https://media.itqan.example/bucket",
      sentryDsn: "https://public@o123.ingest.sentry.io/456",
    });

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'nonce-abc123==' 'strict-dynamic'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("https://acct1234.r2.cloudflarestorage.com");
    expect(csp).toContain("https://*.acct1234.r2.cloudflarestorage.com");
    expect(csp).toContain("https://media.itqan.example");
    expect(csp).toContain("https://fcm.googleapis.com");
    expect(csp).toContain("https://fcmregistrations.googleapis.com");
    expect(csp).toContain("https://firebaseinstallations.googleapis.com");
    expect(csp).toContain("https://o123.ingest.sentry.io");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("allows unsafe-eval and websockets only in dev mode and omits upgrade-insecure-requests on HTTP", () => {
    const csp = buildPageCsp({
      nonce: "devnonce",
      isDev: true,
      isHttps: false,
    });

    expect(csp).toContain("script-src 'self' 'nonce-devnonce' 'strict-dynamic' 'unsafe-eval'");
    expect(csp).toContain("ws: wss:");
    expect(csp).toContain("https://*.r2.cloudflarestorage.com");
    expect(csp).toContain("https://*.r2.dev");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("ignores malformed R2_PUBLIC_URL / SENTRY_DSN values safely", () => {
    const opts = cspOptionsFromEnv(
      {
        NODE_ENV: "production",
        R2_ACCOUNT_ID: "bad value; script-src *",
        R2_PUBLIC_URL: "javascript:alert(1)",
        SENTRY_DSN: "not-a-url",
      },
      { nonce: "safe123", isHttps: false },
    );
    const csp = buildPageCsp(opts);
    expect(csp).not.toContain("javascript:");
    expect(csp).not.toContain("bad value");
    expect(csp).toContain("https://*.r2.cloudflarestorage.com");
    expect(csp).toContain("https://*.r2.dev");
  });
});
