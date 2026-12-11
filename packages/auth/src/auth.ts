import process from "node:process";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { openAPI } from "better-auth/plugins";
import { createTenantLookup, getRootDomain, normalizeHost, systemPrisma } from "@itqan/database";
import { parseHost } from "@itqan/shared";
import { sendResetPasswordEmail, sendVerificationEmail } from "./email/client.js";
import { accountPolicyPlugin } from "./account-policy.js";
import { resolveAuthSecret } from "./secrets.js";
import { linkOnOwnSite } from "./site-links.js";
import { authCookieOptions } from "./cookie-config.js";
import { guardNewSession, studentSignInPlugin } from "./student-sign-in.js";

/**
 * Better Auth routes the LMS does not use (ADR-012, docs/05 §1d). The HTTP router answers 404 and
 * the OpenAPI generator leaves them out; server-side `auth.api.*` calls (test fixtures) still work.
 * Sign-up is closed because accounts come only from invitations, codes, staff or bootstrap (FR-A05).
 */
export const DISABLED_AUTH_PATHS = [
  "/sign-up/email",
  "/sign-in/social",
  "/link-social",
  "/unlink-account",
  "/list-accounts",
  "/account-info",
  "/refresh-token",
  "/get-access-token",
  "/delete-user",
  "/delete-user/callback",
  "/change-email",
  "/update-session",
  "/verify-password",
];

const DEV_TRUSTED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:8080",
  "http://*.localhost",
  "http://*.localhost:8080",
  "http://*.localhost:3000",
];

// 10S.10 + 11.8 (ADR-015): derive trusted origins strictly per request. In production, localhost is
// never trusted, and a custom teacher domain (or platform subdomain) is trusted ONLY when the
// Origin hostname matches the request's own Host header (never cross-host).
const domainLookup = createTenantLookup(systemPrisma);
export async function trustedOriginsFor(request?: Request): Promise<string[]> {
  const isProd = process.env["NODE_ENV"] === "production";
  const base = isProd ? [] : DEV_TRUSTED_ORIGINS;
  const origin = request?.headers.get("origin");
  if (!origin) return base;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return base;
  }
  const secure = url.protocol === "https:" || !isProd;
  if (!secure) return base;

  const originHost = normalizeHost(url.host);
  const reqHostHeader = request?.headers.get("host");
  // When a Host header is present, the Origin must match the exact target host so a custom
  // teacher domain can never act as a trusted Origin for admin.<root>, dashboard.<root>, or
  // another academy.
  if (reqHostHeader && normalizeHost(reqHostHeader) !== originHost) {
    return base;
  }

  const parsed = parseHost(url.host, getRootDomain());
  if (parsed.kind === "admin" || parsed.kind === "dashboard" || parsed.kind === "tenant") {
    return [...base, url.origin];
  }
  if (await domainLookup.findByHost(originHost)) {
    return [...base, url.origin];
  }
  return base;
}

export const auth = betterAuth({
  appName: "Itqan",
  secret: resolveAuthSecret(),
  disabledPaths: DISABLED_AUTH_PATHS,
  baseURL: process.env["BETTER_AUTH_URL"] || "http://localhost:3000",
  trustedOrigins: trustedOriginsFor,
  database: prismaAdapter(systemPrisma, {
    provider: "postgresql",
    // Real transactions: the student login locks the user row until the session is written (ADR-011).
    transaction: true,
  }),
  databaseHooks: {
    user: {
      create: {
        // Only Better Auth's own sign-up creates users through this hook (our code writes users
        // directly), and that is self-registration: it waits for the verification link (10R.3).
        before: async (user) => ({
          data: user.emailVerified ? user : { ...user, status: "pending" },
        }),
      },
    },
    session: {
      create: {
        before: async (session, ctx) => {
          const { tenantId } = await guardNewSession(session, ctx?.headers);
          return { data: tenantId ? { ...session, tenantId } : session };
        },
      },
    },
  },
  advanced: {
    database: {
      generateId: false,
    },
    // Rate limits key on X-Real-IP, which nginx overwrites with the address it saw (the visitor,
    // via CF-Connecting-IP in staging). A client-sent X-Forwarded-For is never trusted (step 10.3).
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    // 10S.18: "__Host-" session cookie in production only (cookie-config.ts).
    ...authCookieOptions(process.env["NODE_ENV"] === "production"),
  },
  emailVerification: {
    // Never log the link: it carries the token (CLAUDE.md "never log tokens").
    sendVerificationEmail: async ({ user, url, token }) => {
      await sendVerificationEmail({
        to: user.email,
        // 10S.14: the link opens on the person's own site (ADR-015 §9).
        url: await linkOnOwnSite(user.id, url),
        token,
        name: user.name,
      });
    },
    sendOnSignUp: true,
    // Off: students must sign in through /sign-in/student so the device rules run (ADR-011).
    autoSignInAfterVerification: false,
    expiresIn: 3600,
    // A self-registered account becomes usable once its mailbox is proven (10R.3). Never wakes
    // a suspended account.
    afterEmailVerification: async (user) => {
      await systemPrisma.user.updateMany({
        where: { id: user.id, status: "pending" },
        data: { status: "active" },
      });
    },
  },
  emailAndPassword: {
    enabled: true,
    // Off: it is one switch for everyone, but accounts created directly by staff may sign in
    // unverified. guardNewSession refuses `pending` accounts instead (ADR-013, docs/05 §1a).
    requireEmailVerification: false,
    // Sign-up (server-side only; the HTTP route is off) never opens a session: the new account is
    // `pending` until its email is verified.
    autoSignIn: false,
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      // FR-A02 + 11.8: unproven (including unverified pending) or suspended accounts never trigger reset emails.
      if (!user.emailVerified || (user as { status?: string }).status === "suspended") return;
      await sendResetPasswordEmail({
        to: user.email,
        // 10S.14: the link opens on the person's own site (ADR-015 §9).
        url: await linkOnOwnSite(user.id, url),
        token,
        name: user.name,
      });
    },
    // The user chose this password, so the first-login change is done (FR-A08). Sessions are
    // already ended by revokeSessionsOnPasswordReset.
    onPasswordReset: async ({ user }) => {
      await systemPrisma.user.update({
        where: { id: user.id },
        data: { mustChangePassword: false },
      });
    },
  },
  session: {
    expiresIn: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 1 day
    cookieCache: {
      enabled: false,
    },
    // Set only by the server (student sign-in, ADR-011; staff sessions, 10S.8), never from client input.
    additionalFields: {
      deviceId: {
        type: "string",
        required: false,
        input: false,
      },
      tenantId: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": {
        window: 60,
        max: 5,
      },
      "/sign-in/student": {
        window: 60,
        max: 5,
      },
      "/request-password-reset": {
        window: 15 * 60,
        max: 3,
      },
      "/reset-password": {
        window: 15 * 60,
        max: 3,
      },
      "/send-verification-email": {
        window: 15 * 60,
        max: 3,
      },
    },
  },
  user: {
    additionalFields: {
      maxDevices: {
        type: "number",
        required: false,
        defaultValue: 1,
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
      isSuperAdmin: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      // Read by AccessGuard from the session user (FR-A08); never set from client input.
      mustChangePassword: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },
  plugins: [
    studentSignInPlugin(),
    accountPolicyPlugin(),
    // Route description for `npm run openapi:export` (step 10.6). Development only: it adds a
    // public GET /open-api/generate-schema route, which production must not expose.
    ...(process.env["NODE_ENV"] === "production" ? [] : [openAPI({ disableDefaultReference: true })]),
  ],
});

export type Auth = typeof auth;
export type SessionPayload = typeof auth.$Infer.Session;
export type AuthSession = typeof auth.$Infer.Session.session;
export type AuthUser = typeof auth.$Infer.Session.user;
