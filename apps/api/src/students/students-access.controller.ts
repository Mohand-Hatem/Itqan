import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { SkipThrottle, Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { StudentAccessPatchSchema } from "@itqan/shared";
import type { Request } from "express";
import { Roles } from "../auth/roles.decorator.js";
import { StudentsAccessService } from "./students-access.service.js";

// Staff actions on a student's access (docs/05 §7, step 5.9). Super admins pass the role check too.

@Controller("devices")
@Roles("teacher", "assistant")
export class DevicesController {
  constructor(@Inject(StudentsAccessService) private readonly service: StudentsAccessService) {}

  @Post(":id/revoke")
  @HttpCode(200)
  revoke(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request) {
    return this.service.revokeDevice(id, req.user!.id);
  }
}

@Controller("students")
@Roles("teacher", "assistant")
export class StudentsAccessController {
  constructor(@Inject(StudentsAccessService) private readonly service: StudentsAccessService) {}

  @Post(":membershipId/force-signout")
  @HttpCode(200)
  forceSignOut(
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
    @Req() req: Request,
  ) {
    return this.service.forceSignOut(membershipId, req.user!.id);
  }

  @Post(":membershipId/resend-verification")
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ email: true, ip: true, code: true, push: true })
  @Throttle({ resend: { limit: 5, ttl: 60_000 } })
  resendVerification(
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
    @Req() req: Request,
  ) {
    return this.service.resendVerification(membershipId, req.user!.id);
  }

  @Patch(":membershipId")
  update(
    @Param("membershipId", new ParseUUIDPipe()) membershipId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    const parsed = StudentAccessPatchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "INVALID_BODY",
        message: "Invalid request.",
      });
    }
    return this.service.update(membershipId, parsed.data, {
      userId: req.user!.id,
      // FR-D02: max_devices is changed by the teacher, not assistants (admins: Admin Dashboard, 10S.16).
      mayChangeMaxDevices: req.membership?.role === "teacher",
    });
  }
}
