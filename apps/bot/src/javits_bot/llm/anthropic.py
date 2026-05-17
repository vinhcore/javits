"""Anthropic provider implementation."""

from __future__ import annotations

import anthropic

from javits_bot.llm.base import GenerateOutput, GenerateUsage, LLMMessage


class AnthropicProvider:
    name = "anthropic"

    def __init__(self, api_key: str, default_model: str) -> None:
        self._client = anthropic.AsyncAnthropic(api_key=api_key)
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
        system = next((m.content for m in messages if m.role == "system"), None)
        chat = [
            {"role": m.role, "content": m.content}
            for m in messages
            if m.role != "system"
        ]

        kwargs: dict[str, object] = {
            "model": model or self._default_model,
            "max_tokens": max_tokens or 1024,
            "messages": chat,
        }
        if system:
            kwargs["system"] = system
        if temperature is not None:
            kwargs["temperature"] = temperature

        resp = await self._client.messages.create(**kwargs)  # type: ignore[call-overload]

        text = "".join(b.text for b in resp.content if b.type == "text")
        return GenerateOutput(
            text=text,
            usage=GenerateUsage(
                input_tokens=resp.usage.input_tokens if resp.usage else None,
                output_tokens=resp.usage.output_tokens if resp.usage else None,
            ),
        )
