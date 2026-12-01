import { Inject, Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { auth } from "@itqan/auth";
import { getRootDomain, runWithContext, siteOfHost, systemPrisma } from "@itqan/database";
import { parseHost } from "@itqan/shared";
import { toFetchHeaders } from "../auth/headers.util.js";
import { TenantResolver } from "./tenant-resolver.js";

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly rootDomain = getRootDomain();

  constructor(@Inject(TenantResolver) private readonly resolver: TenantResolver) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    // The tenant comes only from the Host header that Nginx forwards, never from the body or query.
    const target = parseHost(req.headers.host, this.rootDomain);
    // req.ip is the real visitor: X-Forwarded-For is only trusted from our proxy (app.setup.ts).
    const origin = { ip: req.ip, userAgent: req.headers["user-agent"] };

    if (target.kind === "admin") return runWithContext({ kind: "admin", ...origin }, next);

    if (target.kind === "dashboard") {
      const tenant = await this.dashboardTenant(req);
      return tenant
        ? runWithContext(
            { kind: "tenant", tenantId: tenant.id, tenantSlug: tenant.slug, site: "dashboard", ...origin },
            next,
          )
        : runWithContext({ kind: "dashboard", ...origin }, next);
    }

    // `<slug>.<root>`, or a teacher's own domain (10S.10).
    const tenant = await siteOfHost(this.resolver.lookupInstance, target, req.headers.host);
    if (!tenant) {
      res.status(404).json({ error: { code: "TENANT_NOT_FOUND", message: "Unknown site." } });
      return;
    }
    runWithContext(
      { kind: "tenant", tenantId: tenant.id, tenantSlug: tenant.slug, ...origin },
      next,
    );
  }

  /**
   * 10S.8 (FR-T07, ADR-015): on the central dashboard the tenant is the one the server stamped on
   * the staff session at sign-in. Nothing the client sends can choose it. A student session (it has
   * a device) never counts, and a deleted tenant gives no tenant.
   * The session read here is handed to SessionGuard on the request (10S.17), so it is read once.
   */
  private async dashboardTenant(req: Request) {
    const result = await auth.api.getSession({ headers: toFetchHeaders(req.headers) }).catch(() => null);
    req.preloadedSession = (result ?? null) as Request["preloadedSession"];
    const session = result?.session as { tenantId?: string | null; deviceId?: string | null } | undefined;
    if (!session?.tenantId || session.deviceId) return null;
    return systemPrisma.tenant.findFirst({
      where: { id: session.tenantId, status: "active", deletedAt: null },
      select: { id: true, slug: true },
    });
  }
}
