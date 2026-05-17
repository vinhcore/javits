import { z } from 'zod';

/**
 * Server-side environment validation.
 * Throws at module load if required vars missing → fail fast at boot.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),

  // Database
  DATABASE_URL: z.string().url(),

  // JWT (web client)
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900), // 15min
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(2_592_000), // 30d

  // Internal HMAC (bot ↔ api)
  INTERNAL_API_KEY: z.string().min(32, 'INTERNAL_API_KEY must be at least 32 chars'),
  INTERNAL_API_KEY_ID: z.string().min(1).default('key_default'),

  // Master key for encrypting user-supplied LLM API keys at rest (BYOK).
  // Must be 64 hex chars (32 bytes → AES-256-GCM). Generate: openssl rand -hex 32
  LLM_CONFIG_ENC_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'LLM_CONFIG_ENC_KEY must be 64 hex chars (32 bytes)'),

  // Telegram
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_BOT_USERNAME: z.string().min(1).default('javits07_bot'),

  // Web base URL (for OAuth redirects back to web)
  WEB_BASE_URL: z.string().url().default('http://localhost:5173'),

  // Google OAuth (optional — if not set, /auth/google returns 503)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z
    .string()
    .url()
    .default('http://localhost:3001/api/v1/auth/google/callback'),

  // LLM provider abstraction
  LLM_PROVIDER: z.enum(['anthropic', 'gemini', 'openai']).default('anthropic'),
  ANTHROPIC_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  LLM_MODEL_COACH: z.string().default('gemini-2.5-flash'),
  LLM_MODEL_ROUTER: z.string().default('gemini-2.5-flash'),
});

const isBuildTime = process.env.SKIP_ENV_VALIDATION === '1' || process.env.NODE_ENV === 'test';

const parsed = isBuildTime
  ? envSchema.partial().safeParse(process.env)
  : envSchema.safeParse(process.env);

if (!parsed.success && !isBuildTime) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables — check .env');
}

// In build time or test, we provide a proxy or defaults for missing values
// to prevent runtime crashes during static analysis, but real access should fail.
export const env = (
  isBuildTime
    ? new Proxy(parsed.data || {}, {
        get: (target, prop: string) => {
          if (prop in target) return target[prop as keyof typeof target];
          // Provide dummy values for common required types during build/test
          const schema = envSchema.shape[prop as keyof typeof envSchema.shape];
          if (prop === 'LLM_CONFIG_ENC_KEY')
            return '0000000000000000000000000000000000000000000000000000000000000000';
          if (schema instanceof z.ZodString) return 'dummy_value';
          if (schema instanceof z.ZodNumber) return 0;
          return undefined;
        },
      })
    : parsed.data
) as z.infer<typeof envSchema>;
export type Env = z.infer<typeof envSchema>;
