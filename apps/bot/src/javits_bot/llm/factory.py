"""Lazy provider factory — chọn implementation theo ``LLM_PROVIDER`` env."""

from __future__ import annotations

from javits_bot.core.config import settings
from javits_bot.llm.base import LLMProvider

_instance: LLMProvider | None = None


def get_llm() -> LLMProvider:
    global _instance
    if _instance is not None:
        return _instance

    p = settings.llm_provider
    if p == "anthropic":
        if not settings.anthropic_api_key:
            raise RuntimeError("LLM_PROVIDER=anthropic but ANTHROPIC_API_KEY is missing")
        from javits_bot.llm.anthropic import AnthropicProvider

        _instance = AnthropicProvider(settings.anthropic_api_key, settings.llm_model_coach)
    elif p == "gemini":
        if not settings.gemini_api_key:
            raise RuntimeError("LLM_PROVIDER=gemini but GEMINI_API_KEY is missing")
        from javits_bot.llm.gemini import GeminiProvider

        _instance = GeminiProvider(settings.gemini_api_key, settings.llm_model_coach)
    elif p == "openai":
        if not settings.openai_api_key:
            raise RuntimeError("LLM_PROVIDER=openai but OPENAI_API_KEY is missing")
        from javits_bot.llm.openai import OpenAIProvider

        _instance = OpenAIProvider(settings.openai_api_key, settings.llm_model_coach)
    else:
        raise RuntimeError(f"Unknown provider: {p}")

    return _instance


def _reset_for_test() -> None:
    """Reset singleton (test only)."""
    global _instance
    _instance = None
