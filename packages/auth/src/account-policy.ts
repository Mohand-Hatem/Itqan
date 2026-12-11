// Password rules, the first-login password change and the staff sign-in audit (10R.3).
// docs/05-auth-devices.md §1a, §1b, §8; ADR-012, ADR-013.
import { createTenantLookup, getRootDomain, siteOfHost, systemPrisma } from "@itqan/database";
import { AccessReasonCode, parseHost, PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT } from "@itqan/shared";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { readDeviceCookie, verifyDeviceSecret } from "./device-cookie.js";

const tenants = createTenantLookup(systemPrisma);

// Per-email pre-auth rate limiter (3 / 15 min per normalized email, docs/05 §9, step 11.8).
const EMAIL_RL_WINDOW_MS = 15 * 60_000;
const EMAIL_RL_MAX = 3;
const EMAIL_RL_MAX_KEYS = 5_000;
const emailRateBuckets = new Map<string, number[]>();

function checkPerEmailRateLimit(kind: "reset" | "verify", email: string): boolean {
  const now = Date.now();
  const key = `${kind}:${email}`;
  const cutoff = now - EMAIL_RL_WINDOW_MS;
  const recent = (emailRateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= EMAIL_RL_MAX) {
    emailRateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  if (emailRateBuckets.size >= EMAIL_RL_MAX_KEYS && !emailRateBuckets.has(key)) {
    const oldest = emailRateBuckets.keys().next().value;
    if (oldest) emailRateBuckets.delete(oldest);
  }
  emailRateBuckets.set(key, recent);
  return true;
}

const KEPT_ACCOUNT_ROUTES = new Set([
  "/update-user",
  "/change-password",
  "/list-sessions",
  "/revoke-session",
  "/revoke-other-sessions",
  "/revoke-sessions",
]);

/**
 * FR-A09: teachers, assistants (even if temporarily suspended) and super admins need 12 characters,
 * students 8. Using any staff membership prevents suspended staff from resetting down to 8 chars.
 */
export async function requiredPasswordLength(userId: string): Promise<number> {
  const user = await systemPrisma.user.findUnique({
    where: { id: userId },
    select: {
      isSuperAdmin: true,
      memberships: {
        where: { role: { in: ["teacher", "assistant"] } },
        select: { id: true },
        take: 1,
      },
    },
  });
  const isStaff = Boolean(user?.isSuperAdmin || (user?.memberships.length ?? 0) > 0);
  return isStaff ? PASSWORD_MIN_LENGTH.staff : PASSWORD_MIN_LENGTH.student;
}

async function assertPasswordLength(userId: string, password: unknown) {
  if (typeof password !== "string") return; // Better Auth's own body check answers this.
  const min = await requiredPasswordLength(userId);
  if (password.length < min) {
    throw new APIError("BAD_REQUEST", {
      code: PASSWORD_TOO_SHORT,
      message: `Password must be at least ${min} characters.`,
    });
  }
}

/** Safe failure categories for the sign-in audit; never the password or the raw error. */
const SIGN_IN_FAILURE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "invalid_credentials",
  USE_STUDENT_SIGN_IN: "use_student_sign_in",
  USER_SUSPENDED: "suspended",
  EMAIL_NOT_VERIFIED: "pending",
  DASHBOARD_STAFF_ONLY: "dashboard_staff_only",
  USE_DASHBOARD: "use_dashboard",
};

type HookCtx = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/**
 * FR-L01: one audit row per staff sign-in attempt. The account is the target: whoever typed the
 * password is not a proven actor, so `actorUserId` stays empty. The account id is stored only when
 * the account exists; the typed email of an unknown account is never stored (it could be a
 * mistyped password). The response to the client is not changed, so nothing tells an attacker
 * which emails exist.
 */
async function auditSignIn(ctx: HookCtx) {
  const returned = ctx.context.returned;
  const failed = !returned || isAPIError(returned);
  const email = typeof ctx.body?.email === "string" ? ctx.body.email.toLowerCase() : null;
  const accountId = !failed
    ? ((returned as { user?: { id?: string } }).user?.id ?? null)
    : email
      ? ((await systemPrisma.user.findUnique({ where: { email }, select: { id: true } }))?.id ?? null)
      : null;
  const code = failed && isAPIError(returned) ? String(returned.body?.code ?? "") : "";
  const host = ctx.headers?.get("host");
  const target = parseHost(host ?? undefined, getRootDomain());
  // 10S.8: on the dashboard the academy is the one of the account's staff membership.
  const tenantId =
    target.kind === "tenant" || target.kind === "unknown"
      ? ((await siteOfHost(tenants, target, host))?.id ?? null)
      : target.kind === "dashboard" && accountId
        ? ((
            await systemPrisma.membership.findFirst({
              where: { userId: accountId, role: { in: ["teacher", "assistant"] } },
              select: { tenantId: true },
            })
          )?.tenantId ?? null)
        : null;
  await systemPrisma.auditLog.create({
    data: {
      tenantId,
      actorUserId: null,
      action: failed ? "auth.sign_in.failure" : "auth.sign_in.success",
      targetType: "user",
      targetId: accountId,
      meta: failed ? { reason: SIGN_IN_FAILURE[code] ?? "other" } : {},
      ip: ctx.headers?.get("x-real-ip") ?? null,
      userAgent: ctx.headers?.get("user-agent") ?? null,
    },
  });
}

/**
 * After any successful password change (step 11.8, FR-A08): clear `mustChangePassword` if set and
 * unconditionally revoke all OTHER sessions of the user. The current session stays intact so a
 * student keeps their device-bound session while every other session ends immediately.
 */
async function afterPasswordChange(ctx: HookCtx) {
  const returned = ctx.context.returned;
  if (!returned || isAPIError(returned)) return;
  const { user, token } = returned as { user?: { id?: string }; token?: string | null };
  if (!user?.id) return;
  const row = await systemPrisma.user.findUnique({
    where: { id: user.id },
    select: { mustChangePassword: true },
  });
  // With revokeOtherSessions Better Auth already replaced every session (token = the new one).
  const current = token ? null : (ctx.context.session ?? (await getSessionFromCtx(ctx)));
  const ops = [
    ...(row?.mustChangePassword
      ? [systemPrisma.user.update({ where: { id: user.id }, data: { mustChangePassword: false } })]
      : []),
    ...(token
      ? []
      : [
          systemPrisma.session.deleteMany({
            where: { userId: user.id, ...(current ? { id: { not: current.session.id } } : {}) },
          }),
        ]),
  ];
  if (ops.length > 0) await systemPrisma.$transaction(ops);
}

/**
 * Step 11.8: enforce account status, membership status, mustChangePassword, and student device
 * cookie binding on Better Auth's kept authenticated account routes (/update-user, /change-password,
 * /list-sessions, /revoke-*), which run outside NestJS guards.
 */
async function guardKeptAccountRoute(ctx: HookCtx) {
  const session = await getSessionFromCtx(ctx);
  if (!session) return; // Better Auth's own auth middleware returns 401.

  const dbUser = await systemPrisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      status: true,
      isSuperAdmin: true,
      mustChangePassword: true,
      memberships: { select: { status: true } },
    },
  });

  if (!dbUser || dbUser.status !== "active") {
    throw new APIError("FORBIDDEN", {
      code: AccessReasonCode.USER_SUSPENDED,
      message: "Your account is not active.",
    });
  }

  if (
    !dbUser.isSuperAdmin &&
    dbUser.memberships.length > 0 &&
    !dbUser.memberships.some((m) => m.status === "active")
  ) {
    throw new APIError("FORBIDDEN", {
      code: AccessReasonCode.NO_ACCESS,
      message: "Your membership is not active.",
    });
  }

  const sessionDeviceId = (session.session as { deviceId?: string | null }).deviceId ?? null;
  if (sessionDeviceId) {
    const parsedCookie = readDeviceCookie(ctx.headers?.get("cookie") ?? undefined);
    if (!parsedCookie || parsedCookie.deviceId !== sessionDeviceId) {
      throw new APIError("FORBIDDEN", {
        code: AccessReasonCode.DEVICE_NOT_REGISTERED,
        message: "This device is not registered.",
      });
    }
    const device = await systemPrisma.device.findUnique({
      where: { id: sessionDeviceId },
      select: { userId: true, status: true, secretHash: true },
    });
    if (
      !device ||
      device.userId !== session.user.id ||
      device.status !== "active" ||
      !verifyDeviceSecret(parsedCookie.secret, device.secretHash)
    ) {
      throw new APIError("FORBIDDEN", {
        code: AccessReasonCode.DEVICE_NOT_REGISTERED,
        message: "This device is not registered.",
      });
    }
  }

  if (dbUser.mustChangePassword && ctx.path !== "/change-password") {
    throw new APIError("FORBIDDEN", {
      code: AccessReasonCode.PASSWORD_CHANGE_REQUIRED,
      message: "You must change your password before continuing.",
    });
  }
}

export function accountPolicyPlugin() {
  return {
    id: "account-policy",
    hooks: {
      before: [
        {
          matcher: (ctx) => Boolean(ctx.path && KEPT_ACCOUNT_ROUTES.has(ctx.path)),
          handler: createAuthMiddleware(guardKeptAccountRoute),
        },
        {
          matcher: (ctx) => ctx.path === "/update-user",
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as Record<string, unknown> | undefined;
            if (!body) return;
            if (body["name"] !== undefined) {
              if (typeof body["name"] !== "string") {
                throw new APIError("BAD_REQUEST", {
                  code: "INVALID_NAME",
                  message: "Name must be a string.",
                });
              }
              const trimmed = body["name"].trim();
              if (trimmed.length < 1 || trimmed.length > 120) {
                throw new APIError("BAD_REQUEST", {
                  code: "INVALID_NAME",
                  message: "Name must be between 1 and 120 characters.",
                });
              }
              body["name"] = trimmed;
            }
            if (body["image"] !== undefined && body["image"] !== null) {
              const pub = (process.env["R2_PUBLIC_URL"] ?? "").trim().replace(/\/$/, "");
              const img = body["image"];
              const allowed =
                typeof img === "string" &&
                img.length <= 2048 &&
                pub.length > 0 &&
                img.startsWith(`${pub}/`);
              if (!allowed) {
                throw new APIError("BAD_REQUEST", {
                  code: "INVALID_IMAGE",
                  message: "Profile image URL is not allowed.",
                });
              }
            }
          }),
        },
        {
          matcher: (ctx) => ctx.path === "/change-password",
          handler: createAuthMiddleware(async (ctx) => {
            const session = await getSessionFromCtx(ctx);
            if (!session) return;
            const body = ctx.body as Record<string, unknown> | undefined;
            if (
              typeof body?.["newPassword"] === "string" &&
              typeof body?.["currentPassword"] === "string" &&
              body["newPassword"] === body["currentPassword"]
            ) {
              throw new APIError("BAD_REQUEST", {
                code: "SAME_PASSWORD",
                message: "New password must differ from your current password.",
              });
            }
            await assertPasswordLength(session.user.id, body?.["newPassword"]);
            // Student sessions are bound to a device; Better Auth's built-in revokeOtherSessions
            // creates a deviceless replacement session which guardNewSession rejects. Instead,
            // disable Better Auth's replacement and let afterPasswordChange delete all other rows.
            const sessionDeviceId = (session.session as { deviceId?: string | null }).deviceId ?? null;
            if (sessionDeviceId && body && body["revokeOtherSessions"]) {
              body["revokeOtherSessions"] = false;
            }
          }),
        },
        {
          // The reset token is the only link to the user here (Better Auth accepts body or query).
          matcher: (ctx) => ctx.path === "/reset-password",
          handler: createAuthMiddleware(async (ctx) => {
            const bodyToken = ctx.body?.token;
            const queryToken = (ctx.query as Record<string, unknown> | undefined)?.["token"];
            const token =
              typeof bodyToken === "string" && bodyToken.length > 0
                ? bodyToken
                : typeof queryToken === "string" && queryToken.length > 0
                  ? queryToken
                  : null;
            if (!token) return;
            const found = await ctx.context.internalAdapter.findVerificationValue(
              `reset-password:${token}`,
            );
            if (found?.value) await assertPasswordLength(found.value, ctx.body?.newPassword);
          }),
        },
        {
          // Per-email rate limit on pre-auth password reset (3 / 15 min per normalized email).
          matcher: (ctx) => ctx.path === "/request-password-reset",
          handler: createAuthMiddleware(async (ctx) => {
            const email = typeof ctx.body?.email === "string" ? ctx.body.email.trim().toLowerCase() : null;
            if (!email) return;
            if (!checkPerEmailRateLimit("reset", email)) {
              throw new APIError("TOO_MANY_REQUESTS", {
                code: "TOO_MANY_REQUESTS",
                message: "Too many requests. Please try again later.",
              });
            }
          }),
        },
        {
          // An active or suspended account with an unproven address gets a verification link only
          // when an active user asks for one while signed in (docs/05 §1a). Pre-auth calls are
          // permitted only for self-registered `pending` accounts.
          matcher: (ctx) => ctx.path === "/send-verification-email",
          handler: createAuthMiddleware(async (ctx) => {
            const email = typeof ctx.body?.email === "string" ? ctx.body.email.trim().toLowerCase() : null;
            if (!email) return;
            // Rate-limit HTTP callers per email; server-side staff resend uses its own Nest throttler.
            if (ctx.headers && !checkPerEmailRateLimit("verify", email)) {
              throw new APIError("TOO_MANY_REQUESTS", {
                code: "TOO_MANY_REQUESTS",
                message: "Too many requests. Please try again later.",
              });
            }
            const user = await systemPrisma.user.findUnique({
              where: { email },
              select: { id: true, status: true, emailVerified: true },
            });
            if (!user || user.emailVerified || user.status === "pending") return;
            if (user.status === "suspended") return ctx.json({ status: true });
            const session = await getSessionFromCtx(ctx);
            if (session?.user.id !== user.id) return ctx.json({ status: true });
          }),
        },
      ],
      after: [
        {
          matcher: (ctx) => ctx.path === "/change-password",
          handler: createAuthMiddleware(afterPasswordChange),
        },
        {
          matcher: (ctx) => ctx.path === "/sign-in/email",
          handler: createAuthMiddleware(async (ctx) => {
            try {
              await auditSignIn(ctx);
            } catch (error) {
              // A failed audit write must not change the sign-in answer; it is logged instead.
              ctx.context.logger.error("Staff sign-in audit failed", error);
            }
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
