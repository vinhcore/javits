"""OpenAI provider implementation."""

from __future__ import annotations

from openai import AsyncOpenAI

from javits_bot.llm.base import GenerateOutput, GenerateUsage, LLMMessage


class OpenAIProvider:
    name = "openai"

    def __init__(self, api_key: str, default_model: str) -> None:
        self._client = AsyncOpenAI(api_key=api_key)
        self._default_model = default_model

    async def generate(
        self,
        messages: list[LLMMessage],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
    ) -> GenerateOutput:
        kwargs: dict[str, object] = {
            "model": model or self._default_model,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
        }
        if temperature is not None:
            kwargs["temperature"] = temperature
        if max_tokens is not None:
            kwargs["max_tokens"] = max_tokens
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        resp = await self._client.chat.completions.create(**kwargs)  # type: ignore[call-overload]
        choice = resp.choices[0]
        return GenerateOutput(
            text=choice.message.content or "",
            usage=GenerateUsage(
                input_tokens=resp.usage.prompt_tokens if resp.usage else None,
                output_tokens=resp.usage.completion_tokens if resp.usage else None,
            ),
        )
