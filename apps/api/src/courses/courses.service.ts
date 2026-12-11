import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { getRequestContext, type ScopedPrismaClient } from "@itqan/database";
import {
  ContentReasonCode,
  type CourseCreateInput,
  type CoursePatchInput,
  type CourseQueryInput,
} from "@itqan/shared";
import { AuditService } from "../audit/audit.service.js";
import { SCOPED_PRISMA } from "../database/database.module.js";

/** Live courses, filtered by status and by part of the name. */
const listWhere = (query: CourseQueryInput) => ({
  deletedAt: null,
  ...(query.status ? { status: query.status } : {}),
  ...(query.q ? { title: { contains: query.q, mode: "insensitive" as const } } : {}),
});

@Injectable()
export class CoursesService {
  constructor(
    @Inject(SCOPED_PRISMA) private readonly db: ScopedPrismaClient,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async create(input: CourseCreateInput, actorUserId: string) {
    const context = getRequestContext();
    const tenantId = context?.kind === "tenant" ? context.tenantId : undefined;
    if (!tenantId) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "TENANT_REQUIRED",
        message: "No tenant context found in request",
      });
    }

    return this.db.$transaction(async (tx) => {
      if (input.thumbnailAssetId) {
        await this.assertPublicThumbnailAsset(tx, input.thumbnailAssetId);
      }

      const course = await tx.course.create({
        data: {
          tenantId,
          title: input.title,
          description: input.description ?? null,
          thumbnailAssetId: input.thumbnailAssetId ?? null,
          status: "draft",
        },
      });

      await this.audit.record(
        {
          action: "course.create",
          targetType: "course",
          targetId: course.id,
          actorUserId,
          meta: { title: course.title, status: course.status },
        },
        tx,
      );

      return course;
    });
  }

  async list(query: CourseQueryInput) {
    const rows = await this.db.course
      .findMany({
        where: listWhere(query),
        cursor: query.cursor ? { id: query.cursor } : undefined,
        skip: query.cursor ? 1 : 0,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: query.limit + 1,
      })
      .catch((err) => {
        if (err && typeof err === "object" && "code" in err && err.code === "P2025") {
          throw new BadRequestException({
            statusCode: 400,
            reason: "INVALID_CURSOR",
            message: "Cursor record not found.",
          });
        }
        throw err;
      });

    const page = rows.slice(0, query.limit);
    const [stats, byStatus] = await Promise.all([
      this.stats(page.map((c) => c.id)),
      // The status filter's numbers: every status, for the same search.
      this.db.course.groupBy({ by: ["status"], where: listWhere({ ...query, status: undefined }), _count: { _all: true } }),
    ]);
    const count = (s: string) => byStatus.find((r) => r.status === s)?._count._all ?? 0;
    return {
      items: page.map((c) => ({ ...c, stats: stats.get(c.id)! })),
      nextCursor: rows.length > query.limit ? page.at(-1)!.id : null,
      counts: { draft: count("draft"), published: count("published"), archived: count("archived") },
    };
  }

  /**
   * The numbers on each course card and the course page header (6.2): live content items by kind,
   * published vs all items, and active enrollments.
   */
  private async stats(courseIds: string[]) {
    const [byKind, published, students] = await Promise.all([
      this.db.contentItem.groupBy({
        by: ["courseId", "kind"],
        where: { courseId: { in: courseIds }, deletedAt: null },
        _count: { _all: true },
      }),
      this.db.contentItem.groupBy({
        by: ["courseId"],
        where: { courseId: { in: courseIds }, deletedAt: null, publishedAt: { not: null } },
        _count: { _all: true },
      }),
      this.db.enrollment.groupBy({
        by: ["courseId"],
        where: { courseId: { in: courseIds }, status: "active" },
        _count: { _all: true },
      }),
    ]);
    const kind = (id: string, k: string) =>
      byKind.find((r) => r.courseId === id && r.kind === k)?._count._all ?? 0;
    return new Map(
      courseIds.map((id) => [
        id,
        {
          chapters: kind(id, "chapter"),
          lectures: kind(id, "lecture"),
          videos: kind(id, "video"),
          files: kind(id, "file"),
          students: students.find((r) => r.courseId === id)?._count._all ?? 0,
          items: byKind.filter((r) => r.courseId === id).reduce((n, r) => n + r._count._all, 0),
          published: published.find((r) => r.courseId === id)?._count._all ?? 0,
        },
      ]),
    );
  }

  async getById(id: string) {
    const course = await this.db.course.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });
    if (!course) {
      throw new NotFoundException({
        statusCode: 404,
        reason: "COURSE_NOT_FOUND",
        message: "Course not found.",
      });
    }
    return { ...course, stats: (await this.stats([id])).get(id)! };
  }

  async update(id: string, input: CoursePatchInput, actorUserId: string) {
    return this.db.$transaction(async (tx) => {
      const existing = await tx.course.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          reason: "COURSE_NOT_FOUND",
          message: "Course not found.",
        });
      }

      if (
        input.thumbnailAssetId !== undefined &&
        input.thumbnailAssetId !== null &&
        input.thumbnailAssetId !== existing.thumbnailAssetId
      ) {
        await this.assertPublicThumbnailAsset(tx, input.thumbnailAssetId);
      }

      const updated = await tx.course.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.thumbnailAssetId !== undefined
            ? { thumbnailAssetId: input.thumbnailAssetId }
            : {}),
        },
      });

      await this.audit.record(
        {
          action: "course.update",
          targetType: "course",
          targetId: id,
          actorUserId,
          meta: {
            changes: {
              ...(input.title !== undefined && input.title !== existing.title
                ? { title: { from: existing.title, to: input.title } }
                : {}),
              ...(input.description !== undefined && input.description !== existing.description
                ? { description: { from: existing.description, to: input.description } }
                : {}),
              ...(input.thumbnailAssetId !== undefined && input.thumbnailAssetId !== existing.thumbnailAssetId
                ? { thumbnailAssetId: { from: existing.thumbnailAssetId, to: input.thumbnailAssetId } }
                : {}),
              ...(input.status !== undefined && input.status !== existing.status
                ? { status: { from: existing.status, to: input.status } }
                : {}),
            },
          },
        },
        tx,
      );

      return updated;
    });
  }

  async delete(id: string, actorUserId: string) {
    return this.db.$transaction(async (tx) => {
      const existing = await tx.course.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException({
          statusCode: 404,
          reason: "COURSE_NOT_FOUND",
          message: "Course not found.",
        });
      }

      await tx.course.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await this.audit.record(
        {
          action: "course.delete",
          targetType: "course",
          targetId: id,
          actorUserId,
          meta: { title: existing.title },
        },
        tx,
      );

      return { id, deleted: true };
    });
  }

  /** Step 11.5: course thumbnails must belong to this tenant as ready public images. */
  private async assertPublicThumbnailAsset(
    tx: Pick<ScopedPrismaClient, "mediaAsset">,
    assetId: string,
  ) {
    const asset = await tx.mediaAsset.findFirst({
      where: { id: assetId, status: "ready", purpose: "public" },
      select: { id: true },
    });
    if (!asset) {
      throw new BadRequestException({
        statusCode: 400,
        reason: ContentReasonCode.ASSET_NOT_USABLE,
        message: "Use an uploaded public image of this site.",
      });
    }
  }
}
