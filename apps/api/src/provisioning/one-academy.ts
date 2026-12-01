// 10S.3 (FR-A04, ADR-016): one email, one academy. Called inside the transaction that creates a
// membership for an account that already exists. The unique index on memberships.user_id (M8) is
// the hard lock; this check gives the client a clear reason instead of a database error.
import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@itqan/database";
import { ProvisioningReason } from "@itqan/shared";

export async function assertNoOtherAcademy(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
): Promise<void> {
  // Lock the user row so two joins for the same person run one after the other.
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  // Raw SQL on purpose: the tenant-scoped client would hide other tenants' memberships.
  const [row] = await tx.$queryRaw<{ n: number }[]>`
    SELECT COUNT(*)::int AS n FROM memberships
    WHERE user_id = ${userId}::uuid AND tenant_id <> ${tenantId}::uuid`;
  if (row && row.n > 0) {
    throw new ConflictException({
      statusCode: 409,
      reason: ProvisioningReason.EMAIL_NOT_AVAILABLE,
      // Never names the other academy.
      message: "This email cannot be used here. Please use another email address.",
    });
  }
}

/**
 * 10S.17: when an existing account gets its first staff role, its open staff sessions (no device,
 * not yet stamped) are stamped with that academy, so the dashboard works without a new sign-in
 * (10S.8 stamps only at sign-in). Admin sessions are never stamped: admins have no academy.
 */
export async function stampStaffSessions(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
): Promise<void> {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } });
  if (!user || user.isSuperAdmin) return;
  await tx.session.updateMany({ where: { userId, deviceId: null, tenantId: null }, data: { tenantId } });
}
