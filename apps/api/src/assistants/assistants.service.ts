import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { getRequestContext, type ScopedPrismaClient } from "@itqan/database";
import type {
  AssistantCreateDto,
  AssistantDeleteResponse,
  AssistantListItem,
  AssistantListQuery,
  AssistantListResponse,
} from "@itqan/shared";
import { AuditService } from "../audit/audit.service.js";
import { SCOPED_PRISMA } from "../database/database.module.js";
import { type ProvisionActor, ProvisioningService } from "../provisioning/provisioning.service.js";

type StaffMembership = {
  id: string;
  status: "active" | "suspended";
  createdAt: Date;
  user: { id: string; name: string; email: string; mustChangePassword: boolean };
};

/** One staff row of the Staff tab, without its role. */
function row(m: StaffMembership, lastSignInAt: Date | null) {
  return {
    id: m.id,
    userId: m.user.id,
    name: m.user.name,
    email: m.user.email,
    createdAt: m.createdAt.toISOString(),
    status: m.status,
    mustChangePassword: m.user.mustChangePassword,
    lastSignInAt: lastSignInAt?.toISOString() ?? null,
  };
}

@Injectable()
export class AssistantsService {
  constructor(
    @Inject(SCOPED_PRISMA) private readonly db: ScopedPrismaClient,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ProvisioningService) private readonly provisioning: ProvisioningService,
  ) {}

  private getTenantId(): string {
    const context = getRequestContext();
    if (!context || context.kind !== "tenant") {
      throw new BadRequestException({
        statusCode: 400,
        reason: "NO_TENANT_CONTEXT",
        code: "NO_TENANT_CONTEXT",
        message: "No tenant context found in request",
      });
    }
    return context.tenantId;
  }

  /**
   * Creates a new assistant account directly (10R.4, ADR-013): unverified, 12+ character password,
   * changed at first sign-in. An email that already has an account gets 409 USE_INVITATION.
   */
  async create(actor: ProvisionActor, dto: AssistantCreateDto): Promise<AssistantListItem> {
    const result = await this.provisioning.provision({
      tenantId: this.getTenantId(),
      actor,
      role: "assistant",
      email: dto.email,
      name: dto.name,
      password: dto.temporaryPassword,
      auditAction: "assistant.create",
    });
    const membership = await this.db.membership.findUniqueOrThrow({
      where: { id: result.membershipId },
      include: { user: { select: { id: true, name: true, email: true, mustChangePassword: true } } },
    });
    return { ...row(membership, null), role: "assistant", existingUserLinked: result.existingUserLinked };
  }

  /** Lists assistants on this tenant with cursor pagination, and the tenant's teachers (step 6.10b). */
  async list(query: AssistantListQuery): Promise<AssistantListResponse> {
    const tenantId = this.getTenantId();
    const limit = query.limit ?? 50;

    const records = await this.db.membership
      .findMany({
        where: {
          tenantId,
          role: "assistant",
        },
        take: limit + 1,
        cursor: query.cursor ? { id: query.cursor } : undefined,
        skip: query.cursor ? 1 : 0,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              mustChangePassword: true,
            },
          },
        },
      })
      .catch((err) => {
        if (err && typeof err === "object" && "code" in err && err.code === "P2025") {
          throw new BadRequestException({
            statusCode: 400,
            reason: "INVALID_CURSOR",
            code: "INVALID_CURSOR",
            message: "Cursor record not found.",
          });
        }
        throw err;
      });

    const hasNextPage = records.length > limit;
    const items = hasNextPage ? records.slice(0, limit) : records;
    const nextCursor = hasNextPage ? items[items.length - 1]!.id : null;

    const teachers = await this.db.membership.findMany({
      where: { tenantId, role: "teacher" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { user: { select: { id: true, name: true, email: true, mustChangePassword: true } } },
    });
    // Sign-ins recorded for this academy only; another academy's records stay there.
    const signIns = await this.db.auditLog.groupBy({
      by: ["targetId"],
      where: {
        tenantId,
        action: "auth.sign_in.success",
        targetId: { in: [...items, ...teachers].map((m) => m.user.id) },
      },
      _max: { createdAt: true },
    });
    const lastSignIn = (userId: string) => signIns.find((s) => s.targetId === userId)?._max.createdAt ?? null;

    return {
      items: items.map((m) => ({ ...row(m, lastSignIn(m.user.id)), role: "assistant" as const })),
      nextCursor,
      teachers: teachers.map((m) => ({ ...row(m, lastSignIn(m.user.id)), role: "teacher" as const })),
    };
  }

  /** Permanently deletes an assistant membership and evicts tenant sessions. */
  async delete(actorUserId: string, membershipId: string): Promise<AssistantDeleteResponse> {
    const tenantId = this.getTenantId();

    return this.db.$transaction(async (tx) => {
      const membership = await tx.membership.findFirst({
        where: {
          id: membershipId,
          tenantId,
          role: "assistant",
        },
      });

      if (!membership) {
        throw new NotFoundException({
          statusCode: 404,
          reason: "ASSISTANT_NOT_FOUND",
          code: "ASSISTANT_NOT_FOUND",
          message: "Assistant membership not found on this tenant",
        });
      }

      // One email, one academy (ADR-016): this was the person's only academy, so their sessions on
      // it end, and so does any staff session not yet stamped with it (10S.8, 10S.17).
      // An admin's Admin Dashboard sessions also carry no tenant; those never end here.
      const { isSuperAdmin } = await tx.user.findUniqueOrThrow({
        where: { id: membership.userId },
        select: { isSuperAdmin: true },
      });
      const { count: sessionsEnded } = await tx.session.deleteMany({
        where: {
          userId: membership.userId,
          OR: [{ tenantId }, ...(isSuperAdmin ? [] : [{ tenantId: null, deviceId: null }])],
        },
      });
      await tx.pushToken.deleteMany({ where: { userId: membership.userId } });

      // Permanently delete membership row
      await tx.membership.delete({
        where: { id: membership.id },
      });

      // Transactional audit log
      await this.audit.record(
        {
          action: "assistant.delete",
          targetType: "membership",
          targetId: membership.id,
          actorUserId,
          meta: {
            userId: membership.userId,
            sessionsEnded,
          },
        },
        tx,
      );

      return {
        id: membership.id,
        deleted: true,
        sessionsEnded,
      };
    });
  }
}
