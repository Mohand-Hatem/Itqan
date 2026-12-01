// 10S.10 (FR-T01, FR-T09, ADR-015): a teacher's own domains. Super admin only, audited. One primary
// per tenant, kept under a tenant row lock; it is used for student invitation links.
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { getRootDomain, type Prisma, PrismaClient } from "@itqan/database";
import {
  type AdminDomain,
  type AdminDomainCreateDto,
  type AdminDomainListResponse,
  DomainReason,
} from "@itqan/shared";
import { AuditService } from "../audit/audit.service.js";
import { TenantResolver } from "../tenancy/tenant-resolver.js";

const toDomain = (d: { id: string; host: string; isPrimary: boolean; createdAt: Date }): AdminDomain => ({
  id: d.id,
  host: d.host,
  isPrimary: d.isPrimary,
  createdAt: d.createdAt.toISOString(),
});

@Injectable()
export class AdminDomainsService {
  constructor(
    @Inject(PrismaClient) private readonly db: PrismaClient,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(TenantResolver) private readonly resolver: TenantResolver,
  ) {}

  async list(tenantId: string): Promise<AdminDomainListResponse> {
    await this.requireTenant(this.db, tenantId);
    const rows = await this.db.tenantDomain.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
    });
    return { items: rows.map(toDomain) };
  }

  async add(actorUserId: string, tenantId: string, dto: AdminDomainCreateDto): Promise<AdminDomain> {
    const root = getRootDomain().toLowerCase();
    if (dto.host === root || dto.host.endsWith(`.${root}`)) {
      throw new BadRequestException({
        statusCode: 400,
        reason: DomainReason.DOMAIN_NOT_ALLOWED,
        message: "Use the teacher's own domain, not one under the platform's address.",
      });
    }

    const created = await this.db.$transaction(async (tx) => {
      await this.lockTenant(tx, tenantId);
      const taken = await tx.tenantDomain.findUnique({ where: { host: dto.host }, select: { id: true } });
      if (taken) throw this.taken();

      // The first domain is primary; asking for primary moves the flag here.
      const count = await tx.tenantDomain.count({ where: { tenantId } });
      const isPrimary = count === 0 || dto.isPrimary === true;
      if (isPrimary) await tx.tenantDomain.updateMany({ where: { tenantId }, data: { isPrimary: false } });

      const row = await tx.tenantDomain.create({ data: { tenantId, host: dto.host, isPrimary } });
      await this.audit.record(
        {
          action: "tenant.domain_add",
          targetType: "tenant",
          targetId: tenantId,
          tenantId,
          actorUserId,
          meta: { domainId: row.id, host: row.host, isPrimary },
        },
        tx,
      );
      return row;
    }).catch((e: unknown) => {
      // Two parallel adds of one host: the unique index decides.
      if ((e as { code?: string })?.code === "P2002") throw this.taken();
      throw e;
    });

    this.resolver.invalidateHost(created.host); // a cached "unknown host" must not linger
    this.resolver.invalidatePrimary(tenantId);
    return toDomain(created);
  }

  async setPrimary(actorUserId: string, tenantId: string, domainId: string): Promise<AdminDomain> {
    const row = await this.db.$transaction(async (tx) => {
      await this.lockTenant(tx, tenantId);
      const domain = await this.findDomain(tx, tenantId, domainId);
      await tx.tenantDomain.updateMany({ where: { tenantId }, data: { isPrimary: false } });
      const updated = await tx.tenantDomain.update({ where: { id: domain.id }, data: { isPrimary: true } });
      await this.audit.record(
        {
          action: "tenant.domain_primary",
          targetType: "tenant",
          targetId: tenantId,
          tenantId,
          actorUserId,
          meta: { domainId, host: domain.host },
        },
        tx,
      );
      return updated;
    });
    this.resolver.invalidatePrimary(tenantId);
    return toDomain(row);
  }

  async remove(actorUserId: string, tenantId: string, domainId: string): Promise<{ id: string; removed: true }> {
    const host = await this.db.$transaction(async (tx) => {
      await this.lockTenant(tx, tenantId);
      const domain = await this.findDomain(tx, tenantId, domainId);
      await tx.tenantDomain.delete({ where: { id: domain.id } });
      // The oldest remaining domain becomes primary, so links keep a domain to use.
      if (domain.isPrimary) {
        const next = await tx.tenantDomain.findFirst({ where: { tenantId }, orderBy: { createdAt: "asc" } });
        if (next) await tx.tenantDomain.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
      await this.audit.record(
        {
          action: "tenant.domain_remove",
          targetType: "tenant",
          targetId: tenantId,
          tenantId,
          actorUserId,
          meta: { domainId, host: domain.host, wasPrimary: domain.isPrimary },
        },
        tx,
      );
      return domain.host;
    });
    this.resolver.invalidateHost(host); // the site stops answering at once on this API instance
    this.resolver.invalidatePrimary(tenantId);
    return { id: domainId, removed: true };
  }

  private taken() {
    return new ConflictException({
      statusCode: 409,
      reason: DomainReason.DOMAIN_TAKEN,
      message: "This domain is already used by an academy.",
    });
  }

  private async lockTenant(tx: Prisma.TransactionClient, tenantId: string) {
    await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
    await this.requireTenant(tx, tenantId);
  }

  private async requireTenant(db: Pick<PrismaClient, "tenant">, tenantId: string) {
    const tenant = await db.tenant.findFirst({ where: { id: tenantId, deletedAt: null }, select: { id: true } });
    if (!tenant) {
      throw new NotFoundException({ statusCode: 404, reason: "TENANT_NOT_FOUND", message: "Tenant not found." });
    }
  }

  private async findDomain(tx: Prisma.TransactionClient, tenantId: string, domainId: string) {
    const domain = await tx.tenantDomain.findFirst({ where: { id: domainId, tenantId } });
    if (!domain) {
      throw new NotFoundException({
        statusCode: 404,
        reason: DomainReason.DOMAIN_NOT_FOUND,
        message: "Domain not found for this academy.",
      });
    }
    return domain;
  }
}
