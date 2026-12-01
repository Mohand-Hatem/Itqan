import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import type { AuthUser } from "@itqan/auth";
import { AdminDomainCreateSchema, AdminDomainUpdateSchema } from "@itqan/shared";
import type { z } from "zod";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { SuperAdminOnly } from "../auth/roles.decorator.js";
import { AdminDomainsService } from "./admin-domains.service.js";

function parse<T extends z.ZodType>(schema: T, raw: unknown): z.infer<T> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new BadRequestException({
      statusCode: 400,
      reason: "INVALID_BODY",
      message: "Invalid request.",
      errors: parsed.error.issues.map(({ path, message, code }) => ({ path, message, code })),
    });
  }
  return parsed.data;
}

/** 10S.10 (FR-T09): a teacher's own domains, managed by the super admin on the admin host. */
@Controller("admin/tenants/:tenantId/domains")
@SuperAdminOnly()
export class AdminDomainsController {
  constructor(@Inject(AdminDomainsService) private readonly domains: AdminDomainsService) {}

  @Get()
  list(@Param("tenantId", new ParseUUIDPipe()) tenantId: string) {
    return this.domains.list(tenantId);
  }

  @Post()
  @HttpCode(201)
  add(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    return this.domains.add(user.id, tenantId, parse(AdminDomainCreateSchema, raw));
  }

  @Patch(":domainId")
  setPrimary(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("domainId", new ParseUUIDPipe()) domainId: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    parse(AdminDomainUpdateSchema, raw);
    return this.domains.setPrimary(user.id, tenantId, domainId);
  }

  @Delete(":domainId")
  remove(
    @Param("tenantId", new ParseUUIDPipe()) tenantId: string,
    @Param("domainId", new ParseUUIDPipe()) domainId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.domains.remove(user.id, tenantId, domainId);
  }
}
