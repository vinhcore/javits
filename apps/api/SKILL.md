# `@javits/api` — Backend (Next.js 14, API only)

> Đọc file này trước khi sửa code trong `apps/api/`.
>
> **Đồng thời bắt buộc** đọc [`docs/BACKEND-RULES.md`](../../docs/BACKEND-RULES.md)
> — anti-hallucination ref (§3 EXISTS / §4 PLANNED). Nếu mâu thuẫn,
> BACKEND-RULES.md là ground truth.

## 1. Vai trò

**Single source of truth** cho business logic.

- REST cho web client (JWT) — `app/api/v1/*`
- MCP-style tool endpoints cho bot (HMAC) — `app/api/mcp/tools/[tool]`
- Cron jobs (sẽ thêm) — `app/api/cron/*`
- Health probe — `app/api/health`

## 2. Layers (đừng đảo)

```
app/api/*      → route handler (parse + auth + delegate)
   ↓
lib/domain/*   → business logic (pure, có schema, có test)
   ↓
lib/db.ts      → Prisma client (singleton)
```

`lib/llm/*` được gọi **từ domain** (vd: coaching, intent classification),
không phải trực tiếp từ route.

## 3. Hard rules

1. **KHÔNG** import `@anthropic-ai/sdk` / `@google/generative-ai` / `openai` ngoài `lib/llm/*`. Dùng `getLLM()`.
2. **KHÔNG** đặt business logic trong route handler. Route = parse → auth → delegate to domain → respond.
3. Mọi route phải có `try/catch + fail(error)` ở ngoài cùng. Không leak stack ra client.
4. Mọi user input PHẢI validated bằng Zod schema (định nghĩa ở `lib/domain/<feature>.ts` và re-use ở MCP tool).
5. **KHÔNG log password/secret/token.** Pino redact (sẽ setup) bắt các path nhạy cảm.
6. Route export `runtime = 'nodejs'` (không edge — cần Prisma + crypto + argon2).

## 4. Auth model

| Endpoint pattern   | Auth                                                       | Helper                           |
| ------------------ | ---------------------------------------------------------- | -------------------------------- |
| `/api/v1/*`        | JWT (Authorization: Bearer ... hoặc cookie `access_token`) | `authenticateUser(req)`          |
| `/api/mcp/tools/*` | HMAC + `X-User-Id`                                         | `authenticateBot(req, bodyText)` |
| `/api/cron/*`      | Cron secret header (sẽ thêm)                               | TBD                              |
| `/api/health`      | none                                                       | —                                |

**HMAC canonical string** (xem `lib/auth/hmac.ts`):

```
METHOD\nPATH\nTIMESTAMP\nsha256(BODY)
```

Bot Python (`apps/bot/.../mcp_client/`) phải implement đúng cùng spec.

## 5. Add new feature — recipe

1. **Domain**: tạo `lib/domain/<feature>.ts`. Export Zod schemas + functions. Throw `AppError` qua `Errors.*`. Không dùng NextRequest/NextResponse.
2. **REST**: tạo `app/api/v1/<feature>/route.ts`. Pattern:
   ```ts
   try {
     const { userId } = await authenticateUser(req);
     const input = mySchema.parse(await req.json());
     const result = await myDomainFn(userId, input);
     return ok({ result });
   } catch (error) {
     return fail(error);
   }
   ```
3. **MCP**: tạo `lib/mcp/tools/<feature>.<action>.ts` với `defineTool({...})`. Re-export từ `lib/mcp/tools/index.ts`.
4. **Schema DB**: nếu cần, edit `prisma/schema.prisma` → `pnpm db:migrate -- --name <change>`.
5. **Test**: `lib/domain/<feature>.test.ts` (Vitest).

## 6. LLM usage (khi domain cần)

```ts
import { getLLM } from '@/lib/llm';
import { env } from '@/lib/env';

const llm = getLLM();
const out = await llm.generate({
  model: env.LLM_MODEL_COACH,
  messages: [
    { role: 'system', content: 'Bạn là AI coach...' },
    { role: 'user', content: prompt },
  ],
  temperature: 0.7,
  maxTokens: 800,
});
```

`getLLM()` chọn provider theo `LLM_PROVIDER` env. Đổi provider không cần đổi domain code.

## 7. Run

```bash
# Từ apps/api/ (loads ../../.env via dotenv-cli):
pnpm dev               # http://localhost:3001
pnpm db:migrate        # interactive — tạo migration
pnpm db:deploy         # CI/prod — apply pending migrations
pnpm db:studio         # GUI cho DB
pnpm test              # vitest
pnpm typecheck         # tsc --noEmit
pnpm build             # prisma generate + next build (standalone)
```

## 8. Error envelope

Success:

```json
{ "ok": true, "data": <T> }
```

Failure:

```json
{ "ok": false, "error": { "code": "BAD_REQUEST", "message": "...", "details": {...}? } }
```

HTTP status được set theo `AppError.statusCode` hoặc 400 (Zod) / 500 (unhandled).

## 9. Module hiện có

- `auth` (signup, login, refresh, logout)
- `expense` (REST + MCP: `expense.add`, `expense.list`)

## 10. Module sẽ thêm (theo roadmap)

`habit` (checkin, streak, freeze) → `goal` → `project / task` → `note` (vector search) →
`image` (S3 upload) → `knowledge_node / edge` (graph) → `reminder` (cron + adaptive) → `coach` (LLM weekly review).
