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
  if (!config) return;

  const masterKey = process.env.LLM_CONFIG_ENC_KEY!;
  const apiKey = decryptSecret(config.apiKeyEnc, masterKey);
  
  console.log('Testing with raw fetch...');
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: 'hi' }] }]
    })
  });

  const data = await res.json();
  console.log('Response Status:', res.status);
  console.log('Response Body:', JSON.stringify(data, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
