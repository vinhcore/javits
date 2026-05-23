import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    include: {
      llmConfig: true,
      experts: true,
    }
  });

  console.log('Users found:', users.length);
  for (const u of users) {
    console.log(`- User: ${u.email} (${u.id})`);
    console.log(`  LLM Config:`, u.llmConfig ? { provider: u.llmConfig.provider, model: u.llmConfig.model } : 'None');
    console.log(`  Experts count: ${u.experts.length}`);
    for (const exp of u.experts) {
      console.log(`    * [${exp.type}] ${exp.name} (enabled: ${exp.isEnabled})`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
