# Deployment

## Production packaging — 3 application containers

| Image        | Source                        | Purpose                     |
| ------------ | ----------------------------- | --------------------------- |
| `javits-web` | `infra/docker/web.Dockerfile` | Static React build, nginx   |
| `javits-api` | `infra/docker/api.Dockerfile` | Next.js standalone server   |
| `javits-bot` | `infra/docker/bot.Dockerfile` | Python long-running process |

Postgres và Caddy là **infra**, không nằm trong 3 container app:

- Production thường dùng PostgreSQL managed (Supabase, RDS, Neon, ...).
- TLS có thể terminate ở Caddy/Nginx hoặc CDN/Load Balancer.

---

## Build local

```bash
docker compose build               # build cả 3 app + caddy
docker compose up -d               # chạy stack (5 services: 3 app + 2 infra)
docker compose logs -f api bot     # tail logs
```

Build riêng từng image:

```bash
docker build -f infra/docker/api.Dockerfile -t javits-api:latest .
docker build -f infra/docker/web.Dockerfile -t javits-web:latest \
  --build-arg VITE_API_BASE_URL=https://api.your-domain.com .
docker build -f infra/docker/bot.Dockerfile -t javits-bot:latest .
```

---

## Production checklist

- [ ] Generate strong secrets:
  ```bash
  openssl rand -base64 48   # JWT_SECRET, JWT_REFRESH_SECRET
  openssl rand -hex 32      # INTERNAL_API_KEY
  ```
- [ ] Đặt `NODE_ENV=production`.
- [ ] Cấu hình `WEB_DOMAIN`, `API_DOMAIN`, `ACME_EMAIL` cho Caddy.
- [ ] DB managed (snapshots, PITR enabled).
- [ ] S3 bucket private + signed URLs cho image.
- [ ] `INTERNAL_API_KEY` đồng bộ giữa `api` và `bot`.
- [ ] Migrations đã apply: `pnpm -F @javits/api db:deploy`.
- [ ] Bot dùng webhook (recommended cho prod) thay vì long polling.
- [ ] Restrict ports — chỉ expose 80/443 ra ngoài, mọi service khác trên docker network nội bộ.
- [ ] Log shipping (CloudWatch/Loki/Datadog).
- [ ] Backup automation cho DB + S3 versioning.
- [ ] Alert: Sentry/PagerDuty.

---

## Environment variables

Xem `.env.example` cho danh sách đầy đủ. Critical vars:

| Var                                | Required | Note                                       |
| ---------------------------------- | -------- | ------------------------------------------ |
| `DATABASE_URL`                     | ✅       | Postgres connection (api)                  |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | ✅       | API JWT signing                            |
| `INTERNAL_API_KEY`                 | ✅       | Shared bot ↔ api HMAC                      |
| `TELEGRAM_BOT_TOKEN`               | ✅       | Bot                                        |
| `LLM_PROVIDER` + matching API key  | ✅       | `anthropic` / `gemini` / `openai`          |
| `S3_*`                             | ⚠️       | Cần khi enable image upload                |
| `VITE_API_BASE_URL`                | ✅       | Build-time cho web — phải đúng domain prod |

---

## Updates / migrations

```bash
# Pull code mới
git pull

# Migrate DB (zero-downtime: chạy trước khi swap container)
docker compose run --rm api pnpm -F @javits/api db:deploy

# Rebuild + restart từng service (rolling)
docker compose build api && docker compose up -d --no-deps api
docker compose build bot && docker compose up -d --no-deps bot
docker compose build web && docker compose up -d --no-deps web
```

---

## Rollback

Mỗi build tag image có version (`javits-api:0.2.1`). Rollback:

```bash
docker compose up -d --no-deps api=javits-api:0.2.0
```

DB migrations: forward-only — viết migration mới để revert thay vì rollback Prisma.
