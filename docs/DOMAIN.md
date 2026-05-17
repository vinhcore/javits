# Domain — Javits07

> **Mục đích file này:** định nghĩa **chính xác** các khái niệm nghiệp vụ + công thức + edge case.
> Đây là spec cho domain logic ở `apps/api/lib/domain/`.
> Khi AI implement habit/streak/reminder/coach — phải khớp với file này.
>
> **Khác với:**
>
> - [VISION.md](VISION.md) — _tại sao_ tồn tại
> - [ARCHITECTURE.md](ARCHITECTURE.md) — _các module nói chuyện ra sao_
> - [Database.md](Database.md) — _schema cụ thể_
> - File này — **_quy tắc nghiệp vụ_**

---

## 1. Glossary — định nghĩa khái niệm

> _Mỗi khái niệm: 1 định nghĩa 1-2 câu, không kỹ thuật._

| Khái niệm           | Định nghĩa                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Habit**           | Hành động user cam kết lặp lại theo lịch (daily/weekly/...). Có target, có streak.                                                         |
| **Streak**          | Số chu kỳ liên tiếp user hoàn thành habit. Reset khi miss quá ngưỡng (xem §3).                                                             |
| **Goal**            | Mục tiêu lớn (1-12 tháng), gồm nhiều habit + project + milestone.                                                                          |
| **Project**         | Tập hợp task hướng tới deliverable cụ thể, có thể có deadline.                                                                             |
| **Reminder ladder** | Chuỗi ping bot gửi khi user miss, leo thang dần (xem §4).                                                                                  |
| **Expert**          | 1 trong 4 AI agent chuyên biệt — Money / Goal-Habit / PM / Concierge. Mỗi expert có voice + skill riêng (xem [VISION.md §2.5](VISION.md)). |
| **Concierge**       | Expert thứ 4: proactive ping + fallback + cross-domain report. Là người mở lời mỗi sáng/tối.                                               |
| **Router**          | Hệ thống auto-classify intent của user message → quyết định expert nào xử lí. User override được qua dropdown lúc gửi.                     |
| **Coaching event**  | Lúc 1 expert (thường là Concierge) proactively gửi insight/khuyến nghị (xem §5).                                                           |
| **Knowledge node**  | Mọi entity (note/expense/habit/goal/...) đều là node trong graph chung. Tất cả expert đọc cùng source.                                     |
| **Category**        | _(điền)_                                                                                                                                   |
| **Reflection**      | _(điền)_                                                                                                                                   |
| ...                 |                                                                                                                                            |

---

## 2. Habit — quy tắc

### 2.1 Cấu trúc

- `name`, `frequency` (daily / weekly N days / custom cron), `target_per_period`, `created_at`, `paused?`.
- Mỗi `HabitCheckin` = 1 lần user mark done, có `at` (timestamp), `note?`, `mood?`.

### 2.2 Khi nào tính "completed cho period này"?

- Daily: ≥ `target_per_period` checkins trong cùng **local-day** của user (TZ từ profile).
- Weekly: ≥ `target_per_period` checkins trong tuần (Mon 00:00 → Sun 23:59 local).
- Custom: _(điền — nếu support)_

### 2.3 Edge cases

- **Backfill:** user log lúc 23:55 ngày hôm trước → tính cho ngày đó (dùng `at`, không `created_at`).
- **Late check-in cross midnight:** user log 02:00 sáng cho "hôm qua" → cho phép trong window 6h sau midnight, sau đó không được.
- **Pause habit:** khi `paused = true`, không tính miss, streak giữ nguyên (không tăng).
- **Đổi target giữa chừng:** _(quyết định: target mới áp từ period kế tiếp, không retro)_

---

## 3. Streak — công thức

### 3.1 Quy tắc cơ bản

- Streak = N period liên tiếp completed.
- Period là daily/weekly tùy habit.

### 3.2 Khi nào reset?

- **Daily habit:** miss 1 ngày → streak = 0 (sau khi qua grace period).
- **Grace period:** user có **6 giờ** sau midnight để log "đã làm hôm qua" mà không bị reset. Sau 6h → reset.
- **Weekly habit:** miss 1 tuần → reset.
- **Streak freeze:** _(quyết định: có hỗ trợ X freeze/tháng không? Nếu có, công thức?)_

### 3.3 Công thức tính `current_streak`

```
1. Lấy danh sách period từ created_at đến now, theo frequency của habit.
2. Đi NGƯỢC từ period hiện tại về quá khứ.
3. Đếm số period liên tiếp completed (không bị break).
4. Period hiện tại đang dở dang (chưa hết) → KHÔNG tính vào streak (để tránh false hope), nhưng có flag `current_period_status: "on_track" | "at_risk" | "missed"`.
```

### 3.4 Edge cases

- **Habit mới tạo hôm nay:** streak = 0 cho đến khi complete period đầu.
- **Đổi timezone:** dùng TZ tại thời điểm checkin, không retro-compute.
- **DST:** _(quyết định: VN không có DST, nên skip — nhưng nếu mở rộng quốc tế cần xử lý)_

---

## 4. Reminder ladder — adaptive

### 4.1 Triết lý

- Không spam. Leo thang dần. Tôn trọng giờ ngủ user.
- User có thể tắt ladder bất kỳ lúc nào (`/quiet` hoặc tap "không nhắc nữa hôm nay").

### 4.2 Ladder cho daily habit (gợi ý — confirm/sửa)

| Bậc | Khi nào trigger                                 | Tone                                   |
| --- | ----------------------------------------------- | -------------------------------------- |
| L0  | Default reminder time của habit (do user set)   | Nhắc nhẹ                               |
| L1  | 3h sau L0, nếu chưa check-in                    | Hỏi han                                |
| L2  | 2h trước "cutoff time" của ngày (default 22:00) | Khẩn trương hơn                        |
| L3  | 30 phút trước cutoff                            | Cuối cùng — sau đó im, không spam thêm |

### 4.3 Quiet hours

- Không gửi reminder trong `quiet_start` → `quiet_end` (default 22:30 → 07:00).
- Nếu trigger rơi vào quiet → defer tới `quiet_end`.

### 4.4 Edge cases

- _(điền: user reply giữa ladder thì sao? cancel pending levels?)_
- _(điền: nhiều habit cùng đến L2 cùng lúc → gom vào 1 message?)_

---

## 5. Coaching — phân tán theo expert + Concierge proactive

> **Khác với draft cũ:** không có 1 "Coach role" trung tâm. Coaching được **phân tán vào từng expert** (Money tự coach về tiền, PM tự coach về dự án, Goal-Habit tự coach về thói quen). Riêng layer **proactive** (mở lời, daily check-in, cross-domain report) thuộc về **Concierge**.

### 5.1 Ai ping ai, khi nào?

| Trigger                                    | Expert phụ trách                               | Output                                                               |
| ------------------------------------------ | ---------------------------------------------- | -------------------------------------------------------------------- |
| Sáng — daily check-in                      | **Concierge**                                  | "Sáng nhé! Hôm qua [tóm tắt cross-domain]. Hôm nay tập trung gì?"    |
| Tối — reflective                           | **Concierge**                                  | "Hôm nay sao? Mood 1-5?" + tổng hợp ngày                             |
| Miss habit ≥ 2 ngày liên tiếp              | **Goal-Habit advisor** (qua Concierge channel) | Reflective, hỏi nguyên nhân, không lecture                           |
| Streak milestone (7/30/100)                | **Goal-Habit advisor**                         | Celebrate, không phán xét quá                                        |
| Vượt budget category                       | **Money advisor**                              | Báo số liệu + đề xuất cap/cắt                                        |
| Project chậm vs plan                       | **Project PM**                                 | 3 lựa chọn: cắt scope / lùi deadline / thêm effort                   |
| Cuối tuần — review                         | **Concierge**                                  | Mini report tổng hợp từ 3 expert                                     |
| Cross-domain insight (Concierge phát hiện) | **Concierge**                                  | "Tiêu nhiều ăn ngoài tuần này — liên quan deadline project Z không?" |

### 5.2 Khi nào KHÔNG ping (quiet rules — áp dụng cho mọi expert)

- Quiet hours (default 22:30 → 07:00).
- User vừa interact trong 1h gần nhất (tránh chồng chéo).
- User đã set `coach_off` cho period đó.
- Concierge đã ping trong 4h gần nhất → các expert khác defer queue, gom vào lần ping kế tiếp của Concierge.

### 5.3 Anti-spam: Concierge là "loa duy nhất" của proactive

Để tránh user bị bombard từ 4 expert song song, **Concierge là kênh proactive duy nhất**. Khi Money/PM/Goal-Habit muốn ping → đẩy event vào queue của Concierge → Concierge gom + ưu tiên + gửi 1 message tổng hợp.

→ User chỉ thấy Concierge ping. Khi cần đào sâu, user reply hoặc tap inline button → router chuyển sang expert chuyên môn.

### 5.4 Tone & template prompt

- Mỗi expert có prompt riêng, sống ở `apps/api/lib/llm/prompts/experts/{money,goal_habit,pm,concierge}/`.
- User chỉnh prompt qua UI → API lưu vào DB (override default prompt).
- Default tone xem [VISION.md §6](VISION.md).

---

## 6. Expense — quy tắc

### 6.1 Auto-categorization

- Bot parse "ăn trưa 50k" → tách `amount=50000`, `description="ăn trưa"`.
- Tra category bằng pipeline: (a) exact match từ history user → (b) keyword rules → (c) LLM fallback.
- Confidence < threshold → bot **hỏi xác nhận**, không tự save.

### 6.2 Edge cases

- _(điền: tiền tệ khác VND? amount âm = refund?)_
- _(điền: split bill?)_

---

## 7. Goal & Project — quan hệ

> _Quyết định cấu trúc cha-con:_

- _Goal có thể chứa nhiều Project + Habit không?_
- _Project có deadline cứng vs Goal là continuous?_
- _..._

---

## 8. Knowledge graph — luật node/edge

> _Khi mở rộng. Hiện tại: skeleton._

- Mọi entity là node, có `id`, `type`, `created_at`, `user_id`.
- Edge có `type` (relates_to / part_of / inspired_by / ...) + optional `weight`.
- Embedding sống cùng node (pgvector).
- Search: hybrid (BM25 + vector) — top-K rồi rerank.

---

## 9. Quy tắc về thời gian

- **TZ user:** lưu trong profile (`Asia/Ho_Chi_Minh` default).
- **Lưu DB:** mọi timestamp UTC. Convert ở edge (display layer).
- **"Hôm nay" ở backend** = local-day theo TZ user, không UTC-day.

---

## 10. Khi domain rule mâu thuẫn nhau

Thứ tự ưu tiên:

1. User explicit setting (vd: user tắt reminder cho habit X) → tôn trọng tuyệt đối.
2. Quy tắc trong file này.
3. Default behavior.

Nếu AI gặp case file này không cover → **không tự suy luận**, hỏi user và update file này sau khi quyết.
