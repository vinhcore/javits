import OpenAI from 'openai';
import type { GenerateInput, GenerateOutput, LLMProvider } from './types';

export class OpenAIProvider implements LLMProvider {
  readonly name = 'openai' as const;
  private client: OpenAI;

  constructor(
    apiKey: string,
    private defaultModel: string,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const messages = input.messages.map((m) => {
      if (m.images && m.images.length > 0) {
        const content = [
          { type: 'text', text: m.content },
          ...m.images.map((img) => ({
            type: 'image_url',
            image_url: {
              url: `data:${img.mimeType};base64,${img.base64}`,
            },
          })),
        ];
        return {
          role: m.role,
          content,
        };
      }
      return {
        role: m.role,
        content: m.content,
      };
    });

    const response = await this.client.chat.completions.create({
      model: input.model ?? this.defaultModel,
      messages: messages as any,
      ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
      ...(input.maxTokens !== undefined ? { max_tokens: input.maxTokens } : {}),
      ...(input.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    });

    const choice = response.choices[0];
    return {
      text: choice?.message?.content ?? '',
      usage: {
        inputTokens: response.usage?.prompt_tokens,
        outputTokens: response.usage?.completion_tokens,
      },
      raw: response,
    };
  }
}
