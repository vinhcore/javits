"""Google Gemini provider implementation."""

from __future__ import annotations

import google.generativeai as genai

from javits_bot.llm.base import GenerateOutput, GenerateUsage, LLMMessage


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, default_model: str) -> None:
        genai.configure(api_key=api_key)  # type: ignore[attr-defined]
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
        history = [
            {
                "role": "model" if m.role == "assistant" else "user",
                "parts": [m.content],
            }
            for m in messages
            if m.role != "system"
        ]

        gm = genai.GenerativeModel(  # type: ignore[attr-defined]
            model_name=model or self._default_model,
            system_instruction=system,
        )

        gen_config: dict[str, object] = {}
        if temperature is not None:
            gen_config["temperature"] = temperature
        if max_tokens is not None:
            gen_config["max_output_tokens"] = max_tokens
        if json_mode:
            gen_config["response_mime_type"] = "application/json"

        resp = await gm.generate_content_async(
            contents=history,
            generation_config=gen_config or None,  # type: ignore[arg-type]
        )

        usage = getattr(resp, "usage_metadata", None)
        return GenerateOutput(
            text=resp.text,
            usage=GenerateUsage(
                input_tokens=getattr(usage, "prompt_token_count", None),
                output_tokens=getattr(usage, "candidates_token_count", None),
            ),
        )
