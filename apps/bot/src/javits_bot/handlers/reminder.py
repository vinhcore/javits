from __future__ import annotations

from telegram import Update, InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id
from javits_bot.core.config import settings

_NEED_PAIR = "Please pair this chat first — open the *Connect Telegram* button on the web app."

async def reminder_cmd(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR, parse_mode="Markdown")
        return

    url = f"{settings.web_app_url.rstrip('/')}/mini/reminder-form"
    markup = InlineKeyboardMarkup([
        [InlineKeyboardButton("➕ Thêm Nhắc nhở", web_app=WebAppInfo(url=url))]
    ])

    await msg.reply_text(
        "🏠 *Concierge*\n\nBạn muốn tạo nhắc nhở mới? Nhấn nút bên dưới để mở form điền thông tin sự kiện:",
        parse_mode="Markdown",
        reply_markup=markup,
    )
