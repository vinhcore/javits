# Bot — Business Logic & Architecture

> Telegram bot là **interface** thứ hai của Javits07 (cùng web). Đây là tài
> liệu nghiệp vụ + kiến trúc bot. Code ở `apps/bot/`. Quick reference:
> [`apps/bot/SKILL.md`](../apps/bot/SKILL.md).

---

## 1. Bot là gì trong sản phẩm này

Bot **không** là wrapper CRUD đơn thuần. Nó là **accountability partner**
luôn hiện diện trong Telegram của user — kênh giao tiếp tức thời, low-friction
nhất so với web.

### 1.1 Vai trò

1. **Capture nhanh** — log expense, checkin habit, ghi note 1-dòng trong < 5s
2. **Adaptive reminder** — nudge user vào "productive window" của họ, không spam giờ cố định
3. **Anti-break coach** — khi user về break streak, phản hồi đúng tâm lý (không "shame", không spam motivation)
4. **Reflection partner** — weekly review, hỏi câu hỏi đúng lúc

### 1.2 Bot **không** làm gì

- Không thay thế web — graph view, file upload, long-form notes vẫn ở web
- Không chứa business logic — chỉ orchestrate UI/UX và gọi backend MCP
- Không lưu DB — mọi state ở backend (trừ chat_id ↔ user_id binding cache local)
- Không dùng password — pairing dùng one-time code

---

## 2. Triết lý

### 2.1 Atomic Habits + Art of Persistence

Bot được thiết kế quanh 4 nguyên tắc:

1. **"Make it small"** — luôn đề xuất "smallest possible action" khi user về break:
   _"Hôm nay chỉ cần học 10 phút thay vì 30 — đủ giữ streak."_

2. **"Never miss twice"** — sau ngày miss thứ nhất, escalate; sau 2 ngày liên tiếp → recovery mode.

3. **"Consistency over motivation"** — không gửi quote sến. Nudges dựa trên dữ liệu hành vi:
   _"Bạn thường viết tốt nhất 21:00–23:00. Đến giờ rồi."_

4. **"Streak ≠ identity"** — khi miss, không reset cảm giác. Bot reply:
   _"Bạn chưa mất thói quen, chỉ bỏ lỡ một lần."_

### 2.2 Hard rules

- KHÔNG sentimental ("Cố lên! Bạn làm được!"). Tone editorial: ngắn, chính xác, đáng tin.
- KHÔNG gamification (badge, level, point). Chỉ tally marks + streak tự nhiên.
- KHÔNG ép user (notification spam). Tối đa 3 nudge/ngày, ưu tiên user-defined window.
- KHÔNG so sánh user với người khác. Chỉ với chính họ tuần trước.

---

## 3. Conversation model

### 3.1 Phân loại input

```
┌─ User input ─────────┐
│                      │
├─ /command  ──────────┼─▶ CommandHandler (regex parse, fast path)
│                      │
├─ Plain text ─────────┼─▶ NLP router (Phase 2: LLM intent classifier)
│                      │   │
│                      │   ├─▶ matched intent → tool call
│                      │   └─▶ ambiguous → AI coach reply (free-form)
│                      │
├─ Photo / file ───────┼─▶ Phase 3: image upload → backend
│                      │
├─ Voice note ─────────┼─▶ Phase 4: STT → text → router
│                      │
└─ Inline button ──────┴─▶ CallbackQueryHandler (action confirm, quick checkin)
```

### 3.2 Phase 1 — command-only (Completed)
Mọi action qua `/command`.

### 3.3 Phase 2 — LLM intent router (In Progress)
Đã triển khai fallback handler gọi `expense.smart_add` (LLM) để parse tin nhắn tự do. Bot sẽ ưu tiên dùng LLM để phân loại và trích xuất dữ liệu trước khi dùng regex.

Pattern:

```
User: "ăn trưa 50k pho"
  │
  ├─ regex shortcut hit? (vd: /^[\d.]+[km]?\s/)
  │     → expense_add(50000, "ăn", "pho")  [1 tool call]
  │
  └─ no → LLM router (haiku, fast):
        prompt: "Map this to one of these intents: expense.add | habit.checkin |
                 note.add | unknown. Return JSON."
        response: { intent: "expense.add", args: { amount: 50000, ... } }
        → expense_add(...)
```

LLM router model: `claude-haiku-4-5` (fast, cheap) qua abstraction. Coach
replies model: `claude-sonnet-4-6` (better reasoning).

---

## 4. Pairing flow (auth)

Bot **không** quản lý password. User đã có account ở web — chỉ cần bind
Telegram chat với account đó.

### 4.1 Production flow

```
[1] Web profile page                [2] Telegram                [3] Bot ↔ API
    "Connect Telegram"
    → POST /api/v1/auth/issue-pair-code
    ← { code: "739204", expiresAt }
    Display: "Send /pair 739204
              to @javits07_bot"
                                     User: /pair 739204
                                                                Bot:
                                                                POST /api/mcp/tools/auth.telegram_pair
                                                                  X-User-Id: anonymous
                                                                  body: { code, chat_id }
                                                                ← { user_id, name }
                                     Bot: "✓ Paired with         Bot: set_link(chat_id, user_id)
                                          alpha@example.com"
```

### 4.2 Code constraints

- 6 chữ số, expire 10 phút
- One-time use (consume on success)
- Rate limit: 5 codes/user/hour
- Code stored hashed ở backend `PairCode` table

### 4.3 Status hiện tại

- Backend tool `auth.telegram_pair` **chưa scaffold** (Phase 2)
- Bot có dev shortcut: `/pair dev:<uuid>` khi `DEV_MODE=true` — bypass code,
  bind trực tiếp. Đủ để test E2E.

---

## 5. Command reference

### 5.1 Onboarding

| Command  | Mô tả                       |
| -------- | --------------------------- |
| `/start` | Welcome + hướng dẫn pairing |
| `/help`  | Liệt kê commands            |

### 5.2 Account

| Command        | Mô tả                 |
| -------------- | --------------------- |
| `/pair <code>` | Bind chat với account |
| `/whoami`      | Show binding hiện tại |
| `/unpair`      | Remove binding        |

### 5.3 Ledger (hiện có)

| Command                               | Mô tả                                 |
| ------------------------------------- | ------------------------------------- |
| `/expense <amount> [category] [note]` | Record expense (`50k`, `1.2m` parsed) |
| `/recent`                             | Last 5 entries                        |

### 5.4 Habits (Phase 2)

| Command           | Mô tả                                                     |
| ----------------- | --------------------------------------------------------- |
| `/done [habit]`   | Checkin habit hôm nay (default: most-recent active habit) |
| `/skip [habit]`   | Mark skip có chủ ý (không reset streak nếu còn freeze)    |
| `/freeze [habit]` | Dùng freeze token chủ động (vd: ốm)                       |
| `/streak`         | Show all habit streaks                                    |

### 5.5 Goals (Phase 2)

| Command             | Mô tả             |
| ------------------- | ----------------- |
| `/goals`            | List active goals |
| `/goal add <title>` | New goal          |

### 5.6 Coach (Phase 2)

| Command    | Mô tả                                        |
| ---------- | -------------------------------------------- |
| `/review`  | Weekly review — bot hỏi 3 câu, lưu vào notes |
| `/reflect` | Free-form journal — bot prompt + lưu         |
| `/coach`   | Open-ended chat với AI coach                 |

### 5.7 Quick capture (Phase 3)

| Command         | Mô tả                                     |
| --------------- | ----------------------------------------- |
| `/note <text>`  | Quick markdown note                       |
| Photo + caption | Lưu image vào library, caption thành tags |

---

## 6. Adaptive Reminder algorithm

Reminder không gửi giờ cố định. Backend `cron/reminders` job (mỗi 15 phút)
quét users và quyết định ai cần nudge.

### 6.1 Inputs

- `ActivityEvent` của user 30 ngày gần nhất (timestamps của checkin, expense, note)
- Habit cadence + min_action + target_action
- Last checkin date
- Number of consecutive misses
- Available freeze tokens
- User-defined "do not disturb" window

### 6.2 Decision tree

```
For each (user, habit):
  if checked_in_today(habit):       skip
  if in_dnd_window(user):           skip
  if last_nudge < 4h ago:           skip                    # rate limit per habit

  miss_streak = consecutive_misses_until(today)
  productive_window = predict_window(habit)                  # ML or rule-based

  if miss_streak == 0:
    if now_within(productive_window):
      send GENTLE nudge
        "Đến giờ bạn thường {habit_action}. Một dòng cũng đủ."
  elif miss_streak == 1:
    send SMALLEST_ACTION nudge                               # "Never miss twice"
      "Hôm nay chỉ cần {min_action} để giữ streak."
  elif miss_streak == 2:
    if has_freeze(habit):
      auto-apply freeze + notify                             # protect 1 freeze
      "Đã dùng 1 freeze token cho {habit}. Streak giữ nguyên."
    else:
      send RECOVERY mode message
      lower bar to {min_action} / 2 cho 3 ngày
  elif miss_streak >= 3:
    send ACCOUNTABILITY question                             # ask, not push
      "Cái gì đang chặn bạn {habit_action} tuần này?"
```

### 6.3 Escalation ladder

Mỗi step không spam — cách nhau ≥ 4h:

| Step              | Tone          | Example                                                            |
| ----------------- | ------------- | ------------------------------------------------------------------ |
| `gentle`          | Match-of-fact | _"21:30 — giờ viết của bạn."_                                      |
| `smallest_action` | Practical     | _"Chỉ cần 5 phút. Mở app, gõ 1 câu."_                              |
| `accountability`  | Curious       | _"Hôm nay phần nào trì hoãn nhất?"_                                |
| `recovery`        | Compassionate | _"Bỏ lỡ là chuyện thường. Bắt đầu lại với việc nhỏ nhất hôm nay."_ |

### 6.4 Productive window prediction

Phase 2: rule-based — `mode(hour_of_day_of_past_checkins)`.
Phase 4: lightweight model (sklearn — train per user trong cron weekly).

---

## 7. Anti-break / Streak system

### 7.1 Streak rules (đã thiết kế ở [`memory/project_javits07.md`](../../.claude/projects/-Users-vinhluong-Documents-Javits07/memory/project_javits07.md))

- Mỗi habit có 2 mức action:
  - `min_action` — đủ giữ streak (vd: 10 phút)
  - `target_action` — mục tiêu thật (vd: 30 phút)
- `min_action` >= target_action / 3 (chính sách).
- Checkin với `min_action` → streak +1.
- Miss 1 ngày + có freeze token → auto-apply, streak +1, notify.
- Miss 1 ngày không freeze → streak break ở day +1; bot nhắc smallest_action.
- 2 freeze tokens / month, regen vào ngày 1.

### 7.2 Bot reply khi miss

KHÔNG dùng:

- ❌ "Streak broken!"
- ❌ "Don't give up!"
- ❌ "0 days. Start over."

DÙNG:

- ✅ "Bạn chưa mất thói quen, chỉ bỏ lỡ một lần."
- ✅ "Comeback day. Việc nhỏ nhất hôm nay là gì?"
- ✅ Đếm `comeback_count` riêng — celebrate quay lại, không celebrate streak đứt.

### 7.3 Visual feedback

Bot reply sau checkin có structured data:

```
✓ {min_action_or_more}
  streak ‖‖‖‖̸ ‖‖‖ (8 days)
  next: {next_milestone}
```

Tally marks unicode trong reply (cho mobile-friendly). Web hiển thị
proper hand-drawn SVG (xem [`apps/web/src/shared/ui/TallyMarks.tsx`](../apps/web/src/shared/ui/TallyMarks.tsx)).

---

## 8. AI Coach

### 8.1 Vai trò

AI coach là **persona** dùng LLM (xem `apps/bot/src/javits_bot/llm/`).
Không phải tool — là conversation partner.

### 8.2 Trigger

- `/review` — weekly summary, bot hỏi 3 câu
- `/reflect` — free-form journal prompt
- `/coach` — open conversation
- Adaptive (Phase 4): bot tự initiate khi detect pattern (vd: 3 ngày liên tiếp procrastination)

### 8.3 System prompt skeleton

```
Bạn là accountability coach cho user X. Tone: editorial, ngắn gọn, không sến.
Kiến thức: Atomic Habits, Art of Persistence, Cal Newport (Deep Work).

Context (last 7 days):
  habits: [...] với streak, miss_count
  expenses: total = ..., top categories
  goals: [...] với progress
  notes: [...] (last 3, summarized)

Mục tiêu reply:
  - Hỏi câu hỏi mở (không yes/no) khi user vague
  - Đề xuất "smallest action" khi user stuck
  - Refer cụ thể vào data (vd: "Tuần này streak 'reading' đã ổn 5/7 ngày — tốt hơn tuần trước")
  - KHÔNG dùng cliché productivity quote
  - Tối đa 3 câu mỗi reply
```

Context được fetch qua MCP tools (`coach.get_context` — Phase 2 backend tool).

### 8.4 Streaming

Telegram không support text streaming native, nhưng có thể edit message để giả lập.
Pattern:

1. Send placeholder "...thinking..."
2. As LLM streams chunks, accumulate buffer
3. Edit message every ~2s với buffer mới
4. Final edit khi done

Implement với `llm.generate_stream()` (chưa wire ở Phase 1).

---

## 9. Architecture

```
┌──────────────────────┐
│  Telegram User        │
└─────────┬────────────┘
          │ HTTPS (long polling default; webhook in prod)
          ▼
┌──────────────────────┐
│  python-telegram-bot  │  Application instance
│  (Application + Updater)
│       │
│       ├─ CommandHandler      → handlers/{start,help,pair,expense}.py
│       ├─ MessageHandler      → handlers/fallback.py (Phase 2: NLP router)
│       └─ CallbackQueryHandler → (Phase 2: inline buttons)
└──────────┬───────────┘
           │
   ┌───────┴───────┬───────────────────────┐
   ▼               ▼                       ▼
[mcp client]   [llm factory]         [auth store]
HMAC HTTPS     anthropic/             chat_id ↔ user_id
              gemini/openai          (in-memory + JSON file)
   │
   ▼
[apps/api /mcp/tools/*]
```

### 9.1 Folder structure

```
apps/bot/
├── pyproject.toml                  # PEP 621, hatchling backend
├── .python-version                 # 3.11
├── SKILL.md                        # AI agent entry point
├── src/javits_bot/
│   ├── __init__.py
│   ├── __main__.py                 # python -m javits_bot
│   ├── app.py                      # build_app() + main() — wire handlers, lifecycle
│   ├── core/
│   │   ├── config.py               # pydantic-settings, fail-fast env
│   │   ├── logging.py              # structlog JSON
│   │   └── health.py               # aiohttp /healthz cho Docker
│   ├── mcp/
│   │   ├── client.py               # HTTPS + HMAC client (low-level)
│   │   └── tools.py                # typed wrappers (expense_add, expense_list, ...)
│   ├── llm/
│   │   ├── base.py                 # LLMProvider Protocol, dataclasses
│   │   ├── factory.py              # get_llm() lazy singleton
│   │   ├── anthropic.py
│   │   ├── gemini.py
│   │   └── openai.py
│   ├── auth/
│   │   └── store.py                # chat_id ↔ user_id mapping
│   ├── handlers/
│   │   ├── start.py
│   │   ├── help.py
│   │   ├── pair.py                 # /pair, /whoami, /unpair
│   │   ├── expense.py              # /expense, /recent
│   │   └── fallback.py             # unknown + free-text
│   ├── nlp/                        # Phase 2 — intent router
│   │   └── router.py
│   ├── coach/                      # Phase 2 — AI coach
│   │   ├── prompts.py
│   │   └── reply.py
│   └── reminders/                  # Phase 2 — APScheduler jobs
│       └── scheduler.py
└── tests/
    ├── test_amount_parse.py
    └── test_hmac.py
```

### 9.2 Lifecycle

```
python -m javits_bot
   │
   ▼
configure_logging() (idempotent)
   │
   ▼
start_health_server() → aiohttp on :8080  (for Docker HEALTHCHECK)
   │
   ▼
build_app() → PTB Application
   │
   ▼
app.initialize()
app.start()
app.updater.start_polling(drop_pending_updates=True)
   │
   ▼
await stop_event.wait()       (SIGINT / SIGTERM)
   │
   ▼
graceful shutdown:
  app.updater.stop()
  app.stop()
  app.shutdown()
  close_mcp()
  health_runner.cleanup()
```

### 9.3 Concurrency

PTB Application dùng asyncio. Mỗi update xử lý concurrent, max workers default
PTB. MCP client là `httpx.AsyncClient` shared singleton — connection pool reuse.

### 9.4 Polling vs Webhook

- **Local + MVP**: long polling — không cần public URL.
- **Production**: webhook — set qua `app.updater.start_webhook()`. Backend
  expose endpoint `/api/webhooks/telegram` (sẽ route vào bot service qua
  internal network) hoặc bot service tự expose port 443 (cần TLS termination).

Quyết định Phase 2: dùng **webhook** với secret token Telegram để giảm latency
& cost. Caddy route `bot.your-domain.com/webhook` → bot service.

---

## 10. Data flow examples

### 10.1 `/expense 50k cafe`

```
User → "/expense 50k cafe"
  │
  ▼
CommandHandler dispatch → handlers/expense.py:expense()
  │
  ├─ get_user_id(chat.id) → "uuid-of-user"
  ├─ _parse_amount("50k") → 50_000.0
  ├─ category="cafe", note=None
  │
  ▼
expense_add(user_id, ExpenseAddInput(amount=50000, category="cafe", source="BOT"))
  │
  ▼
McpClient.call_tool("expense.add", user_id=..., payload={...})
  │
  ├─ canonical = "POST\n/api/mcp/tools/expense.add\n1730...\nsha256(body)"
  ├─ signature = HMAC-SHA256(secret, canonical)
  ├─ POST https://api.example.com/api/mcp/tools/expense.add
  │     headers: X-Key-Id, X-Timestamp, X-Signature, X-User-Id
  │     body: {"amount":50000,"category":"cafe","source":"BOT"}
  │
  ▼
[backend] verify HMAC + Zod parse → createExpense(userId, input) → DB insert
  │
  ▼
{ ok: true, data: { id, amount, currency, category, spentAt } }
  │
  ▼
ExpenseResult.from_api(data) → reply formatted
  │
  ▼
"✓ 50,000 ₫ · _cafe_"
```

### 10.2 Adaptive nudge (Phase 2)

```
[apps/api] cron every 15 min
  │ scan users
  │ enqueue nudges for users whose productive window matches now
  ▼
For each pending nudge:
  internal HTTPS POST → bot service /push
    headers: HMAC + X-User-Id (target user)
    body: { habit_id, ladder_step, message }
  ▼
[bot] /push handler:
  resolve user_id → chat_id (reverse lookup)
  Telegram API: send_message(chat_id, formatted_message)
  log ReminderLog (via MCP tool reminder.log)
```

(Yêu cầu bot expose internal HTTP endpoint — Phase 2 setup thêm aiohttp routes
trong cùng `core/health.py` server, secured bằng HMAC như backend.)

---

## 11. Failure modes & retry

### 11.1 MCP call fail

- Network error / 5xx → retry 1 lần (backoff 500ms), nếu vẫn fail → reply "Couldn't reach server, try again in a moment."
- 4xx → KHÔNG retry (validation fail là pebkac), reply error.message từ envelope.
- 401 (HMAC reject) → log + alert (clock drift hoặc key rotation issue), reply "service unavailable".

### 11.2 Telegram API fail

PTB auto-retry với exponential backoff cho transient errors. Nếu user blocked
bot → cleanup binding (Phase 2).

### 11.3 LLM fail

- Provider down → fallback retry với provider khác? KHÔNG ở Phase 1 — trả lỗi user-friendly.
- Rate limit (429) → respect `Retry-After`, queue (Phase 2).
- Token budget exceed → truncate context khi build prompt.

---

## 12. Privacy & security

- **Bot nhìn thấy gì**: tin nhắn user gửi vào chat → log ở structured logs (không persist nội dung text quá DEBUG level).
- **Bot nhớ gì**: chỉ chat_id ↔ user_id binding ở local file. Mọi data khác tra qua API per-request.
- **PII**: KHÔNG log password, token, code (đã filter ở structlog config).
- **Telegram bot token**: chỉ trong env, không log.
- **HMAC secret**: shared với backend; rotate qua `INTERNAL_API_KEY_ID` versioning (Phase 2).
- **User opt-out**: `/unpair` → remove binding immediately. Backend xóa `TelegramLink` record (Phase 2).

---

## 13. Telemetry

| Metric                             | Source         | Use                        |
| ---------------------------------- | -------------- | -------------------------- |
| `commands_total{cmd, status}`      | PTB middleware | Adoption per command       |
| `mcp_call_duration_seconds{tool}`  | mcp/client.py  | API latency from bot side  |
| `mcp_call_errors_total{code}`      | mcp/client.py  | Error rate breakdown       |
| `llm_tokens_total{provider, kind}` | llm/\*         | Cost monitoring            |
| `nudges_sent_total{ladder}`        | reminders      | Reminder behavior tracking |
| `pair_codes_consumed_total`        | pair.py        | Onboarding funnel          |

Phase 2: Prometheus exporter trên port nội bộ (8081), Grafana dashboard.

---

## 14. Testing

| Layer               | Tool                                                                 | What                                     |
| ------------------- | -------------------------------------------------------------------- | ---------------------------------------- |
| Pure helpers        | pytest                                                               | `_parse_amount`, `_fmt_money`, HMAC sign |
| MCP client (mock)   | pytest + httpx mock                                                  | Auth header, error envelope parsing      |
| Handlers (PTB mock) | pytest + python-telegram-bot test utilities                          | Command parsing, reply formatting        |
| LLM provider        | pytest + responses                                                   | Mock provider responses                  |
| End-to-end          | Manual via Telegram chat (Phase 1); pytest + real test bot (Phase 2) | Pair → expense flow                      |

---

## 15. Roadmap

| Phase              | Bot capability                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| **MVP** (Completed) | Pair flow (dev), expense commands, health endpoint, LLM abstraction sẵn                                                            |
| Phase 2 (Current)  | Pair flow production, habit checkin, adaptive reminder, NLP free-text routing (`smart_add`), i18n support |
| Phase 3            | Photo/image capture, voice notes (STT), inline buttons (CallbackQuery), graph queries via bot (Cytoscape JSON export)              |
| Phase 4            | Multi-language, group chat support, scheduled meeting summary integration                                                          |

---

## 16. Adding a new command — quick recipe

(Chi tiết ở [`apps/bot/SKILL.md`](../apps/bot/SKILL.md#6-add-new-command--recipe).)

1. Backend: scaffold MCP tool `<feature>.<action>` ở `apps/api/lib/mcp/tools/`.
2. Bot — typed wrapper: `apps/bot/src/javits_bot/mcp/tools.py` add function.
3. Bot — handler: `apps/bot/src/javits_bot/handlers/<feature>.py`.
4. Wire: `apps/bot/src/javits_bot/app.py#build_app()` add `CommandHandler`.
5. Update `/help` text in `handlers/help.py`.
6. Update §5 (command reference) trong file này.
