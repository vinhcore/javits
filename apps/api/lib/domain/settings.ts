import { z } from 'zod';
import { LlmProvider } from '@prisma/client';
import { db } from '../db';
import { decryptSecret, encryptSecret, hintFromSecret } from '../auth/crypto';

/**
 * User LLM settings (BYOK — bring your own key).
 *
 * The plain API key is encrypted at rest via `encryptSecret`. Reads NEVER
 * return the plain key — only a 4-char hint suitable for UI display.
 * `getLlmCredentials()` is the one place that decrypts, used by the LLM
 * factory to build a per-user provider instance.
 */

export const llmProviderSchema = z.enum(['anthropic', 'gemini', 'openai', 'groq']);
export type LlmProviderInput = z.infer<typeof llmProviderSchema>;

export const upsertLlmConfigSchema = z.object({
  provider: llmProviderSchema,
  apiKey: z.string().trim().min(8, 'API key looks too short').max(512, 'API key too long'),
  model: z.string().trim().min(1).max(120).optional(),
});
export type UpsertLlmConfigInput = z.infer<typeof upsertLlmConfigSchema>;

export interface LlmConfigView {
  provider: LlmProviderInput;
  model: string | null;
  apiKeyHint: string;
  updatedAt: Date;
}

export interface LlmCredentials {
  provider: LlmProviderInput;
  apiKey: string;
  model: string | null;
}

const PROVIDER_TO_DB: Record<LlmProviderInput, LlmProvider> = {
  anthropic: 'ANTHROPIC',
  gemini: 'GEMINI',
  openai: 'OPENAI',
  groq: 'GROQ',
};
const DB_TO_PROVIDER: Record<LlmProvider, LlmProviderInput> = {
  ANTHROPIC: 'anthropic',
  GEMINI: 'gemini',
  OPENAI: 'openai',
  GROQ: 'groq',
};

export async function getLlmConfig(userId: string): Promise<LlmConfigView | null> {
  const row = await db.userLlmConfig.findUnique({ where: { userId } });
  if (!row) return null;
  return {
    provider: DB_TO_PROVIDER[row.provider],
    model: row.model,
    apiKeyHint: row.apiKeyHint,
    updatedAt: row.updatedAt,
  };
}

export async function upsertLlmConfig(
  userId: string,
  input: UpsertLlmConfigInput,
): Promise<LlmConfigView> {
  const apiKeyEnc = encryptSecret(input.apiKey);
  const apiKeyHint = hintFromSecret(input.apiKey);
  const providerDb = PROVIDER_TO_DB[input.provider];

  const row = await db.userLlmConfig.upsert({
    where: { userId },
    create: {
      userId,
      provider: providerDb,
      apiKeyEnc,
      apiKeyHint,
      model: input.model ?? null,
    },
    update: {
      provider: providerDb,
      apiKeyEnc,
      apiKeyHint,
      model: input.model ?? null,
    },
  });

  return {
    provider: DB_TO_PROVIDER[row.provider],
    model: row.model,
    apiKeyHint: row.apiKeyHint,
    updatedAt: row.updatedAt,
  };
}

export async function deleteLlmConfig(userId: string): Promise<void> {
  await db.userLlmConfig.deleteMany({ where: { userId } });
}

/**
 * Decrypt + return plain credentials. Caller must NOT log or echo `apiKey`.
 * Returns `null` if the user hasn't configured a provider yet.
 */
export async function getLlmCredentials(userId: string): Promise<LlmCredentials | null> {
  const row = await db.userLlmConfig.findUnique({ where: { userId } });
  if (!row) return null;
  return {
    provider: DB_TO_PROVIDER[row.provider],
    apiKey: decryptSecret(row.apiKeyEnc),
    model: row.model,
  };
}
