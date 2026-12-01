// Student sign-in with device rules in one transaction (docs/05-auth-devices.md §3, ADR-011).
import { getCurrentAdapter, runWithTransaction } from "@better-auth/core/context";
import { createTenantLookup, getRootDomain, siteOfHost, systemPrisma } from "@itqan/database";
import { AccessReasonCode, parseHost, StudentSignInBodySchema } from "@itqan/shared";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import {
  DEVICE_COOKIE_NAME,
  createDeviceSecret,
  deviceCookieOptions,
  formatDeviceCookie,
  hashDeviceSecret,
  parseDeviceCookie,
  verifyDeviceSecret,
} from "./device-cookie.js";
import { isStaffOrSuperAdmin } from "./staff.js";
import { checkStudentAccess, verifyCredentials } from "./student-access.js";

type DeviceRow = { id: string; userId: string; status: string; secretHash: string };
type SessionRow = { deviceId?: string | null };

const tenants = createTenantLookup(systemPrisma);

const blocked = (code: AccessReasonCode, message: string) =>
  new APIError("FORBIDDEN", { code, message });

export function studentSignInPlugin() {
  return {
    id: "student-sign-in",
    // Lets Better Auth's transaction adapter read and write our devices table (Prisma model Device).
    schema: {
      device: {
        fields: {
          userId: { type: "string", required: true, references: { model: "user", field: "id" } },
          name: { type: "string", required: false },
          userAgent: { type: "string", required: false },
          fingerprintHint: { type: "string", required: false },
          status: { type: "string", required: true },
          secretHash: { type: "string", required: true, returned: false },
          lastSeenAt: { type: "date", required: false },
          revokedAt: { type: "date", required: false },
          createdAt: { type: "date", required: true },
          updatedAt: { type: "date", required: true },
        },
      },
    },
    endpoints: {
      signInStudent: createAuthEndpoint(
        "/sign-in/student",
        { method: "POST", body: StudentSignInBodySchema },
        async (ctx) => {
          // The tenant comes only from the Host header, never from the body: `<slug>.<root>` or a
          // teacher's own domain (10S.10).
          const host = ctx.headers?.get("host");
          const target = parseHost(host ?? undefined, getRootDomain());
          if (target.kind === "dashboard") {
            throw blocked(AccessReasonCode.DASHBOARD_STAFF_ONLY, "Sign in on your academy's site.");
          }
          const tenant = await siteOfHost(tenants, target, host);
          if (!tenant) {
            throw new APIError("NOT_FOUND", { code: "TENANT_NOT_FOUND", message: "Unknown site." });
          }
          // 10S.15 (ADR-015 §10): with a primary domain, students sign in there, not on the slug
          // address, so one browser keeps one device cookie.
          if (target.kind === "tenant") {
            const primaryHost = await tenants.primaryHostOf(tenant.id);
            if (primaryHost) {
              throw new APIError("FORBIDDEN", {
                code: AccessReasonCode.USE_PRIMARY_DOMAIN,
                message: "This academy uses its own domain. Continue there.",
                primaryHost,
              });
            }
          }

          // 1. Password (Better Auth).
          const user = await verifyCredentials(ctx.context, ctx.body.email, ctx.body.password);
          if (!user) {
            throw new APIError("UNAUTHORIZED", {
              code: "INVALID_EMAIL_OR_PASSWORD",
              message: "Invalid email or password",
            });
          }
          // 2–3. Account status (pending = email not verified yet), membership and tenant checks;
          // staff use the stock email sign-in.
          const access = await checkStudentAccess(user.id, tenant.id);
          if (!access.ok) throw blocked(access.code, access.message);

          // 4–8. One transaction: lock the user row, bind or reuse a device, one session at a time.
          const presented = parseDeviceCookie(ctx.getCookie(DEVICE_COOKIE_NAME));
          const { session, deviceCookie } = await runWithTransaction(
            ctx.context.adapter,
            async () => {
              const db = await getCurrentAdapter(ctx.context.adapter);
              const now = new Date();
              // UPDATE holds the row lock until commit, so parallel logins for one user queue here.
              const locked = await db.update<{ maxDevices: number }>({
                model: "user",
                where: [{ field: "id", value: user.id }],
                update: { updatedAt: now },
              });

              let device = presented
                ? await db.findOne<DeviceRow>({
                    model: "device",
                    where: [{ field: "id", value: presented.deviceId }],
                  })
                : null;
              const reusable =
                device?.userId === user.id &&
                device.status === "active" &&
                verifyDeviceSecret(presented!.secret, device.secretHash);
              let cookieValue = reusable ? formatDeviceCookie(device!.id, presented!.secret) : null;

              if (reusable) {
                await db.update({
                  model: "device",
                  where: [{ field: "id", value: device!.id }],
                  update: { lastSeenAt: now, updatedAt: now },
                });
              } else {
                const active = await db.count({
                  model: "device",
                  where: [
                    { field: "userId", value: user.id },
                    { field: "status", value: "active" },
                  ],
                });
                if (active >= (locked?.maxDevices ?? 1)) {
                  throw blocked(
                    AccessReasonCode.DEVICE_LIMIT,
                    "This account is linked to another device.",
                  );
                }
                const secret = createDeviceSecret();
                device = await db.create<Omit<DeviceRow, "id">, DeviceRow>({
                  model: "device",
                  data: {
                    userId: user.id,
                    status: "active",
                    secretHash: hashDeviceSecret(secret),
                    userAgent: ctx.headers?.get("user-agent") ?? null,
                    lastSeenAt: now,
                    createdAt: now,
                    updatedAt: now,
                  } as Omit<DeviceRow, "id">,
                });
                cookieValue = formatDeviceCookie(device.id, secret);
              }

              // Sessions on any tenant count; the same device on another tenant is allowed.
              const open = await db.findMany<SessionRow>({
                model: "session",
                where: [
                  { field: "userId", value: user.id },
                  { field: "expiresAt", operator: "gt", value: now },
                ],
              });
              if (open.some((s) => s.deviceId && s.deviceId !== device!.id)) {
                throw blocked(
                  AccessReasonCode.SESSION_ON_OTHER_DEVICE,
                  "Your account is signed in on another device. Sign out there first.",
                );
              }

              const created = await ctx.context.internalAdapter.createSession(user.id, false, {
                deviceId: device!.id,
                tenantId: tenant.id,
              });
              return { session: created, deviceCookie: cookieValue! };
            },
          );

          ctx.setCookie(DEVICE_COOKIE_NAME, deviceCookie, deviceCookieOptions());
          await setSessionCookie(ctx, { session, user });
          return ctx.json({
            token: session.token,
            user: { id: user.id, email: user.email, name: user.name },
          });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}

/**
 * databaseHooks.session.create.before, for every new session (docs/05 §1a):
 * - only an `active` account gets a session: `pending` (email not verified yet) and `suspended`
 *   are refused on both sign-in routes, so the per-account rule replaces Better Auth's global
 *   requireEmailVerification (ADR-013);
 * - only our endpoint creates sessions with a device, so any other path (stock sign-in,
 *   /verify-email) must not create one for a student-only user;
 * - 10S.8 (FR-T07, ADR-015): a staff session is stamped with the tenant of the person's one staff
 *   membership (one email, one academy, ADR-016), so the central dashboard reads its tenant from
 *   the session, never from the client. On the dashboard host only teachers and assistants get a
 *   session; super admins use the admin site (owner, option A).
 * Returns the tenant to stamp on the new session, if any.
 */
export async function guardNewSession(
  session: { userId: string; deviceId?: unknown },
  headers?: Headers | null,
): Promise<{ tenantId?: string }> {
  const user = await systemPrisma.user.findUnique({
    where: { id: session.userId },
    select: { status: true, isSuperAdmin: true },
  });
  if (user?.status === "suspended") {
    throw blocked(AccessReasonCode.USER_SUSPENDED, "Your account is not active.");
  }
  if (user?.status === "pending") {
    throw blocked(AccessReasonCode.EMAIL_NOT_VERIFIED, "Email not verified");
  }
  if (session.deviceId) return {};

  const staff = user?.isSuperAdmin
    ? null
    : await systemPrisma.membership.findFirst({
        where: { userId: session.userId, role: { in: ["teacher", "assistant"] } },
        select: { tenantId: true },
      });
  const host = headers?.get("host");
  const target = parseHost(host ?? undefined, getRootDomain());
  const site = target.kind;
  // 10S.9 (FR-T08): teachers and assistants sign in on the dashboard, never on an academy site,
  // including a teacher's own domain (10S.10).
  const onAcademySite = site === "tenant" || (site === "unknown" && Boolean(await siteOfHost(tenants, target, host)));
  // 10S.16 (ADR-015 §4): admins work only from the Admin Dashboard, never on a teacher site.
  if (onAcademySite && user?.isSuperAdmin) {
    throw blocked(AccessReasonCode.ADMIN_DASHBOARD_ONLY, "Admins work from the Admin Dashboard.");
  }
  if (onAcademySite && staff) {
    throw blocked(AccessReasonCode.USE_DASHBOARD, "Teachers and assistants sign in on the dashboard.");
  }
  if (site === "dashboard") {
    if (!staff) {
      throw blocked(
        AccessReasonCode.DASHBOARD_STAFF_ONLY,
        "The dashboard is for teachers and assistants.",
      );
    }
    return { tenantId: staff.tenantId };
  }
  if (await isStaffOrSuperAdmin(session.userId)) return staff ? { tenantId: staff.tenantId } : {};
  const studentMemberships = await systemPrisma.membership.count({
    where: { userId: session.userId, role: "student" },
  });
  if (studentMemberships > 0) {
    throw blocked(AccessReasonCode.USE_STUDENT_SIGN_IN, "Use the student sign-in.");
  }
  return {};
}
