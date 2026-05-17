import { PrismaClient } from '@prisma/client';
import { createDecipheriv } from 'node:crypto';

const prisma = new PrismaClient();

function decryptSecret(payload: string, masterKeyHex: string): string {
  const parts = payload.split('.');
  const [ivB64, tagB64, encB64] = parts;
  if (!ivB64 || !tagB64 || !encB64) {
    throw new Error('Invalid encrypted payload format');
  }
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const enc = Buffer.from(encB64, 'base64url');
  const masterKey = Buffer.from(masterKeyHex, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', masterKey, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString('utf8');
}

async function main() {
  const userId = '05a99960-669d-415f-8ca2-bc10561e162f';
  const config = await prisma.userLlmConfig.findUnique({ where: { userId } });
  if (!config) {
    console.log('❌ Lỗi: Bạn chưa cấu hình Gemini trong Settings.');
    return;
  }

  const masterKey = process.env.LLM_CONFIG_ENC_KEY!;
  const apiKey = decryptSecret(config.apiKeyEnc, masterKey);
  
  console.log(`🔍 Đang kiểm tra các model khả dụng cho Key (...${config.apiKeyHint})...`);
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
  
  try {
    const res = await fetch(url);
    const data = (await res.json()) as any;

    if (res.status !== 200) {
      console.log('❌ Google API báo lỗi:', JSON.stringify(data, null, 2));
      return;
    }

    console.log('\n✅ Danh sách các model bạn CÓ QUYỀN sử dụng:');
    const models = data.models || [];
    if (models.length === 0) {
      console.log('  (Không tìm thấy model nào. Key này có thể bị giới hạn hoặc chưa kích hoạt API)');
    }
    
    models.forEach((m: any) => {
      if (m.supportedGenerationMethods.includes('generateContent')) {
        console.log(`  - ${m.name.replace('models/', '')} (${m.displayName})`);
      }
    });

    console.log('\n💡 Lưu ý: Hãy copy chính xác tên model (ví dụ: gemini-2.5-flash) vào phần Settings.');
  } catch (err: any) {
    console.log('❌ Lỗi kết nối:', err.message);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
