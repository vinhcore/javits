"""``/expense`` and ``/recent`` — ledger commands."""

from __future__ import annotations

import re
from urllib.parse import urlencode

from telegram import Update, InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id
from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger
from javits_bot.mcp.client import McpError
from javits_bot.mcp.tools import ExpenseAddInput, expense_add, expense_list, expense_undo

logger = get_logger(__name__)

_NEED_PAIR = "Please /pair this chat first."

# Match: 50000 / 50.000 / 50,000 / 50k / 1.2m / 50K
_AMOUNT_RE = re.compile(r"^([\d.,]+)\s*([kKmM]?)$")


def _parse_amount(token: str) -> float | None:
    m = _AMOUNT_RE.match(token.strip())
    if not m:
        return None
    raw = m.group(1)
    suffix = m.group(2).lower()
    # Có suffix (k/m) → `.` hoặc `,` là dấu thập phân (vd: 1.2m = 1,200,000).
    # Không suffix → `.` / `,` là phân cách hàng nghìn (vd: 50.000 = 50,000).
    if suffix:
        raw = raw.replace(",", ".")
    else:
        raw = raw.replace(",", "").replace(".", "")
    if not raw or raw == ".":
        return None
    try:
        n = float(raw)
    except ValueError:
        return None
    if suffix == "k":
        n *= 1_000
    elif suffix == "m":
        n *= 1_000_000
    return n if n > 0 else None


def _fmt_money(amount: str, currency: str) -> str:
    try:
        n = float(amount)
    except (TypeError, ValueError):
        return f"{amount} {currency}"
    if currency == "VND":
        return f"{round(n):,} ₫"
    return f"{n:,.2f} {currency}"


async def expense(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR)
        return

    if not ctx.args:
        await msg.reply_text(
            "Usage: `/expense <amount> [category] [note]`\n"
            "Examples:\n"
            "  `/expense 50000 ăn cafe`\n"
            "  `/expense 50k ăn cafe sáng`\n"
            "  `/expense 1.2m sách kindle`",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    amount = _parse_amount(ctx.args[0])
    if amount is None:
        await msg.reply_text(
            f"Bad amount: `{ctx.args[0]}`. Use a number, optionally with `k`/`m`.",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    category = ctx.args[1] if len(ctx.args) >= 2 else None
    note = " ".join(ctx.args[2:]) if len(ctx.args) >= 3 else None

    try:
        result, budget_warning = await expense_add(
            user_id,
            ExpenseAddInput(amount=amount, category=category, note=note, source="BOT"),
        )
    except McpError as e:
        logger.error("expense.add_failed", code=e.code, message=str(e))
        await msg.reply_text(f"Couldn't record: {e.code} — {e}")
        return

    cat_part = f" · _{result.category}_" if result.category else ""
    note_part = f"\n_{result.note}_" if result.note else ""
    warning_part = f"\n\n{budget_warning}" if budget_warning else ""
    
    query = urlencode({
        "amount": result.amount,
        "category": result.category or "Khác",
        "note": result.note or "",
    })
    url = f"{settings.web_app_url.rstrip('/')}/mini/expense-receipt?{query}"
    markup = InlineKeyboardMarkup([[InlineKeyboardButton("Xem", web_app=WebAppInfo(url=url))]])
    
    await msg.reply_text(
        f"✓ {_fmt_money(result.amount, result.currency)}{cat_part}{note_part}{warning_part}",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=markup,
    )


async def recent(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR)
        return

    try:
        items = await expense_list(user_id, limit=5)
    except McpError as e:
        logger.error("expense.list_failed", code=e.code, message=str(e))
        await msg.reply_text(f"Couldn't fetch: {e.code} — {e}")
        return

    if not items:
        await msg.reply_text("Ledger is empty. Open it with one entry.")
        return

    lines = ["*Last 5 entries*", ""]
    for it in items:
        cat = it.category or "—"
        note = f" · {it.note}" if it.note else ""
        lines.append(f"`{_fmt_money(it.amount, it.currency)}` · {cat}{note}")
    await msg.reply_text("\n".join(lines), parse_mode=ParseMode.MARKDOWN)


async def undo(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    """``/undo`` — xóa khoản chi tiêu gần nhất (tối đa 10 phút trước)."""
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return

    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text(_NEED_PAIR)
        return

    try:
        result = await expense_undo(user_id)
    except McpError as e:
        logger.error("expense.undo_failed", code=e.code, message=str(e))
        await msg.reply_text(f"Lỗi: {e.code} — {e}")
        return

    if result.deleted is None:
        await msg.reply_text(result.message)
        return

    d = result.deleted
    cat_part = f" · _{d.category}_" if d.category else ""
    note_part = f"\n_{d.note}_" if d.note else ""
    await msg.reply_text(
        f"*↩️ Đã hoàn tác*\n~~{_fmt_money(d.amount, d.currency)}{cat_part}~~{note_part}",
        parse_mode=ParseMode.MARKDOWN,
    )
