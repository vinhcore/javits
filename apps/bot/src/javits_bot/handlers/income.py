"""``/income`` and ``/thu`` — ledger income commands."""

from __future__ import annotations

import re
from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from javits_bot.auth.store import get_user_id
from javits_bot.core.logging import get_logger
from javits_bot.mcp.client import McpError
from javits_bot.mcp.tools import IncomeAddInput, income_add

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


async def income(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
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
            "Cách dùng: `/thu <số_tiền> [ghi_chú]` hoặc `/income <amount> [note]`\n"
            "Ví dụ:\n"
            "  `/thu 5m lương`\n"
            "  `/thu 100k bán sách`",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    amount = _parse_amount(ctx.args[0])
    if amount is None:
        await msg.reply_text(
            f"Số tiền không hợp lệ: `{ctx.args[0]}`. Hãy sử dụng số, có thể kèm theo `k` hoặc `m`.",
            parse_mode=ParseMode.MARKDOWN,
        )
        return

    note = " ".join(ctx.args[1:]) if len(ctx.args) >= 2 else None

    try:
        res = await income_add(
            user_id,
            IncomeAddInput(amount=amount, note=note, source="BOT"),
        )
        result = res.income
    except McpError as e:
        logger.error("income.add_failed", code=e.code, message=str(e))
        await msg.reply_text(f"Couldn't record: {e.code} — {e}")
        return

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
