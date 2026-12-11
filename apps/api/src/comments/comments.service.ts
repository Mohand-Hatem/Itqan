import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { getRequestContext, type Role, type ScopedPrismaClient } from "@itqan/database";
import type {
  CommentItemDto,
  CreateCommentDto,
  ListCommentsQueryDto,
  ListCommentsResponseDto,
  ListStaffQuestionsQueryDto,
  ListStaffQuestionsResponseDto,
  OpenQuestionsCountResponseDto,
  UpdateCommentDto,
} from "@itqan/shared";
import type { AuthUser } from "@itqan/auth";
import { AuditService } from "../audit/audit.service.js";
import { ContentAccessService } from "../content-items/content-access.service.js";
import { SCOPED_PRISMA } from "../database/database.module.js";
import {
  lessonQuestionNotification,
  lessonReplyNotification,
} from "../notifications/notification-inputs.js";
import { NotificationsService, type PostCommitCallback } from "../notifications/notifications.service.js";

@Injectable()
export class CommentsService {
  private readonly logger = new Logger(CommentsService.name);

  constructor(
    @Inject(SCOPED_PRISMA) private readonly db: ScopedPrismaClient,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ContentAccessService) private readonly contentAccess: ContentAccessService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  private getTenantId(): string {
    const context = getRequestContext();
    if (!context || context.kind !== "tenant") {
      throw new BadRequestException("No tenant context found");
    }
    return context.tenantId;
  }

  /**
   * Post a question or threaded reply on a lesson (content item).
   * Validates enrollment for students and parent comment validity for replies.
   */
  async create(
    actor: { userId: string; role: Role; membershipId: string; user: AuthUser },
    contentItemId: string,
    dto: CreateCommentDto,
  ): Promise<CommentItemDto> {
    const tenantId = this.getTenantId();

    const item = await this.db.contentItem.findUnique({
      where: { id: contentItemId },
      select: { id: true, courseId: true, title: true, deletedAt: true },
    });
    if (!item || item.deletedAt !== null) {
      throw new NotFoundException("Content item not found");
    }

    // Same gate as lesson content: enrolled, course not a draft, item and parents published (step 10.3).
    if (actor.role === "student") await this.contentAccess.studentItem(contentItemId, actor.user);

    let parent: {
      id: string;
      contentItemId: string;
      deletedAt: Date | null;
      hiddenAt: Date | null;
      author: { role: Role; userId: string };
    } | null = null;
    if (dto.parentId) {
      parent = await this.db.comment.findUnique({
        where: { id: dto.parentId },
        select: {
          id: true,
          contentItemId: true,
          deletedAt: true,
          hiddenAt: true,
          author: { select: { role: true, userId: true } },
        },
      });
      if (
        !parent ||
        parent.deletedAt !== null ||
        parent.contentItemId !== contentItemId ||
        (actor.role === "student" && parent.hiddenAt !== null)
      ) {
        throw new BadRequestException("Parent comment not found in this content item");
      }
    }

    // Step 9.3: a student's question or reply tells the academy's staff, in the same transaction.
    // Step 9.7b: a staff reply tells the student who asked, in the same transaction (in-app + SSE).
    const postCommits: PostCommitCallback[] = [];
    const row = await this.db.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          tenantId,
          contentItemId,
          authorMembershipId: actor.membershipId,
          parentId: dto.parentId ?? null,
          body: dto.body,
        },
        include: {
          author: {
            select: {
              id: true,
              role: true,
              user: { select: { id: true, name: true } },
            },
          },
        },
      });
      if (actor.role === "student") {
        const staged = await this.notifications.stageForStaff(
          tx,
          lessonQuestionNotification(created, item, actor.user.name),
        );
        postCommits.push(staged);
      } else if (
        parent &&
        parent.author.role === "student" &&
        parent.author.userId !== actor.userId
      ) {
        await this.notifications.create(
          lessonReplyNotification(
            parent.author.userId,
            { id: created.id, parentId: parent.id, body: created.body },
            item,
            actor.user.name,
          ),
          tx,
          (cb) => postCommits.push(cb),
        );
      }
      return created;
    });
    for (const cb of postCommits) await cb();

    return {
      id: row.id,
      tenantId: row.tenantId,
      contentItemId: row.contentItemId,
      authorMembershipId: row.authorMembershipId,
      parentId: row.parentId,
      body: row.body,
      hiddenAt: row.hiddenAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      author: {
        membershipId: row.author.id,
        userId: row.author.user.id,
        name: row.author.user.name,
        role: row.author.role,
      },
    };
  }

  /**
   * Lists Q&A comments for a content item.
   * Students only see active, unhidden comments.
   * Staff see active comments including hidden ones.
   */
  async list(
    actor: { userId: string; role: Role; membershipId: string; user: AuthUser },
    contentItemId: string,
    query: ListCommentsQueryDto,
  ): Promise<ListCommentsResponseDto> {
    this.getTenantId(); // refuses the admin host (no tenant context)
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);

    const item = await this.db.contentItem.findUnique({
      where: { id: contentItemId },
      select: { id: true, courseId: true, deletedAt: true },
    });
    if (!item || item.deletedAt !== null) {
      throw new NotFoundException("Content item not found");
    }

    // Same gate as lesson content: enrolled, course not a draft, item and parents published (step 10.3).
    if (actor.role === "student") await this.contentAccess.studentItem(contentItemId, actor.user);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let where: any = {
      contentItemId,
      deletedAt: null,
      ...(actor.role === "student"
        ? {
            hiddenAt: null,
            OR: [{ parentId: null }, { parent: { hiddenAt: null, deletedAt: null } }],
          }
        : {}),
    };

    if (query.cursor) {
      const cursorRow = await this.db.comment.findUnique({
        where: { id: query.cursor },
        select: { id: true, createdAt: true },
      });

      if (cursorRow) {
        where = {
          AND: [
            where,
            {
              OR: [
                { createdAt: { gt: cursorRow.createdAt } },
                { createdAt: cursorRow.createdAt, id: { gt: cursorRow.id } },
              ],
            },
          ],
        };
      }
    }

    const rows = await this.db.comment.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit + 1,
      include: {
        author: {
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    let nextCursor: string | null = null;
    if (rows.length > limit) {
      const nextItem = rows.pop()!;
      nextCursor = nextItem.id;
    }

    return {
      items: rows.map((r) => ({
        id: r.id,
        tenantId: r.tenantId,
        contentItemId: r.contentItemId,
        authorMembershipId: r.authorMembershipId,
        parentId: r.parentId,
        body: r.body,
        hiddenAt: r.hiddenAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        author: {
          membershipId: r.author.id,
          userId: r.author.user.id,
          name: r.author.user.name,
          role: r.author.role,
        },
      })),
      nextCursor,
    };
  }

  /**
   * Base filter for top-level questions on non-deleted lessons inside non-deleted courses.
   */
  private staffQuestionBaseWhere(courseId?: string) {
    return {
      parentId: null,
      deletedAt: null,
      contentItem: {
        deletedAt: null,
        ...(courseId ? { courseId } : {}),
        course: { deletedAt: null },
      },
    };
  }

  private openQuestionWhere() {
    return {
      ...this.staffQuestionBaseWhere(),
      hiddenAt: null,
      replies: {
        none: {
          deletedAt: null,
          author: { role: { in: ["teacher", "assistant"] as Role[] } },
        },
      },
    };
  }

  /**
   * Count of unanswered, unhidden top-level questions across the academy (side-nav badge, 9.7b).
   */
  async openCount(): Promise<OpenQuestionsCountResponseDto> {
    this.getTenantId();
    const count = await this.db.comment.count({ where: this.openQuestionWhere() });
    return { count };
  }

  /**
   * Staff inbox across all courses and lessons (step 9.7b).
   * Returns paginated top-level questions (newest first) with their breadcrumb path,
   * active replies (oldest first), hider attribution from audit logs, and open count.
   */
  async listStaff(query: ListStaffQuestionsQueryDto): Promise<ListStaffQuestionsResponseDto> {
    const tenantId = this.getTenantId();
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);

    const status = query.status ?? "open";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const and: any[] = [this.staffQuestionBaseWhere(query.courseId)];

    if (status === "open") {
      and.push({
        hiddenAt: null,
        replies: {
          none: {
            deletedAt: null,
            author: { role: { in: ["teacher", "assistant"] } },
          },
        },
      });
    } else if (status === "answered") {
      and.push({
        hiddenAt: null,
        replies: {
          some: {
            deletedAt: null,
            author: { role: { in: ["teacher", "assistant"] } },
          },
        },
      });
    } else if (status === "hidden") {
      and.push({ hiddenAt: { not: null } });
    }

    const q = query.q?.trim();
    if (q) {
      and.push({
        OR: [
          { body: { contains: q, mode: "insensitive" } },
          { author: { user: { name: { contains: q, mode: "insensitive" } } } },
        ],
      });
    }

    if (query.cursor) {
      const cursorRow = await this.db.comment.findUnique({
        where: { id: query.cursor },
        select: { id: true, createdAt: true },
      });
      if (cursorRow) {
        and.push({
          OR: [
            { createdAt: { lt: cursorRow.createdAt } },
            { createdAt: cursorRow.createdAt, id: { lt: cursorRow.id } },
          ],
        });
      }
    }

    const [rows, openCount, anyRow] = await Promise.all([
      this.db.comment.findMany({
        where: { AND: and },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        include: {
          author: {
            select: {
              id: true,
              role: true,
              user: { select: { id: true, name: true } },
            },
          },
          contentItem: {
            select: {
              id: true,
              title: true,
              parentId: true,
              courseId: true,
              course: { select: { id: true, title: true } },
            },
          },
          replies: {
            where: { deletedAt: null },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: {
              author: {
                select: {
                  id: true,
                  role: true,
                  user: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.db.comment.count({ where: this.openQuestionWhere() }),
      this.db.comment.findFirst({
        where: this.staffQuestionBaseWhere(),
        select: { id: true },
      }),
    ]);

    let nextCursor: string | null = null;
    if (rows.length > limit) {
      rows.pop();
      nextCursor = rows[rows.length - 1]!.id;
    }

    // Resolve content-item ancestor titles in batched hops (tree depth <= 5).
    const nodesById = new Map<string, { title: string; parentId: string | null }>();
    let pendingParentIds = new Set<string>();
    for (const r of rows) {
      nodesById.set(r.contentItem.id, {
        title: r.contentItem.title,
        parentId: r.contentItem.parentId,
      });
      if (r.contentItem.parentId) pendingParentIds.add(r.contentItem.parentId);
    }

    for (let depth = 0; depth < 6 && pendingParentIds.size > 0; depth++) {
      const idsToFetch = Array.from(pendingParentIds).filter((id) => !nodesById.has(id));
      pendingParentIds = new Set<string>();
      if (idsToFetch.length === 0) break;
      const parents = await this.db.contentItem.findMany({
        where: { id: { in: idsToFetch } },
        select: { id: true, title: true, parentId: true },
      });
      for (const p of parents) {
        nodesById.set(p.id, { title: p.title, parentId: p.parentId });
        if (p.parentId && !nodesById.has(p.parentId)) pendingParentIds.add(p.parentId);
      }
    }

    // Batch-load the latest hider name from audit logs for hidden questions on this page.
    const hiddenIds = rows.filter((r) => r.hiddenAt !== null).map((r) => r.id);
    const hiddenByMap = new Map<string, { name: string }>();
    if (hiddenIds.length > 0) {
      const audits = await this.db.auditLog.findMany({
        where: {
          tenantId,
          action: "comment.hide",
          targetType: "comment",
          targetId: { in: hiddenIds },
        },
        orderBy: [{ createdAt: "desc" }],
        select: {
          targetId: true,
          actorUser: { select: { name: true } },
        },
      });
      for (const a of audits) {
        if (!a.targetId || hiddenByMap.has(a.targetId)) continue;
        if (a.actorUser?.name) hiddenByMap.set(a.targetId, { name: a.actorUser.name });
      }
    }

    const buildPath = (courseTitle: string, itemId: string): string[] => {
      const chain: string[] = [];
      const seen = new Set<string>();
      let cur: string | null = itemId;
      while (cur && !seen.has(cur)) {
        seen.add(cur);
        const node = nodesById.get(cur);
        if (!node) break;
        chain.push(node.title);
        cur = node.parentId;
      }
      chain.reverse();
      return [courseTitle, ...chain];
    };

    return {
      items: rows.map((r) => {
        const hasStaffReply = r.replies.some(
          (rep) => rep.author.role === "teacher" || rep.author.role === "assistant",
        );
        const threadStatus = r.hiddenAt !== null ? "hidden" : hasStaffReply ? "answered" : "open";
        return {
          id: r.id,
          contentItemId: r.contentItemId,
          courseId: r.contentItem.courseId,
          courseTitle: r.contentItem.course.title,
          path: buildPath(r.contentItem.course.title, r.contentItemId),
          body: r.body,
          status: threadStatus,
          hiddenAt: r.hiddenAt,
          hiddenBy: r.hiddenAt !== null ? (hiddenByMap.get(r.id) ?? null) : null,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          author: {
            membershipId: r.author.id,
            userId: r.author.user.id,
            name: r.author.user.name,
            role: r.author.role,
          },
          replies: r.replies.map((rep) => ({
            id: rep.id,
            body: rep.body,
            hiddenAt: rep.hiddenAt,
            createdAt: rep.createdAt,
            updatedAt: rep.updatedAt,
            author: {
              membershipId: rep.author.id,
              userId: rep.author.user.id,
              name: rep.author.user.name,
              role: rep.author.role,
            },
          })),
        };
      }),
      nextCursor,
      openCount,
      hasAny: anyRow !== null,
    };
  }

  /**
   * Edit comment body (author only) or toggle hidden moderation status (staff only).
   */
  async update(
    actor: { userId: string; role: Role; membershipId: string; user: AuthUser },
    commentId: string,
    dto: UpdateCommentDto,
  ): Promise<CommentItemDto> {
    this.getTenantId();

    const comment = await this.db.comment.findUnique({
      where: { id: commentId },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!comment || comment.deletedAt !== null) {
      throw new NotFoundException("Comment not found");
    }

    if (dto.hidden !== undefined) {
      if (actor.role !== "teacher" && actor.role !== "assistant") {
        throw new ForbiddenException("Only staff can moderate comments");
      }

      await this.audit.record({
        action: dto.hidden ? "comment.hide" : "comment.unhide",
        targetType: "comment",
        targetId: comment.id,
        actorUserId: actor.userId,
        meta: {
          contentItemId: comment.contentItemId,
          authorMembershipId: comment.authorMembershipId,
        },
      });
    }

    if (dto.body !== undefined) {
      if (actor.membershipId !== comment.authorMembershipId) {
        throw new ForbiddenException("You can only edit your own comments");
      }
    }

    const updated = await this.db.comment.update({
      where: { id: commentId },
      data: {
        ...(dto.body !== undefined ? { body: dto.body } : {}),
        ...(dto.hidden !== undefined ? { hiddenAt: dto.hidden ? new Date() : null } : {}),
      },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    return {
      id: updated.id,
      tenantId: updated.tenantId,
      contentItemId: updated.contentItemId,
      authorMembershipId: updated.authorMembershipId,
      parentId: updated.parentId,
      body: updated.body,
      hiddenAt: updated.hiddenAt,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      author: {
        membershipId: updated.author.id,
        userId: updated.author.user.id,
        name: updated.author.user.name,
        role: updated.author.role,
      },
    };
  }

  /**
   * Soft-delete comment by author or staff.
   */
  async delete(
    actor: { userId: string; role: Role; membershipId: string; user: AuthUser },
    commentId: string,
  ): Promise<{ success: boolean }> {
    const tenantId = this.getTenantId();

    const comment = await this.db.comment.findUnique({
      where: { id: commentId },
      select: { id: true, authorMembershipId: true, contentItemId: true, deletedAt: true },
    });

    if (!comment || comment.deletedAt !== null) {
      throw new NotFoundException("Comment not found");
    }

    const isAuthor = actor.membershipId === comment.authorMembershipId;
    const isStaff = actor.role === "teacher" || actor.role === "assistant";

    if (!isAuthor && !isStaff) {
      throw new ForbiddenException("You cannot delete this comment");
    }

    const now = new Date();
    await this.db.$transaction(async (tx) => {
      if (!isAuthor && isStaff) {
        await this.audit.record(
          {
            action: "comment.delete",
            targetType: "comment",
            targetId: comment.id,
            actorUserId: actor.userId,
            meta: {
              contentItemId: comment.contentItemId,
              authorMembershipId: comment.authorMembershipId,
            },
          },
          tx,
        );
      }

      // Soft-delete the comment and any direct replies so deleting a question clears the whole thread.
      await tx.comment.updateMany({
        where: {
          tenantId,
          deletedAt: null,
          OR: [{ id: commentId }, { parentId: commentId }],
        },
        data: { deletedAt: now },
      });
    });

    return { success: true };
  }
}
