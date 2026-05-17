# Javits07

> AI Second Brain — Personal Operating System.
> Telegram bot + web UI + unified knowledge graph.

## Modules

- 💸 **Expense** — tracking, planning, budget alerts
- 📂 **Project** — milestones, deadlines, progress
- 📝 **Note** — markdown journal, full-text search
- 🖼️ **Image library** — Obsidian-style graph network
- 🎯 **Goal & Habit** — streak system với anti-break (Atomic Habits)
- ⏰ **Adaptive Reminder** — escalation ladder, smallest-action rule
- 🤖 **AI Coach** — accountability partner, weekly review

## Architecture

3 application containers + 2 infra:

```
[Browser] ──HTTPS──▶ web ─────┐
                              ├─▶ api (Next.js) ─▶ Postgres + S3
[Telegram] ◀── bot (Python) ──┘     │
                                    └─▶ LLM (Anthropic / Gemini / OpenAI)
```

Xem [SKILL.md](SKILL.md) cho overview, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) cho chi tiết.

## Quickstart

```bash
cp .env.example .env
docker compose up -d postgres
pnpm install
pnpm -F @javits/api db:migrate
pnpm dev
```

## Tech stack

| Layer    | Stack                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | React 18, Vite, TypeScript, TanStack Query, Tailwind, shadcn/ui, Cytoscape.js |
| Backend  | Next.js 14 (API), Prisma, PostgreSQL 16, Zod, jose (JWT)                      |
| Bot      | Python 3.11, python-telegram-bot v21, APScheduler, httpx, pydantic v2         |
| Infra    | Docker Compose, Caddy (HTTPS)                                                 |
| LLM      | Provider abstraction (Anthropic / Gemini / OpenAI via env)                    |

## Repo layout

```
apps/
  web/       # React UI
  api/       # Next.js backend (REST + MCP)
  bot/       # Python Telegram bot
packages/
  shared-types/
  api-sdk/
infra/
  caddy/
  docker/
docs/
```

## License

Proprietary.
