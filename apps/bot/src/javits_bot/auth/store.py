"""Map ``chat_id`` (Telegram) → ``user_id`` (Javits).

MVP basic system: in-memory dict + JSON file ở ``$HOME/.javits-bot/links.json``
(same volume per container instance). Single-bot deployment — đủ cho launch.

Production roadmap:
  • Move source-of-truth sang backend table ``TelegramLink`` (chat_id, userId,
    paired_at).
  • Bot resolve qua MCP tool ``auth.telegram_lookup`` (cached locally with TTL).
  • Pair flow: web profile issue 6-digit code (10min TTL) → user gửi
    ``/pair <code>`` → backend consume code, tạo TelegramLink.

Hard rule: KHÔNG store password / tokens ở đây. Chỉ chat_id ↔ user_id binding.
"""

from __future__ import annotations

import json
import threading
from pathlib import Path

from javits_bot.core.logging import get_logger

logger = get_logger(__name__)

_PATH = Path.home() / ".javits-bot" / "links.json"
_lock = threading.Lock()
_cache: dict[int, str] = {}
_loaded = False


def _ensure_loaded() -> None:
    global _loaded
    if _loaded:
        return
    with _lock:
        if _loaded:
            return
        if _PATH.exists():
            try:
                raw = json.loads(_PATH.read_text(encoding="utf-8"))
                _cache.update({int(k): str(v) for k, v in raw.items()})
            except (OSError, ValueError) as e:
                logger.warning("link_store.load_failed", error=str(e))
        _loaded = True


def _persist() -> None:
    _PATH.parent.mkdir(parents=True, exist_ok=True)
    _PATH.write_text(
        json.dumps({str(k): v for k, v in _cache.items()}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def get_user_id(chat_id: int) -> str | None:
    _ensure_loaded()
    return _cache.get(chat_id)


def set_link(chat_id: int, user_id: str) -> None:
    _ensure_loaded()
    with _lock:
        _cache[chat_id] = user_id
        _persist()
    logger.info("link_store.bound", chat_id=chat_id, user_id=user_id)


def remove_link(chat_id: int) -> None:
    _ensure_loaded()
    with _lock:
        if chat_id in _cache:
            del _cache[chat_id]
            _persist()
    logger.info("link_store.unbound", chat_id=chat_id)
