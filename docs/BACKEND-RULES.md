# BACKEND-RULES — Anti-Hallucination Reference for `apps/api`

> **READ THIS FIRST.** This file prevents AI agents (and humans) from:
>
> - importing files that don't exist
> - referencing functions/endpoints/tools never implemented
> - inventing conventions not agreed
> - confusing PLANNED with EXISTING
>
> **Default behavior**: when uncertain, **STOP and ASK**. Never write code
> referencing anything not listed in §3 (EXISTS) without explicit user approval.

---

## 0. How to use this file

Before writing or modifying code in `apps/api/`:

1. **Scan §1 (INVARIANTS)** — these are hard rules.
2. **Scan §2 (FORBIDDEN)** — these are common AI mistakes to never make.
3. **Verify the thing you're about to use is in §3 (EXISTS)**.
4. If it's only in §4 (PLANNED) → **STOP. Ask the user.**
5. If it's not mentioned anywhere → run §7 verification commands to confirm before generating code.

When generating code, **cite exact paths** for every claim
(e.g. _"reusing the JWT helper at `apps/api/lib/auth/jwt.ts:25`"_).

---

## 1. INVARIANTS — never violate

| #    | Rule                                                                                                                                                                                                                                                                                      | Reason                                  |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| I-1  | Route handlers contain **only**: parse + auth + delegate to domain + envelope. **No business logic in routes.**                                                                                                                                                                           | Testability, reuse between REST and MCP |
| I-2  | Domain functions must NOT import `next/server`, `NextRequest`, `NextResponse`, or any HTTP type.                                                                                                                                                                                          | Domain reusable from cron/workers       |
| I-3  | Domain functions accept `userId: string` as first arg. They must **not** read user from a context variable.                                                                                                                                                                               | Explicit data flow, audit-friendly      |
| I-4  | Every DB query must be scoped by `userId` — `findFirst({ where: { id, userId } })`, never `findUnique({ where: { id } })`.                                                                                                                                                                | Multi-tenant safety                     |
| I-5  | Errors thrown from domain must be `AppError` instances via `Errors.*` factory at `apps/api/lib/http/error.ts:18-29`. **No** `throw new Error(...)`.                                                                                                                                       | Status code mapping in `fail()`         |
| I-6  | All user input passes through a **Zod schema** before reaching DB. Schemas live in `apps/api/lib/domain/<feature>.ts` and are **shared** with MCP tools.                                                                                                                                  | Input validation parity                 |
| I-7  | LLM SDK packages (`@anthropic-ai/sdk`, `@google/generative-ai`, `openai`) are imported **only** in `apps/api/lib/llm/{anthropic,gemini,openai}.ts`. Anywhere else: use `getLLM()` from `apps/api/lib/llm/index.ts`.                                                                       | Provider portability                    |
| I-8  | Routes must `export const runtime = 'nodejs'`. Never `'edge'`. Reason: Prisma + argon2 + Node crypto are not edge-compatible.                                                                                                                                                             | Runtime correctness                     |
| I-9  | Every route handler is wrapped in `try { ... } catch (error) { return fail(error); }`.                                                                                                                                                                                                    | Uniform error envelope                  |
| I-10 | The MCP route at `apps/api/app/api/mcp/tools/[tool]/route.ts` consumes the request body **once via `req.text()`**, passes the raw string to `authenticateBot()`, then `JSON.parse()`s it. **Do not** call `req.json()` on this route — it consumes the body and breaks HMAC verification. | HMAC needs raw body                     |
| I-11 | Migrations are **forward-only**. Never `prisma migrate reset` in prod. Renames/drops require a 2-step deploy.                                                                                                                                                                             | Zero-downtime + rollback safety         |
| I-12 | Secrets, passwords, tokens, refresh tokens, INTERNAL_API_KEY, and request bodies on `/auth/*` routes are **never logged**.                                                                                                                                                                | Compliance / leak prevention            |

---

## 2. FORBIDDEN — common AI mistakes that ship bugs

| #    | Don't                                                                                     | Do instead                                                                                                                                                  |
| ---- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| F-1  | Don't invent error codes (`'EXPENSE_NOT_FOUND'`, `'AUTH_FAIL'`, etc.)                     | Use the **closed list** in `apps/api/lib/http/error.ts`. Adding a code = edit that file + update `docs/API.md §5`.                                          |
| F-2  | Don't write `console.log(...)` in production code.                                        | Use logger (currently `console.error` only for unhandled errors in `fail()`). Pino integration is **PLANNED — do not call `pino` yet**.                     |
| F-3  | Don't `import { tool } from '@/lib/mcp/tools/expense.add'` directly into a route handler. | Tools are accessed only via `getTool(name)` from the registry. Routes never import individual tool files.                                                   |
| F-4  | Don't add `.env` reading via `process.env.X` in app code.                                 | Add to `apps/api/lib/env.ts` Zod schema. Read via `import { env } from '@/lib/env'`.                                                                        |
| F-5  | Don't write raw SQL with string concatenation.                                            | Use Prisma. If raw SQL is genuinely needed, use `db.$queryRaw\`SELECT ... ${param}\`` (tagged template — Prisma escapes).                                   |
| F-6  | Don't add a Prisma `@@map` to `snake_case` for new models without checking convention.    | This project keeps **Prisma model PascalCase** + **table snake_case plural** via `@@map`. See `prisma/schema.prisma` (every model has `@@map`).             |
| F-7  | Don't change `output: 'standalone'` in `next.config.mjs`.                                 | Required for Docker multi-stage runtime.                                                                                                                    |
| F-8  | Don't enable Next.js Image Optimization or Server Components for this project.            | This is **API only** — `images: { unoptimized: true }` is intentional. No `'use client'` / `'use server'` — those are for App Router pages, not API routes. |
| F-9  | Don't bypass `authenticateUser` / `authenticateBot` "for testing".                        | Test with real tokens via test fixtures. Never `// TODO: auth` placeholders.                                                                                |
| F-10 | Don't add Zod `.passthrough()` or `.catchall()` to schemas.                               | Keep schemas strict — unknown fields must fail validation.                                                                                                  |
| F-11 | Don't wrap `fail(error)` in another try/catch.                                            | `fail()` already handles all error types.                                                                                                                   |
| F-12 | Don't write `parseInt(req.searchParams.get('limit')                                       |                                                                                                                                                             | '10')`. | Use `z.coerce.number()` in a Zod schema, parse the URLSearchParams object as one go. See `app/api/v1/expenses/route.ts:GET`. |
| F-13 | Don't add a "global error handler" or Next.js `error.tsx`.                                | API responses use `fail(error)`; `error.tsx` is a UI-layer concept.                                                                                         |
| F-14 | Don't reuse `RefreshToken.id` as anything other than the JWT `jti`.                       | The `id` column **is** the jti by convention. See `app/api/v1/auth/signup/route.ts`.                                                                        |
| F-15 | Don't introduce `DELETE` HTTP method without considering soft-delete first.               | Most resources use `archivedAt` field, not row deletion.                                                                                                    |

---

## 3. EXISTS — current code state (verified at last update)

> When in doubt, run `find apps/api -type f` to confirm reality vs. this list.

### 3.1 Configuration files

| Path                       | Purpose                                                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/package.json`    | `@javits/api` workspace, scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:migrate`, `db:deploy`, `db:reset`, `db:studio`, `prisma:generate` |
| `apps/api/tsconfig.json`   | strict mode, `noUncheckedIndexedAccess`, alias `@/*` → `./*`                                                                                                  |
| `apps/api/next.config.mjs` | `output: 'standalone'`, `serverComponentsExternalPackages: ['@prisma/client', '@node-rs/argon2']`                                                             |
| `apps/api/next-env.d.ts`   | auto-gen — do not edit                                                                                                                                        |
| `apps/api/.eslintrc.cjs`   | extends `next/core-web-vitals`                                                                                                                                |
| `apps/api/middleware.ts`   | adds security headers to `/api/*` (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)                                              |

### 3.2 Database (Prisma)

`apps/api/prisma/schema.prisma` defines exactly:

- **Models**: `User`, `RefreshToken`, `TelegramLink`, `PairCode`, `Category`, `Expense`
- **Enums**: `ExpenseSource` (values: `WEB`, `BOT`, `IMPORT`)
- **Generator**: `prisma-client-js` with `binaryTargets = ["native", "linux-musl-openssl-3.0.x"]`
- **Datasource**: `postgresql`, no extensions enabled yet (no `pgvector`, no `pg_trgm`)

`Category` carries: `id`, `userId`, `name`, `code` (nullable, unique per user — set only for the 6 defaults seeded at signup), `icon`, `color`, `targetPercent` (nullable, suggested 0-100% of monthly income).

Anything else (Habit, Goal, Project, Note, Image, KnowledgeNode, ReminderLog, ActivityEvent) → **§4 PLANNED — DOES NOT EXIST**.

### 3.3 Library layer (`apps/api/lib/`)

| Path                            | Exports                                                                                                                                                                                                                                                                                                             | Notes                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `lib/env.ts`                    | `env`, `Env`                                                                                                                                                                                                                                                                                                        | Zod-validated env, throws at module load                                                 |
| `lib/db.ts`                     | `db` (PrismaClient singleton)                                                                                                                                                                                                                                                                                       | HMR-safe global                                                                          |
| `lib/http/error.ts`             | `AppError`, `Errors` (factory: `badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `unprocessable`, `rateLimit`, `internal`)                                                                                                                                                                         | Closed list — adding requires editing this file                                          |
| `lib/http/response.ts`          | `ok(data, init?)`, `fail(error)`                                                                                                                                                                                                                                                                                    | Maps `AppError` → status, `ZodError` → 400, else → 500                                   |
| `lib/auth/jwt.ts`               | `signAccess`, `signRefresh`, `verifyAccess`, `verifyRefresh`, types `AccessClaims`, `RefreshClaims`                                                                                                                                                                                                                 | HS256, jose                                                                              |
| `lib/auth/password.ts`          | `hashPassword`, `verifyPassword`                                                                                                                                                                                                                                                                                    | argon2id via `@node-rs/argon2`                                                           |
| `lib/auth/hmac.ts`              | `sign(opts)`, `verify(opts)`, type `HmacHeaders`                                                                                                                                                                                                                                                                    | Canonical: `METHOD\n PATH\n TS\n sha256(body)`                                           |
| `lib/auth/context.ts`           | `authenticateUser(req)` → `{userId, email}`, `authenticateBot(req, bodyText)` → `{userId}`, type `UserContext`                                                                                                                                                                                                      |                                                                                          |
| `lib/domain/expense.ts`         | `createExpenseSchema`, `listExpensesSchema`, `classifiedExpenseSchema`, `smartAddExpenseSchema`, types `CreateExpenseInput`, `ListExpensesInput`, `ClassifiedExpense`, `SmartAddExpenseInput`, `ExpenseCategoryCode`, functions `createExpense`, `listExpenses`, `getExpense`, `classifyExpense`, `smartAddExpense` | `classifyExpense`/`smartAddExpense` use the user's BYOK LLM config                       |
| `lib/domain/category.ts`        | `DEFAULT_CATEGORIES` (closed list of 6 codes), type `DefaultCategory`, function `seedDefaultCategories(userId)`                                                                                                                                                                                                     | Idempotent (`skipDuplicates: true`); called from signup + Google callback when `isNew`   |
| `lib/domain/settings.ts`        | `llmProviderSchema`, `upsertLlmConfigSchema`, types `LlmProviderInput`, `UpsertLlmConfigInput`, `LlmConfigView`, `LlmCredentials`, functions `getLlmConfig`, `upsertLlmConfig`, `deleteLlmConfig`, `getLlmCredentials`                                                                                              | API key encrypted via `lib/auth/crypto.ts`; `getLlmCredentials` is the only decrypt path |
| `lib/domain/auth.ts`            | `issueSession`, `findOrCreateGoogleUser`, types `SessionTokens`, `ResolvedGoogleUser`                                                                                                                                                                                                                               | `findOrCreateGoogleUser` returns `isNew` flag for downstream seeding                     |
| `lib/auth/crypto.ts`            | `encryptSecret`, `decryptSecret`, `hintFromSecret`                                                                                                                                                                                                                                                                  | AES-256-GCM with `LLM_CONFIG_ENC_KEY` master key                                         |
| `lib/llm/types.ts`              | types: `LLMRole`, `LLMMessage`, `GenerateInput`, `GenerateUsage`, `GenerateOutput`, `StreamChunk`, `LLMProviderName`, `LLMProvider`                                                                                                                                                                                 |                                                                                          |
| `lib/llm/anthropic.ts`          | `AnthropicProvider` class                                                                                                                                                                                                                                                                                           | `generate()` only — **no `generateStream` yet**                                          |
| `lib/llm/gemini.ts`             | `GeminiProvider` class                                                                                                                                                                                                                                                                                              | `generate()` only                                                                        |
| `lib/llm/openai.ts`             | `OpenAIProvider` class                                                                                                                                                                                                                                                                                              | `generate()` only                                                                        |
| `lib/llm/index.ts`              | `getLLM()`, `getLLMForUser(userId)`, `_resetLLMInstance()`, re-exports types                                                                                                                                                                                                                                        | Lazy singleton (env). Per-user via `getLLMForUser` reads `UserLlmConfig`                 |
| `lib/mcp/define.ts`             | `defineTool({...})`, types `ToolDef`, `ToolContext`                                                                                                                                                                                                                                                                 |                                                                                          |
| `lib/mcp/registry.ts`           | `getTool(name)`, `listTools()`, re-exports `defineTool`, `ToolDef`, `ToolContext`                                                                                                                                                                                                                                   |                                                                                          |
| `lib/mcp/tools/index.ts`        | `tools` (ReadonlyArray\<ToolDef\>)                                                                                                                                                                                                                                                                                  | Add new tool by editing this list                                                        |
| `lib/mcp/tools/expense.add.ts`  | `expenseAdd`                                                                                                                                                                                                                                                                                                        |                                                                                          |
| `lib/mcp/tools/expense.list.ts` | `expenseList`                                                                                                                                                                                                                                                                                                       |                                                                                          |

### 3.4 Routes (`apps/api/app/api/`)

| Path                                | HTTP methods                 | Auth                     |
| ----------------------------------- | ---------------------------- | ------------------------ |
| `app/api/health/route.ts`           | `GET`                        | none                     |
| `app/api/v1/auth/signup/route.ts`   | `POST`                       | none                     |
| `app/api/v1/auth/login/route.ts`    | `POST`                       | none                     |
| `app/api/v1/auth/refresh/route.ts`  | `POST`                       | none (refresh in body)   |
| `app/api/v1/auth/logout/route.ts`   | `POST`                       | none (best-effort)       |
| `app/api/v1/expenses/route.ts`      | `GET`, `POST`                | JWT (`authenticateUser`) |
| `app/api/v1/settings/llm/route.ts`  | `GET`, `PUT`, `DELETE`       | JWT (`authenticateUser`) |
| `app/api/mcp/tools/[tool]/route.ts` | `GET` (only `_list`), `POST` | HMAC (`authenticateBot`) |

> No other routes exist. `cron/`, `webhooks/`, individual resource routes (`expenses/[id]`, `habits/`, etc.) are **§4 PLANNED**.

### 3.5 MCP tools registered (the closed list)

Source of truth: `apps/api/lib/mcp/tools/index.ts`.

export const tools = [expenseAdd, expenseList, expenseSmartAdd, expenseSmartAddImage];
```

| Tool name                 | Schema                                        | Handler                                                                                                             |
| ------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `expense.add`             | `createExpenseSchema` (lib/domain/expense.ts) | `createExpense`                                                                                                     |
| `expense.list`            | `listExpensesSchema`                          | `listExpenses` (mapped to `{items: [...]}`)                                                                         |
| `expense.smart_add`       | `smartAddExpenseSchema`                       | `smartAddExpense` — calls user's LLM, parses `{amount, category_code, note}`, resolves to category, inserts expense |
| `expense.smart_add_image` | `smartAddImageExpenseSchema`                  | `smartAddExpenseFromImage` — parses base64 receipt/item photo via LLM Vision, resolves and inserts expense          |

If a request asks for `habit.checkin` / `auth.telegram_pair` / `goal.add` / etc. — **the tool is not registered. Refuse to call it.**

### 3.6 Error codes (closed list)

From `apps/api/lib/http/error.ts`:

```
BAD_REQUEST · UNAUTHORIZED · FORBIDDEN · NOT_FOUND · CONFLICT
UNPROCESSABLE · RATE_LIMITED · INTERNAL
```

Plus `VALIDATION_ERROR` (Zod) — set automatically by `fail()`.

Do not invent new codes without editing `error.ts`.

### 3.7 Environment variables consumed

Source of truth: `apps/api/lib/env.ts`. Adding a var = edit that schema.

```
NODE_ENV  PORT  DATABASE_URL
JWT_SECRET  JWT_REFRESH_SECRET  JWT_ACCESS_TTL  JWT_REFRESH_TTL
INTERNAL_API_KEY  INTERNAL_API_KEY_ID
LLM_CONFIG_ENC_KEY  (AES-256-GCM master key for BYOK; 64 hex chars)
LLM_PROVIDER  ANTHROPIC_API_KEY  GEMINI_API_KEY  OPENAI_API_KEY
LLM_MODEL_COACH  LLM_MODEL_ROUTER
```

If you reference any other `process.env.X` in code → **STOP. Add to schema first.**

---

## 4. PLANNED — DOES NOT EXIST YET

The following are **referenced** in higher-level docs (ARCHITECTURE.md, Database.md
roadmap, Bot.md) but **NOT implemented**. Do not import, call, or assume their
existence. To use any of them, **propose first → user approves → then implement**.

### 4.1 Domain modules NOT implemented

- `lib/domain/habit.ts`
- `lib/domain/goal.ts`
- `lib/domain/project.ts`
- `lib/domain/note.ts`
- `lib/domain/image.ts`
- `lib/domain/knowledge.ts`
- `lib/domain/reminder.ts`
- `lib/domain/coach.ts`

### 4.2 Routes NOT implemented

- `app/api/v1/habits/**`
- `app/api/v1/goals/**`
- `app/api/v1/projects/**`
- `app/api/v1/notes/**`
- `app/api/v1/images/**`
- `app/api/v1/graph/**`
- `app/api/cron/**`
- `app/api/webhooks/**`
- Individual resource routes like `app/api/v1/expenses/[id]/route.ts`

### 4.3 MCP tools NOT registered

- `habit.checkin`, `habit.list`, `habit.streak`, `habit.freeze`
- `goal.add`, `goal.list`, `goal.update`, `goal.progress`
- `project.add`, `project.list`, `project.update_status`
- `note.add`, `note.search`
- `image.upload`, `image.list_graph`
- `auth.telegram_pair`, `auth.telegram_lookup`
- `coach.weekly_review`, `coach.reflect`, `coach.get_context`
- `reminder.log`, `reminder.snooze`

### 4.4 Infrastructure NOT wired

- **Pino logging** — code uses `console.error` only. Don't import `pino`.
- **Redis / BullMQ** — no queue. Don't import.
- **OpenTelemetry** — no tracing. Don't import.
- **Sentry** — no error tracking SDK. Don't import.
- **Rate limiting** — no implementation. `Errors.rateLimit()` factory exists but is unused.
- **Idempotency middleware** — described in `docs/API.md §9` but not implemented.
- **OpenAPI / Postman generation** — not set up.
- **pgvector / pg_trgm extensions** — not enabled in schema. Don't write `vector(N)` columns.
- **Soft-delete `archivedAt`** — no model uses it yet.
- **Background workers** — no `apps/worker` package.
- **CSRF middleware** — not implemented (auth uses Bearer header, CSRF n/a for now).
- **CORS at app level** — handled at Caddy edge only; do not add `Access-Control-*` in routes.
- **Refresh as cookie** — current implementation returns refresh in JSON body. If switching to httpOnly cookie, must also add CSRF. Do not change without user approval.

### 4.5 Documentation aspirations

The following appear in `docs/API.md` / `docs/Database.md` / `docs/ARCHITECTURE.md`
as design intent but are **not enforced in code**:

- Cursor pagination format (`cursor` opaque base64) — current code uses simple `limit`+`from`+`to`.
- `Idempotency-Key` header
- `X-Cron-Secret` header
- `X-Request-Id` middleware

When implementing one of these, the doc becomes the contract — match it exactly.

---

## 5. Naming — closed lists

### 5.1 URL paths

- `/api/v1/<resource>` — REST for web (resource = plural noun).
- `/api/v1/<resource>/<id>` — single resource.
- `/api/v1/<resource>/<id>/<action>` — action on resource (rare; prefer PATCH).
- `/api/mcp/tools/<name>` — single dispatcher path; the only MCP shape.
- `/api/health` — single literal path.
- No trailing slash. Multi-word: `kebab-case` (e.g. `/api/v1/knowledge-nodes` when added).

### 5.2 MCP tool names

Pattern: `<resource>.<action>`. Allowed actions:
`add`, `list`, `get`, `update`, `remove`, `checkin`, `freeze`, `pair`, `lookup`, `search`, `progress`, `weekly_review`, `reflect`, `get_context`.

If the action you need is not in this list → propose first.

### 5.3 Zod schema names

- `<verb><Entity>Schema` for input — e.g. `createExpenseSchema`, `listExpensesSchema`.
- Type alias: `<Verb><Entity>Input` — `CreateExpenseInput`.
- Re-export both from the domain module.

### 5.4 Domain function names

- `createX`, `listX`, `getX`, `updateX`, `removeX`, `<verb>X`.
- Don't prefix with `do`/`handle`/`exec`.
- Async suffix: never (everything is async — implicit).

---

## 6. Adding a feature — recipe (with verification gates)

> Each numbered step has a **VERIFY** gate. Don't proceed past a failing verify.

### Step 1 — Schema (Prisma)

File: `apps/api/prisma/schema.prisma`.

Add models. Each model **must**:

- Have `id String @id @default(uuid()) @db.Uuid`
- Have `userId String @db.Uuid` + relation to `User` with `onDelete: Cascade`
- Have `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt`
- Have `@@map("snake_case_plural")`
- Have at least one `@@index([userId, ...])` matching expected query

**VERIFY**: `cd apps/api && pnpm prisma format && pnpm prisma validate`. Both must pass.

### Step 2 — Migration

```bash
pnpm -F @javits/api db:migrate
# When prompted, name: add_<feature>_table  (snake_case)
```

**VERIFY**: file appears at `apps/api/prisma/migrations/<timestamp>_add_<feature>_table/migration.sql`. Open and read it — confirm SQL matches intent.

### Step 3 — Domain module

File: `apps/api/lib/domain/<feature>.ts`. Export:

- Zod schemas (e.g. `<verb><Feature>Schema`)
- Type aliases (`<Verb><Feature>Input`)
- Pure async functions accepting `userId: string` first.
- Throw via `Errors.*` only.

**VERIFY**: `pnpm -F @javits/api typecheck` passes. No imports of `next/server`, `NextRequest`, `NextResponse`.

### Step 4 — REST route

File: `apps/api/app/api/v1/<feature>/route.ts`.
Skeleton (copy verbatim and adapt):

```ts
import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { fail, ok } from '@/lib/http/response';
import {} from /* schemas + functions */ '@/lib/domain/<feature>';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const input = mySchema.parse(await req.json());
    const result = await myDomainFn(userId, input);
    return ok({ result });
  } catch (error) {
    return fail(error);
  }
}
```

**VERIFY**: `pnpm -F @javits/api lint` and `pnpm -F @javits/api typecheck` pass.

### Step 5 — MCP tool (if bot needs it)

File: `apps/api/lib/mcp/tools/<feature>.<action>.ts`.

```ts
import { defineTool } from '../define';
import { mySchema, myFn } from '../../domain/<feature>';

export const myTool = defineTool({
  name: '<feature>.<action>',
  description: '...',
  schema: mySchema,
  handler: async (ctx, input) => myFn(ctx.userId, input),
});
```

Then **append to** `apps/api/lib/mcp/tools/index.ts#tools`.

**VERIFY**: `curl -fsS http://localhost:3001/api/mcp/tools/_list` includes your tool name.

### Step 6 — Test

File: `apps/api/lib/domain/<feature>.test.ts` (Vitest). Cover:

- Happy path
- `userId` scoping (function called with wrong userId returns notFound)
- Validation failures throw correctly

**VERIFY**: `pnpm -F @javits/api test` passes.

### Step 7 — Update docs

- Add table row to **§3 EXISTS** in this file (BACKEND-RULES.md).
- Remove from **§4 PLANNED**.
- Update `apps/api/SKILL.md#Module hiện có`.
- If schema changed: update `docs/Database.md §6.1`.

**Skipping this step is a violation of I-1 spirit** — docs becomes stale = future hallucinations.

---

## 7. Verification commands (run these to fight hallucination)

Before generating code claiming `X` exists:

```bash
# Does file X exist?
test -f apps/api/<path> && echo OK || echo MISSING

# Does domain module export Y?
grep -n "export.*\bY\b" apps/api/lib/domain/<feature>.ts

# Is MCP tool Z registered?
grep -n "name: '<tool>'" apps/api/lib/mcp/tools/*.ts

# Are env vars used in code declared in env schema?
grep -rn "process\.env\." apps/api/lib apps/api/app | grep -v lib/env.ts

# What routes exist?
find apps/api/app/api -name route.ts -type f

# What domain modules exist?
ls apps/api/lib/domain/

# What MCP tools are registered?
grep "expenseAdd\|expenseList" apps/api/lib/mcp/tools/index.ts
```

If a verification fails → the thing you assumed is **not real**. Stop and ask.

---

## 8. When in doubt — escalation path

```
Is the thing in §3 EXISTS?
   ├─ Yes → use it as documented.
   └─ No → Is it in §4 PLANNED?
              ├─ Yes → STOP. Tell user "X is planned, not implemented. Want me to scaffold it now?"
              └─ No → Run §7 verify commands.
                        ├─ Confirms exists → update §3 (doc was stale).
                        └─ Confirms missing → ASK user before proceeding.
```

**Never** silently invent. Better to ask than to ship code that imports
nothing.
