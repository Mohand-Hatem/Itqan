// 10S.14 (ADR-015 §9): Better Auth's emailed links (email verification, password reset) point to
// the person's own site instead of the one fixed BETTER_AUTH_URL. Better Auth still builds the link
// and owns the token; only the origin changes, so the path and the token stay exactly as made.
import { getRootDomain, systemPrisma } from "@itqan/database";

/**
 * The host of the person's own site: the Admin Dashboard for admins, the staff dashboard for
 * teachers and assistants, the academy's site for students (its primary domain, else
 * `<slug>.<root>`). Null for an account with no academy yet: its link keeps the default address.
 */
export async function siteHostFor(userId: string): Promise<string | null> {
  const user = await systemPrisma.user.findUnique({
    where: { id: userId },
    select: {
      isSuperAdmin: true,
      // One email, one academy (ADR-016): at most one membership.
      memberships: {
        take: 1,
        select: {
          role: true,
          tenant: {
            select: { slug: true, domains: { where: { isPrimary: true }, select: { host: true } } },
          },
        },
      },
    },
  });
  if (!user) return null;
  const root = getRootDomain();
  if (user.isSuperAdmin) return `admin.${root}`;
  const membership = user.memberships[0];
  if (!membership) return null;
  if (membership.role === "teacher" || membership.role === "assistant") return `dashboard.${root}`;
  return membership.tenant.domains[0]?.host ?? `${membership.tenant.slug}.${root}`;
}

/**
 * The same link on the person's own site. In production it is https with no port; in development
 * it keeps the scheme and port of the current address, so it works on *.localhost and test hosts.
 */
export async function linkOnOwnSite(userId: string, url: string): Promise<string> {
  const host = await siteHostFor(userId);
  if (!host) return url;
  const link = new URL(url);
  link.hostname = host;
  if (process.env["NODE_ENV"] === "production") {
    link.protocol = "https:";
    link.port = "";
  }
  return link.toString();
}
