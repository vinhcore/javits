import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const user = await prisma.user.findFirst();
  console.log('User:', user?.id);
  if (!user) return;
  // Try upserting anthropic
  try {
    const res1 = await prisma.userLlmConfig.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        provider: 'ANTHROPIC',
        apiKeyEnc: 'enc1',
        apiKeyHint: '1234',
        model: null,
      },
      update: { provider: 'ANTHROPIC', apiKeyEnc: 'enc1', apiKeyHint: '1234', model: null },
    });
    console.log('Anthropic success', res1.provider);
  } catch (e) {
    console.error('Anthropic error', e);
  }

  // Try upserting gemini
  try {
    const res2 = await prisma.userLlmConfig.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        provider: 'GEMINI',
        apiKeyEnc: 'enc2',
        apiKeyHint: '5678',
        model: 'Gemini 2.5 Flash',
      },
      update: {
        provider: 'GEMINI',
        apiKeyEnc: 'enc2',
        apiKeyHint: '5678',
        model: 'Gemini 2.5 Flash',
      },
    });
    console.log('Gemini success', res2.provider);
  } catch (e) {
    console.error('Gemini error', e);
  }
}
main().finally(() => prisma.$disconnect());
