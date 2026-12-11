import { Controller, Get, Inject } from "@nestjs/common";
import type { AuthSession, AuthUser } from "@itqan/auth";
import type { Membership } from "@itqan/database";
import type { MeResponse } from "@itqan/shared";
import { CurrentSession, CurrentUser } from "../auth/current-user.decorator.js";
import {
  AllowOnAdminHost,
  AllowWhilePasswordChangeRequired,
  CurrentMembership,
  Roles,
} from "../auth/roles.decorator.js";
import { MeService } from "./me.service.js";

@Controller("me")
export class MeController {
  constructor(@Inject(MeService) private readonly meService: MeService) {}

  @Get()
  @AllowOnAdminHost()
  @AllowWhilePasswordChangeRequired()
  async getMe(
    @CurrentUser() user: AuthUser,
    @CurrentMembership() membership?: Membership,
  ): Promise<MeResponse> {
    return this.meService.getMe(user.id, membership);
  }

  /** The caller's own devices (step 5.10a). User and current device come from the session only. */
  @Get("devices")
  @Roles("student")
  getMyDevices(@CurrentSession() session: AuthSession) {
    return this.meService.listDevices(session.userId, session.deviceId ?? null);
  }

  /** The signed-in student's active enrolled courses with progress and resume point (11.2.3d). */
  @Get("courses")
  @Roles("student")
  getMyCourses(@CurrentMembership() membership?: Membership) {
    return this.meService.listMyCourses(membership);
  }

  /** The signed-in student's published quizzes across active enrolled courses (11.2.3f). */
  @Get("quizzes")
  @Roles("student")
  getMyQuizzes(
    @CurrentMembership() membership?: Membership,
    @CurrentSession() session?: AuthSession,
  ) {
    return this.meService.listMyQuizzes(membership, session?.deviceId ?? null);
  }
}
