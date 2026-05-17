# Database

> Postgres 16 + Prisma 5. Quy ước, schema map, migration workflow, performance.

---

## 1. Tech & rationale

| Choice              | Lý do                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL 16**   | Mature, có pgvector cho embeddings (Phase 2), pg_trgm cho fuzzy search, jsonb cho metadata, multi-tenant friendly |
| **Prisma 5**        | Type-safe, migration tooling tốt, devex; chấp nhận trade-off raw SQL flexibility                                  |
| **Connection pool** | PgBouncer ở prod (transaction mode) — Prisma `?pgbouncer=true` connection string                                  |

**Không** dùng SQLite cho prod (đã loại) — đa user, vector search, concurrent writes.

---

## 2. Naming conventions

### 2.1 Tables

- **snake_case plural**: `users`, `refresh_tokens`, `habit_checkins`, `knowledge_nodes`
- Map từ Prisma model `PascalCase` qua `@@map("snake_case")`:
  ```prisma
  model HabitCheckin {
    @@map("habit_checkins")
  }
  ```

### 2.2 Columns

- **camelCase ở Prisma model** (đồng bộ với JSON ở API)
- DB column tự động snake_case qua `@map("column_name")` khi cần explicit:
  ```prisma
  passwordHash String @map("password_hash")
  ```
- Hoặc giữ camelCase ở DB (Prisma default) — dự án này **giữ camelCase** cho columns vì Prisma quote tự động và đồng bộ với code.

### 2.3 Primary keys

- **UUID v4**, kiểu `@db.Uuid`:
  ```prisma
  id String @id @default(uuid()) @db.Uuid
  ```
- KHÔNG dùng auto-increment int — leak count, hard to merge across regions.

### 2.4 Foreign keys

- Naming: `<resource>Id` (vd: `userId`, `categoryId`).
- Luôn có `onDelete` rule explicit:
  - `Cascade` — child không tồn tại được nếu thiếu parent (vd: `RefreshToken` → `User`).
  - `SetNull` — child sống độc lập (vd: `Expense.categoryId` → `Category`).
  - `Restrict` — chặn xóa parent khi còn child (rare).

### 2.5 Timestamps

Mọi bảng "thực thể" có:

```prisma
createdAt DateTime @default(now())
updatedAt DateTime @updatedAt
```

Không soft-delete mặc định — chỉ thêm `archivedAt DateTime?` cho bảng cần (vd: `Project.archivedAt`).

### 2.6 Enums

- Postgres enum (Prisma `enum`) — type-safe + searchable:
  ```prisma
  enum ExpenseSource { WEB BOT IMPORT }
  ```
- Khi enum có thể grow nhanh (vd: category) → dùng FK đến lookup table thay vì enum.

---

## 3. Multi-tenant scoping

**Mọi bảng có `userId` FK** (single-tenant per user model). Truy vấn **luôn**
filter `userId = currentUser.id`. Domain layer enforce:

```ts
// ❌ NEVER
db.expense.findMany({ where: { id } });

// ✅ ALWAYS
db.expense.findFirst({ where: { id, userId: ctx.userId } });
```

Khi multi-tenant org-level (Phase 4): thêm `orgId` ở mọi bảng, scope qua
middleware Prisma extension.

---

## 4. Indexes

Quy tắc:

1. Mọi FK có index (Prisma tự tạo unique index ở Postgres? KHÔNG — phải declare).
2. Tổ hợp index match query pattern, đặt cột có cardinality cao trước.
3. `DESC` index khi list sort theo `createdAt DESC`.

Ví dụ — `Expense`:

```prisma
@@index([userId, spentAt(sort: Desc)])  // list expenses của user, mới nhất trước
@@index([userId, categoryId])           // group by category
```

**Không** index thừa: mỗi index = thêm cost cho INSERT/UPDATE.

### 4.1 Pg trigram (full-text search nhẹ)

Cho field text cần fuzzy:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX notes_content_trgm_idx ON notes USING GIN (content gin_trgm_ops);
```

(Tạo qua migration SQL custom — Prisma chưa native support trigram.)

### 4.2 Partial index

Cho query có filter cố định (vd: chỉ active):

```sql
CREATE INDEX habits_active_idx ON habits (user_id) WHERE archived_at IS NULL;
```

---

## 5. Migrations

### 5.1 Workflow

- **Dev**: `pnpm -F @javits/api db:migrate` → tương tác đặt tên (`add_habit_table`).
- **CI/Prod**: `pnpm -F @javits/api db:deploy` → apply pending, không tạo mới.
- Migration files ở `apps/api/prisma/migrations/<timestamp>_<name>/migration.sql`.

### 5.2 Rules

- **Forward-only**. KHÔNG `migrate reset` ở prod.
- Backward-compat: migration không break code đang chạy:
  - Thêm column **nullable** trước, deploy code, rồi mới make NOT NULL ở migration sau.
  - Rename column: viết 2 migration (add new + backfill, sau khi code update mới drop old).
- Drop column / table: chỉ làm sau khi code đã ngừng dùng ≥ 1 release.
- Mỗi migration có comment SQL explain "why".

### 5.3 Custom SQL

Nếu cần raw SQL (extensions, partial indexes, triggers) → tạo migration empty:

```bash
pnpm -F @javits/api prisma migrate dev --create-only --name add_pg_trgm
```

Edit `migration.sql` thủ công, commit, apply lại.

### 5.4 Snapshots / backups

Prod: managed Postgres (Neon / RDS / Supabase) tự động daily snapshot + PITR
≥ 7 ngày. Pre-deploy migration: snapshot manual.

---

## 6. Schema overview

### 6.1 Hiện có (MVP)

```
User (id, email, passwordHash, name, createdAt, updatedAt)
  ├──< RefreshToken (id=jti, userId→User, tokenHash, expiresAt, revokedAt)
  ├──< Category (id, userId→User, name, icon, color)
  └──< Expense (id, userId, amount, currency, categoryId→Category, note, spentAt, source, createdAt)
```

Source of truth: [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

### 6.2 Roadmap

```
Phase 2:
  Goal (id, userId, title, description, targetDate, status, createdAt)
    └──< Milestone (id, goalId, title, dueDate, completedAt, order)

  Habit (id, userId, name, cadence: DAILY|WEEKLY, minAction, targetAction, archivedAt)
    ├──< HabitCheckin (id, habitId, date, action, source, note)
    └──< StreakFreeze (id, habitId, usedAt, reason)

  Project (id, userId, title, status, deadline, archivedAt)
    └──< Task (id, projectId, title, status, dueAt, completedAt, order)

  ReminderLog (id, userId, kind, sentAt, response, ladder_step)
  ActivityEvent (id, userId, kind, payload jsonb, occurredAt)

Phase 3:
  Note (id, userId, title, content markdown, tags, createdAt)
  NoteEmbedding (noteId, vector vector(1536), updatedAt)

  Image (id, userId, s3Key, width, height, mimetype, takenAt, createdAt)
  ImageTag (imageId, tag)
  ImageEmbedding (imageId, vector vector(512))

  KnowledgeNode (id, userId, kind: NOTE|EXPENSE|HABIT|GOAL|PROJECT|IMAGE,
                 refId, label, position jsonb)
  KnowledgeEdge (id, userId, fromNodeId, toNodeId, kind, weight, createdAt)

Phase 4:
  TelegramLink (id, userId, chatId, pairedAt)
  PairCode (code, userId, expiresAt, consumedAt)
```

---

## 7. Money type

```prisma
amount  Decimal @db.Decimal(14, 2)
currency String @db.Char(3) @default("VND")
```

- `Decimal(14, 2)`: max 999,999,999,999.99 — đủ cho cá nhân + vài thập kỷ.
- API trả `amount` **dưới dạng string** (xem [API.md §15](API.md)).
- Tính toán: domain layer dùng `Decimal` của Prisma, không float.

---

## 8. Datetimes

- **Storage**: `timestamptz` (Prisma `DateTime`).
- Không có `timestamp without timezone` — luôn UTC ở DB.
- App convert TZ ở edge (browser hoặc bot reply formatting).
- "Date-only" fields (vd: streak date) dùng `date` Postgres (Prisma `@db.Date`).

---

## 9. JSON / metadata

Khi schema thực sự fluid (vd: `ActivityEvent.payload`, `ReminderLog.context`):

```prisma
payload Json @db.JsonB
```

Quy tắc:

- Đặt tên field rõ ràng, validate Zod ở domain layer.
- KHÔNG nhồi business field vào jsonb để né migration — nếu field được query
  thường xuyên → promote thành column.
- Index jsonb path khi cần: `CREATE INDEX ... USING GIN (payload jsonb_path_ops);`

---

## 10. Vector search (Phase 3)

```prisma
generator client {
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  extensions = [vector]
}
```

```sql
-- migration custom
CREATE EXTENSION IF NOT EXISTS vector;
ALTER TABLE note_embeddings ADD COLUMN vector vector(1536);
CREATE INDEX ON note_embeddings USING ivfflat (vector vector_cosine_ops) WITH (lists = 100);
```

Embed model: chọn theo provider (Anthropic không có embedding endpoint
public — dùng OpenAI `text-embedding-3-small` 1536 dim, hoặc Gemini
`text-embedding-004` 768 dim → giảm `vector(768)` ở schema). Quyết định
provider embedding ở Phase 3.

---

## 11. N+1 avoidance

Pattern thường mắc:

```ts
// ❌ N+1
const habits = await db.habit.findMany();
for (const h of habits) {
  const last = await db.habitCheckin.findFirst({ where: { habitId: h.id } });
}

// ✅ include / select
const habits = await db.habit.findMany({
  include: {
    checkins: { take: 1, orderBy: { date: 'desc' } },
  },
});
```

Khi cần aggregate phức tạp → raw SQL `db.$queryRaw` (typed). Đừng cố nhồi
vào Prisma query phức tạp.

---

## 12. Transactions

Dùng `db.$transaction([...])` cho thao tác nhiều bảng phải atomic
(vd: refresh rotation = revoke + create). Thấy ở
[`apps/api/app/api/v1/auth/refresh/route.ts`](../apps/api/app/api/v1/auth/refresh/route.ts).

Cho long-running transaction (vd: create order + reduce stock):

```ts
await db.$transaction(
  async (tx) => {
    // ...
  },
  { isolationLevel: 'Serializable', timeout: 5000 },
);
```

---

## 13. Performance budget

| Op                               | Target  |
| -------------------------------- | ------- |
| Single-row read by id            | < 5ms   |
| List query (50 rows, indexed)    | < 30ms  |
| Auth login (incl. argon2 verify) | < 150ms |
| Health probe                     | < 20ms  |

Vượt budget → analyze: `EXPLAIN (ANALYZE, BUFFERS) <query>`.

---

## 14. Security

- **KHÔNG** lưu password plain — argon2id (xem [`apps/api/lib/auth/password.ts`](../apps/api/lib/auth/password.ts))
- **KHÔNG** lưu refresh token plain — sha256 hash trong `RefreshToken.tokenHash`
- **KHÔNG** lưu API keys / Telegram bot tokens trong DB. Dùng env / secret manager.
- PII (email, name): scope theo `userId`, không expose ra public route.
- Audit log (Phase 2): bảng `AuditLog` cho thay đổi nhạy cảm (auth, billing).

---

## 15. Local dev — quick reference

```bash
# Khởi DB
docker compose up -d postgres

# Apply schema
pnpm -F @javits/api db:migrate         # creates new migration interactively
pnpm -F @javits/api db:deploy          # applies pending only (CI/prod)

# Inspect
pnpm -F @javits/api db:studio          # GUI ở http://localhost:5555
psql $DATABASE_URL                      # CLI

# Reset (DEV ONLY — drops everything)
pnpm -F @javits/api db:reset
```

---

## 16. Adding a new model — checklist

- [ ] Quyết định: data **luôn scope userId** chưa? Nếu có, FK + index.
- [ ] PK uuid, tableName snake_case plural qua `@@map`.
- [ ] Timestamps `createdAt` / `updatedAt`.
- [ ] FK có `onDelete` explicit.
- [ ] Index match query patterns (xem domain code).
- [ ] Soft-delete cần thiết? → `archivedAt DateTime?` thay vì delete.
- [ ] Run `db:migrate` với tên đúng (`add_<thing>_table`).
- [ ] Update Schema overview (§6) trong file này.
- [ ] Update [`apps/api/SKILL.md`](../apps/api/SKILL.md) section "Module".
