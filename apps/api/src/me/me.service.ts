import { ForbiddenException, Inject, Injectable, Optional, UnauthorizedException } from "@nestjs/common";
import { getRequestContext, type Membership, PrismaClient } from "@itqan/database";
import {
  AccessReasonCode,
  computePermissions,
  type MeResponse,
  type MyCoursesResponse,
  type MyDevicesResponse,
  type MyQuizzesResponse,
  readTenantSettings,
} from "@itqan/shared";
import { visibleIds } from "../content-items/content-access.service.js";
import { isGradeReleased, isReviewReleased } from "../quizzes/grading/attempt-grading.engine.js";
import { StorageService } from "../storage/storage.service.js";

@Injectable()
export class MeService {
  constructor(
    @Inject(PrismaClient) private readonly db: PrismaClient,
    @Optional() @Inject(StorageService) private readonly storage?: StorageService,
  ) {}

  /** 10S.8: public URL of the tenant's logo for the dashboard sidebar; null without a ready logo. */
  private async logoUrlOf(tenantId: string, settings: Record<string, unknown>): Promise<string | null> {
    const branding = settings["branding"] as { logoAssetId?: unknown } | undefined;
    const assetId = typeof branding?.logoAssetId === "string" ? branding.logoAssetId : null;
    if (!assetId || !this.storage) return null;
    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, tenantId, status: "ready", purpose: "public" },
      select: { storageKey: true },
    });
    return asset ? this.storage.publicUrl(asset.storageKey) : null;
  }

  /** Step 11.5: omit defaultMaxDevices, asset IDs, and unvalidated keys for non-staff roles. */
  private studentSafeSettings(raw: unknown): Record<string, unknown> {
    const s = readTenantSettings(raw);
    return {
      branding: {
        primaryColor: s.branding.primaryColor,
        secondaryColor: s.branding.secondaryColor,
      },
      hero: {
        title: s.hero.title,
        subtitle: s.hero.subtitle,
      },
      pages: s.pages,
      contact: s.contact,
      social: s.social,
      locale: s.locale,
      timezone: s.timezone,
      site: s.site,
    };
  }

  async getMe(userId: string, currentMembership?: Membership | null): Promise<MeResponse> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        emailVerified: true,
        isSuperAdmin: true,
        mustChangePassword: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    const dbMemberships = await this.db.membership.findMany({
      where: { userId: user.id },
      include: {
        tenant: {
          select: {
            id: true,
            slug: true,
            name: true,
            settings: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const reqContext = getRequestContext();
    let tenantPayload: MeResponse["tenant"] = null;
    let membershipPayload: MeResponse["membership"] = null;

    if (reqContext?.kind === "tenant") {
      const tenantRecord = await this.db.tenant.findUnique({
        where: { id: reqContext.tenantId },
        select: {
          id: true,
          slug: true,
          name: true,
          settings: true,
        },
      });

      const activeMem =
        currentMembership ?? dbMemberships.find((m) => m.tenantId === reqContext.tenantId);

      if (activeMem) {
        membershipPayload = {
          id: activeMem.id,
          role: activeMem.role,
          status: activeMem.status,
          phone: activeMem.phone ?? null,
          createdAt:
            activeMem.createdAt instanceof Date
              ? activeMem.createdAt.toISOString()
              : new Date(activeMem.createdAt).toISOString(),
        };
      }

      if (tenantRecord) {
        const rawSettings = (tenantRecord.settings as Record<string, unknown>) ?? {};
        const isStaff =
          user.isSuperAdmin ||
          membershipPayload?.role === "teacher" ||
          membershipPayload?.role === "assistant";
        const settings = isStaff ? rawSettings : this.studentSafeSettings(rawSettings);
        tenantPayload = {
          id: tenantRecord.id,
          slug: tenantRecord.slug,
          name: tenantRecord.name,
          logoUrl: await this.logoUrlOf(tenantRecord.id, rawSettings),
          settings,
        };
      }
    }

    const membershipsList: MeResponse["memberships"] = dbMemberships
      .filter((m) => m.tenant.status === "active")
      .map((m) => ({
        id: m.id,
        tenantId: m.tenantId,
        tenantSlug: m.tenant.slug,
        tenantName: m.tenant.name,
        role: m.role,
        status: m.status,
      }));

    const permissions = computePermissions(user.isSuperAdmin, membershipPayload?.role ?? null);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image ?? null,
        emailVerified: user.emailVerified,
        isSuperAdmin: user.isSuperAdmin,
        mustChangePassword: user.mustChangePassword,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      },
      tenant: tenantPayload,
      membership: membershipPayload,
      memberships: membershipsList,
      permissions,
    };
  }

  /** The user's active and pending devices, newest first. Revoked ones are history for staff only. */
  async listDevices(userId: string, currentDeviceId: string | null): Promise<MyDevicesResponse> {
    // devices is a global table keyed by user; the user id comes from the session, never the client.
    const rows = await this.db.device.findMany({
      where: { userId, status: { in: ["active", "pending"] } },
      select: {
        id: true,
        name: true,
        userAgent: true,
        status: true,
        lastSeenAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return {
      items: rows.map((d) => ({
        ...d,
        status: d.status as "active" | "pending",
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
        current: d.id === currentDeviceId,
      })),
    };
  }

  /**
   * 11.2.3d: the signed-in student's active enrolled courses in the current academy, with published
   * lesson progress and the most recently touched resume point. Strictly tenant- and membership-scoped.
   */
  async listMyCourses(membership: Membership | undefined): Promise<MyCoursesResponse> {
    const ctx = getRequestContext();
    if (ctx?.kind !== "tenant" || membership?.role !== "student") {
      throw new ForbiddenException({
        statusCode: 403,
        reason: AccessReasonCode.ROLE_FORBIDDEN,
        message: "Only students have an enrolled courses list.",
      });
    }

    const enrollments = await this.db.enrollment.findMany({
      where: {
        tenantId: ctx.tenantId,
        membershipId: membership.id,
        status: "active",
        course: { status: "published", deletedAt: null },
      },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        course: { select: { id: true, title: true, description: true } },
      },
    });

    if (enrollments.length === 0) return { items: [] };

    const courseIds = enrollments.map((e) => e.course.id);
    const [courseItems, progressRows] = await Promise.all([
      this.db.contentItem.findMany({
        where: {
          tenantId: ctx.tenantId,
          courseId: { in: courseIds },
          deletedAt: null,
        },
        select: { id: true, parentId: true, courseId: true, title: true, kind: true, publishedAt: true },
      }),
      this.db.lessonProgress.findMany({
        where: {
          tenantId: ctx.tenantId,
          membershipId: membership.id,
          contentItem: { courseId: { in: courseIds }, publishedAt: { not: null }, deletedAt: null },
        },
        orderBy: { updatedAt: "desc" },
        select: {
          contentItemId: true,
          completedAt: true,
          videoPositionSec: true,
          contentItem: { select: { id: true, courseId: true, title: true, kind: true } },
        },
      }),
    ]);

    const itemsByCourse = new Map<string, typeof courseItems>();
    for (const item of courseItems) {
      const list = itemsByCourse.get(item.courseId);
      if (list) list.push(item);
      else itemsByCourse.set(item.courseId, [item]);
    }

    // Match ProgressService & studentTree: only visible (full published ancestor chain) trackable
    // leaf items ("video" | "file") count toward course progress and resume points.
    const totalByCourse = new Map<string, number>();
    const trackableVisibleIds = new Set<string>();
    for (const [cid, rows] of itemsByCourse) {
      const vis = visibleIds(rows);
      let count = 0;
      for (const item of rows) {
        if ((item.kind === "video" || item.kind === "file") && vis.has(item.id)) {
          trackableVisibleIds.add(item.id);
          count += 1;
        }
      }
      totalByCourse.set(cid, count);
    }

    const completedByCourse = new Map<string, number>();
    const resumeByCourse = new Map<
      string,
      { id: string; title: string; type: string; positionSec: number }
    >();

    for (const row of progressRows) {
      if (!trackableVisibleIds.has(row.contentItemId)) continue;
      const cid = row.contentItem.courseId;
      if (row.completedAt) {
        completedByCourse.set(cid, (completedByCourse.get(cid) ?? 0) + 1);
      }
      if (!resumeByCourse.has(cid)) {
        resumeByCourse.set(cid, {
          id: row.contentItem.id,
          title: row.contentItem.title,
          type: row.contentItem.kind,
          positionSec: Math.max(0, Math.floor(row.videoPositionSec ?? 0)),
        });
      }
    }

    return {
      items: enrollments.map(({ createdAt, course }) => {
        const totalItems = totalByCourse.get(course.id) ?? 0;
        const completedItems = completedByCourse.get(course.id) ?? 0;
        const percent = totalItems > 0 ? Math.min(100, Math.round((completedItems / totalItems) * 100)) : 0;
        return {
          id: course.id,
          title: course.title,
          description: course.description,
          enrolledAt: createdAt.toISOString(),
          progress: { totalItems, completedItems, percent },
          resumeItem: resumeByCourse.get(course.id) ?? null,
        };
      }),
    };
  }

  /**
   * 11.2.3f: the signed-in student's published quizzes across active published enrollments,
   * with window status, active attempt pointer, and submitted attempt summaries.
   * Never queries snapshots or answers; unreleased grades are always null.
   */
  async listMyQuizzes(
    membership: Membership | undefined,
    currentDeviceId: string | null,
  ): Promise<MyQuizzesResponse> {
    const ctx = getRequestContext();
    if (ctx?.kind !== "tenant" || membership?.role !== "student") {
      throw new ForbiddenException({
        statusCode: 403,
        reason: AccessReasonCode.ROLE_FORBIDDEN,
        message: "Only students have a quiz list.",
      });
    }

    const now = new Date();
    const enrollments = await this.db.enrollment.findMany({
      where: {
        tenantId: ctx.tenantId,
        membershipId: membership.id,
        status: "active",
        course: { status: "published", deletedAt: null },
      },
      select: { courseId: true },
    });

    if (enrollments.length === 0) {
      return { serverTime: now.toISOString(), items: [] };
    }

    const courseIds = enrollments.map((e) => e.courseId);
    const quizzes = await this.db.quiz.findMany({
      where: {
        tenantId: ctx.tenantId,
        courseId: { in: courseIds },
        publishedAt: { not: null },
        deletedAt: null,
      },
      orderBy: [{ opensAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        courseId: true,
        title: true,
        description: true,
        durationMin: true,
        passMark: true,
        maxAttempts: true,
        selection: true,
        randomCount: true,
        navigation: true,
        gradeRelease: true,
        reviewMode: true,
        opensAt: true,
        closesAt: true,
        gradesReleasedAt: true,
        reviewReleaseAt: true,
        course: { select: { title: true } },
        _count: { select: { quizQuestions: true } },
        attempts: {
          where: { tenantId: ctx.tenantId, membershipId: membership.id },
          orderBy: { attemptNo: "desc" },
          select: {
            id: true,
            attemptNo: true,
            deviceId: true,
            deadlineAt: true,
            extraTimeSec: true,
            submittedAt: true,
            score: true,
            maxScore: true,
            passed: true,
          },
        },
      },
    });

    // For quizzes using `all_submitted` grade release, check whether all enrolled students submitted.
    const allSubmittedMap = new Map<string, boolean>();
    for (const q of quizzes) {
      if (q.gradeRelease !== "all_submitted") continue;
      if (q.closesAt && now.getTime() >= q.closesAt.getTime()) {
        allSubmittedMap.set(q.id, true);
        continue;
      }
      const activeEnrolled = await this.db.enrollment.findMany({
        where: {
          tenantId: ctx.tenantId,
          courseId: q.courseId,
          status: "active",
          membership: { status: "active", role: "student" },
        },
        select: { membershipId: true },
      });
      if (activeEnrolled.length === 0) {
        allSubmittedMap.set(q.id, true);
        continue;
      }
      const submittedMembers = await this.db.attempt.findMany({
        where: {
          tenantId: ctx.tenantId,
          quizId: q.id,
          submittedAt: { not: null },
          membershipId: { in: activeEnrolled.map((e) => e.membershipId) },
        },
        distinct: ["membershipId"],
        select: { membershipId: true },
      });
      allSubmittedMap.set(q.id, submittedMembers.length >= activeEnrolled.length);
    }

    return {
      serverTime: now.toISOString(),
      items: quizzes.map((q) => {
        const windowState: "upcoming" | "open" | "closed" =
          now.getTime() < q.opensAt.getTime()
            ? "upcoming"
            : q.closesAt && now.getTime() >= q.closesAt.getTime()
              ? "closed"
              : "open";

        const questionCount =
          q.selection === "random" ? (q.randomCount ?? 0) : q._count.quizQuestions;

        const gradesReleased = isGradeReleased(
          {
            gradeRelease: q.gradeRelease,
            closesAt: q.closesAt,
            gradesReleasedAt: q.gradesReleasedAt,
            allSubmitted: allSubmittedMap.get(q.id) ?? false,
          },
          now,
        );
        const reviewReleased = isReviewReleased(
          {
            gradeRelease: q.gradeRelease,
            reviewReleaseAt: q.reviewReleaseAt,
            closesAt: q.closesAt,
            gradesReleasedAt: q.gradesReleasedAt,
            allSubmitted: allSubmittedMap.get(q.id) ?? false,
          },
          now,
        );

        let inProgressAttempt: MyQuizzesResponse["items"][number]["inProgressAttempt"] = null;
        const submittedSummaries: MyQuizzesResponse["items"][number]["attempts"] = [];

        for (const a of q.attempts) {
          const effDeadlineMs = a.deadlineAt.getTime() + (a.extraTimeSec ?? 0) * 1000;
          if (a.submittedAt === null) {
            if (now.getTime() < effDeadlineMs && !inProgressAttempt) {
              inProgressAttempt = {
                id: a.id,
                attemptNo: a.attemptNo,
                deadlineAt: new Date(effDeadlineMs).toISOString(),
                remainingSeconds: Math.max(0, Math.floor((effDeadlineMs - now.getTime()) / 1000)),
                otherDevice: Boolean(currentDeviceId && a.deviceId !== currentDeviceId),
              };
            } else {
              // Expired unsubmitted attempt: show as submitted-pending-finalize so student can open review/auto-submit
              submittedSummaries.push({
                id: a.id,
                attemptNo: a.attemptNo,
                submittedAt: new Date(effDeadlineMs).toISOString(),
                gradesReleased,
                reviewReleased,
                score: gradesReleased ? (a.score ?? null) : null,
                maxScore: a.maxScore,
                percentage:
                  gradesReleased && a.score !== null && a.maxScore > 0
                    ? Math.round((a.score / a.maxScore) * 10000) / 100
                    : gradesReleased && a.score !== null && a.maxScore === 0
                      ? 100
                      : null,
                passed: gradesReleased ? (a.passed ?? null) : null,
              });
            }
          } else {
            submittedSummaries.push({
              id: a.id,
              attemptNo: a.attemptNo,
              submittedAt: a.submittedAt.toISOString(),
              gradesReleased,
              reviewReleased,
              score: gradesReleased ? (a.score ?? null) : null,
              maxScore: a.maxScore,
              percentage:
                gradesReleased && a.score !== null && a.maxScore > 0
                  ? Math.round((a.score / a.maxScore) * 10000) / 100
                  : gradesReleased && a.score !== null && a.maxScore === 0
                    ? 100
                    : null,
              passed: gradesReleased ? (a.passed ?? null) : null,
            });
          }
        }

        const attemptsUsed = q.attempts.length;
        const canStart =
          windowState === "open" && !inProgressAttempt && attemptsUsed < q.maxAttempts;

        return {
          id: q.id,
          courseId: q.courseId,
          courseTitle: q.course.title,
          title: q.title,
          description: q.description,
          durationMin: q.durationMin,
          passMark: q.passMark,
          maxAttempts: q.maxAttempts,
          questionCount,
          navigation: q.navigation,
          gradeRelease: q.gradeRelease,
          reviewMode: q.reviewMode,
          opensAt: q.opensAt.toISOString(),
          closesAt: q.closesAt?.toISOString() ?? null,
          reviewReleaseAt: q.reviewReleaseAt?.toISOString() ?? null,
          windowState,
          attemptsUsed,
          canStart,
          inProgressAttempt,
          attempts: submittedSummaries,
        };
      }),
    };
  }
}
