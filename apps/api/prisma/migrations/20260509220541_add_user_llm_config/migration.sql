-- CreateEnum
CREATE TYPE "LlmProvider" AS ENUM ('ANTHROPIC', 'GEMINI', 'OPENAI');

-- CreateTable
CREATE TABLE "user_llm_configs" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "provider" "LlmProvider" NOT NULL,
    "apiKeyEnc" TEXT NOT NULL,
    "apiKeyHint" TEXT NOT NULL,
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_llm_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_llm_configs_userId_key" ON "user_llm_configs"("userId");

-- AddForeignKey
ALTER TABLE "user_llm_configs" ADD CONSTRAINT "user_llm_configs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
