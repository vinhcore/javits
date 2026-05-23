"""Fallback handlers — unknown commands and free-text routing.

Free-text messages are dispatched through ``intent.route`` (regex-first).
LLM-driven fallback is wired separately when an LLM key is configured.
"""

from __future__ import annotations

from urllib.parse import urlencode

from telegram import Update, InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id
from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger
from javits_bot.intent import AddExpense, AddIncome, ListExpenses, CreateReminder, OpenWeb, Unknown, route
from javits_bot.mcp.client import McpError
from javits_bot.mcp.tools import (
    ExpenseAddInput,
    SmartAddInput,
    expense_add,
    expense_list,
    expense_smart_add,
    expert_route,
    expert_chat,
    IncomeAddInput,
    income_add,
    SmartAddImageInput,
    expense_smart_add_image,
)

logger = get_logger(__name__)

_NEED_PAIR = (
    "Please pair this chat first — open the *Connect Telegram* button on the web app."
)


def _fmt_money(amount: str, currency: str) -> str:
    try:
        n = float(amount)
    except (TypeError, ValueError):
        return f"{amount} {currency}"
    if currency == "VND":
        return f"{round(n):,} ₫"
    return f"{n:,.2f} {currency}"


_HINTS = (
    "Not sure what you meant. Examples I understand:\n"
    "  • `50000 ăn cơm`\n"
    "  • `50k cafe sáng`\n"
    "  • `1.2m sách kindle`\n"
    "  • `recent` — show last 5 entries\n"
    "Or use `/help` for the full command list."
)

_NEED_LLM = (
    "Bạn chưa cấu hình LLM. Mở web app → *Settings* → dán API key "
    "(Anthropic / OpenAI / Gemini) để mình hiểu được câu kiểu "
    "_'trà sữa với A 50k chiều'_. Hoặc gõ trực tiếp số: `50k trà sữa`."
)


_CATEGORY_EMOJI = {
    "savings": "🐖",
    "rent": "🏠",
    "daily_food": "🍚",
    "utilities": "💡",
    "snacks": "🍡",
    "reserve": "🚑",
    "misc": "•",
    "invest_stocks": "📈",
    "invest_crypto": "🪙",
    "invest_gold": "🟡",
}

_EXPERT_LABEL = {
    "MONEY": "💰 Money Agent",
    "GOAL_HABIT": "🎯 Goal & Habit Coach",
    "PM": "📋 Project Manager",
    "CONCIERGE": "🏠 Concierge",
}


async def unknown(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    if msg:
        await msg.reply_text("Unknown command. Type /help for the list.")


def _build_receipt_markup(
    amount: float, category: str, note: str | None, expense_id: str | None = None
) -> InlineKeyboardMarkup:
    params = {
        "amount": amount,
        "category": category,
        "note": note or "",
    }
    if expense_id:
        params["expenseId"] = expense_id
    query = urlencode(params)
    url = f"{settings.web_app_url.rstrip('/')}/mini/expense-receipt?{query}"
    return InlineKeyboardMarkup([[InlineKeyboardButton("Xem", web_app=WebAppInfo(url=url))]])


def _build_remaining_status(
    category_name: str | None,
    category_remaining: float | None,
    category_limit: float | None,
    total_remaining: float | None,
    total_budget: float | None,
    currency: str = "VND",
) -> str:
    parts = []
    if category_remaining is not None and category_limit is not None and category_name:
        parts.append(
            f"Còn lại mục *{category_name}*: `{_fmt_money(category_remaining, currency)}`"
        )
    if total_remaining is not None and total_budget is not None and total_budget > 0:
        parts.append(
            f"Còn lại tổng: `{_fmt_money(total_remaining, currency)}`"
        )
    if parts:
        return "\n" + "\n".join(parts)
    return ""


async def text_fallback(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat or not msg.text:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR, parse_mode=ParseMode.MARKDOWN)
        return

    intent = route(msg.text)
    logger.info("intent.routed", kind=type(intent).__name__, chat_id=chat.id)

    if isinstance(intent, AddExpense):
        try:
            # Try to use LLM to classify category
            res = await expense_smart_add(
                user_id,
                SmartAddInput(text=msg.text, source="BOT"),
            )
            result = res.expense
            emoji = _CATEGORY_EMOJI.get(res.classified.category_code, "•")
            cat_name = result.category or res.classified.category_code
            cat_part = f" · {emoji} _{cat_name}_"
            note_part = f"\n_{result.note}_" if result.note else ""
            warning_part = f"\n\n{res.budget_warning}" if res.budget_warning else ""
            status_part = _build_remaining_status(
                cat_name,
                res.category_remaining,
                res.category_limit,
                res.total_remaining,
                res.total_budget,
                result.currency,
            )
            
            await msg.reply_text(
                f"*💰 Money Agent*\n✓ {_fmt_money(result.amount, result.currency)}{cat_part}{note_part}{status_part}{warning_part}",
                parse_mode=ParseMode.MARKDOWN,
                reply_markup=_build_receipt_markup(result.amount, cat_name, result.note, result.id),
            )
            return
        except McpError as e:
            # Any failure (UNPROCESSABLE, rate limit 429, LLM error, etc.)
            # → fall back to basic regex-based addition without LLM.
            logger.warning("intent.smart_add_fallback", code=e.code, message=str(e))
            
            # Fallback to basic regex-based addition if LLM fails or is missing
            try:
                res = await expense_add(
                    user_id,
                    ExpenseAddInput(
                        amount=intent.amount,
                        note=intent.note,
                        category=intent.category,
                        source="BOT",
                    ),
                )
                result = res.expense
                budget_warning = res.budget_warning
            except McpError as inner_e:
                logger.error("intent.add_failed", code=inner_e.code, message=str(inner_e))
                await msg.reply_text(f"Couldn't record: {inner_e.code} — {inner_e}")
                return

            cat_part = f" · _{result.category}_" if result.category else ""
            note_part = f"\n_{result.note}_" if result.note else ""
            warning_part = f"\n\n{budget_warning}" if budget_warning else ""
            status_part = _build_remaining_status(
                result.category,
                res.category_remaining,
                res.category_limit,
                res.total_remaining,
                res.total_budget,
                result.currency,
            )
            await msg.reply_text(
                f"*💰 Money Agent*\n✓ {_fmt_money(result.amount, result.currency)}{cat_part}{note_part}{status_part}{warning_part}\n\n_⚠️ Phân loại tự động (không có LLM). Kiểm tra lại danh mục nếu cần._",
                parse_mode=ParseMode.MARKDOWN,
                reply_markup=_build_receipt_markup(result.amount, result.category or "Khác", result.note, result.id),
            )
            return

    if isinstance(intent, ListExpenses):
        try:
            items = await expense_list(user_id, limit=intent.limit)
        except McpError as e:
            logger.error("intent.list_failed", code=e.code, message=str(e))
            await msg.reply_text(f"Couldn't fetch: {e.code} — {e}")
            return

        if not items:
            await msg.reply_text("Ledger is empty. Send something like `50000 cafe` to start.")
            return

        lines = [f"*Last {len(items)} entries*", ""]
        for it in items:
            cat = it.category or "—"
            note = f" · {it.note}" if it.note else ""
            lines.append(f"`{_fmt_money(it.amount, it.currency)}` · {cat}{note}")
        await msg.reply_text("\n".join(lines), parse_mode=ParseMode.MARKDOWN)
        return

    if isinstance(intent, AddIncome):
        try:
            res = await income_add(
                user_id,
                IncomeAddInput(
                    amount=intent.amount,
                    note=intent.note,
                    source="BOT",
                ),
            )
            result = res.income
            note_part = f" · _{result.note}_" if result.note else ""
            
            lines = [
                f"*💰 Money Agent*",
                f"✓ +{_fmt_money(result.amount, result.currency)}{note_part}",
                "",
                "Đã ghi nhận khoản thu nhập tháng này!"
            ]
            if res.total_income is not None:
                lines.append(f"Tổng thu nhập tháng: `{_fmt_money(res.total_income, result.currency)}`")
            if res.total_remaining is not None:
                lines.append(f"Còn lại: `{_fmt_money(res.total_remaining, result.currency)}`")
                
            await msg.reply_text("\n".join(lines), parse_mode=ParseMode.MARKDOWN)
            return
        except McpError as e:
            logger.error("intent.income_add_failed", code=e.code, message=str(e))
            await msg.reply_text(f"Couldn't record income: {e.code} — {e}")
            return

    if isinstance(intent, CreateReminder):
        from javits_bot.handlers.reminder import reminder_cmd
        await reminder_cmd(update, _ctx)
        return

    if isinstance(intent, OpenWeb):
        from javits_bot.handlers.web import web_cmd
        await web_cmd(update, _ctx)
        return

    # Unknown — multi-agent route and chat.
    assert isinstance(intent, Unknown)

    try:
        # Gọi expert_chat để nhận phản hồi từ Agent tương ứng.
        # Backend tự classify và resolve expert + inject context.
        result = await expert_chat(user_id, msg.text)
        
        label = _EXPERT_LABEL.get(result.expert_type, "🤖 Trợ lý")
        reply_text = f"*{label}*\n{result.text}"
        
        if result.tool_executed:
            reply_text = f"{reply_text}\n\n_{result.tool_executed}_"
            
        try:
            await msg.reply_text(reply_text, parse_mode=ParseMode.MARKDOWN)
        except Exception:
            # Nếu markdown lỗi (vd LLM trả về dấu * hoặc _ lẻ loi), gửi dạng plain text.
            await msg.reply_text(reply_text)
        
    except McpError as e:
        if e.code == "UNPROCESSABLE":
            if e.message and e.message.startswith("⚠️"):
                await msg.reply_text(e.message)
            else:
                await msg.reply_text(_NEED_LLM, parse_mode=ParseMode.MARKDOWN)
        else:
            logger.error("expert.chat_failed", code=e.code, message=str(e))
            if e.message and e.message.startswith("⚠️"):
                await msg.reply_text(e.message)
            else:
                await msg.reply_text(_HINTS, parse_mode=ParseMode.MARKDOWN)


async def photo_fallback(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    import base64

    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat or not msg.photo:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR, parse_mode=ParseMode.MARKDOWN)
        return

    status_msg = await msg.reply_text("🔄 Javits đang phân tích hóa đơn của bạn, vui lòng đợi giây lát...")

    try:
        photo = msg.photo[-1]
        file = await photo.get_file()
        img_bytes = await file.download_as_bytearray()
        base64_str = base64.b64encode(img_bytes).decode("utf-8")
        caption = msg.caption

        res = await expense_smart_add_image(
            user_id,
            SmartAddImageInput(
                image=base64_str,
                mime_type="image/jpeg",
                caption=caption,
                source="BOT",
            ),
        )

        result = res.expense
        emoji = _CATEGORY_EMOJI.get(res.classified.category_code, "•")
        cat_name = result.category or res.classified.category_code
        cat_part = f" · {emoji} _{cat_name}_"
        note_part = f"\n_{result.note}_" if result.note else ""
        warning_part = f"\n\n{res.budget_warning}" if res.budget_warning else ""
        status_part = _build_remaining_status(
            cat_name,
            res.category_remaining,
            res.category_limit,
            res.total_remaining,
            res.total_budget,
            result.currency,
        )

        await status_msg.delete()

        await msg.reply_text(
            f"*📸 Phân tích hóa đơn thành công!*\n\n*💰 Money Agent*\n✓ {_fmt_money(result.amount, result.currency)}{cat_part}{note_part}{status_part}{warning_part}",
            parse_mode=ParseMode.MARKDOWN,
            reply_markup=_build_receipt_markup(result.amount, cat_name, result.note, result.id),
        )

    except Exception as e:
        logger.error("photo_fallback.failed", error=str(e))
        await status_msg.edit_text(
            f"❌ Phân tích hóa đơn thất bại: {str(e)}\n\n"
            "Hãy chắc chắn bạn đã thiết lập API Key của LLM Vision (Gemini / GPT-4o-mini) trong mục Settings của Web App."
        )
