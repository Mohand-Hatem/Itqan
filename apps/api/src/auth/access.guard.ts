import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { getRequestContext, PrismaClient, type Role } from "@itqan/database";
import { AccessReasonCode } from "@itqan/shared";
import type { Request } from "express";
import { IS_PUBLIC_KEY } from "./public.decorator.js";
import {
  ALLOW_ON_ADMIN_HOST_KEY,
  ALLOW_WHILE_PASSWORD_CHANGE_KEY,
  ROLES_KEY,
  SUPER_ADMIN_ONLY_KEY,
} from "./roles.decorator.js";

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PrismaClient) private readonly db: PrismaClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user;

    // FR-A08 (10R.3): until the password is changed, only routes marked
    // @AllowWhilePasswordChangeRequired answer. Public routes that act for the signed-in user
    // (code redemption, invitation accept) are included. The change itself goes to Better Auth.
    const passwordChangeAllowed = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WHILE_PASSWORD_CHANGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (user?.mustChangePassword && !passwordChangeAllowed) {
      throw new ForbiddenException({
        statusCode: 403,
        reason: AccessReasonCode.PASSWORD_CHANGE_REQUIRED,
        message: "Choose a new password to continue.",
      });
    }

    if (isPublic) {
      return true;
    }

    if (!user) {
      throw new UnauthorizedException("Unauthorized");
    }

    // 1. User status check: suspended user is blocked globally
    if (user.status === "suspended") {
      throw new ForbiddenException({
        statusCode: 403,
        reason: AccessReasonCode.USER_SUSPENDED,
        message: "Your account is suspended.",
      });
    }

    // 2. Super admin only routes
    const superAdminOnly = this.reflector.getAllAndOverride<boolean>(
      SUPER_ADMIN_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );

    const reqContext = getRequestContext();

    if (superAdminOnly) {
      // 10S.9 (FR-T08): platform routes answer only on the admin host.
      if (!user.isSuperAdmin || reqContext?.kind !== "admin") {
        throw new ForbiddenException({
          statusCode: 403,
          reason: AccessReasonCode.NO_ACCESS,
          message: "Super admin access required.",
        });
      }
      return true;
    }

    // 3. Admin portal host check (admin.localhost): fail closed on tenant routes (step 11.8).
    // Only routes explicitly marked @SuperAdminOnly() or @AllowOnAdminHost() (GET /me) answer here.
    if (reqContext?.kind === "admin") {
      if (!user.isSuperAdmin) {
        throw new ForbiddenException({
          statusCode: 403,
          reason: AccessReasonCode.NO_ACCESS,
          message: "Super admin access required for admin portal.",
        });
      }
      const allowOnAdmin = this.reflector.getAllAndOverride<boolean>(ALLOW_ON_ADMIN_HOST_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!allowOnAdmin) {
        throw new ForbiddenException({
          statusCode: 403,
          reason: AccessReasonCode.NO_ACCESS,
          message: "Use Admin Dashboard endpoints for academy operations.",
        });
      }
      return true;
    }

    // 10S.8 (FR-T07): on the dashboard without a staff session stamped with a tenant.
    if (reqContext?.kind === "dashboard") {
      throw new ForbiddenException({
        statusCode: 403,
        reason: AccessReasonCode.DASHBOARD_STAFF_ONLY,
        message: "The dashboard is for teachers and assistants.",
      });
    }

    // 4. Tenant host check (tenant-slug.localhost)
    if (reqContext?.kind === "tenant") {
      const tenantId = reqContext.tenantId;

      // 10S.16 (ADR-015 §4): admins act on academies only from the Admin Dashboard (admin host).
      if (user.isSuperAdmin) {
        throw new ForbiddenException({
          statusCode: 403,
          reason: AccessReasonCode.ADMIN_DASHBOARD_ONLY,
          message: "Admins work from the Admin Dashboard.",
        });
      }

      // Paused roles come in the same query, so a pause or unpause applies on the next request.
      const row = await this.db.membership.findUnique({
        where: {
          tenantId_userId: {
            tenantId,
            userId: user.id,
          },
        },
        include: { tenant: { select: { pausedRoles: true } } },
      });
      const pausedRoles = row?.tenant.pausedRoles ?? [];
      const membership = row ? (({ tenant: _tenant, ...rest }) => rest)(row) : null;

      if (!membership || membership.status !== "active") {
        throw new ForbiddenException({
          statusCode: 403,
          reason: AccessReasonCode.NO_ACCESS,
          message: "You do not have active access to this tenant.",
        });
      }

      if (membership) {
        req.membership = membership;

        // 10S.9 (FR-T08, ADR-015): staff act only on the dashboard, students only on their
        // academy's site. Admins never reach this point (refused above, 10S.16).
        const isStaff = membership.role === "teacher" || membership.role === "assistant";
        if (reqContext.site === "dashboard" && !isStaff) {
          throw new ForbiddenException({
            statusCode: 403,
            reason: AccessReasonCode.DASHBOARD_STAFF_ONLY,
            message: "The dashboard is for teachers and assistants.",
          });
        }
        if (reqContext.site !== "dashboard" && isStaff) {
          throw new ForbiddenException({
            statusCode: 403,
            reason: AccessReasonCode.USE_DASHBOARD,
            message: "Teachers and assistants work in the dashboard.",
          });
        }

        if (pausedRoles.includes(membership.role)) {
          throw new ForbiddenException({
            statusCode: 403,
            reason: AccessReasonCode.TENANT_PAUSED,
            message: "This role is temporarily paused on this tenant.",
          });
        }

        // Role authorization check via @Roles(...)
        const requiredRoles = this.reflector.getAllAndOverride<Role[]>(
          ROLES_KEY,
          [context.getHandler(), context.getClass()],
        );

        if (requiredRoles && requiredRoles.length > 0) {
          if (!requiredRoles.includes(membership.role)) {
            throw new ForbiddenException({
              statusCode: 403,
              reason: AccessReasonCode.ROLE_FORBIDDEN,
              message: "Your role is not authorized for this resource.",
            });
          }
        }
      }

      return true;
    }

    // Fail closed if a protected route is ever reached without a recognized request context.
    throw new ForbiddenException({
      statusCode: 403,
      reason: AccessReasonCode.NO_ACCESS,
      message: "Access denied.",
    });
  }
}
