"""Handler for /web command to open the Web App dashboard."""

from __future__ import annotations

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update, WebAppInfo
from telegram.ext import ContextTypes

from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger

logger = get_logger(__name__)

async def web_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Send a button to open the Web App."""
    if not update.effective_chat:
        return

    # Use the root URL for the dashboard
    webapp_url = settings.web_app_url.rstrip("/")

    # If the environment lacks the webapp url, we provide a fallback message
    if not webapp_url:
        await context.bot.send_message(
            chat_id=update.effective_chat.id,
            text="⚠️ Không tìm thấy URL WebApp trong cấu hình hệ thống.",
        )
        return

    keyboard = [
        [
            InlineKeyboardButton(
                "🌐 Mở Dashboard",
                web_app=WebAppInfo(url=webapp_url),
            )
        ]
    ]

    reply_markup = InlineKeyboardMarkup(keyboard)

    await context.bot.send_message(
        chat_id=update.effective_chat.id,
        text="👇 Nhấn nút bên dưới để mở toàn bộ Dashboard quản lý trên Web App.",
        reply_markup=reply_markup,
    )
    logger.info("bot.web_cmd", user_id=update.effective_chat.id)
