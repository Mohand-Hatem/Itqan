-- 10S.3 (M8, ADR-016): one email, one academy. A user holds at most one membership.
-- Fails if any user already has memberships in two tenants; step 10S.2 counted 0 on every database.

-- DropIndex
DROP INDEX "memberships_user_id_idx";

-- CreateIndex
CREATE UNIQUE INDEX "memberships_user_id_key" ON "memberships"("user_id");
