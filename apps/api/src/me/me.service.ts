import { Inject, Injectable, Optional, UnauthorizedException } from "@nestjs/common";
import { getRequestContext, type Membership, PrismaClient } from "@itqan/database";
import { computePermissions, type MeResponse, type MyDevicesResponse } from "@itqan/shared";
import { StorageService } from "../storage/storage.service.js";

@Injectable()
export class MeService {
  constructor(
    @Inject(PrismaClient) private readonly db: PrismaClient,
    @Optional() @Inject(StorageService) private readonly storage?: StorageService,
  ) {}

  /** 10S.8: public URL of the tenant's logo for the dashboard sidebar; null without a ready logo. */
  private async logoUrlOf(tenantId: string, settings: Record<string, unknown>): Promise<string | null> {
    const branding = settings["branding"] as { logoAssetId?: unknown } | undefined;
    const assetId = typeof branding?.logoAssetId === "string" ? branding.logoAssetId : null;
    if (!assetId || !this.storage) return null;
    const asset = await this.db.mediaAsset.findFirst({
      where: { id: assetId, tenantId, status: "ready", purpose: "public" },
      select: { storageKey: true },
    });
    return asset ? this.storage.publicUrl(asset.storageKey) : null;
  }

  async getMe(userId: string, currentMembership?: Membership | null): Promise<MeResponse> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        emailVerified: true,
        isSuperAdmin: true,
        mustChangePassword: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException("User not found");
    }

    const dbMemberships = await this.db.membership.findMany({
      where: { userId: user.id },
      include: {
        tenant: {
          select: {
            id: true,
            slug: true,
            name: true,
            settings: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const reqContext = getRequestContext();
    let tenantPayload: MeResponse["tenant"] = null;
    let membershipPayload: MeResponse["membership"] = null;

    if (reqContext?.kind === "tenant") {
      const tenantRecord = await this.db.tenant.findUnique({
        where: { id: reqContext.tenantId },
        select: {
          id: true,
          slug: true,
          name: true,
          settings: true,
        },
      });

      if (tenantRecord) {
        const settings = (tenantRecord.settings as Record<string, unknown>) ?? {};
        tenantPayload = {
          id: tenantRecord.id,
          slug: tenantRecord.slug,
          name: tenantRecord.name,
          logoUrl: await this.logoUrlOf(tenantRecord.id, settings),
          settings,
        };
      }

      const activeMem =
        currentMembership ?? dbMemberships.find((m) => m.tenantId === reqContext.tenantId);

      if (activeMem) {
        membershipPayload = {
          id: activeMem.id,
          role: activeMem.role,
          status: activeMem.status,
          phone: activeMem.phone ?? null,
          createdAt:
            activeMem.createdAt instanceof Date
              ? activeMem.createdAt.toISOString()
              : new Date(activeMem.createdAt).toISOString(),
        };
      }
    }

    const membershipsList: MeResponse["memberships"] = dbMemberships
      .filter((m) => m.tenant.status === "active")
      .map((m) => ({
        id: m.id,
        tenantId: m.tenantId,
        tenantSlug: m.tenant.slug,
        tenantName: m.tenant.name,
        role: m.role,
        status: m.status,
      }));

    const permissions = computePermissions(user.isSuperAdmin, membershipPayload?.role ?? null);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image ?? null,
        emailVerified: user.emailVerified,
        isSuperAdmin: user.isSuperAdmin,
        mustChangePassword: user.mustChangePassword,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      },
      tenant: tenantPayload,
      membership: membershipPayload,
      memberships: membershipsList,
      permissions,
    };
  }

  /** The user's active and pending devices, newest first. Revoked ones are history for staff only. */
  async listDevices(userId: string, currentDeviceId: string | null): Promise<MyDevicesResponse> {
    // devices is a global table keyed by user; the user id comes from the session, never the client.
    const rows = await this.db.device.findMany({
      where: { userId, status: { in: ["active", "pending"] } },
      select: {
        id: true,
        name: true,
        userAgent: true,
        status: true,
        lastSeenAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return {
      items: rows.map((d) => ({
        ...d,
        status: d.status as "active" | "pending",
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
        current: d.id === currentDeviceId,
      })),
    };
  }
}
