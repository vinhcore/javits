import OpenAI from 'openai';
import type { GenerateInput, GenerateOutput, LLMProvider } from './types';

export class GroqProvider implements LLMProvider {
  readonly name = 'groq' as const;
  private client: OpenAI;

  constructor(
    apiKey: string,
    private defaultModel: string,
  ) {
    this.client = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openapi/v1',
    });
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const response = await this.client.chat.completions.create({
      model: input.model ?? this.defaultModel,
      messages: input.messages,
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
