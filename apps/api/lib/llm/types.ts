/**
 * Provider-agnostic LLM types.
 * Mọi domain code chỉ import từ đây + dùng `getLLM()`.
 */

export type LLMRole = 'system' | 'user' | 'assistant';

export interface LLMImage {
  base64: string;
  mimeType: string;
}

export interface LLMMessage {
  role: LLMRole;
  content: string;
  images?: LLMImage[];
}

export interface GenerateInput {
  /** Override default model. Optional. */
  model?: string;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Force JSON output if provider supports. */
  jsonMode?: boolean;
}

export interface GenerateUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface GenerateOutput {
  text: string;
  usage?: GenerateUsage;
  /** Provider-specific raw response — debug only, không để leak ra client. */
  raw?: unknown;
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

export type LLMProviderName = 'anthropic' | 'gemini' | 'openai' | 'groq';

export interface LLMProvider {
  readonly name: LLMProviderName;
  generate(input: GenerateInput): Promise<GenerateOutput>;
  generateStream?(input: GenerateInput): AsyncIterable<StreamChunk>;
  embed?(texts: string[]): Promise<number[][]>;
}
