-- 10S.6 (M5, ADR-017): drop the guardian consent data. Destructive; counted first (10S.6):
-- Docker itqan 0 rows and 0 flags; itqan_test 13 pending test rows and 26 test flags. Owner approved.

-- DropForeignKey
ALTER TABLE "guardian_consents" DROP CONSTRAINT "guardian_consents_recorded_by_user_id_fkey";

-- DropForeignKey
ALTER TABLE "guardian_consents" DROP CONSTRAINT "guardian_consents_recorded_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "guardian_consents" DROP CONSTRAINT "guardian_consents_user_id_fkey";

-- AlterTable
ALTER TABLE "memberships" DROP COLUMN "guardian_consent_at";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "is_minor";

-- DropTable
DROP TABLE "guardian_consents";

-- DropEnum
DROP TYPE "ConsentMethod";

-- DropEnum
DROP TYPE "ConsentStatus";

-- DropEnum
DROP TYPE "GuardianRelationship";

