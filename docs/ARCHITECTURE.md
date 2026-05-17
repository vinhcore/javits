# Architecture

> Tài liệu kiến trúc Javits07. Đối tượng: developer/AI agent join dự án.
> Cập nhật khi có thay đổi cấu trúc lớn.

## Tài liệu liên quan

| File                                   | Nội dung                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| [API.md](API.md)                       | Quy ước REST + MCP — envelope, errors, auth, pagination, idempotency                          |
| [Database.md](Database.md)             | Postgres + Prisma — naming, indexes, migrations, schema map                                   |
| [BACKEND-RULES.md](BACKEND-RULES.md)   | **Anti-hallucination** ref cho `apps/api` — invariants, forbidden, exists vs planned          |
| [FRONTEND-RULES.md](FRONTEND-RULES.md) | **Anti-hallucination** ref cho `apps/web` — design lock, forbidden imports, exists vs planned |
| [Bot.md](Bot.md)                       | `apps/bot` business logic, conversation model, streak rules, reminders                        |
| [DEPLOYMENT.md](DEPLOYMENT.md)         | 3-container packaging, env, prod checklist                                                    |

---

## 1. Bird's-eye view

```
                  ┌────────────────────────┐
   Browser ─HTTPS▶│  apps/web   (React)    │
                  │  Vite + TS + shadcn    │
                  └─────────┬──────────────┘
                            │ JWT (httpOnly cookie)
                            ▼
                  ┌────────────────────────┐
                  │  apps/api   (Next.js)  │◀─── HTTPS + HMAC
                  │  REST  /api/v1/*       │     ▲
                  │  MCP   /api/mcp/*      │     │
                  │  Cron  /api/cron/*     │     │
                  └──┬───────────────┬─────┘     │
                     │               │           │
            ┌────────▼─────┐   ┌─────▼──────┐    │
            │ PostgreSQL   │   │ S3 (R2/    │    │
            │ + pgvector   │   │  MinIO)    │    │
            └──────────────┘   └────────────┘    │
                                                 │
                                  ┌──────────────┴───────┐
              Telegram user ◀────▶│  apps/bot  (Python)  │
                                  │  PTB + APScheduler   │
                                  │  + LLM coach         │
                                  └──────────────────────┘
```

---

## 2. Component responsibilities

### 2.1 `apps/web` — React UI

- Render dashboard: expense, habit, goal, project, knowledge graph.
- Auth UI (login, signup, reset password).
- Gọi backend qua `@javits/api-sdk` (auto-typed).
- **Không** chứa business rule. Validate UX-level only (Zod schemas dùng chung từ `packages/shared-types`).

### 2.2 `apps/api` — Next.js backend

**Single source of truth** cho mọi business logic.

- **`/api/v1/*`** — REST cho web client. Auth: JWT.
- **`/api/mcp/tools/[tool]`** — tool endpoints cho bot. Auth: HMAC.
- **`/api/cron/*`** — adaptive reminder dispatcher, daily rollups. Auth: cron token.
- **`/api/webhooks/telegram`** — (optional) Telegram webhook nếu không dùng polling.
- **Domain layer** (`lib/domain/`): streak rules, reminder algorithm, coaching prompt building, graph queries. Pure functions, có unit test.
- **LLM abstraction** (`lib/llm/`): provider-agnostic interface (`generate`, `generateStream`, `embed`). Implementations: anthropic, gemini, openai. Chọn qua `LLM_PROVIDER`.

### 2.3 `apps/bot` — Python Telegram bot

- Nhận message từ user qua Telegram (PTB long-polling hoặc webhook).
- Phân loại intent (regex shortcut → fast path; ngôn ngữ tự nhiên → LLM router).
- Gọi `apps/api` qua HTTPS với HMAC auth (client ở `mcp_client/`).
- AI coach (`coach/`) gọi LLM trực tiếp cho streaming response, nhưng context (data) lấy từ api.
- Adaptive reminder (`reminders/`) chạy bằng APScheduler — nhận data từ api `/cron/*` endpoints.

---

## 3. Data flow examples

### Ghi chi tiêu qua bot

```
User → "ăn trưa 50k" → Bot
  → LLM router (intent=expense.add, amount=50000, category=food)
  → POST https://api.../mcp/tools/expense.add (HMAC headers)
  → api: validate → DB insert → return {id, balance}
  → Bot reply: "✅ Đã ghi 50.000đ — Ăn uống. Tháng này: 1.230.000đ / 3M (41%)"
```

### Habit checkin + streak

```
User → /done học tiếng Anh → Bot
  → POST /mcp/tools/habit.checkin {habit: "tiếng Anh"}
  → api: domain.streak.calc → tăng streak hoặc dùng freeze
  → reply có structured: {streak: 12, freeze_used: false, message: "..."}
```

### Adaptive reminder

```
api/cron (mỗi 15 phút):
  → tìm users trong "productive window" + chưa checkin habit
  → enqueue nudges
  → POST https://bot.../internal/push (HMAC) hoặc bot poll /cron/pending
```

---

## 4. Security model

| Subject            | Auth                  | Notes                                                                                  |
| ------------------ | --------------------- | -------------------------------------------------------------------------------------- |
| Browser → web      | TLS                   | Static assets, không có auth                                                           |
| web → api `/v1/*`  | JWT (httpOnly + CSRF) | Refresh token rotation                                                                 |
| bot → api `/mcp/*` | HMAC-SHA256           | Headers: `X-Key-Id`, `X-Timestamp`, `X-Signature`. Reject `\|now - timestamp\| > 300s` |
| api → LLM          | API key               | Lưu trong env, không log                                                               |
| Cron jobs          | Static cron secret    | `CRON_SECRET` header                                                                   |

**HMAC scheme** (bot → api):

```
canonical = METHOD + "\n" + PATH + "\n" + TIMESTAMP + "\n" + sha256(BODY)
signature = HMAC-SHA256(INTERNAL_API_KEY, canonical)
```

---

## 5. Database (high-level)

ORM: Prisma. Engine: PostgreSQL 16 + extensions `pgvector`, `pg_trgm`.

Core tables (chi tiết: xem `apps/api/prisma/schema.prisma`):

- **User, Session, RefreshToken** — auth.
- **Goal, Milestone** — long-term targets.
- **Habit, HabitCheckin, StreakFreeze** — daily actions.
- **Project, Task** — milestones, deadlines.
- **Expense, Category, Budget** — finance.
- **Note, NoteEmbedding** — markdown journal + vector search.
- **Image, ImageTag, ImageEmbedding** — media library.
- **KnowledgeNode, KnowledgeEdge** — unified graph (polymorphic).
- **ReminderLog** — adaptive reminder analytics.
- **ActivityEvent** — event source cho AI coaching.

---

## 6. LLM provider abstraction

Interface (`apps/api/lib/llm/index.ts`):

```ts
export interface LLMProvider {
  generate(input: GenerateInput): Promise<GenerateOutput>;
  generateStream(input: GenerateInput): AsyncIterable<StreamChunk>;
  embed(texts: string[]): Promise<number[][]>;
}
```

Implementations:

- `anthropic.ts` — `@anthropic-ai/sdk`
- `gemini.ts` — `@google/generative-ai`
- `openai.ts` — `openai`

Factory đọc `LLM_PROVIDER` env. Các module domain dùng `getLLM()` — không import SDK trực tiếp.

Bot (`apps/bot/.../coach/llm.py`) có abstraction tương tự cho streaming response gửi vào Telegram.

---

## 7. MCP-style tool registry

`apps/api/lib/mcp/registry.ts` đăng ký tools mà bot có thể gọi:

```ts
registerTool('expense.add', {
  schema: z.object({ amount: z.number(), category: z.string(), note: z.string().optional() }),
  handler: async (ctx, input) => domain.expense.create(ctx.userId, input),
});
```

Endpoint chung: `POST /api/mcp/tools/[tool]` với body validated bằng Zod schema của tool.

Lý do gọi "MCP-style" thay vì MCP thật: ràng buộc HTTPS-only của user (req #7) — không dùng stdio. Khi cần, tool registry này có thể wrap trong MCP server thật sau.

---

## 8. Observability (sẽ làm sau)

- Logging: pino (api), structlog (bot) → JSON → stdout → log shipper.
- Metrics: Prometheus exporter (api `/metrics`, bot `/metrics`).
- Tracing: OpenTelemetry (optional via env).
- Errors: Sentry (optional via `SENTRY_DSN`).

---

## 9. Roadmap (high-level)

| Phase              | Goal                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------- |
| **MVP** (hiện tại) | 3 containers chạy được, auth, expense + habit + project CRUD, bot trả lời command cơ bản |
| Phase 2            | AI coach (weekly review, reflection), adaptive reminder, streak system đầy đủ            |
| Phase 3            | Knowledge graph view (Cytoscape), image library, notes với vector search                 |
| Phase 4            | Mobile (PWA), multi-user (organization), billing                                         |
