-- CreateTable
CREATE TABLE "skill_notes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "goalId" UUID,
    "title" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '🧠',
    "tags" TEXT[],
    "level" TEXT NOT NULL DEFAULT 'Intermediate',
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skill_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sub_skills" (
    "id" UUID NOT NULL,
    "skillNoteId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sub_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_tasks" (
    "id" UUID NOT NULL,
    "subSkillId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skill_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "skill_notes_userId_idx" ON "skill_notes"("userId");

-- CreateIndex
CREATE INDEX "skill_notes_goalId_idx" ON "skill_notes"("goalId");

-- CreateIndex
CREATE INDEX "sub_skills_skillNoteId_idx" ON "sub_skills"("skillNoteId");

-- CreateIndex
CREATE INDEX "skill_tasks_subSkillId_idx" ON "skill_tasks"("subSkillId");

-- AddForeignKey
ALTER TABLE "skill_notes" ADD CONSTRAINT "skill_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_notes" ADD CONSTRAINT "skill_notes_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sub_skills" ADD CONSTRAINT "sub_skills_skillNoteId_fkey" FOREIGN KEY ("skillNoteId") REFERENCES "skill_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_tasks" ADD CONSTRAINT "skill_tasks_subSkillId_fkey" FOREIGN KEY ("subSkillId") REFERENCES "sub_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;
