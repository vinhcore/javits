-- AlterTable
ALTER TABLE "goal_daily_tasks" ADD COLUMN     "isCorrect" BOOLEAN,
ADD COLUMN     "quizData" JSONB,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'TEXT',
ADD COLUMN     "userAnswer" TEXT,
ADD COLUMN     "userReason" TEXT;
