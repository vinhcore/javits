# API Conventions

> Quy ước REST + MCP cho `apps/api`. Mọi route mới **phải** tuân theo.
> File này là single source of truth — PR vi phạm sẽ bị reject.

---

## 1. Base layout

| Prefix             | Audience                               | Auth                                                         |
| ------------------ | -------------------------------------- | ------------------------------------------------------------ |
| `/api/v1/*`        | Web client (browser)                   | JWT (`Authorization: Bearer …` hoặc cookie `access_token`)   |
| `/api/mcp/tools/*` | Bot (server-to-server)                 | HMAC (`X-Key-Id`, `X-Timestamp`, `X-Signature`, `X-User-Id`) |
| `/api/cron/*`      | Scheduler (internal)                   | Static cron secret (`X-Cron-Secret`)                         |
| `/api/webhooks/*`  | External providers (Telegram, Stripe…) | Provider-specific signature                                  |
| `/api/health`      | Probes                                 | Public, không auth                                           |

Versioning: **breaking changes → bump `v1` → `v2`**. Non-breaking (thêm field
optional, thêm endpoint) vẫn ở `v1`. Không deprecate trước 6 tháng.

---

## 2. Envelope — uniform success/error shape

**Success**:

```json
{ "ok": true, "data": <T> }
```

**Error**:

```json
{
  "ok": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Human-readable, en or vi",
    "details": { "field": "specific issue" } // optional
  }
}
```

**Lý do**: client kiểm tra `if (!json.ok) handleError(json.error)` ngắn gọn;
không đoán shape khi response 4xx/5xx. HTTP status vẫn được set đúng (xem §4).

**Implement**: dùng helpers `ok(data)` / `fail(error)` từ
[`apps/api/lib/http/response.ts`](../apps/api/lib/http/response.ts) — không
trả `NextResponse.json` trực tiếp.

---

## 3. Authentication

### 3.1 Web → API (JWT)

- **Access token**: HS256, TTL 15 phút (`JWT_ACCESS_TTL`).
- **Refresh token**: HS256, TTL 30 ngày (`JWT_REFRESH_TTL`), one-time, **rotated** mỗi lần dùng.
- Refresh token **hash** lưu DB (`refresh_tokens.token_hash`); JWT plain chỉ ở client.
- Refresh endpoint: revoke old + issue new pair atomically (single transaction).
- Logout: revoke refresh token (best-effort 200).

Headers:

```
Authorization: Bearer <access_token>
```

### 3.2 Bot → API (HMAC)

Canonical string:

```
METHOD\nPATH\nTIMESTAMP\nsha256(BODY)
```

- `METHOD`: uppercase (`POST`)
- `PATH`: pathname only, **không** kèm query string
- `TIMESTAMP`: ms epoch as string
- `BODY`: raw body bytes — **client không được reformat sau khi sign**
  (compact JSON, `separators=(",", ":")`, `ensure_ascii=False`)

Signature:

```
hex(HMAC-SHA256(INTERNAL_API_KEY, canonical))
```

Headers:

```
X-Key-Id: key_default          # cho phép rotation key sau này
X-Timestamp: 1730000000000
X-Signature: <hex>
X-User-Id: <user-uuid>         # acting-as-user — bot serve nhiều user
Content-Type: application/json
```

Server reject nếu:

- `keyId` không match (rotation: support cả 2 trong period chuyển)
- `|now - timestamp| > 5 phút` (clock skew)
- Signature mismatch (timing-safe compare)
- `X-User-Id` rỗng cho tool yêu cầu user context

### 3.3 Cron (sẽ thêm)

Header: `X-Cron-Secret: <CRON_SECRET>` — static, length ≥ 32, rotation hàng quý.

---

## 4. HTTP status codes — chuẩn dùng

| Status | Khi nào                                          | `error.code` mặc định              |
| ------ | ------------------------------------------------ | ---------------------------------- |
| 200    | Read OK                                          | —                                  |
| 201    | Resource created                                 | —                                  |
| 202    | Accepted, async work queued                      | —                                  |
| 204    | No content                                       | —                                  |
| 400    | Body malformed, schema fail (Zod)                | `BAD_REQUEST` / `VALIDATION_ERROR` |
| 401    | Missing/invalid auth                             | `UNAUTHORIZED`                     |
| 403    | Authed nhưng không quyền                         | `FORBIDDEN`                        |
| 404    | Resource không tồn tại / path sai                | `NOT_FOUND`                        |
| 409    | Conflict (email duplicate, optimistic lock fail) | `CONFLICT`                         |
| 422    | Semantically invalid (vd: due_date < created_at) | `UNPROCESSABLE`                    |
| 429    | Rate limit                                       | `RATE_LIMITED`                     |
| 5xx    | Server bug                                       | `INTERNAL`                         |

**Không** dùng 200 + `{ok:false}` cho lỗi — vẫn phải set HTTP status đúng.
Lý do: middleware/proxy/log dựa vào HTTP status để metric.

---

## 5. Error codes — danh sách closed

Dùng các code cố định để client `switch(code)` được. Khi cần code mới:
thêm vào `Errors` ở [`apps/api/lib/http/error.ts`](../apps/api/lib/http/error.ts).

| `code`             | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| `BAD_REQUEST`      | Body malformed                                                 |
| `VALIDATION_ERROR` | Zod schema fail (kèm `details.fieldErrors`)                    |
| `UNAUTHORIZED`     | JWT/HMAC invalid hoặc thiếu                                    |
| `FORBIDDEN`        | Authed nhưng không quyền (vd: user A đụng resource của user B) |
| `NOT_FOUND`        | Resource không tồn tại                                         |
| `CONFLICT`         | Duplicate, version conflict                                    |
| `UNPROCESSABLE`    | Invariant rule fail                                            |
| `RATE_LIMITED`     | Quota exceeded                                                 |
| `INTERNAL`         | Unhandled error                                                |
| `NETWORK_ERROR`    | (client-side) — không từ server                                |

---

## 6. Naming conventions

### 6.1 URLs

- Resource là **plural noun**: `/expenses`, `/habits`, `/projects`
- Sub-resource: `/expenses/{id}/comments`
- Action verbs hiếm dùng — chỉ khi không fit CRUD: `/sessions/refresh`, `/habits/{id}/checkin`
- Không trailing slash
- Không dùng `_underscore_` hay camelCase trong path — kebab nếu cần multi-word: `/knowledge-nodes`

### 6.2 JSON keys

- **camelCase** (`spentAt`, `categoryId`, `passwordHash`)
- ISO date strings cho timestamp (`spentAt: "2026-05-09T10:30:00.000Z"`)
- Số tiền: **stringified decimal** trong JSON (`"amount": "50000.00"`) để tránh
  float precision issue ở client. Format ở server bằng `Decimal.toString()`.
- Booleans: `is*` / `has*` / `can*` (`isArchived`, `hasUnreadNotes`)
- Enum values: `UPPER_SNAKE_CASE` (`source: "BOT"`)

### 6.3 Query params

- `snake_case`? Không — dùng camelCase đồng nhất với body. (`?spentFrom=…&spentTo=…&limit=20`)

### 6.4 Tool names (MCP)

- Pattern: `<resource>.<action>` — `expense.add`, `habit.checkin`, `goal.update`
- Action chuẩn: `add` / `list` / `get` / `update` / `remove` (KHÔNG `delete` —
  Python keyword); riêng tool ngữ cảnh thì verb riêng: `streak.freeze`,
  `coach.weekly_review`.

---

## 7. Pagination

**Mặc định**: cursor-based với `limit` + `cursor`:

Request:

```
GET /api/v1/expenses?limit=50&cursor=<opaque>
```

Response:

```json
{
  "ok": true,
  "data": {
    "items": [...],
    "nextCursor": "eyJzcGVudEF0IjoiMjAyNi0wNS0wOFQwMDowMCJ9"
  }
}
```

- `limit`: default 50, max 200. Validate bằng Zod.
- `cursor`: opaque base64-encoded JSON `{ spentAt, id }` (composite). Server giải mã & dùng.
- `nextCursor` null → hết dữ liệu.

**Không** dùng offset pagination cho list lớn (perf trên page sâu). Chỉ dùng
khi user explicitly yêu cầu jump page (vd: admin table) — trong trường hợp đó:
`?page=N&pageSize=…` + response include `total`.

Sort default: `spentAt DESC, id DESC` (deterministic — phải có tie-breaker).

---

## 8. Filtering / sorting

```
GET /api/v1/expenses?spentFrom=2026-05-01&spentTo=2026-05-31&category=food
GET /api/v1/notes?q=atomic&sort=-createdAt
```

- Date range: `<field>From` / `<field>To` (inclusive both)
- Free text search: `q`
- Sort: `?sort=field` (asc) hoặc `?sort=-field` (desc), comma-separated cho multi-key
- Filter có thể list: `?category=food,coffee` (server split on `,`)

Schema validate qua Zod ngay đầu handler — không đụng DB nếu params sai.

---

## 9. Idempotency

Mọi mutation từ **bot** phải hỗ trợ idempotency để retry an toàn. Client gửi:

```
Idempotency-Key: <uuid-v4>
```

Server: cache `(key, user_id) → response` 24h. Retry cùng key trong 24h trả
**cùng response cũ**, không tạo duplicate record.

Implement: middleware `withIdempotency()` ở `lib/http/idempotency.ts` (sẽ thêm).

Web client thường không cần — UI tự dedupe qua React Query mutation state.

---

## 10. Rate limiting

Tier mặc định:
| Audience | Quota |
|---|---|
| `/api/v1/auth/*` (anon) | 10 req/IP/min |
| `/api/v1/*` (authed) | 600 req/user/min |
| `/api/mcp/tools/*` | 1200 req/key/min |

Vượt quota → `429 RATE_LIMITED` + header `Retry-After: <seconds>`.

Implement: Redis sliding window, hoặc Caddy rate-limit plugin ở edge. Hiện tại
chưa enforce — sẽ thêm ở Phase 2.

---

## 11. CORS

Quản lý ở **Caddy** (xem [`infra/caddy/Caddyfile`](../infra/caddy/Caddyfile)),
không ở Next.js — vì:

- Edge level handle preflight OPTIONS rẻ hơn
- Một policy duy nhất cho mọi route

Allowed origins: `WEB_DOMAIN` env duy nhất. Multi-tenant trong tương lai →
allowlist từ DB.

Bot **không cần** CORS (server-to-server).

---

## 12. File upload

Client **không upload trực tiếp** vào API. Dùng **signed URL pattern**:

1. `POST /api/v1/images/upload-url` → server return `{ uploadUrl, key, expiresAt }`.
2. Client `PUT` file lên `uploadUrl` (S3-compatible) trực tiếp.
3. Client `POST /api/v1/images { key, ...metadata }` → server xác nhận file tồn tại + tạo record.

Lý do: không proxy bytes qua API server (đỡ tốn RAM/network).

Validation: server check `Content-Type` allowlist + `Content-Length` ≤ 10MB
(image), 50MB (attachment). Image scan (clamav, optional) — sau.

---

## 13. Webhooks (provider → us)

Pattern khi có:

- Endpoint `/api/webhooks/<provider>`
- Verify signature đúng provider's spec (Telegram secret token, Stripe sig, …)
- Return 2xx **trong < 5s** — defer heavy work qua queue (Phase 2)
- Idempotent: dedupe theo `event.id`

---

## 14. Date / time

- Storage: Postgres `timestamptz`, luôn UTC.
- API: ISO 8601 với `Z` (`"2026-05-09T10:30:00.000Z"`).
- Client convert sang local TZ ở UI layer.
- Date-only fields (vd: birthdate, due_date không cần giờ): string `"YYYY-MM-DD"`, không có TZ.

---

## 15. Money

- Storage: `Decimal(14, 2)` ở Postgres.
- API: stringified decimal (`"50000.00"`) — KHÔNG number.
- Currency: ISO 4217 (`"VND"`, `"USD"`), `Char(3)`.
- Format ở client (xem [`apps/web/src/shared/lib/format.ts`](../apps/web/src/shared/lib/format.ts)).

---

## 16. Logging & observability

Mỗi request có:

- `request_id`: UUID v4, gen ở middleware. Trả về header `X-Request-Id`. Client gửi lại cho support.
- Log structured fields: `request_id`, `user_id` (sau auth), `route`, `method`, `status`, `duration_ms`.
- **KHÔNG log**: password, JWT, refresh token, INTERNAL_API_KEY, body của signup/login route.

Pino redact paths đã setup (sẽ thêm khi wire pino).

---

## 17. Testing endpoints

Local manual test với `curl` (auth flow):

```bash
# Signup
curl -X POST http://localhost:3001/api/v1/auth/signup \
  -H 'content-type: application/json' \
  -d '{"email":"a@b.com","password":"password123","name":"Alpha"}'

# Login → grab access token
ACCESS=$(curl -s -X POST http://localhost:3001/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"a@b.com","password":"password123"}' | jq -r .data.access)

# Authed call
curl -X POST http://localhost:3001/api/v1/expenses \
  -H "authorization: Bearer $ACCESS" \
  -H 'content-type: application/json' \
  -d '{"amount":50000,"category":"cafe","note":"sáng cf"}'
```

MCP tool test (HMAC):

```bash
# Helper script will be added at scripts/sign-mcp.sh
# Or use the bot dev mode to exercise via Telegram
```

---

## 18. Adding a new endpoint — checklist

- [ ] Schema (Zod) ở `lib/domain/<feature>.ts`. Reuse cho REST + MCP.
- [ ] Domain function pure, có unit test.
- [ ] Route handler: `try { authn → parse → call domain → ok(data) } catch (e) { fail(e) }`.
- [ ] Errors qua `Errors.*`, không `throw new Error("...")` ad-hoc.
- [ ] HTTP status đúng (xem §4).
- [ ] Đặt `runtime = 'nodejs'` (cần Prisma/argon2).
- [ ] Authn helper đúng audience (`authenticateUser` / `authenticateBot`).
- [ ] Pagination dùng cursor (xem §7).
- [ ] Update file này nếu thêm pattern mới.
- [ ] Update `.env.example` nếu cần env mới.

---

## 19. Deprecation policy

Khi cần break public route:

1. Bump version: thêm `/api/v2/<route>`, `/api/v1/<route>` vẫn hoạt động.
2. Response `/v1` thêm header `Deprecation: true` + `Sunset: <RFC9111 date>`.
3. Sunset date ≥ 6 tháng từ thông báo.
4. Update changelog (`docs/CHANGELOG.md` — sẽ thêm).

Internal MCP tools rename: bot deploy đồng bộ với API — không cần grace period.

---

## 20. OpenAPI / SDK (sẽ thêm)

Tự gen OpenAPI 3.1 từ Zod schemas (`zod-to-openapi`). Output:

- `apps/api/openapi.json` (generated, không commit thô — build artifact)
- TS SDK ở `packages/api-sdk` (used by `apps/web`)
- Postman collection cho QA

Lộ trình: Phase 2.
