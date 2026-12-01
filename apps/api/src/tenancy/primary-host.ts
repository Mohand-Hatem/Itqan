// 10S.15 (ADR-015 §10): once an academy has a primary domain, students use it, not <slug>.<root>.
// Routes that set a device cookie before sign-in call this, so one browser keeps one device cookie.
import { ForbiddenException } from "@nestjs/common";
import { getRequestContext, getRootDomain } from "@itqan/database";
import { AccessReasonCode, parseHost } from "@itqan/shared";
import type { TenantResolver } from "./tenant-resolver.js";

export async function assertOnPrimaryHost(resolver: TenantResolver, host: string | undefined): Promise<void> {
  const context = getRequestContext();
  if (context?.kind !== "tenant" || parseHost(host, getRootDomain()).kind !== "tenant") return;
  const primaryHost = await resolver.primaryHostOf(context.tenantId);
  if (primaryHost) {
    throw new ForbiddenException({
      statusCode: 403,
      reason: AccessReasonCode.USE_PRIMARY_DOMAIN,
      message: "This academy uses its own domain. Continue there.",
      primaryHost,
    });
  }
}
