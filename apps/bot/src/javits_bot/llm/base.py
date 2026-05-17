"""LLM provider abstraction — mirror of ``apps/api/lib/llm/types.ts``.

Mọi code domain (coach, intent router) chỉ import từ đây + dùng
:func:`javits_bot.llm.factory.get_llm`. KHÔNG import SDK provider trực tiếp
ngoài ``llm/{anthropic,gemini,openai}.py``.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Protocol, runtime_checkable

LLMRole = Literal["system", "user", "assistant"]


@dataclass(slots=True)
class LLMMessage:
    role: LLMRole
    content: str


@dataclass(slots=True)
class GenerateUsage:
    input_tokens: int | None = None
    output_tokens: int | None = None


@dataclass(slots=True)
class GenerateOutput:
    text: str
    usage: GenerateUsage | None = None


@runtime_checkable
class LLMProvider(Protocol):
    """Provider-agnostic interface."""

    name: str

    async def generate(
        self,
        messages: list[LLMMessage],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
    ) -> GenerateOutput: ...
