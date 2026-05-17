"""Handlers for Goal & Habit Expert."""

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update, WebAppInfo
from telegram.ext import ContextTypes

from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger

logger = get_logger("javits_bot.handlers.habit")

async def checklist(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Send a link to the Daily Checklist Mini App."""
    if not update.effective_chat:
        return

    # In a real scenario, we'd check if the user is paired.
    # For now, we assume they are or will be prompted by the WebApp auth.
    
    webapp_url = f"{settings.web_app_url}/mini/goal-checklist"
    
    keyboard = [
        [
            InlineKeyboardButton(
                "✅ Mở Checklist Hàng Ngày", 
                web_app=WebAppInfo(url=webapp_url)
            )
        ]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)

    await update.message.reply_text(
        "Chào buổi tối! 🌙\n\n"
        "Đã đến lúc nhìn lại các mục tiêu học tập của bạn hôm nay. "
        "Hãy dành 1 phút để check-in và duy trì streak nhé!",
        reply_markup=reply_markup,
    )
