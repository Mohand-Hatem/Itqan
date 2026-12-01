// The link carries a one-time token, so it is https everywhere except local dev (*.localhost).
// The host is already a known tenant host: TenantMiddleware 404s any other.
export function tokenLink(host: string, path: string, rawToken: string): string {
  const name = host.replace(/:\d+$/, "");
  const scheme = name === "localhost" || name.endsWith(".localhost") ? "http" : "https";
  return `${scheme}://${host}${path}?token=${rawToken}`;
}

export const joinLink = (host: string, rawToken: string) => tokenLink(host, "/join", rawToken);

/**
 * 10S.9 (FR-T08): staff join on the central dashboard, students on their academy's site: its primary
 * domain when it has one (10S.10), else `<slug>.<root>`. Keeps the root domain and port of the
 * request host and swaps its first label.
 */
export function joinHostFor(
  requestHost: string,
  slug: string,
  role: string,
  primaryDomain?: string | null,
): string {
  const staff = role === "teacher" || role === "assistant";
  if (!staff && primaryDomain) return primaryDomain;
  return requestHost.replace(/^[^.]+\./, `${staff ? "dashboard" : slug}.`);
}

/** The academy's primary domain, if it has one (10S.10). */
export async function primaryDomainOf(
  db: { tenantDomain: { findFirst: (args: object) => Promise<{ host: string } | null> } },
  tenantId: string,
): Promise<string | null> {
  const row = await db.tenantDomain.findFirst({
    where: { tenantId, isPrimary: true },
    select: { host: true },
  });
  return row?.host ?? null;
}
