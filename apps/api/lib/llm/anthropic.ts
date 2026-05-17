import Anthropic from '@anthropic-ai/sdk';
import type { GenerateInput, GenerateOutput, LLMProvider } from './types';

export class AnthropicProvider implements LLMProvider {
  readonly name = 'anthropic' as const;
  private client: Anthropic;

  constructor(
    apiKey: string,
    private defaultModel: string,
  ) {
    this.client = new Anthropic({ apiKey });
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    // Anthropic Messages API: system tách riêng, user/assistant trong messages.
    const system = input.messages.find((m) => m.role === 'system')?.content;
    const messages = input.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const response = await this.client.messages.create({
      model: input.model ?? this.defaultModel,
      max_tokens: input.maxTokens ?? 1024,
      ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
      ...(system ? { system } : {}),
      messages,
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    return {
      text,
      usage: {
        inputTokens: response.usage?.input_tokens,
        outputTokens: response.usage?.output_tokens,
      },
      raw: response,
    };
  }
}
