import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function run() {
  const goals = await db.goal.findMany({
    orderBy: { createdAt: 'desc' },
    take: 1
  });
  console.log('Latest Goal:', goals[0]);
}
run();
