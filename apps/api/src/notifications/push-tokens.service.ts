import { ForbiddenException, Inject, Injectable, Logger } from "@nestjs/common";
import { getRequestContext, systemPrisma, type ScopedPrismaClient } from "@itqan/database";
import type { DeletePushTokenResponseDto, RegisterPushTokenResponseDto } from "@itqan/shared";
import { SCOPED_PRISMA } from "../database/database.module.js";
import { FcmService } from "./fcm.service.js";

/**
 * Notification types eligible for FCM Web Push (FR-N03).
 * Student important events + urgent staff alerts.
 */
export const PUSH_NOTIFICATION_TYPES: ReadonlySet<string> = new Set([
  "grade_released",
  "exam_opening",
  "course_access",
  "device_request_decided",
  "device_request_opened",
  "quiz_closed",
]);

export const MAX_PUSH_TOKENS_PER_USER = 10;

export function notificationPushUrl(
  role: "teacher" | "assistant" | "student",
  type: string,
  data?: Record<string, unknown>,
): string {
  const str = (key: string): string | null => {
    const val = data?.[key];
    return typeof val === "string" && val.length > 0 ? val : null;
  };

  if (role === "student") {
    switch (type) {
      case "grade_released": {
        const quizId = str("quizId");
        return quizId ? `/learn/exams/${quizId}` : "/learn/exams";
      }
      case "exam_opening": {
        const quizId = str("quizId");
        return quizId ? `/learn/exams/${quizId}` : "/learn/exams";
      }
      case "course_access": {
        const courseId = str("courseId");
        return courseId ? `/learn/courses/${courseId}` : "/learn";
      }
      default:
        return "/learn/notifications";
    }
  }

  switch (type) {
    case "device_request_opened":
      return "/requests";
    case "quiz_closed": {
      const quizId = str("quizId");
      return quizId ? `/quizzes/${quizId}/results` : "/quizzes";
    }
    case "lesson_question":
      return "/questions";
    default:
      return "/notifications";
  }
}

@Injectable()
export class PushTokensService {
  private readonly logger = new Logger(PushTokensService.name);

  constructor(
    @Inject(SCOPED_PRISMA) private readonly db: ScopedPrismaClient,
    @Inject(FcmService) private readonly fcm: FcmService,
  ) {}

  /**
   * Register (or re-bind) an FCM token for the signed-in user in the active academy.
   * Student sessions bind the token to their active deviceId so revoking the device deletes it.
   */
  async register(
    userId: string,
    deviceId: string | null,
    token: string,
    userAgent?: string | null,
  ): Promise<RegisterPushTokenResponseDto> {
    const ctx = getRequestContext();
    if (ctx?.kind !== "tenant") {
      throw new ForbiddenException({
        statusCode: 403,
        reason: "NO_ACCESS",
        message: "Push tokens require an academy context.",
      });
    }
    const { tenantId } = ctx;
    const ua = userAgent ? userAgent.slice(0, 500) : null;

    return systemPrisma.$transaction(async (tx) => {
      // Lock the user row so concurrent registrations cannot race past MAX_PUSH_TOKENS_PER_USER.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

      // Re-bind if this browser token previously belonged to another session/user.
      await tx.pushToken.deleteMany({ where: { token } });

      const created = await tx.pushToken.create({
        data: {
          tenantId,
          userId,
          deviceId,
          token,
          userAgent: ua,
        },
        select: {
          id: true,
          deviceId: true,
          createdAt: true,
        },
      });

      // Keep per-user token count bounded to avoid unbounded growth from abandoned browsers.
      const overflow = await tx.pushToken.findMany({
        where: { tenantId, userId },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: MAX_PUSH_TOKENS_PER_USER,
        select: { id: true },
      });
      if (overflow.length > 0) {
        await tx.pushToken.deleteMany({
          where: { id: { in: overflow.map((r) => r.id) } },
        });
      }

      return created;
    });
  }

  /** Unregister a single FCM token owned by the signed-in user in the current academy. */
  async remove(userId: string, token: string): Promise<DeletePushTokenResponseDto> {
    const { count } = await this.db.pushToken.deleteMany({
      where: { userId, token },
    });
    return { deleted: count > 0 };
  }

  /**
   * Dispatch FCM push for an eligible notification after its DB row has committed.
   * Verifies the tenant, user, membership, and bound device are all active before sending,
   * and automatically prunes permanently invalid FCM tokens.
   */
  async sendNotificationPush(input: {
    notificationId?: string;
    tenantId: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }): Promise<{ sent: number; pruned: number }> {
    try {
      if (!PUSH_NOTIFICATION_TYPES.has(input.type)) {
        return { sent: 0, pruned: 0 };
      }

      const membership = await systemPrisma.membership.findUnique({
        where: {
          tenantId_userId: {
            tenantId: input.tenantId,
            userId: input.userId,
          },
        },
        select: {
          role: true,
          status: true,
          user: { select: { status: true } },
          tenant: { select: { status: true, pausedRoles: true } },
        },
      });

      if (
        !membership ||
        membership.status !== "active" ||
        membership.user.status !== "active" ||
        membership.tenant.status !== "active" ||
        membership.tenant.pausedRoles.includes(membership.role)
      ) {
        return { sent: 0, pruned: 0 };
      }

      // Students strictly require an active bound device; staff tokens carry deviceId = null.
      const rows = await systemPrisma.pushToken.findMany({
        where: {
          tenantId: input.tenantId,
          userId: input.userId,
          ...(membership.role === "student"
            ? { device: { status: "active" } }
            : { OR: [{ deviceId: null }, { device: { status: "active" } }] }),
        },
        take: MAX_PUSH_TOKENS_PER_USER,
        select: { token: true },
      });

      if (rows.length === 0) {
        return { sent: 0, pruned: 0 };
      }

      const url = notificationPushUrl(membership.role, input.type, input.data);
      const { sent, invalidTokens } = await this.fcm.sendToTokens(
        rows.map((r) => r.token),
        {
          notificationId: input.notificationId,
          type: input.type,
          title: input.title,
          body: input.body,
          url,
        },
      );

      let pruned = 0;
      if (invalidTokens.length > 0) {
        const res = await systemPrisma.pushToken.deleteMany({
          where: { token: { in: invalidTokens } },
        });
        pruned = res.count;
      }

      return { sent, pruned };
    } catch (err) {
      this.logger.warn(
        `Push dispatch failed for ${input.type} to user ${input.userId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return { sent: 0, pruned: 0 };
    }
  }
}
