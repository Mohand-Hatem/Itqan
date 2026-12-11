import { z } from "zod";

export const PermissionsSchema = z.object({
  canManageTenants: z.boolean(),
  canManageSettings: z.boolean(),
  canManageAssistants: z.boolean(),
  canManageCourses: z.boolean(),
  canManageStudents: z.boolean(),
  canManageDevices: z.boolean(),
  canDeleteCourse: z.boolean(),
  canLearn: z.boolean(),
});

export type Permissions = z.infer<typeof PermissionsSchema>;

export const MeUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  image: z.string().nullable().optional(),
  emailVerified: z.boolean(),
  isSuperAdmin: z.boolean(),
  // 10R.3 (FR-A08): the UI sends the user to the change-password screen while true.
  mustChangePassword: z.boolean(),
  status: z.enum(["active", "suspended", "pending"]),
  createdAt: z.string(),
});

export type MeUser = z.infer<typeof MeUserSchema>;

export const MeTenantSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  /** 10S.8: the academy logo for the dashboard sidebar (public URL), or null. */
  logoUrl: z.string().nullable(),
  settings: z.record(z.string(), z.unknown()),
});

export type MeTenant = z.infer<typeof MeTenantSchema>;

export const MeMembershipSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["teacher", "assistant", "student"]),
  status: z.enum(["active", "suspended"]),
  phone: z.string().nullable().optional(),
  createdAt: z.string(),
});

export type MeMembership = z.infer<typeof MeMembershipSchema>;

export const MeMembershipItemSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  tenantSlug: z.string(),
  tenantName: z.string(),
  role: z.enum(["teacher", "assistant", "student"]),
  status: z.enum(["active", "suspended"]),
});

export type MeMembershipItem = z.infer<typeof MeMembershipItemSchema>;

export const MeResponseSchema = z.object({
  user: MeUserSchema,
  tenant: MeTenantSchema.nullable(),
  membership: MeMembershipSchema.nullable(),
  memberships: z.array(MeMembershipItemSchema),
  permissions: PermissionsSchema,
});

export type MeResponse = z.infer<typeof MeResponseSchema>;

/** One active enrolled course on a student's /learn home (step 11.2.3d). */
export const MyCourseItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  enrolledAt: z.string(),
  progress: z.object({
    totalItems: z.number().int().min(0),
    completedItems: z.number().int().min(0),
    percent: z.number().int().min(0).max(100),
  }),
  resumeItem: z
    .object({
      id: z.string().uuid(),
      title: z.string(),
      type: z.string(),
      positionSec: z.number().int().min(0),
    })
    .nullable(),
});

export type MyCourseItem = z.infer<typeof MyCourseItemSchema>;

export const MyCoursesResponseSchema = z.object({
  items: z.array(MyCourseItemSchema),
});

export type MyCoursesResponse = z.infer<typeof MyCoursesResponseSchema>;

/** One submitted attempt summary on a student's /learn/exams list (step 11.2.3f). */
export const MyQuizAttemptSummarySchema = z.object({
  id: z.string().uuid(),
  attemptNo: z.number().int().min(1),
  submittedAt: z.string(),
  gradesReleased: z.boolean(),
  reviewReleased: z.boolean(),
  score: z.number().nullable(),
  maxScore: z.number(),
  percentage: z.number().nullable(),
  passed: z.boolean().nullable(),
});

export type MyQuizAttemptSummary = z.infer<typeof MyQuizAttemptSummarySchema>;

export const MyQuizInProgressSchema = z.object({
  id: z.string().uuid(),
  attemptNo: z.number().int().min(1),
  deadlineAt: z.string(),
  remainingSeconds: z.number().int().min(0),
  otherDevice: z.boolean(),
});

export type MyQuizInProgress = z.infer<typeof MyQuizInProgressSchema>;

/** One published quiz visible to the signed-in student across active enrollments (step 11.2.3f). */
export const MyQuizItemSchema = z.object({
  id: z.string().uuid(),
  courseId: z.string().uuid(),
  courseTitle: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  durationMin: z.number().int().min(1),
  passMark: z.number().min(0).max(100),
  maxAttempts: z.number().int().min(1),
  questionCount: z.number().int().min(0),
  navigation: z.enum(["free", "linear"]),
  gradeRelease: z.enum(["on_submit", "on_close", "all_submitted", "manual"]),
  reviewMode: z.enum(["grade", "grade_answers", "full"]),
  opensAt: z.string(),
  closesAt: z.string().nullable(),
  reviewReleaseAt: z.string().nullable(),
  windowState: z.enum(["upcoming", "open", "closed"]),
  attemptsUsed: z.number().int().min(0),
  canStart: z.boolean(),
  inProgressAttempt: MyQuizInProgressSchema.nullable(),
  attempts: z.array(MyQuizAttemptSummarySchema),
});

export type MyQuizItem = z.infer<typeof MyQuizItemSchema>;

export const MyQuizzesResponseSchema = z.object({
  serverTime: z.string(),
  items: z.array(MyQuizItemSchema),
});

export type MyQuizzesResponse = z.infer<typeof MyQuizzesResponseSchema>;

export function computePermissions(
  isSuperAdmin: boolean,
  role?: "teacher" | "assistant" | "student" | null,
): Permissions {
  if (isSuperAdmin) {
    return {
      canManageTenants: true,
      canManageSettings: true,
      canManageAssistants: true,
      canManageCourses: true,
      canManageStudents: true,
      canManageDevices: true,
      canDeleteCourse: true,
      canLearn: false,
    };
  }

  if (role === "teacher") {
    return {
      canManageTenants: false,
      canManageSettings: true,
      canManageAssistants: true,
      canManageCourses: true,
      canManageStudents: true,
      canManageDevices: true,
      canDeleteCourse: true,
      canLearn: false,
    };
  }

  if (role === "assistant") {
    return {
      canManageTenants: false,
      canManageSettings: false,
      canManageAssistants: false,
      canManageCourses: true,
      canManageStudents: true,
      canManageDevices: true,
      canDeleteCourse: false,
      canLearn: false,
    };
  }

  if (role === "student") {
    return {
      canManageTenants: false,
      canManageSettings: false,
      canManageAssistants: false,
      canManageCourses: false,
      canManageStudents: false,
      canManageDevices: false,
      canDeleteCourse: false,
      canLearn: true,
    };
  }

  return {
    canManageTenants: false,
    canManageSettings: false,
    canManageAssistants: false,
    canManageCourses: false,
    canManageStudents: false,
    canManageDevices: false,
    canDeleteCourse: false,
    canLearn: false,
  };
}
