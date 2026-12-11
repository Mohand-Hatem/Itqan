import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { SkipThrottle, Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { AuthSession, AuthUser } from "@itqan/auth";
import {
  DeletePushTokenSchema,
  RegisterPushTokenSchema,
  type DeletePushTokenResponseDto,
  type PushConfigResponseDto,
  type RegisterPushTokenResponseDto,
} from "@itqan/shared";
import type { Request } from "express";
import { CurrentSession, CurrentUser } from "../auth/current-user.decorator.js";
import { FcmService } from "./fcm.service.js";
import { PushTokensService } from "./push-tokens.service.js";

@Controller("push-tokens")
export class PushTokensController {
  constructor(
    @Inject(PushTokensService) private readonly pushTokensService: PushTokensService,
    @Inject(FcmService) private readonly fcmService: FcmService,
  ) {}

  @Get("config")
  getConfig(): PushConfigResponseDto {
    return this.fcmService.getClientConfig();
  }

  @Post()
  @HttpCode(201)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ email: true, ip: true, code: true, resend: true })
  @Throttle({ push: { limit: 20, ttl: 60_000 } })
  async register(
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthSession,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<RegisterPushTokenResponseDto> {
    const parsed = RegisterPushTokenSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "INVALID_BODY",
        message: "Invalid push token.",
      });
    }
    const ua = req.headers["user-agent"] ?? null;
    return this.pushTokensService.register(user.id, session?.deviceId ?? null, parsed.data.token, ua);
  }

  @Post("remove")
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ email: true, ip: true, code: true, resend: true })
  @Throttle({ push: { limit: 20, ttl: 60_000 } })
  async remove(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
  ): Promise<DeletePushTokenResponseDto> {
    const parsed = DeletePushTokenSchema.safeParse(body ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "INVALID_BODY",
        message: "Invalid push token.",
      });
    }
    return this.pushTokensService.remove(user.id, parsed.data.token);
  }
}
