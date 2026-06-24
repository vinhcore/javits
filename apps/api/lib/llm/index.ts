import { env } from '../env';
import { Errors } from '../http/error';
import { getLlmCredentials } from '../domain/settings';
import { AnthropicProvider } from './anthropic';
import { GeminiProvider } from './gemini';
import { OpenAIProvider } from './openai';
import { GroqProvider } from './groq';
import type { LLMProvider, LLMProviderName } from './types';

let _instance: LLMProvider | null = null;

function build(provider: LLMProviderName, apiKey: string, model: string): LLMProvider {
  switch (provider) {
    case 'anthropic':
      return new AnthropicProvider(apiKey, model);
    case 'gemini':
      return new GeminiProvider(apiKey, model);
    case 'openai':
      return new OpenAIProvider(apiKey, model);
    case 'groq':
      return new GroqProvider(apiKey, model);
  }
}

/**
 * Lazy singleton built from server env (`LLM_PROVIDER` + `*_API_KEY`).
 * Used for system tasks not tied to any user (e.g. health probes, future
 * cron jobs). Most NLP work for end users should go through
 * `getLLMForUser()` so each user pays for their own keys.
 */
export function getLLM(): LLMProvider {
  if (_instance) return _instance;

  const keyMap = {
    anthropic: env.ANTHROPIC_API_KEY,
    gemini: env.GEMINI_API_KEY,
    openai: env.OPENAI_API_KEY,
  } as const;
  const apiKey = keyMap[env.LLM_PROVIDER];
  if (!apiKey) {
    throw new Error(`LLM_PROVIDER=${env.LLM_PROVIDER} but matching API key is missing`);
  }
  _instance = build(env.LLM_PROVIDER, apiKey, env.LLM_MODEL_COACH);
  return _instance;
}

/**
 * Build a per-user provider from the credentials stored in `UserLlmConfig`.
 * Throws `unprocessable` if the user has not configured a key — the caller
 * (a route or MCP tool) should surface a friendly "go to /settings" message.
 *
 * Not cached: keys may rotate; the cost of constructing an SDK client per
 * call is negligible compared to the LLM round-trip itself.
 */
export async function getLLMForUser(userId: string): Promise<LLMProvider> {
  const creds = await getLlmCredentials(userId);
  if (!creds) {
    throw Errors.unprocessable(
      'No LLM provider configured. Set one at /settings before using AI features.',
    );
  }
  const providerDefaults: Record<string, string> = {
    anthropic: 'claude-3-5-sonnet-20240620',
    gemini: 'gemini-2.0-flash',
    openai: 'gpt-4o-mini',
    groq: 'llama-3.3-70b-versatile',
  };

  const modelName =
    creds.model ?? providerDefaults[creds.provider.toLowerCase()] ?? env.LLM_MODEL_COACH;

  console.log(
    `[LLM] Building provider for user ${userId}: ${creds.provider} with model ${modelName}`,
  );
  return build(creds.provider, creds.apiKey, modelName);
}

/** Reset cho test. */
export function _resetLLMInstance(): void {
  _instance = null;
}

export type {
  LLMProvider,
  LLMMessage,
  LLMRole,
  GenerateInput,
  GenerateOutput,
  GenerateUsage,
  StreamChunk,
} from './types';
