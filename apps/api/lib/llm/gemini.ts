import { GoogleGenerativeAI } from '@google/generative-ai';
import type { GenerateInput, GenerateOutput, LLMProvider } from './types';

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini' as const;
  private client: GoogleGenerativeAI;

  constructor(
    apiKey: string,
    private defaultModel: string,
  ) {
    this.client = new GoogleGenerativeAI(apiKey);
  }

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const system = input.messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');

    const model = this.client.getGenerativeModel({
      model: input.model ?? this.defaultModel,
      ...(system ? { systemInstruction: system } : {}),
    });

    const contents = input.messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        const parts: any[] = [{ text: m.content }];
        if (m.images && m.images.length > 0) {
          for (const img of m.images) {
            parts.push({
              inlineData: {
                data: img.base64,
                mimeType: img.mimeType,
              },
            });
          }
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts,
        };
      });

    const result = await model.generateContent({
      contents,
      generationConfig: {
        ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
        ...(input.maxTokens !== undefined ? { maxOutputTokens: input.maxTokens } : {}),
        ...(input.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    });

    return {
      text: result.response.text(),
      usage: {
        inputTokens: result.response.usageMetadata?.promptTokenCount,
        outputTokens: result.response.usageMetadata?.candidatesTokenCount,
      },
      raw: result,
    };
  }
}
