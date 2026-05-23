-- AlterTable
ALTER TABLE "goals" ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "startDate" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "goal_daily_checklists" (
    "id" UUID NOT NULL,
    "goalId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goal_daily_checklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goal_daily_tasks" (
    "id" UUID NOT NULL,
    "checklistId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 5,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goal_daily_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "goal_daily_checklists_userId_idx" ON "goal_daily_checklists"("userId");

-- CreateIndex
CREATE INDEX "goal_daily_checklists_goalId_idx" ON "goal_daily_checklists"("goalId");

-- CreateIndex
CREATE UNIQUE INDEX "goal_daily_checklists_goalId_date_key" ON "goal_daily_checklists"("goalId", "date");

-- CreateIndex
CREATE INDEX "goal_daily_tasks_checklistId_idx" ON "goal_daily_tasks"("checklistId");

-- AddForeignKey
ALTER TABLE "goal_daily_checklists" ADD CONSTRAINT "goal_daily_checklists_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goal_daily_checklists" ADD CONSTRAINT "goal_daily_checklists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goal_daily_tasks" ADD CONSTRAINT "goal_daily_tasks_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "goal_daily_checklists"("id") ON DELETE CASCADE ON UPDATE CASCADE;
