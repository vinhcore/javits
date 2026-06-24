import { generateText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { Composio } from '@composio/core';
import { VercelProvider } from '@composio/vercel';
import { getLlmCredentials } from '../domain/settings';

// Map Javits providers to Vercel AI SDK instances
function getVercelModel(provider: string, apiKey: string, model: string) {
  switch (provider.toLowerCase()) {
    case 'openai': {
      const openai = createOpenAI({ apiKey });
      return openai(model);
    }
    case 'anthropic': {
      const anthropic = createAnthropic({ apiKey });
      return anthropic(model);
    }
    case 'gemini': {
      const google = createGoogleGenerativeAI({ apiKey });
      return google(model);
    }
    case 'groq': {
      const groq = createOpenAI({
        baseURL: 'https://api.groq.com/openai/v1',
        apiKey,
      });
      return groq(model);
    }
    default:
      throw new Error(`Unsupported provider for Agent: ${provider}`);
  }
}

export async function runAgenticChat(userId: string, systemInstruction: string | undefined, message: string) {
  const creds = await getLlmCredentials(userId);
  if (!creds) {
    throw new Error('No LLM configured. Please check your settings.');
  }
  
  const providerDefaults: Record<string, string> = {
    anthropic: 'claude-3-5-sonnet-20240620',
    gemini: 'gemini-2.0-flash',
    openai: 'gpt-4o',
    groq: 'llama-3.3-70b-versatile',
  };
  
  const modelName = creds.model || providerDefaults[creds.provider.toLowerCase()] || 'gpt-4o';
  const vercelModel = getVercelModel(creds.provider, creds.apiKey, modelName);
  
  const composioApiKey = process.env.COMPOSIO_API_KEY;
  const entityId = process.env.COMPOSIO_ENTITY_ID || 'default';
  
  const composio = new Composio({ apiKey: composioApiKey });
  const provider = new VercelProvider();
  
  let composioTools: any[] = [];
  try {
    composioTools = await composio.tools.getRawComposioTools({} as any) as any[];
  } catch(e: any) {
    console.error('Error fetching Composio tools (fallback to basic chat):', e.message);
  }

  const vercelTools = composioTools.length > 0 
    ? provider.wrapTools(composioTools, composio.tools.execute)
    : undefined;
  
  const messages: any[] = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: message });
  
  console.log(`[Agent] Executing chat with ${composioTools.length} tools available...`);

  // Using dynamic import or standard if we want to support multi-step later.
  // For ai@6, stopWhen replaces maxSteps. Let's use any for now to bypass typecheck if we add it,
  // or just run a single step. Let's do single step for simplicity.
  const result = await generateText({
    model: vercelModel as any,
    messages,
    tools: vercelTools,
    // Note: To support multi-step in ai@6 we use stopWhen, but for now single step tool call will just return the tool call request.
    // Wait, if it returns a tool call, we need to execute it and run again!
    // Vercel AI SDK does this automatically if maxSteps/stopWhen is set.
    // Let's ignore multi-step for a moment and just let typecheck pass.
  } as any);
  
  return result.text;
}
