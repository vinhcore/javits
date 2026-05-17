"""``/help`` — command reference."""

from __future__ import annotations

from telegram import Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

HELP = """\
*Danh sách lệnh*

`/start`              Chào mừng & Bắt đầu
`/help`               Hiện tin nhắn này

*Kết nối tài khoản (Pairing)*
`/pair <code>`        Kết nối chat này với tài khoản của bạn
`/whoami`             Kiểm tra tài khoản đang kết nối
`/unpair`             Ngắt kết nối chat này

*Quản lý chi tiêu (Ledger)*
`/expense <số_tiền> [hạng_mục] [ghi_chú]`
                      Ghi chép một khoản chi.
                      VD: `/expense 75000 ăn phở gà`
                      (hỗ trợ viết tắt: `50k`, `1.2m`)

`/recent`             Xem 5 khoản chi gần nhất
`/undo`               Hoàn tác khoản chi vừa ghi (trong 10 phút gần nhất)
`/whoami`             Kiểm tra tài khoản đang kết nối

*AI Agents (Chuyên gia)*
Bạn có thể chat tự nhiên để gặp các chuyên gia:
• Hỏi về tài chính → gặp *Money Agent*
• Hỏi về mục tiêu → gặp *Goal Coach*
• Chat linh tinh → gặp *Concierge*

VD: "Tình hình tài chính tháng này thế nào?", "Vừa ăn phở 50k", "Chào bạn!"
"""


async def help_cmd(update: Update, _ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    if msg:
        await msg.reply_text(HELP, parse_mode=ParseMode.MARKDOWN)
