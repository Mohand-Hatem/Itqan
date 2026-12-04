import { z } from "zod";

export const AssistantCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  // Staff password (FR-A09); the assistant changes it at first sign-in (FR-A08).
  temporaryPassword: z.string().min(12).max(128),
});
export type AssistantCreateDto = z.infer<typeof AssistantCreateSchema>;

export const AssistantListItemSchema = z.object({
  id: z.string().uuid(), // membershipId
  userId: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  role: z.literal("assistant"),
  createdAt: z.string().datetime(),
  existingUserLinked: z.boolean().optional(),
  // Step 6.10b: what the Staff tab shows.
  status: z.enum(["active", "suspended"]),
  mustChangePassword: z.boolean(),
  /** The latest sign-in recorded for this academy, or null. */
  lastSignInAt: z.string().datetime().nullable(),
});
export type AssistantListItem = z.infer<typeof AssistantListItemSchema>;

/** The academy's teachers, shown read-only above the assistants (step 6.10b). */
export const StaffTeacherSchema = AssistantListItemSchema.omit({ role: true, existingUserLinked: true }).extend({
  role: z.literal("teacher"),
});
export type StaffTeacher = z.infer<typeof StaffTeacherSchema>;

export const AssistantListQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AssistantListQuery = z.infer<typeof AssistantListQuerySchema>;

export const AssistantListResponseSchema = z.object({
  items: z.array(AssistantListItemSchema),
  nextCursor: z.string().uuid().nullable(),
  teachers: z.array(StaffTeacherSchema),
});
export type AssistantListResponse = z.infer<typeof AssistantListResponseSchema>;

export const AssistantDeleteResponseSchema = z.object({
  id: z.string().uuid(),
  deleted: z.literal(true),
  sessionsEnded: z.number().int().nonnegative(),
});
export type AssistantDeleteResponse = z.infer<typeof AssistantDeleteResponseSchema>;
