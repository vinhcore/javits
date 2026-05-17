# CLAUDE.md — entry point cho Claude Code

> File này tự động load mỗi session. Đọc trước khi sửa code.
> Chi tiết hơn: [SKILL.md](SKILL.md) · Hướng dẫn chạy: [docs/RUNNING-LOCAL.md](docs/RUNNING-LOCAL.md)

---

## 1. Dự án là gì

**Javits07** — AI Second Brain (Personal OS) thương mại.
Telegram bot + Web UI + unified knowledge graph (expense, habit, goal, project, note, image, AI coach).

Đóng gói prod: **3 app container** (`web`, `api`, `bot`) + 2 infra (`postgres`, `caddy`).

---

## 2. Tech stack ngắn

| Layer             | Stack                                                        |
| ----------------- | ------------------------------------------------------------ |
| Web (`apps/web/`) | React 18 + Vite + TS + TanStack Query + Tailwind + shadcn/ui |
| API (`apps/api/`) | Next.js 14 (API only) + Prisma + Postgres 16 + Zod + jose    |
| Bot (`apps/bot/`) | Python 3.11 + python-telegram-bot v21 + httpx + pydantic v2  |
| LLM               | Provider abstraction: Anthropic / Gemini / OpenAI (qua env)  |
| Infra             | Docker Compose + Caddy (HTTPS)                               |

Monorepo: pnpm workspaces + Turborepo. Bot quản lý bằng `uv`.

---

## 3. Hard boundaries — KHÔNG được vi phạm

1. **`apps/bot` KHÔNG bao giờ truy cập DB trực tiếp.** Chỉ gọi `apps/api` qua HTTPS với HMAC auth.
2. **`apps/web` KHÔNG bao giờ truy cập DB trực tiếp.** Chỉ gọi `apps/api` qua REST với JWT.
3. **LLM SDK** (Anthropic/Gemini/OpenAI) chỉ dùng qua abstraction `apps/api/lib/llm` hoặc `apps/bot/.../coach`. Không hardcode SDK ở handler.
4. **Domain logic** (streak, reminder algorithm, coaching prompts) sống ở `apps/api/lib/domain`. Bot và web là orchestrator UI/UX.
5. **Bot ↔ Backend chỉ HTTPS.** Không stdio, không subprocess.

---

## 4. Anti-hallucination — đọc rule TRƯỚC KHI sửa code

| Sửa code trong | Rule file (must-read)                                               |
| -------------- | ------------------------------------------------------------------- |
| `apps/api/**`  | [docs/BACKEND-RULES.md](docs/BACKEND-RULES.md)                      |
| `apps/web/**`  | [docs/FRONTEND-RULES.md](docs/FRONTEND-RULES.md)                    |
| `apps/bot/**`  | [docs/Bot.md](docs/Bot.md) + [apps/bot/SKILL.md](apps/bot/SKILL.md) |

Mỗi RULES file có:

- §1 INVARIANTS (bắt buộc) · §2 FORBIDDEN (đừng làm) · §3 EXISTS (chỉ được dùng những thứ ở đây)
- §4 PLANNED (DO NOT USE — phải xin phép) · §7 verification commands

**Quy tắc vàng:** nếu thứ bạn định import/gọi không có trong §3 → **STOP, hỏi user.**

---

## 5. Navigation — đi đâu để tìm gì

| Cần tìm                                           | Đi đâu                                                      |
| ------------------------------------------------- | ----------------------------------------------------------- |
| **Phase hiện tại, todo list, "code phase X"**     | **[docs/ROADMAP.md](docs/ROADMAP.md)** ← đọc TRƯỚC khi code |
| **Ý đồ sản phẩm, persona, non-goals, tone**       | **[docs/VISION.md](docs/VISION.md)**                        |
| **Domain rules — habit, streak, reminder, coach** | **[docs/DOMAIN.md](docs/DOMAIN.md)**                        |
| Overview chi tiết, conventions                    | [SKILL.md](SKILL.md)                                        |
| Cách chạy local                                   | [docs/RUNNING-LOCAL.md](docs/RUNNING-LOCAL.md)              |
| API contract, endpoints                           | [docs/API.md](docs/API.md)                                  |
| Schema, ERD, indexes                              | [docs/Database.md](docs/Database.md)                        |
| Architecture diagrams, data flow                  | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                |
| Bot commands, reminder ladder                     | [docs/Bot.md](docs/Bot.md)                                  |
| Production deploy                                 | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                    |
| Sửa web app                                       | [apps/web/SKILL.md](apps/web/SKILL.md)                      |
| Sửa api app                                       | [apps/api/SKILL.md](apps/api/SKILL.md)                      |
| Sửa bot app                                       | [apps/bot/SKILL.md](apps/bot/SKILL.md)                      |

---

## 6. Quick commands

```bash
# Setup lần đầu
cp .env.example .env                # điền secrets, xem RUNNING-LOCAL.md
docker compose up -d postgres       # bật DB
pnpm install                        # node deps cho web + api
pnpm -F @javits/api db:migrate      # tạo schema

# Daily dev
pnpm dev                            # chạy web (5173) + api (3001) song song
cd apps/bot && uv run javits-bot    # bot chạy riêng

# Quality gates
pnpm typecheck && pnpm lint && pnpm test

# Database
pnpm db:studio                      # Prisma Studio (browser)
pnpm -F @javits/api db:reset        # nuke + re-migrate (dev only!)
```

---

## 7. User preferences (đã ghi nhớ)

- **Build từng bước, basic trước, mở rộng sau.** Chờ user confirm trước khi sang bước tiếp.
- **Trả lời tiếng Việt** (mặc định, trừ khi user yêu cầu khác).
- **Hard boundaries §3 là tuyệt đối** — đừng đề xuất bot/web truy cập DB trực tiếp.

---

## 8. Khi build feature mới — checklist nhanh

0. **Đọc [docs/ROADMAP.md](docs/ROADMAP.md) trước.** Feature có thuộc phase hiện tại không? Nếu KHÔNG → cảnh báo user, xin confirm trước khi làm.
1. Logic này thuộc layer nào? (api domain / api route / web UI / bot handler) + thuộc expert nào (Money/Goal-Habit/PM/Concierge)?
2. Cần đổi Prisma schema? → migration mới (`pnpm -F @javits/api db:migrate`), KHÔNG `db push` ở prod.
3. Có shared type? → đặt ở `packages/shared-types` (lưu ý: thư mục này còn ở dạng PLANNED, hỏi trước khi tạo).
4. Có ảnh hưởng MCP tools cho bot? → cập nhật cả `apps/api/lib/mcp/registry.ts` lẫn bot client.
5. Có thay đổi env? → cập nhật `.env.example` + `docs/DEPLOYMENT.md`.
6. Domain logic phải có unit test (Vitest cho TS, pytest cho Python).
7. **Sau khi xong → update ROADMAP.md** (đổi `[ ]` → `[x]` + append changelog).

---

## 9. Conventions tóm tắt

- **TypeScript:** strict, no `any`, ESLint + Prettier, alias `@/`.
- **Python:** Ruff + mypy strict, pydantic v2, structlog (không `print` trong prod).
- **Errors:** typed errors backend, HTTP status code chuẩn.
- **Logging:** JSON structured (pino ở Node, structlog ở Python).
- **Commits:** Conventional Commits — `feat(api): add habit checkin endpoint`.
- **Secrets:** qua `.env`, KHÔNG commit. Thêm var mới → update `.env.example`.

---

## 10. Quy trình Kiểm tra Bắt buộc (MANDATORY WORKFLOW)

Để đảm bảo tính ổn định cao nhất, khi phát triển tính năng mới, **Agent (hoặc dev)** phải tuân thủ nghiêm ngặt workflow:

1.  **Frontend Build**: Build web client trước để bắt lỗi type/import.
2.  **Backend Build**: Build API để kiểm tra Prisma schema và logic.
3.  **Agent Test**: Chạy test suite của backend.
4.  **Logging**: Nếu lỗi, log được ghi vào `docs/test-log.md`. Nếu thành công, log sẽ được làm sạch để báo hiệu hệ thống ổn định.

**Command duy nhất để thực thi:**

```bash
./scripts/agent-validate.sh
```

---

## 11. Ghi nhận tính năng (FEATURE REGISTRATION)

Sau khi hoàn thành và test thành công (`./scripts/agent-validate.sh` pass), Agent PHẢI tự động cập nhật tính năng vào log để lưu lại context:

- **Backend:** `docs/backend-features.md`
- **Frontend:** `docs/frontend-features.md`

**Lệnh nhanh:**

```bash
./scripts/register-feature.sh [api|web] "Mô tả tính năng ngắn gọn"
```

Quy trình này giúp Agent sau nắm bắt được tiến độ mà không cần đọc lại toàn bộ code.
