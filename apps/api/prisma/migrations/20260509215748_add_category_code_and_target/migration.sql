-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "code" TEXT,
ADD COLUMN     "targetPercent" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "categories_userId_code_key" ON "categories"("userId", "code");
