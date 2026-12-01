import type { PrismaClient } from "./generated/prisma/client.js";

export type ResolvedTenant = { id: string; slug: string };

const TTL_MS = 60_000;
/** Cap on cached slugs, so random subdomains cannot grow memory without limit (step 10.3). */
export const TENANT_CACHE_MAX = 10_000;

export function getRootDomain(): string {
  const root = process.env["PLATFORM_ROOT_DOMAIN"];
  if (root) return root;
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("PLATFORM_ROOT_DOMAIN must be set in production.");
  }
  return "localhost";
}

/** Active tenant by slug, cached 60 s (FR-T01). Shared by the API middleware and the auth endpoints. */
export function createTenantLookup(db: Pick<PrismaClient, "tenant" | "tenantDomain">) {
  // Misses are cached too, so random subdomains cannot hammer the database.
  const cache = new Map<string, { tenant: ResolvedTenant | null; expiresAt: number }>();
  const primaryCache = new Map<string, { host: string | null; expiresAt: number }>();

  return {
    async findBySlug(slug: string): Promise<ResolvedTenant | null> {
      const hit = cache.get(slug);
      if (hit && hit.expiresAt > Date.now()) return hit.tenant;

      const tenant = await db.tenant.findFirst({
        where: { slug, status: "active", deletedAt: null },
        select: { id: true, slug: true },
      });
      if (cache.size >= TENANT_CACHE_MAX) {
        for (const [key, entry] of cache) if (entry.expiresAt <= Date.now()) cache.delete(key);
        if (cache.size >= TENANT_CACHE_MAX) cache.clear();
      }
      cache.set(slug, { tenant, expiresAt: Date.now() + TTL_MS });
      return tenant;
    },
    /**
     * 10S.10 (FR-T01, ADR-015): a teacher's own domain (lower case, no port), cached like slugs under
     * a separate key. Only active, not deleted tenants answer.
     */
    async findByHost(host: string): Promise<ResolvedTenant | null> {
      const key = `host:${host}`;
      const hit = cache.get(key);
      if (hit && hit.expiresAt > Date.now()) return hit.tenant;

      const row = await db.tenantDomain.findUnique({
        where: { host },
        select: { tenant: { select: { id: true, slug: true, status: true, deletedAt: true } } },
      });
      const t = row?.tenant;
      const tenant = t && t.status === "active" && !t.deletedAt ? { id: t.id, slug: t.slug } : null;
      if (cache.size >= TENANT_CACHE_MAX) {
        for (const [k, entry] of cache) if (entry.expiresAt <= Date.now()) cache.delete(k);
        if (cache.size >= TENANT_CACHE_MAX) cache.clear();
      }
      cache.set(key, { tenant, expiresAt: Date.now() + TTL_MS });
      return tenant;
    },
    invalidateHost(host: string): void {
      cache.delete(`host:${host}`);
    },
    /** 10S.15 (ADR-015 §10): the academy's primary domain, or null; cached 60 s like hosts. */
    async primaryHostOf(tenantId: string): Promise<string | null> {
      const key = `primary:${tenantId}`;
      const hit = primaryCache.get(key);
      if (hit && hit.expiresAt > Date.now()) return hit.host;
      const row = await db.tenantDomain.findFirst({
        where: { tenantId, isPrimary: true },
        select: { host: true },
      });
      if (primaryCache.size >= TENANT_CACHE_MAX) primaryCache.clear();
      primaryCache.set(key, { host: row?.host ?? null, expiresAt: Date.now() + TTL_MS });
      return row?.host ?? null;
    },
    invalidatePrimary(tenantId: string): void {
      primaryCache.delete(`primary:${tenantId}`);
    },
    set(slug: string, tenant: ResolvedTenant): void {
      cache.set(slug, { tenant, expiresAt: Date.now() + TTL_MS });
    },
    invalidate(slug: string): void {
      cache.delete(slug);
    },
    get size(): number {
      return cache.size;
    },
  };
}

/** Lower-cased host name without port or trailing dot (same rule as parseHost). */
export function normalizeHost(host: string | undefined | null): string {
  return (host ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

/**
 * 10S.10: the academy whose student site this host is: `<slug>.<root>`, or a teacher's own domain.
 * The admin and dashboard hosts are not academy sites, so `kind` tells the caller which it was.
 */
export async function siteOfHost(
  lookup: ReturnType<typeof createTenantLookup>,
  target: { kind: "tenant"; slug: string } | { kind: "admin" } | { kind: "dashboard" } | { kind: "unknown" },
  host: string | undefined | null,
): Promise<ResolvedTenant | null> {
  if (target.kind === "tenant") return lookup.findBySlug(target.slug);
  if (target.kind !== "unknown") return null;
  const name = normalizeHost(host);
  return name ? lookup.findByHost(name) : null;
}
