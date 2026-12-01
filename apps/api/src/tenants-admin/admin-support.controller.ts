import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { AuthUser } from "@itqan/auth";
import { getRequestContext, runWithContext, systemPrisma } from "@itqan/database";
import {
  AuditLogListQuerySchema,
  StudentAccessPatchSchema,
  SupportRequestListQuerySchema,
} from "@itqan/shared";
import type { z } from "zod";
import { AuditService } from "../audit/audit.service.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { SuperAdminOnly } from "../auth/roles.decorator.js";
import { EnrollmentsService } from "../enrollments/enrollments.service.js";
import { StudentsAccessService } from "../students/students-access.service.js";
import { StudentsService } from "../students/students.service.js";
import { SupportRequestsService } from "../support/support-requests.service.js";

function parse<T extends z.ZodType>(schema: T, raw: unknown, reason: string): z.infer<T> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new BadRequestException({ statusCode: 400, reason, message: "Invalid request." });
  }
  return parsed.data;
}

/**
 * 10S.16 (ADR-015 §4): student-support actions for the Admin (super admin), on the Admin Dashboard
 * by academy id. Each route runs the academy's own service inside that academy's tenant scope, so
 * the business rules, tenant isolation and audit entries (with the admin as actor) are the ones
 * teachers get. Admins are refused on teacher sites.
 */
@Controller("admin/tenants/:tenantId")
@SuperAdminOnly()
export class AdminSupportController {
  constructor(
    @Inject(StudentsService) private readonly students: StudentsService,
    @Inject(StudentsAccessService) private readonly access: StudentsAccessService,
    @Inject(SupportRequestsService) private readonly requests: SupportRequestsService,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** Runs `fn` inside the academy's tenant scope; 404 for an unknown or deleted academy. */
  private async inAcademy<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    const tenant = await systemPrisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: { id: true, slug: true },
    });
    if (!tenant) {
      throw new NotFoundException({ statusCode: 404, reason: "TENANT_NOT_FOUND", message: "Tenant not found." });
    }
    const origin = getRequestContext();
    return runWithContext(
      { kind: "tenant", tenantId: tenant.id, tenantSlug: tenant.slug, ip: origin?.ip, userAgent: origin?.userAgent },
      fn,
    );
  }

  @Get("students/:membershipId")
  getStudent(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
  ) {
    return this.inAcademy(tenantId, () => this.students.getById(membershipId));
  }

  @Patch("students/:membershipId")
  updateStudent(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const body = parse(StudentAccessPatchSchema, raw, "INVALID_BODY");
    return this.inAcademy(tenantId, () =>
      this.access.update(membershipId, body, { userId: user.id, mayChangeMaxDevices: true }),
    );
  }

  @Post("students/:membershipId/force-signout")
  @HttpCode(200)
  forceSignOut(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inAcademy(tenantId, () => this.access.forceSignOut(membershipId, user.id));
  }

  @Post("devices/:deviceId/revoke")
  @HttpCode(200)
  revokeDevice(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("deviceId", new ParseUUIDPipe()) deviceId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inAcademy(tenantId, () => this.access.revokeDevice(deviceId, user.id));
  }

  @Get("support-requests")
  listRequests(@Param("tenantId", new ParseUUIDPipe()) tenantId: string, @Query() raw: unknown) {
    const query = parse(SupportRequestListQuerySchema, raw, "INVALID_QUERY");
    return this.inAcademy(tenantId, () => this.requests.list(query));
  }

  @Post("support-requests/:requestId/approve")
  @HttpCode(200)
  approveRequest(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("requestId", new ParseUUIDPipe()) requestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inAcademy(tenantId, () => this.requests.approve(requestId, user.id));
  }

  @Post("support-requests/:requestId/reject")
  @HttpCode(200)
  rejectRequest(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("requestId", new ParseUUIDPipe()) requestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inAcademy(tenantId, () => this.requests.reject(requestId, user.id));
  }

  @Delete("enrollments/:enrollmentId")
  endEnrollment(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("enrollmentId", new ParseUUIDPipe()) enrollmentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.inAcademy(tenantId, () => this.enrollments.terminate(enrollmentId, user.id));
  }

  @Get("audit-logs")
  auditLogs(@Param("tenantId", new ParseUUIDPipe()) tenantId: string, @Query() raw: unknown) {
    const query = parse(AuditLogListQuerySchema, raw, "INVALID_QUERY");
    return this.inAcademy(tenantId, () => this.audit.list(query));
  }
}
