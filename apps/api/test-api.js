import { SignJWT } from 'jose';
import fs from 'fs';

async function main() {
  const secret = new TextEncoder().encode(
    'WmWpN1f0VUL8bC9MujROue/lL+KU1vinvfeb+MBEvzWLuwfzDK/KNvr+eJzP9vHx',
  );
  // Need a userId. Let's find one.
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  const user = await prisma.user.findFirst();
  await prisma.$disconnect();

  if (!user) {
    console.log('No user found');
    return;
  }

  const token = await new SignJWT({ sub: user.id })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1h')
    .sign(secret);

  const res = await fetch('http://localhost:3001/api/v1/settings/llm', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      provider: 'gemini',
      apiKey: 'AIzaSyMyGeminiAPIKey123456789012345',
      model: 'Gemini 2.5 Flash',
    }),
  });
  const data = await res.text();
  console.log('Status:', res.status);
  console.log('Body:', data);
}
main();
