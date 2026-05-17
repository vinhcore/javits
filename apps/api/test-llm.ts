import { PrismaClient } from '@prisma/client';
import { chatWithExpert } from './lib/domain/chat';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log('Không tìm thấy user.');
    return;
  }

  console.log('Đang bắt đầu giao tiếp thử nghiệm với Agentic Money (Gemini)...');
  try {
    const result = await chatWithExpert(user.id, 'Chào bạn, tôi vừa mua 1 ly cafe hết 45k.');
    console.log('\n==================== KẾT QUẢ TỪ AI ====================');
    console.log('🤖 Phản hồi của Bot:\n' + result.text);
    console.log('\n🔧 Tool đã thực thi:\n' + (result.toolExecuted || 'Không có tool nào được gọi'));
    console.log('========================================================\n');
  } catch (e) {
    console.error('Lỗi:', e);
  }
}

main().finally(() => prisma.$disconnect());
