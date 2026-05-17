"""Pydantic-settings — env validation for the bot.

Reads from (in order, later overrides):
  1. monorepo root ``.env`` (relative to bot package)
  2. ``apps/bot/.env``
  3. process environment

Fail-fast on boot: missing required vars throw at module import.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Repo root: apps/bot/src/javits_bot/core/config.py → parents[5]
_REPO_ROOT = Path(__file__).resolve().parents[5]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(_REPO_ROOT / ".env", Path(".env")),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Telegram ---
    telegram_bot_token: str = Field(..., description="From @BotFather")

    # --- Backend API ---
    api_base_url: str = Field("http://api:3001", description="Base URL for apps/api")
    bot_internal_api_key: str = Field(
        ..., min_length=32, description="Shared HMAC secret with backend"
    )
    bot_internal_api_key_id: str = Field("key_default")

    # --- LLM provider abstraction ---
    llm_provider: Literal["anthropic", "gemini", "openai"] = "anthropic"
    anthropic_api_key: str | None = None
    gemini_api_key: str | None = None
    openai_api_key: str | None = None
    llm_model_coach: str = "claude-sonnet-4-6"
    llm_model_router: str = "claude-haiku-4-5"

    # --- Bot runtime ---
    bot_log_level: str = Field("INFO", description="DEBUG / INFO / WARNING / ERROR")
    bot_health_port: int = 8080

    # --- Webhook (optional). If bot_webhook_url is empty → fall back to long polling. ---
    bot_webhook_url: str | None = Field(
        None,
        description="Public HTTPS URL Telegram POSTs updates to (e.g. https://abc.ngrok-free.app)",
    )
    bot_webhook_port: int = 8443
    bot_webhook_path: str = "/telegram/webhook"
    bot_webhook_secret: str | None = Field(
        None,
        description="Optional secret_token for X-Telegram-Bot-Api-Secret-Token header validation",
    )

    # --- Dev helpers ---
    dev_mode: bool = Field(
        False,
        description="If true, enables `/pair dev:<uuid>` shortcut to bypass code exchange.",
    )
    web_app_url: str = Field(
        "https://javits07.com",
        description="Public HTTPS URL for the frontend web app",
    )


settings = Settings()
