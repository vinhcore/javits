-- CreateEnum
CREATE TYPE "ExpertType" AS ENUM ('MONEY', 'GOAL_HABIT', 'PM', 'CONCIERGE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ExpertDocSource" AS ENUM ('TEXT', 'PDF', 'URL');

-- CreateEnum
CREATE TYPE "BudgetPeriod" AS ENUM ('WEEK', 'MONTH');

-- CreateTable
CREATE TABLE "experts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "ExpertType" NOT NULL,
    "name" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "isBuiltin" BOOLEAN NOT NULL DEFAULT false,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "experts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expert_docs" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "expertId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "sourceType" "ExpertDocSource" NOT NULL DEFAULT 'TEXT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expert_docs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "period" "BudgetPeriod" NOT NULL DEFAULT 'MONTH',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "experts_userId_type_idx" ON "experts"("userId", "type");

-- CreateIndex
CREATE INDEX "experts_userId_isEnabled_idx" ON "experts"("userId", "isEnabled");

-- CreateIndex
CREATE INDEX "expert_docs_expertId_idx" ON "expert_docs"("expertId");

-- CreateIndex
CREATE INDEX "expert_docs_userId_idx" ON "expert_docs"("userId");

-- CreateIndex
CREATE INDEX "budgets_userId_idx" ON "budgets"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_userId_categoryId_period_key" ON "budgets"("userId", "categoryId", "period");

-- AddForeignKey
ALTER TABLE "experts" ADD CONSTRAINT "experts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expert_docs" ADD CONSTRAINT "expert_docs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expert_docs" ADD CONSTRAINT "expert_docs_expertId_fkey" FOREIGN KEY ("expertId") REFERENCES "experts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
