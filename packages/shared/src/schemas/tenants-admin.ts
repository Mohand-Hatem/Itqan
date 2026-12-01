import { z } from "zod";
import { SiteTemplateIdSchema } from "./settings.js";

export const RESERVED_TENANT_SLUGS = [
  "admin",
  "dashboard",
  "api",
  "app",
  "www",
  "localhost",
  "mail",
  "static",
  "support",
  "status",
  "health",
  "docs",
  "auth",
  "public",
] as const;

export const AdminTenantSlugSchema = z
  .string()
  .trim()
  .min(3, "Slug must be at least 3 characters")
  .max(32, "Slug must be at most 32 characters")
  .regex(
    /^[a-z0-9](?!.*--)[a-z0-9-]{1,30}[a-z0-9]$/,
    "Slug must start and end with an alphanumeric character and may only contain lowercase letters, numbers, and non-consecutive hyphens",
  )
  .refine(
    (slug) => !RESERVED_TENANT_SLUGS.includes(slug as (typeof RESERVED_TENANT_SLUGS)[number]),
    {
      message: "This subdomain slug is reserved by the platform",
    },
  );

/** 10S.7 (FR-T02): who the academy teaches. A label only; nothing behaves differently. */
export const TenantAudienceSchema = z.enum(["school", "college"]);
export type TenantAudience = z.infer<typeof TenantAudienceSchema>;

export const AdminTenantCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: AdminTenantSlugSchema,
  audience: TenantAudienceSchema,
  /** 10S.17 (ADR-018 §3): the website template; set only by the Admin. Default "classic". */
  template: SiteTemplateIdSchema.optional(),
  teacherEmail: z.string().trim().toLowerCase().email(),
  teacherName: z.string().trim().min(2).max(100).optional(),
  // Only used when the email has no account yet (staff password, FR-A09); ignored when the super
  // admin links an existing account (ADR-013).
  temporaryPassword: z.string().min(12).max(128).optional(),
});
export type AdminTenantCreateDto = z.infer<typeof AdminTenantCreateSchema>;

export const AdminTenantUsageSchema = z.object({
  studentCount: z.number().int().nonnegative(),
  courseCount: z.number().int().nonnegative(),
  storageBytes: z.number().int().nonnegative(),
});
export type AdminTenantUsage = z.infer<typeof AdminTenantUsageSchema>;

export const AdminTenantListItemSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  status: z.enum(["active", "deleted"]),
  pausedRoles: z.array(z.enum(["teacher", "assistant", "student"])).default([]),
  audience: TenantAudienceSchema,
  template: z.string(),
  // D8 (10R.5): every teacher of the tenant (a tenant can have several), oldest first, with the
  // membership status; the full staff list is GET /admin/tenants/:id/members.
  teachers: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      email: z.string().email(),
      status: z.enum(["active", "suspended"]),
    }),
  ),
  assistantCount: z.number().int().nonnegative(),
  studentCount: z.number().int().nonnegative(),
  usage: AdminTenantUsageSchema,
  createdAt: z.string().datetime(),
  existingUserLinked: z.boolean().optional(),
});
export type AdminTenantListItem = z.infer<typeof AdminTenantListItemSchema>;

export const AdminTenantListQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type AdminTenantListQuery = z.infer<typeof AdminTenantListQuerySchema>;

export const AdminTenantListResponseSchema = z.object({
  items: z.array(AdminTenantListItemSchema),
  nextCursor: z.string().uuid().nullable(),
});
export type AdminTenantListResponse = z.infer<typeof AdminTenantListResponseSchema>;

export const AdminTenantUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: AdminTenantSlugSchema.optional(),
    pausedRoles: z.array(z.enum(["teacher", "assistant", "student"])).optional(),
    audience: TenantAudienceSchema.optional(),
    template: SiteTemplateIdSchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.pausedRoles !== undefined ||
      data.audience !== undefined ||
      data.template !== undefined,
    {
      message: "At least one of name, slug, pausedRoles, audience or template must be provided",
    },
  );
export type AdminTenantUpdateDto = z.infer<typeof AdminTenantUpdateSchema>;

export const AdminTenantSoftDeleteResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.literal("deleted"),
  deletedAt: z.string().datetime(),
  sessionsEvicted: z.number().int().nonnegative(),
});
export type AdminTenantSoftDeleteResponse = z.infer<typeof AdminTenantSoftDeleteResponseSchema>;

export const AdminUserUpdateSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
  })
  .strict();
export type AdminUserUpdateDto = z.infer<typeof AdminUserUpdateSchema>;

export const AdminUserUpdateResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  status: z.enum(["active", "suspended", "pending"]),
  sessionsEvicted: z.number().int().nonnegative(),
});
export type AdminUserUpdateResponse = z.infer<typeof AdminUserUpdateResponseSchema>;

/**
 * 10S.10 (FR-T01, FR-T09, ADR-015): a teacher's own domain. A bare host name (no scheme, path or
 * port), lower case. The API also refuses hosts under the platform's root domain.
 */
export const TenantDomainHostSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(253)
  .regex(
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
    "Use a domain name like alawal.com",
  );

export const AdminDomainCreateSchema = z
  .object({ host: TenantDomainHostSchema, isPrimary: z.boolean().optional() })
  .strict();
export type AdminDomainCreateDto = z.infer<typeof AdminDomainCreateSchema>;

/** Only `isPrimary: true` is meaningful: it moves the primary flag to this domain. */
export const AdminDomainUpdateSchema = z.object({ isPrimary: z.literal(true) }).strict();
export type AdminDomainUpdateDto = z.infer<typeof AdminDomainUpdateSchema>;

export const AdminDomainSchema = z.object({
  id: z.string().uuid(),
  host: z.string(),
  isPrimary: z.boolean(),
  createdAt: z.string().datetime(),
});
export type AdminDomain = z.infer<typeof AdminDomainSchema>;

export const AdminDomainListResponseSchema = z.object({ items: z.array(AdminDomainSchema) });
export type AdminDomainListResponse = z.infer<typeof AdminDomainListResponseSchema>;

export const DomainReason = {
  /** The host is the platform's own root domain or under it (slugs, admin, dashboard live there). */
  DOMAIN_NOT_ALLOWED: "DOMAIN_NOT_ALLOWED",
  /** The host already belongs to an academy (this one or another). */
  DOMAIN_TAKEN: "DOMAIN_TAKEN",
  DOMAIN_NOT_FOUND: "DOMAIN_NOT_FOUND",
} as const;
