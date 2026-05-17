import { PrismaClient } from '@prisma/client';
import { getLLMForUser } from './lib/llm';
import { chatWithExpert } from './lib/domain/chat';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    include: { llmConfig: true },
  });

  for (const user of users) {
    if (!user.llmConfig) continue;
    console.log(`User: ${user.email} (Provider: ${user.llmConfig.provider})`);

    console.log('Đang gọi LLM...');
    try {
      const result = await chatWithExpert(user.id, 'Chào bạn, tôi vừa mua 1 ly cafe hết 45k.');
      console.log('\n==================== KẾT QUẢ TỪ AI ====================');
      console.log('🤖 Phản hồi của Bot:\n' + result.text);
      console.log(
        '\n🔧 Tool đã thực thi:\n' + (result.toolExecuted || 'Không có tool nào được gọi'),
      );
      console.log('========================================================\n');
    } catch (e: any) {
      console.error('Lỗi:', e?.message || e);
    }
  }
}
main().finally(() => prisma.$disconnect());
