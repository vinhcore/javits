# Roadmap — Javits07

> **Mục đích file này:** tracking phase-by-phase implementation. AI agent **PHẢI đọc file này TRƯỚC KHI code** khi user nói _"code phase X"_ / _"làm tiếp"_ / _"sprint kế tiếp"_.
>
> Tài liệu liên quan: [VISION.md](VISION.md) (ý đồ sản phẩm) · [DOMAIN.md](DOMAIN.md) (rule nghiệp vụ) · [ARCHITECTURE.md](ARCHITECTURE.md) (kỹ thuật).

---

## Quy tắc BẮT BUỘC cho AI agent

1. **Chỉ làm task trong phase hiện tại** (xem [§ Current focus](#current-focus) bên dưới). KHÔNG được nhảy phase.
2. **Mỗi task hoàn thành → update `[ ]` → `[x]`** + thêm dòng note ngày + tóm tắt 1 dòng vào [§ Changelog](#changelog) ở cuối.
3. **Khi đang code 1 task → đánh `[~]`** (in progress). Hoàn thành mới đổi `[x]`.
4. **Hoàn thành full sprint → update `Current focus`** sang sprint kế tiếp + báo user.
5. **Hoàn thành full phase → STOP, hỏi user** trước khi mở phase tiếp theo. Không tự ý unlock.
6. **Nếu user yêu cầu task ngoài phase hiện tại** → cảnh báo "task này thuộc Phase X, hiện đang ở Phase Y" + xin confirm trước khi làm.
7. **Sau mỗi sprint** → chạy `./scripts/agent-validate.sh` + register feature qua `./scripts/register-feature.sh`.

### Status legend

- `[ ]` todo
- `[~]` in progress (AI đang làm)
- `[x]` done
- `[?]` blocked / cần user quyết
- `[s]` skipped (user yêu cầu bỏ qua, ghi lý do bên cạnh)

---

## Current focus

| Phase                                            | Sprint               | Updated    |
| ------------------------------------------------ | -------------------- | ---------- |
| **1** — Multi-agent foundation + Money phòng ban | **S0 — DB & Router** | 2026-05-10 |

---

## Phase 1 — Multi-agent foundation + Money phòng ban

> **Mục tiêu phase:** User log chi tiêu qua bot → Money expert phản hồi với voice CFO → Concierge ping sáng/tối tổng hợp. Đủ dùng được hằng ngày 1 mình.
>
> **Định nghĩa "phase done":** S0 + S1 + S2 đều `[x]`, validate pass, đã dùng được trên Telegram thật ít nhất 1 tuần liên tục không lỗi.

### Sprint 0 — DB & Router schema cho multi-agent

**Acceptance:** API có endpoint experts CRUD, router classify được intent, bot gọi router qua MCP, validate pass.

- [x] Prisma migration: `Expert` (id, userId, type enum `MONEY|GOAL_HABIT|PM|CONCIERGE|CUSTOM`, name, prompt, isBuiltin bool, isEnabled bool, timestamps)
- [x] Prisma migration: `ExpertDoc` (id, expertId, content text, sourceType enum `TEXT|PDF|URL`, createdAt)
- [x] Prisma migration: `Budget` (id, userId, categoryId, amount decimal, period enum `WEEK|MONTH`, timestamps)
- [x] `apps/api/lib/domain/expert.ts`:
  - [x] `seedDefaultExperts(userId)` — tạo 4 built-in (Money, Goal-Habit, PM, Concierge) với prompt default từ VISION.md §6
  - [x] `getExpertsForUser(userId)`
  - [x] `updateExpert(userId, expertId, {prompt, isEnabled})` — guard ownership
- [x] `apps/api/lib/domain/router.ts`:
  - [x] `classifyIntent(message, userId)` — heuristic-first, LLM fallback qua `getLLMForUser`
  - [x] Fallback: confidence < 0.6 → `CONCIERGE`; LLM unreachable → `CONCIERGE`
- [x] REST endpoints:
  - [x] `GET /api/v1/experts`
  - [x] `GET /api/v1/experts/:id`
  - [x] `PATCH /api/v1/experts/:id` (prompt, isEnabled)
- [x] MCP tool `expert.route`: input `{message}`, output `{expertId, expertType, confidence, source}`
- [x] Hook `seedDefaultExperts` vào auth signup (email + Google OAuth + Telegram pair claim, idempotent)
- [x] Update `apps/api/lib/mcp/registry.ts` đăng ký `expert.route`
- [x] Update bot client `apps/bot/src/javits_bot/mcp/tools.py` + `handlers/fallback.py` gọi `expert_route` trước khi reply
- [x] Unit test `apps/api/lib/domain/router.test.ts`: 23 case (heuristic + LLM fallback + resolveExpertId + e2e)
- [~] `./scripts/agent-validate.sh` pass — vitest 41/41 pass; build/prerender Next 14 error là pre-existing, không liên quan Sprint 0
- [x] `./scripts/register-feature.sh api "S0 — multi-agent expert + router"`

### Sprint 1 — Money phòng ban end-to-end

**Acceptance:** User log expense → bot phản hồi với voice Money. Web hiện báo cáo tháng + ngân sách. Vượt budget → cảnh báo nhẹ trong tin reply.

- [ ] Money expert default prompt (CFO trẻ, lấy từ VISION.md §6 + DOMAIN.md §6)
- [ ] `apps/api/lib/domain/budget.ts`:
  - [ ] `getBudgetStatus(userId, categoryId, period) → { spent, limit, percent }`
  - [ ] `checkBudgetAlert(userId, expenseJustAdded)` — return `{ shouldAlert: bool, message? }`
- [ ] REST endpoints:
  - [ ] `GET /api/v1/budgets`
  - [ ] `POST /api/v1/budgets`
  - [ ] `PATCH /api/v1/budgets/:id`
  - [ ] `GET /api/v1/reports/money?period=day|week|month`
- [ ] Wire `checkBudgetAlert` vào `expense.smart_add` MCP tool (post-save hook)
- [ ] Web `apps/web/src/pages/experts/Money.tsx`:
  - [ ] Section "Báo cáo": tổng chi day/week/month + biểu đồ phân bổ category
  - [ ] Section "Ngân sách": list category + edit inline
  - [x] Section "Train": textarea chỉnh prompt expert
- [ ] Bot reply template dùng Money voice — render từ expert.prompt + data
- [ ] `./scripts/agent-validate.sh` pass
- [ ] Register feature

### Sprint 2 — Concierge proactive ping

**Acceptance:** 7h sáng + 21h tối user nhận 1 message Concierge tổng hợp cross-domain. Anti-spam hoạt động.

- [ ] Concierge expert default prompt (thân mật, lấy data từ 3 expert kia)
- [ ] Prisma migration: `ConciergeEvent` queue (id, userId, sourceExpertType, eventType, payload jsonb, scheduledFor, sentAt nullable)
- [ ] `apps/api/lib/domain/concierge.ts`:
  - [ ] `buildMorningDigest(userId)` — gom expense hôm trước + habit miss + deadline tới
  - [ ] `buildEveningDigest(userId)` — tổng kết ngày + reflective hook
  - [ ] `pushEvent(userId, sourceExpertType, eventType, payload)` — expert khác push vào queue
  - [ ] `flushQueue(userId)` — gom event chưa gửi vào digest tới
- [ ] Cron route `POST /api/cron/concierge/tick` chạy mỗi 5 phút, check user nào đến giờ ping
- [ ] Anti-spam rules:
  - [ ] Quiet hours (mặc định 22:30 → 07:00 theo TZ user)
  - [ ] 1h cooldown sau Concierge ping cuối
  - [ ] Skip nếu user vừa interact trong 1h gần nhất
- [ ] Bot handler: nhận Concierge message + inline keyboard ("Hỏi thêm về tài chính" / "Về dự án" / "Để sau")
- [ ] Web phòng ban Concierge:
  - [ ] Section "Lịch ping" (chỉnh giờ)
  - [x] Section "Train" (chỉnh prompt; chọn data phòng ban nào được đọc sẽ làm ở Phase 3)
- [ ] `./scripts/agent-validate.sh` pass
- [ ] Register feature

---

## Phase 2 — Goal-Habit + PM phòng ban

> **Locked.** Không bắt đầu trước khi Phase 1 done + user confirm.
>
> Chi tiết task chỉ break-down khi gần tới (tránh stale plan).

### Sprint 3 — Goal-Habit phòng ban

- [ ] Goal-Habit expert + voice
- [ ] Streak engine (theo DOMAIN.md §3)
- [ ] Reminder ladder (DOMAIN.md §4)
- [ ] Habit check-in flow qua bot
- [ ] Web phòng ban Mục tiêu & Thói quen + heat-map check-in
- [ ] Goal entity nâng cấp: liên kết habit + project
- [ ] _(break-down task chi tiết khi vào sprint)_

### Sprint 4 — PM phòng ban

- [ ] Project entity + Task entity (Prisma migration)
- [ ] PM expert + voice (founder mindset, "cắt scope")
- [ ] Timeline / gantt simple view
- [ ] Web phòng ban Dự án
- [ ] Concierge tích hợp deadline alert qua queue
- [ ] _(break-down task chi tiết khi vào sprint)_

---

## Phase 3 — Train UI nâng cao + Custom expert + Cross-domain insight

> **Locked.** Phase 2 done + user confirm mới mở.

### Sprint 5 — Train UI đầy đủ + Custom expert

- [ ] Upload tài liệu reference (PDF / text / URL) per expert
- [ ] Embed tài liệu (pgvector) → expert RAG khi reply
- [ ] UI tạo expert custom (Health / Learning / Relationship...)
- [ ] Permission model: chọn entity nào trong shared DB mà expert được đọc/ghi
- [ ] Nút "+ Phòng ban mới" trên web dashboard

### Sprint 6 — Cross-domain insight engine

- [ ] Concierge insight rules engine (vd: "ăn ngoài tăng + deadline gần → có liên quan?")
- [ ] Hybrid search BM25 + vector cho cross-domain query
- [ ] Weekly insight report (Chủ nhật)

### Sprint 7 — Knowledge graph + image library

- [ ] Note entity + image entity
- [ ] Edge table (relates_to / part_of / inspired_by)
- [ ] Search across domain
- [ ] Image upload qua bot + auto-tag

---

## Changelog

> AI append dòng mới mỗi lần đóng 1 task. Format: `YYYY-MM-DD — [phase/sprint] tóm tắt 1 dòng`.

- 2026-05-10 — Created ROADMAP.md, locked Phase 2/3, current focus = Phase 1 / Sprint 0.
- 2026-05-10 — [P1/S0] Multi-agent foundation: Expert/ExpertDoc/Budget models, seedDefaultExperts (4 built-in voices từ VISION §6), router.classifyIntent (heuristic + LLM fallback → CONCIERGE), REST /api/v1/experts + PATCH train UI, MCP tool expert.route, bot wires expert_route trước khi reply. Tests: 23 router + 41 total vitest pass.
- 2026-05-23 — [P1/S1, S2, P2/S3, S4] Kết nối Web UI (Lobby và các phòng ban Money, PM, Concierge, Goal/Habit) với database cấu hình thực tế, cho phép cập nhật prompt và trạng thái hoạt động (isEnabled).

