-- DropIndex
DROP INDEX "goal_daily_checklists_goalId_idx";

-- DropIndex
DROP INDEX "goal_daily_checklists_userId_idx";

-- AlterTable
ALTER TABLE "goal_daily_checklists" ADD COLUMN     "lastNaggedAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "goal_daily_checklists_userId_date_idx" ON "goal_daily_checklists"("userId", "date");
