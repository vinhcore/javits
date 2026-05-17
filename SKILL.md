# Javits07 — AI Second Brain (Personal OS)

> **Read this first.** Entry point cho mọi AI agent (Claude Code, etc.) làm việc trong repo.
> Mỗi sub-project có `SKILL.md` riêng — đọc nó trước khi sửa code trong sub-project đó.

---

## 1. Vision

Sản phẩm thương mại: **Personal Operating System** tích hợp expense, habit, goal,
project, note, image library (knowledge graph kiểu Obsidian), giao tiếp qua **Telegram bot**
và **web UI**, với **AI coaching** (accountability partner + reflective journaling).

Long-term: mọi entity (task, note, expense, project, habit, goal, image, idea, mentor)
đều là **node** trong **unified knowledge graph**.

---

## 2. Monorepo layout

| Path                     | Tech                                      | Purpose                                                                                                                                                                                                                                      |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/`              | React 18 + Vite + TS                      | UI cho user (browser). Không chứa business logic. → [SKILL](apps/web/SKILL.md)                                                                                                                                                               |
| `apps/api/`              | Next.js 14 (API only) + Prisma + Postgres | **Backend duy nhất** — REST cho web, MCP cho bot, cron. → [SKILL](apps/api/SKILL.md)                                                                                                                                                         |
| `apps/bot/`              | Python 3.11 + python-telegram-bot         | Telegram bot + adaptive reminder + AI coach. Client thuần. → [SKILL](apps/bot/SKILL.md)                                                                                                                                                      |
| `packages/shared-types/` | TS + Zod                                  | Types/schemas dùng chung web ↔ api.                                                                                                                                                                                                          |
| `packages/api-sdk/`      | TS                                        | SDK gọi API cho web.                                                                                                                                                                                                                         |
| `infra/`                 | Caddy + Docker                            | Reverse proxy (HTTPS), Dockerfiles, compose.                                                                                                                                                                                                 |
| `docs/`                  | Markdown                                  | [API](docs/API.md) · [Database](docs/Database.md) · **[BACKEND-RULES](docs/BACKEND-RULES.md)** · **[FRONTEND-RULES](docs/FRONTEND-RULES.md)** · [Bot](docs/Bot.md) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) |

---

## ⚠ Anti-hallucination — read before editing

Trước khi sửa code, AI agent **phải** đọc rule file tương ứng:

| Sửa code trong | Rule file (must-read)                                               |
| -------------- | ------------------------------------------------------------------- |
| `apps/api/**`  | [docs/BACKEND-RULES.md](docs/BACKEND-RULES.md)                      |
| `apps/web/**`  | [docs/FRONTEND-RULES.md](docs/FRONTEND-RULES.md)                    |
| `apps/bot/**`  | [docs/Bot.md](docs/Bot.md) + [apps/bot/SKILL.md](apps/bot/SKILL.md) |

Mỗi RULES file có:

- §1 INVARIANTS (bắt buộc)
- §2 FORBIDDEN (đừng làm)
- §3 EXISTS (chỉ được dùng những thứ ở đây)
- §4 PLANNED (DO NOT USE — phải xin phép trước)
- §7 verification commands

**Quy tắc**: nếu thứ bạn định import/gọi/dùng không có trong §3 → **STOP. Hỏi user.**

---

## 3. Hard boundaries — đừng vi phạm

1. **`apps/bot` không bao giờ truy cập DB trực tiếp.** Chỉ gọi `apps/api` qua HTTPS với HMAC auth.
2. **`apps/web` không bao giờ truy cập DB trực tiếp.** Chỉ gọi `apps/api` qua REST với JWT.
3. **LLM provider** (Anthropic/Gemini/OpenAI) chỉ dùng qua abstraction `apps/api/lib/llm` và `apps/bot/.../coach`. Không hardcode SDK ở handler.
4. **Domain logic** (streak, reminder algorithm, coaching prompts) sống ở `apps/api/lib/domain`. Bot và web là orchestrator UI/UX.
5. **Bot ↔ Backend chỉ HTTPS.** Không stdio, không subprocess, không insecure socket.

---

## 4. Run local (dev)

```bash
# 1. Cấu hình
cp .env.example .env
# Điền: TELEGRAM_BOT_TOKEN, ANTHROPIC_API_KEY (hoặc GEMINI_API_KEY), JWT_SECRET, INTERNAL_API_KEY

# 2. Khởi động infra (postgres + caddy)
docker compose up -d postgres caddy

# 3. Cài deps + migrate DB
pnpm install
pnpm -F @javits/api db:migrate

# 4. Dev mode (turbo chạy song song web + api)
pnpm dev

# 5. Bot chạy riêng (Python venv)
cd apps/bot && uv run python -m javits_bot
```

Production: `docker compose up -d` build và chạy cả 5 service (3 app + postgres + caddy).

---

## 5. Production packaging — 3 app containers

| Container    | Image                         | Vai trò                                    |
| ------------ | ----------------------------- | ------------------------------------------ |
| `javits-web` | `infra/docker/web.Dockerfile` | Static React build, served by nginx/caddy. |
| `javits-api` | `infra/docker/api.Dockerfile` | Next.js standalone server.                 |
| `javits-bot` | `infra/docker/bot.Dockerfile` | Python long-running process.               |

Postgres và Caddy là **infra** — trong prod thường dùng managed (RDS/Supabase, hoặc Caddy/Nginx ngoài).

---

## 6. Conventions

- **TypeScript**: strict mode, no `any`, ESLint + Prettier.
- **Python**: Ruff + mypy strict, pydantic v2, structlog.
- **Imports**: absolute paths với `@/` alias trong TS, package-relative trong Python.
- **Errors**: typed errors ở backend (Result-style), HTTP status code chuẩn.
- **Logging**: JSON structured (pino ở Node, structlog ở Python), không `console.log`/`print` trong prod.
- **Commits**: Conventional Commits — `feat(api): add habit checkin endpoint`.
- **Test**: Vitest (TS), pytest (Python). Domain logic phải có unit test.

---

## 7. Environment variables

Tất cả secrets/config qua `.env` (xem `.env.example`). KHÔNG commit `.env`.
Khi thêm env var mới: cập nhật `.env.example` + ghi chú ở `docs/DEPLOYMENT.md`.

---

## 8. Khi build feature mới — checklist

1. Logic này thuộc layer nào? (backend domain / api route / web UI / bot handler)
2. Có cần thêm field vào Prisma schema? → migration mới, đừng `prisma db push` trong prod.
3. Có shared type? → đặt ở `packages/shared-types`.
4. Có ảnh hưởng MCP tools cho bot? → cập nhật `apps/api/lib/mcp/registry.ts` + `apps/bot/.../mcp_client`.
5. Có thay đổi env? → cập nhật `.env.example` + docs.
6. Test: domain logic phải có unit test.
