import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const experts = await prisma.expert.findMany();
  console.log(JSON.stringify(experts, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
