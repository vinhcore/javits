import { db } from './lib/db';
import { chatWithExpert } from './lib/domain/chat';

async function testChat(email: string) {
  console.log(`\n==================================================`);
  console.log(`Testing chat for user: ${email}`);
  console.log(`==================================================`);
  
  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    console.log(`User not found: ${email}`);
    return;
  }

  try {
    const result = await chatWithExpert(user.id, "án hôm nay?", "WEB", []);
    console.log("Chat Success! Result:", result);
  } catch (error: any) {
    console.error("Chat Failed! Error details:");
    console.error("Name:", error.name);
    console.error("Code:", error.code);
    console.error("Status:", error.statusCode);
    console.error("Message:", error.message);
    console.error("Stack:", error.stack);
  }
}

async function main() {
  await testChat('vinhwho131@gmail.com');
  await testChat('vinh@test.com');
}

main()
  .catch((e) => {
    console.error("Main execution failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
