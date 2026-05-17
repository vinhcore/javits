import { PrismaClient } from '@prisma/client';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createDecipheriv } from 'node:crypto';

const prisma = new PrismaClient();

function decryptSecret(payload: string, masterKeyHex: string): string {
  const parts = payload.split('.');
  const [ivB64, tagB64, encB64] = parts;
  if (!ivB64 || !tagB64 || !encB64) throw new Error('Malformed encrypted payload');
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
    console.log('User has no config');
    return;
  }

  const masterKey = process.env.LLM_CONFIG_ENC_KEY!;
  const apiKey = decryptSecret(config.apiKeyEnc, masterKey);
  
  console.log(`Checking Gemini models for key ending in ...${config.apiKeyHint}`);
  
  const genAI = new GoogleGenerativeAI(apiKey);
  const modelsToTry = [
    'gemini-2.5-flash',
    'gemini-1.5-pro',
    'gemini-pro',
    'gemini-1.0-pro'
  ];

  for (const modelName of modelsToTry) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent('ping');
      console.log(`✅ ${modelName}: SUCCESS`);
    } catch (e: any) {
      console.log(`❌ ${modelName}: ${e.message}`);
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
