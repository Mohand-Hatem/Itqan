import { z } from "zod";

export const StudentListQuerySchema = z.object({
  q: z.string().trim().optional(),
  // "attention": an open device change request (step 6.8b).
  status: z.enum(["all", "active", "suspended", "attention"]).default("all").optional(),
  courseId: z.string().uuid("Invalid course ID").optional(),
  cursor: z.string().uuid("Invalid cursor").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type StudentListQueryInput = z.infer<typeof StudentListQuerySchema>;

/** GET /students/:membershipId/history (step 6.8c). */
export const StudentHistoryQuerySchema = z.object({
  cursor: z.string().uuid("Invalid cursor").optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type StudentHistoryQueryInput = z.infer<typeof StudentHistoryQuerySchema>;
