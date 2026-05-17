# Chạy Javits07 ở local

Hướng dẫn từng bước để chạy đầy đủ stack ở máy local.
Production deploy: xem [DEPLOYMENT.md](DEPLOYMENT.md).

---

## 1. Yêu cầu hệ thống

| Tool                      | Version                   | Cài đặt (macOS)                                              |
| ------------------------- | ------------------------- | ------------------------------------------------------------ |
| Node.js                   | ≥ 20                      | `brew install node` hoặc dùng `nvm`                          |
| pnpm                      | 9.12+                     | `corepack enable && corepack prepare pnpm@9.12.0 --activate` |
| Docker Desktop            | latest                    | `brew install --cask docker`                                 |
| Python                    | 3.11.x (không phải 3.12+) | `brew install python@3.11`                                   |
| `uv` (Python pkg manager) | latest                    | `curl -LsSf https://astral.sh/uv/install.sh \| sh`           |
| `git`                     | any                       | đã có sẵn                                                    |

Verify nhanh:

```bash
node -v          # v20.x trở lên
pnpm -v          # 9.12.x
docker --version
python3.11 --version
uv --version
```

---

## 2. Setup lần đầu

### 2.1. Copy & điền `.env`

```bash
cp .env.example .env
```

Tối thiểu phải điền các biến sau (xem `.env.example` cho chú thích đầy đủ):

| Biến                                 | Cách lấy / Giá trị                                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`                  | Đặt password tự chọn (đổi khỏi `changeme_strong_password`)                                     |
| `DATABASE_URL`                       | Khớp với `POSTGRES_*` ở trên. **Local dev không docker:** đổi `@postgres:` thành `@localhost:` |
| `JWT_SECRET`                         | `openssl rand -base64 48`                                                                      |
| `JWT_REFRESH_SECRET`                 | `openssl rand -base64 48` (khác `JWT_SECRET`)                                                  |
| `INTERNAL_API_KEY`                   | `openssl rand -hex 32`                                                                         |
| `BOT_INTERNAL_API_KEY`               | **Phải bằng** `INTERNAL_API_KEY`                                                               |
| `TELEGRAM_BOT_TOKEN`                 | Từ [@BotFather](https://t.me/BotFather) trên Telegram                                          |
| `LLM_PROVIDER`                       | `anthropic` / `gemini` / `openai`                                                              |
| `ANTHROPIC_API_KEY` (hoặc tương ứng) | Console của provider được chọn                                                                 |

> ⚠ Local dev: `DATABASE_URL` host phải là `localhost` (vì api chạy trên máy host, postgres chạy trong docker đã expose port 5432).
> Khi chạy full docker stack: host là `postgres` (tên service trong compose).

### 2.2. Khởi động Postgres

```bash
docker compose up -d postgres
docker compose ps                  # postgres status: healthy
```

Postgres expose ở `localhost:5432` cho dev tools (Prisma Studio, psql, DBeaver).

### 2.3. Cài Node deps + migrate DB

```bash
pnpm install                       # cho cả web + api (workspace)
pnpm -F @javits/api db:migrate     # tạo schema lần đầu
pnpm -F @javits/api prisma:generate
```

### 2.4. Setup Python venv cho bot

```bash
cd apps/bot
uv sync                            # tạo .venv + cài deps từ pyproject.toml
cd ../..
```

---

## 3. Daily dev — chạy stack

### 3.1. Web + API (terminal 1)

```bash
pnpm dev
```

Turbo chạy song song:

- **Web** — http://localhost:5173 (Vite)
- **API** — http://localhost:3001 (Next.js)

Hot-reload tự động cho cả 2.

### 3.2. Bot (terminal 2)

```bash
cd apps/bot
uv run javits-bot
# hoặc: uv run python -m javits_bot
```

Bot polling Telegram, tương tác qua bot bạn đã tạo ở @BotFather.

### 3.3. (Tuỳ chọn) Caddy reverse proxy

Chỉ cần khi muốn test HTTPS hoặc routing giống prod:

```bash
docker compose up -d caddy
# Truy cập: https://localhost (web) · https://api.localhost (api)
```

---

## 4. Database tools

```bash
pnpm db:studio                     # Prisma Studio: http://localhost:5555
pnpm -F @javits/api db:reset       # Drop + re-migrate (DEV ONLY — mất sạch data)

# psql trực tiếp:
docker compose exec postgres psql -U javits -d javits
```

Khi sửa `apps/api/prisma/schema.prisma`:

```bash
pnpm -F @javits/api db:migrate     # prompt nhập tên migration
```

---

## 5. Quality gates trước khi commit

```bash
pnpm typecheck                     # tsc cho cả web + api
pnpm lint                          # ESLint
pnpm test                          # Vitest

# Bot riêng:
cd apps/bot
uv run ruff check .
uv run mypy
uv run pytest
```

---

## 6. Chạy full stack qua Docker (giống prod)

Build và chạy cả 5 service (web + api + bot + postgres + caddy):

```bash
docker compose up -d --build
docker compose logs -f api         # theo dõi log
docker compose down                # dừng toàn bộ
docker compose down -v             # dừng + xoá volume (mất DB!)
```

URL khi chạy full stack (mặc định `WEB_DOMAIN=localhost`):

- Web: https://localhost
- API: https://api.localhost

---

## 7. Troubleshooting

| Triệu chứng                          | Nguyên nhân thường gặp / fix                                            |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `pnpm dev` lỗi `DATABASE_URL`        | Host trong `.env` đang là `postgres` thay vì `localhost`                |
| Prisma `P1001: Can't reach database` | Postgres chưa lên: `docker compose up -d postgres && docker compose ps` |
| Web gọi API bị CORS                  | `VITE_API_BASE_URL` không khớp port API thật                            |
| Bot 401 khi gọi `/mcp/*`             | `BOT_INTERNAL_API_KEY` ≠ `INTERNAL_API_KEY`                             |
| `uv sync` lỗi Python                 | Python phải đúng 3.11.x — kiểm tra `apps/bot/.python-version`           |
| Port 3001/5173/5432 bị chiếm         | `lsof -i :3001` để tìm process, kill hoặc đổi port                      |
| Migration drift                      | `pnpm -F @javits/api db:reset` (DEV ONLY)                               |

---

## 8. Stop / cleanup

```bash
# Dừng dev (Ctrl+C ở mỗi terminal)
docker compose stop                # dừng infra, giữ data
docker compose down                # xoá container, giữ volume
docker compose down -v             # xoá luôn data (cẩn thận)

pnpm clean                         # xoá node_modules + build artifacts
```
