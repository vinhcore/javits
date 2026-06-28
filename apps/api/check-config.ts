import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function run() {
  const configs = await db.userLlmConfig.findMany();
  console.log('Configs:', configs);
}
run();
