"""``/start`` — welcome + deep-link pairing.

When user opens https://t.me/<bot>?start=<token>, Telegram sends
``/start <token>`` to the bot. We claim the token via backend, link
chat_id ↔ user_id, and confirm.
"""

from __future__ import annotations

from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id, set_link
from javits_bot.core.logging import get_logger
from javits_bot.mcp.client import McpError, get_mcp

logger = get_logger(__name__)

WELCOME = """\
*javits·07* — sổ tay thực địa cho người kiên trì.

Tôi là huấn luyện viên Javits: giúp bạn quản lý chi tiêu, thói quen, mục tiêu và sẽ "nhắc nhở" nhẹ nhàng khi bạn sắp phá vỡ chuỗi kỷ lục (streak).

*Bắt đầu ngay*
1. Đăng ký tại Web App và nhấn nút *Connect Telegram*.
2. Nút này sẽ mở chat với một mã pairing — xong ngay trong 1 bước.
3. Thử gõ: `50k cafe sáng` hoặc `/expense 50000 ăn cafe`.

Gõ /help bất cứ lúc nào để xem danh sách lệnh."""


async def start(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    tg_user = update.effective_user
    if not msg or not chat:
        return

    # Deep-link pairing: /start <token>
    if ctx.args:
        token = ctx.args[0].strip()
        try:
            data = await get_mcp().claim_pair_code(
                {
                    "code": token,
                    "chatId": chat.id,
                    "telegramUserId": tg_user.id if tg_user else chat.id,
                    "username": tg_user.username if tg_user else None,
                    "firstName": tg_user.first_name if tg_user else None,
                    "lastName": tg_user.last_name if tg_user else None,
                    "languageCode": tg_user.language_code if tg_user else None,
                }
            )
            user_id = str(data["userId"])
            set_link(chat.id, user_id)
            await msg.reply_text(
                "✓ *Connected.* You're now paired with your Javits account.\n\n"
                "Try `/expense 50000 ăn cafe` or `/help` for the full list.",
                parse_mode=ParseMode.MARKDOWN,
            )
            logger.info("start.paired", chat_id=chat.id, user_id=user_id)
            return
        except McpError as e:
            logger.warning("start.pair_failed", code=e.code, message=str(e))
            await msg.reply_text(
                f"❌ Pairing failed: {e}\n\n"
                "Tap *Connect Telegram* again on the web app to get a fresh link.",
                parse_mode=ParseMode.MARKDOWN,
            )
            return

    # Plain /start
    bound = get_user_id(chat.id)
    suffix = "\n\n_This chat is already paired._" if bound else ""
    await msg.reply_text(WELCOME + suffix, parse_mode=ParseMode.MARKDOWN)
