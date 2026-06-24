import { Composio } from '@composio/core';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '../../.env') });
dotenv.config({ path: path.join(process.cwd(), '.env') });

async function run() {
  try {
    const composioApiKey = process.env.COMPOSIO_API_KEY;
    const composio = new Composio({ apiKey: composioApiKey });
    
    // Attempt to fetch tools
    const tools = await composio.tools.getRawComposioTools({} as any);
    console.log('Got raw tools:', tools.length);
    if (tools.length > 0) {
      console.log('First tool slug:', tools[0]!.slug);
    }
  } catch (e) {
    console.error(e);
  }
}
run();
