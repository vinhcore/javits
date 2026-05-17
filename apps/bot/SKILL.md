# `javits-bot` — Telegram bot (Python 3.11)

> Đọc TRƯỚC khi sửa code trong `apps/bot/`.

---

## 1. Vai trò

Telegram client + AI accountability coach. **Client thuần** — không động DB.
Mọi data persistence qua HTTPS gọi `apps/api`.

```
[Telegram] ──polling/webhook──▶ python-telegram-bot
                                        │
                                        ▼
                              [intent / handler]
                                        │
              ┌─────────────────────────┼──────────────────────┐
              ▼                         ▼                      ▼
    mcp/client.py (HMAC)         llm/factory.get_llm()   reminders (APScheduler)
              │                         │
              ▼                         ▼
       apps/api /mcp/*          Anthropic / Gemini / OpenAI
```

---

## 2. Hard rules — đừng vi phạm

1. **KHÔNG** truy cập database trực tiếp. Chỉ qua `mcp/client.py`.
2. **KHÔNG** gọi LLM trực tiếp trong bot. Logic LLM đã được chuyển về backend `apps/api` (gọi qua `expert.chat` hoặc `expense.smart_add`). Code ở `llm/` chỉ mang tính di sản/fallback.
3. **KHÔNG** lưu password / token Telegram của user. Bot **không cần** biết password — pairing dùng one-time code.
4. **KHÔNG** hard-code chat_id / user_id. Lookup qua `auth.store`.
5. **KHÔNG** `print()` trong handler — dùng `get_logger(__name__)`.
6. Mọi handler phải `try/except McpError` quanh lời gọi MCP và reply user-friendly message.

---

## 3. Layers

```
src/javits_bot/
├── __main__.py           # python -m javits_bot
├── app.py                # build_app + main() — wire handlers
├── core/
│   ├── config.py         # Settings (pydantic-settings) — fail-fast
│   ├── logging.py        # structlog JSON
│   └── health.py         # /healthz cho Docker HEALTHCHECK
├── mcp/
│   ├── client.py         # HMAC HTTPS client (low-level)
│   └── tools.py          # typed wrappers cho từng MCP tool
├── llm/
│   ├── base.py           # LLMProvider Protocol + dataclasses
│   ├── factory.py        # get_llm() — chọn provider theo env
│   ├── anthropic.py
│   ├── gemini.py
│   └── openai.py
├── auth/
│   └── store.py          # chat_id ↔ user_id mapping (in-memory + JSON)
└── handlers/
    ├── start.py          # /start
    ├── help.py           # /help
    ├── pair.py           # /pair, /whoami, /unpair
    ├── expense.py        # /expense, /recent
    └── fallback.py       # unknown command, free-text (LLM TODO)
```

---

## 4. HMAC spec — phải khớp backend

Canonical string (trùng với `apps/api/lib/auth/hmac.ts`):

```
METHOD\nPATH\nTIMESTAMP\nsha256(BODY)
```

- `METHOD`: uppercase verb (`POST`, ...)
- `PATH`: `/api/mcp/tools/<name>` — **không** kèm query string
- `TIMESTAMP`: ms epoch as string
- `BODY`: raw request body (compact JSON: `separators=(",", ":")`)

Headers gửi đi:

- `X-Key-Id`: từ `BOT_INTERNAL_API_KEY_ID`
- `X-Timestamp`: ms epoch
- `X-Signature`: hex-HMAC-SHA256
- `X-User-Id`: user UUID đang được phục vụ
- `Content-Type`: `application/json`

Backend sẽ reject nếu `|now - timestamp| > 300_000ms` hoặc signature mismatch.

---

## 5. Pairing flow

| Step | Where            | Action                                                        |
| ---- | ---------------- | ------------------------------------------------------------- |
| 1    | Web profile page | Issue 6-digit pair code (10min TTL)                           |
| 2    | User → Telegram  | `/pair <code>`                                                |
| 3    | Bot → API        | `auth.telegram_pair { code, chat_id }` (HMAC)                 |
| 4    | API              | Resolve code → user_id, create `TelegramLink`, return user_id |
| 5    | Bot              | Persist chat_id → user_id locally                             |

**Status hiện tại**: backend tool `auth.telegram_pair` chưa scaffold (Step 2 mới có expense). Bot có dev shortcut `/pair dev:<uuid>` khi `DEV_MODE=true`.

---

## 6. Add new command — recipe

1. **Backend**: thêm tool ở `apps/api/lib/mcp/tools/<feature>.<action>.ts` + đăng ký vào `tools/index.ts`.
2. **Bot — typed wrapper**: thêm function ở `src/javits_bot/mcp/tools.py` với pydantic input/output.
3. **Bot — handler**: tạo `src/javits_bot/handlers/<feature>.py`, parse `ctx.args`, gọi wrapper, format reply.
4. **Bot — register**: thêm `CommandHandler` vào `app.py#build_app()`.
5. **Help text**: cập nhật `handlers/help.py`.

Handler skeleton chuẩn:

```python
async def my_command(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.effective_message
    chat = update.effective_chat
    if not msg or not chat:
        return
    user_id = get_user_id(chat.id)
    if not user_id:
        await msg.reply_text("Please /pair first.")
        return
    try:
        result = await some_tool(user_id, payload)
    except McpError as e:
        logger.error("my_command.failed", code=e.code)
        await msg.reply_text(f"Couldn't do it: {e}")
        return
    await msg.reply_text(format_reply(result), parse_mode=ParseMode.MARKDOWN)
```

---

## 7. LLM usage (Moved to API)

**Quan trọng**: Bot không còn gọi trực tiếp LLM (Anthropic/Gemini/OpenAI) qua local factory nữa. Toàn bộ cấu hình LLM (API key, model) được lưu ở Database (`UserLlmConfig`) và do backend `apps/api` xử lý để đảm bảo đồng bộ với Web UI.

Để sử dụng LLM, gọi qua các công cụ MCP:

```python
from javits_bot.mcp.tools import expert_chat

# Gọi API backend để xử lý tin nhắn bằng LLM
result = await expert_chat(user_id, prompt)

await msg.reply_text(result.text)
```

Việc chuyển đổi provider sẽ do backend tự quyết định dựa vào cấu hình LLM của từng user. Local `javits_bot.llm` chỉ giữ lại như fallback hoặc công cụ phụ trợ nội bộ.

---

## 8. Run

```bash
# Local dev (recommended: uv)
cd apps/bot
uv venv && source .venv/bin/activate
uv pip install -e ".[dev]"

# Cần env: TELEGRAM_BOT_TOKEN, BOT_INTERNAL_API_KEY, ANTHROPIC_API_KEY (nếu provider=anthropic)
# .env loaded từ root + apps/bot/.env (xem core/config.py)

python -m javits_bot
# hoặc:
javits-bot

# Lint / type
ruff check src
mypy src
pytest
```

Trong Docker (xem `infra/docker/bot.Dockerfile`):

- Multi-stage build với uv
- Runtime: non-root, `/healthz` trên port 8080
- Polling mode (chuyển webhook trong production khi deploy có public URL)

---

## 9. Module hiện có

- `start`, `help`, `pair / whoami / unpair`, `expense / recent`
- LLM abstraction (3 providers, lazy)
- HMAC client cho MCP

## 10. Module sẽ thêm

- NLP intent router (free-text → tool call)
- AI coach reply (`coach/`) — weekly review, reflection
- Reminders (`reminders/`) — APScheduler + adaptive nudge
- Habit / Goal commands (sau khi backend có module)
- Webhook mode for production
