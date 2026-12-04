-- 9.3: staff are told once when a manual-release quiz closes with grades waiting. Additive.
-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "close_notified_at" TIMESTAMPTZ;