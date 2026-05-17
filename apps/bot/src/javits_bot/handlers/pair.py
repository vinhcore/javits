"""Pairing — bind a Telegram chat to a Javits user.

Production flow (chưa wire — backend endpoint chưa scaffold ở Step 2):
  1. Web profile page issue one-time pair code (6 digits, 10 min TTL).
  2. User send ``/pair <code>`` here.
  3. Bot calls ``POST /api/mcp/tools/auth.telegram_pair`` (HMAC, no user yet)
     with ``{ code, chat_id }`` — backend resolves code → user_id, creates
     ``TelegramLink`` record, returns user_id.
  4. Bot stores chat_id ↔ user_id locally.

MVP shortcut: nếu ``DEV_MODE=true`` thì ``/pair dev:<uuid>`` bind trực tiếp
mà không qua backend — dùng để test E2E trong dev.
"""

from __future__ import annotations

from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id, remove_link, set_link
from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger

logger = get_logger(__name__)


async def pair(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return

    if not ctx.args:
        await msg.reply_text("Usage: `/pair <code>`", parse_mode=ParseMode.MARKDOWN)
        return

    code = ctx.args[0].strip()

    # Dev shortcut
    if settings.dev_mode and code.startswith("dev:"):
        user_id = code[len("dev:") :].strip()
        if not user_id:
            await msg.reply_text("Dev pair: missing user id after `dev:`", parse_mode=ParseMode.MARKDOWN)
            return
        set_link(chat.id, user_id)
        await msg.reply_text(
            f"✓ Paired (dev). user_id=`{user_id}`",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    # TODO Production: call backend
    #   data = await get_mcp().call_tool(
    #       "auth.telegram_pair",
    #       user_id="anonymous",
    #       payload={"code": code, "chat_id": chat.id},
    #   )
    #   set_link(chat.id, data["user_id"])
    await msg.reply_text(
        "Pairing endpoint not yet available.\n"
        "• In production: backend tool `auth.telegram_pair` will be wired in the next release.\n"
        "• In dev: set `DEV_MODE=true` and use `/pair dev:<uuid>`.",
        parse_mode=ParseMode.MARKDOWN,
    )


async def whoami(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return
    user_id = get_user_id(chat.id)
    if user_id:
        await msg.reply_text(
            f"Paired with user_id=`{user_id}`",
            parse_mode=ParseMode.MARKDOWN,
        )
    else:
        await msg.reply_text("Not paired. Use `/pair <code>` first.", parse_mode=ParseMode.MARKDOWN)


async def unpair(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return
    remove_link(chat.id)
    await msg.reply_text("✓ Unpaired.")
