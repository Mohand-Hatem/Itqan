-- 10S.7 (M6, FR-T02): tenant audience label. Existing tenants become `school` (owner, option A);
-- the API requires the value on create.

-- CreateEnum
CREATE TYPE "TenantAudience" AS ENUM ('school', 'college');

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "audience" "TenantAudience" NOT NULL DEFAULT 'school';

