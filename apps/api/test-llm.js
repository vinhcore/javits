import 'dotenv/config';
import { getLLMForUser } from './lib/llm/index.js';

async function run() {
  try {
    const userId = '19b99a81-0f3f-4677-88b6-87167b7b27be';
    const llm = await getLLMForUser(userId);
    const result = await llm.generate({
      messages: [{ role: 'user', content: 'Say hello in valid JSON format: {"hello": "world"}'}],
      temperature: 0.7,
    });
    console.log("LLM Output:", result.text);
  } catch (e) {
    console.error("LLM Error:", e);
  }
}
run();
