import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const user = await prisma.user.findFirst({ include: { llmConfig: true } });
  console.log('Model:', user?.llmConfig?.model);
}
main().finally(() => prisma.$disconnect());
