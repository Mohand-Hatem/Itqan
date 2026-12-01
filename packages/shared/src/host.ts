import { TenantSlugSchema } from "./schemas/tenant.js";

export type HostTarget =
  | { kind: "tenant"; slug: string }
  | { kind: "admin" }
  | { kind: "dashboard" }
  | { kind: "unknown" };

const ADMIN_SUBDOMAIN = "admin";
// 10S.8 (ADR-015): the central staff dashboard for every academy.
const DASHBOARD_SUBDOMAIN = "dashboard";

// "<slug>.<root>" → tenant, "admin.<root>" → super admin site, "dashboard.<root>" → staff
// dashboard, anything else → unknown.
export function parseHost(host: string | undefined, rootDomain: string): HostTarget {
  if (!host) return { kind: "unknown" };
  const name = host.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const suffix = `.${rootDomain.toLowerCase()}`;
  if (!name.endsWith(suffix)) return { kind: "unknown" };

  const sub = name.slice(0, -suffix.length);
  if (sub === ADMIN_SUBDOMAIN) return { kind: "admin" };
  if (sub === DASHBOARD_SUBDOMAIN) return { kind: "dashboard" };
  if (sub.includes(".") || !TenantSlugSchema.safeParse(sub).success) return { kind: "unknown" };
  return { kind: "tenant", slug: sub };
}
