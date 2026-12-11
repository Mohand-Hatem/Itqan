import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { getRequestContext, systemPrisma } from "@itqan/database";
import type { StudentHistoryQueryInput, StudentListQueryInput } from "@itqan/shared";
import { visibleIds } from "../content-items/content-access.service.js";
import { isGradeReleased } from "../quizzes/grading/attempt-grading.engine.js";

/** Quiz starts and submits (the results table shows them) and sign-ins (many, and not changes): left out of the history. */
const HISTORY_SKIPS = ["attempt.start", "attempt.submit", "auth.sign_in.success", "auth.sign_in.failure"];

@Injectable()
export class StudentsService {
  async list(query: StudentListQueryInput) {
    const context = getRequestContext();
    const tenantId = context?.kind === "tenant" ? context.tenantId : undefined;
    if (!tenantId) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "TENANT_REQUIRED",
        message: "Tenant context is required.",
      });
    }

    const where: Record<string, unknown> = {
      tenantId,
      role: "student",
    };
    const openDeviceRequest = { some: { tenantId, type: "device_change", status: "open" } } as const;

    if (query.status === "attention") {
      where.supportRequests = openDeviceRequest;
    } else if (query.status && query.status !== "all") {
      where.status = query.status;
    }

    if (query.courseId) {
      where.enrollments = {
        some: {
          courseId: query.courseId,
        },
      };
    }

    if (query.q) {
      const search = query.q.trim();
      where.OR = [
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
        { phone: { contains: search, mode: "insensitive" } },
      ];
    }

    if (query.cursor) {
      const cursorExists = await systemPrisma.membership.findFirst({
        where: { id: query.cursor, tenantId, role: "student" },
        select: { id: true },
      });
      if (!cursorExists) {
        throw new BadRequestException({
          statusCode: 400,
          reason: "INVALID_CURSOR",
          message: "Cursor record not found.",
        });
      }
    }

    const rows = await systemPrisma.membership
      .findMany({
        where,
        take: query.limit + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              emailVerified: true,
              maxDevices: true,
              devices: { select: { status: true, lastSeenAt: true } },
            },
          },
          supportRequests: {
            where: { tenantId, type: "device_change", status: "open" },
            select: { id: true },
            take: 1,
          },
          _count: {
            // Active courses only: an ended enrollment keeps its history but not the course.
            select: {
              enrollments: { where: { status: "active" } },
            },
          },
        },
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
    const items = page.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      phone: m.phone,
      status: m.status,
      maxDevices: m.user.maxDevices,
      createdAt: m.createdAt,
      enrolledCoursesCount: m._count.enrollments,
      emailVerified: m.user.emailVerified,
      activeDevices: m.user.devices.filter((d) => d.status === "active").length,
      deviceRequest: m.supportRequests.length > 0,
      lastSeenAt: m.user.devices.reduce<Date | null>(
        (last, d) => (d.lastSeenAt && (!last || d.lastSeenAt > last) ? d.lastSeenAt : last),
        null,
      ),
    }));

    // The tab's head ("N students · M need attention"), whatever the filter.
    const [all, attention] = await Promise.all([
      systemPrisma.membership.count({ where: { tenantId, role: "student" } }),
      systemPrisma.membership.count({
        where: { tenantId, role: "student", supportRequests: openDeviceRequest },
      }),
    ]);

    return {
      items,
      nextCursor: rows.length > query.limit ? page.at(-1)!.id : null,
      counts: { all, attention },
    };
  }

  async getById(membershipId: string) {
    const context = getRequestContext();
    const tenantId = context?.kind === "tenant" ? context.tenantId : undefined;
    if (!tenantId) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "TENANT_REQUIRED",
        message: "Tenant context is required.",
      });
    }

    const membership = await systemPrisma.membership.findFirst({
      where: {
        id: membershipId,
        tenantId,
        role: "student",
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            emailVerified: true,
            maxDevices: true,
          },
        },
        enrollments: {
          include: {
            course: {
              select: {
                id: true,
                title: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException({
        statusCode: 404,
        reason: "STUDENT_NOT_FOUND",
        message: "Student not found in this academy.",
      });
    }

    const devices = await systemPrisma.device.findMany({
      where: { userId: membership.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        userAgent: true,
        lastSeenAt: true,
        revokedAt: true,
        createdAt: true,
      },
    });

    const deviceRequest = await systemPrisma.supportRequest.findFirst({
      where: { tenantId, membershipId: membership.id, type: "device_change", status: "open" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        message: true,
        createdAt: true,
        pendingDevice: { select: { userAgent: true } },
      },
    });

    // Step 6.8c: progress on what the student can see, the code they joined with, and their attempts.
    const courseIds = membership.enrollments.map((e) => e.course.id);
    const [items, progressRows, codes, attempts] = await Promise.all([
      systemPrisma.contentItem.findMany({
        where: { tenantId, courseId: { in: courseIds }, deletedAt: null },
        select: { id: true, parentId: true, publishedAt: true, kind: true, title: true, courseId: true },
      }),
      systemPrisma.lessonProgress.findMany({
        where: { tenantId, membershipId: membership.id },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        select: { contentItemId: true, completedAt: true, videoPositionSec: true, updatedAt: true },
      }),
      systemPrisma.accessCode.findMany({
        where: { tenantId, redeemedBy: membership.user.id },
        orderBy: { redeemedAt: "asc" },
        select: { courseId: true, serialNumber: true, batch: { select: { id: true, name: true } } },
      }),
      systemPrisma.attempt.findMany({
        where: { tenantId, membershipId: membership.id },
        orderBy: [{ startedAt: "desc" }, { id: "desc" }],
        take: 50,
        include: {
          quiz: {
            select: {
              title: true,
              gradeRelease: true,
              closesAt: true,
              gradesReleasedAt: true,
              releaseNotifiedAt: true,
              course: { select: { title: true } },
            },
          },
        },
      }),
    ]);
    const visible = visibleIds(items);
    // Only files and videos track progress (step 7.10).
    const trackable = new Map(
      items.filter((i) => visible.has(i.id) && (i.kind === "file" || i.kind === "video")).map((i) => [i.id, i]),
    );
    const progressOf = (courseId: string) => {
      const rows = progressRows.filter((r) => trackable.get(r.contentItemId)?.courseId === courseId);
      const open = rows.find((r) => r.completedAt === null);
      return {
        done: rows.filter((r) => r.completedAt !== null).length,
        total: [...trackable.values()].filter((i) => i.courseId === courseId).length,
        lastOpenedAt: rows[0]?.updatedAt ?? null,
        next: open ? { title: trackable.get(open.contentItemId)!.title, videoPositionSec: open.videoPositionSec } : null,
      };
    };
    const now = new Date();
    const grades = attempts.map((a) => {
      const deadlineAt = new Date(a.deadlineAt.getTime() + a.extraTimeSec * 1000);
      return {
        attemptId: a.id,
        quizId: a.quizId,
        quizTitle: a.quiz.title,
        courseTitle: a.quiz.course.title,
        attemptNo: a.attemptNo,
        deviceId: a.deviceId,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        deadlineAt,
        score: a.score,
        maxScore: a.maxScore,
        // Whether the student sees the grade yet; staff always see it.
        released:
          a.submittedAt !== null &&
          isGradeReleased({ ...a.quiz, allSubmitted: a.quiz.releaseNotifiedAt !== null }, now),
        releaseAt: a.quiz.gradeRelease === "on_close" ? a.quiz.closesAt : null,
        live: a.submittedAt === null && deadlineAt > now,
      };
    });

    const sessions = await systemPrisma.session.findMany({
      where: {
        userId: membership.user.id,
        tenantId,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        deviceId: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return {
      profile: {
        membershipId: membership.id,
        userId: membership.user.id,
        name: membership.user.name,
        email: membership.user.email,
        emailVerified: membership.user.emailVerified,
        userStatus: membership.user.status,
        phone: membership.phone,
        status: membership.status,
        maxDevices: membership.user.maxDevices,
        createdAt: membership.createdAt,
      },
      courses: membership.enrollments.map((e) => ({
        enrollmentId: e.id,
        courseId: e.course.id,
        title: e.course.title,
        status: e.status,
        source: e.source,
        enrolledAt: e.createdAt,
        terminatedAt: e.terminatedAt,
        progress: progressOf(e.course.id),
        code:
          e.source === "code"
            ? (() => {
                const c = codes.find((x) => x.courseId === e.course.id);
                return c ? { batchId: c.batch.id, batchName: c.batch.name, serialNumber: c.serialNumber } : null;
              })()
            : null,
      })),
      devices,
      deviceRequest,
      sessions,
      grades,
    };
  }

  /**
   * GET /students/:membershipId/history (step 6.8c): audit entries about this student, newest first.
   * Matched by the ids that belong to the student, inside this academy only.
   */
  async history(membershipId: string, query: StudentHistoryQueryInput) {
    const context = getRequestContext();
    const tenantId = context?.kind === "tenant" ? context.tenantId : undefined;
    if (!tenantId) {
      throw new BadRequestException({
        statusCode: 400,
        reason: "TENANT_REQUIRED",
        message: "Tenant context is required.",
      });
    }
    const membership = await systemPrisma.membership.findFirst({
      where: { id: membershipId, tenantId, role: "student" },
      select: { id: true, userId: true },
    });
    if (!membership) {
      throw new NotFoundException({
        statusCode: 404,
        reason: "STUDENT_NOT_FOUND",
        message: "Student not found in this academy.",
      });
    }

    const [enrollments, devices, requests, attempts, codes, invitations] = await Promise.all([
      systemPrisma.enrollment.findMany({
        where: { tenantId, membershipId: membership.id },
        select: { id: true, course: { select: { title: true } } },
      }),
      systemPrisma.device.findMany({ where: { userId: membership.userId }, select: { id: true, userAgent: true } }),
      systemPrisma.supportRequest.findMany({ where: { tenantId, membershipId: membership.id }, select: { id: true } }),
      systemPrisma.attempt.findMany({
        where: { tenantId, membershipId: membership.id },
        select: { id: true, quiz: { select: { title: true } } },
      }),
      systemPrisma.accessCode.findMany({
        where: { tenantId, redeemedBy: membership.userId },
        select: { id: true, serialNumber: true, batch: { select: { name: true } }, course: { select: { title: true } } },
      }),
      systemPrisma.invitation.findMany({ where: { tenantId, redeemedBy: membership.userId }, select: { id: true } }),
    ]);
    const ids = [
      membership.id,
      membership.userId,
      ...[enrollments, devices, requests, attempts, codes, invitations].flat().map((r) => r.id),
    ];

    const rows = await systemPrisma.auditLog.findMany({
      where: { tenantId, targetId: { in: ids }, action: { notIn: HISTORY_SKIPS } },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        action: true,
        targetId: true,
        createdAt: true,
        actorUser: { select: { name: true } },
      },
    });
    const page = rows.slice(0, query.limit);
    const find = <T extends { id: string }>(list: T[], id: string | null) => list.find((r) => r.id === id);
    return {
      items: page.map((r) => {
        const enrollment = find(enrollments, r.targetId);
        const code = find(codes, r.targetId);
        const device = find(devices, r.targetId);
        const attempt = find(attempts, r.targetId);
        return {
          id: r.id,
          action: r.action,
          createdAt: r.createdAt,
          actor: r.actorUser ? { name: r.actorUser.name } : null,
          course: enrollment ? { title: enrollment.course.title } : code ? { title: code.course.title } : null,
          device: device ? { userAgent: device.userAgent } : null,
          code: code ? { batchName: code.batch.name, serialNumber: code.serialNumber } : null,
          quiz: attempt ? { title: attempt.quiz.title } : null,
        };
      }),
      nextCursor: rows.length > query.limit ? page.at(-1)!.id : null,
    };
  }
}
