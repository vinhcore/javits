# Vision — Javits07

> **Mục đích file này:** giúp AI agent (Claude Code, etc.) hiểu **bạn muốn sản phẩm cư xử ra sao**, không phải code chạy ra sao.
> Khi AI cần ra quyết định mơ hồ (UX, prompt design, edge case), nó sẽ tìm câu trả lời ở đây.
> File này tả **ý đồ** — kỹ thuật ở [ARCHITECTURE.md](ARCHITECTURE.md), nghiệp vụ ở [DOMAIN.md](DOMAIN.md).

---

## 1. Vấn đề Javits07 giải quyết

> _Điền: 2-4 đoạn ngắn. Người dùng đang gặp gì? Tại sao Notion/Obsidian/Habitica không đủ?_

- Pain point #1: không kiểm soát được chi tiêu, thường quên chi tiêu ở đâu, cần trợ lí phân loại chi tiêu thông minh thành các mục chi tiêu như "ăn uống, nhà cửa, tích lũy, đầu tư, dự phòng", và gợi ý theo dõi chi tiêu, quản lí tài tài chính hiệu quả.
- Pain point #2: có mục tiêu học tập, thi cử,, có ước mở trở thành nhân vật nào đó, nhưng không có ai động viên, nhắc nhở, định hướng, truyền cảm hứng, tạo thói quen tốt để giúp mình đạt mục tiêu đó. bằng cách chia nhỏ mục tiêu thành các mục tiêu nhỏ hơn, dễ thực hiện hơn.
- Pain point #3: khi có dự án cá nhân, có kế hoạch nhưng không duy duy trì đúng kế hoạch, như xây webapp,mobile app, .. dễ nản, không có người nhắc nhở, tư vấn để làm đúng kế hoạch nên thường bị trì hoãn dự án hoặc bỏ giở. Javits07 sẽ là người bạn, người đồng hành, người coach động viên, nhắc nhở, tư vấn để làm đúng kế hoạch, đạt được mục tiêu.

**Insight cốt lõi** _(câu chốt 1 dòng — vì sao Javits07 tồn tại)_: Javits07 sẽ là người bạn, người đồng hành, người coach động viên, nhắc nhở, tư vấn để làm đúng kế hoạch, đạt được mục tiêu tài chính và sự nghiệp

---

## 2. Người dùng mục tiêu (Persona)

> _Điền: persona chính, không cần nhiều — 1-2 là đủ._

### Persona A — _(tên/mô tả ngắn)_

- **Là ai:** Các bạn trẻ 22-26 tuổi, mới ra trường, có mục tiêu tài chính và sự nghiệp, muốn có người đồng hành, động viên, nhắc nhở, tư vấn để làm đúng kế hoạch, đạt được mục tiêu.
- **Hằng ngày dùng app khi nào:** sáng / trưa / tối / lúc rảnh (ít nhất 3 lần/ngày)
- **Dùng ở đâu:** chủ yếu Telegram trên mobile
- **Đo thành công bằng gì:** streak, số habit duy trì, cảm giác "có người đồng hành"

### Persona B — _(nếu có)_

- ...

---

## 2.5 Kiến trúc — 4 chuyên gia + Concierge

> **Quan trọng:** App KHÔNG phải 1 AI duy nhất nói tất cả việc. App là **multi-agent với router** — mỗi domain có 1 expert riêng, có **voice + skill độc lập**, user **train được từng expert** qua UI chỉnh prompt.
>
> **Metaphor cốt lõi:** mỗi expert là **1 phòng ban trong "công ty cá nhân" của user**. Bot Telegram = chỗ "làm việc hằng ngày", Web = chỗ "vào văn phòng review + đào tạo nhân viên". Xem chi tiết layout ở [§5 Journey 4](#journey-4--web-review-hằng-tuần-metaphor-công-ty-của-bạn).

### Sơ đồ luồng

```
                User input
                    │
                    ▼
        ┌───────────────────────────┐
        │  Auto-detect intent       │
        │  + user override (dropdown│
        │    chọn expert lúc gửi)   │
        └────────────┬──────────────┘
                     │
   ┌──────────┬──────┴──────┬───────────────┐
   ▼          ▼             ▼               ▼
┌────────┐┌─────────┐  ┌────────┐    ┌──────────────┐
│💰 Money││🎯 Goal/ │  │📋 PM   │    │🏠 Concierge  │
│ advisor││ Habit   │  │ expert │    │  (default,   │
│        ││ advisor │  │        │    │   fallback,  │
│        ││         │  │        │    │   proactive) │
└────┬───┘└────┬────┘  └───┬────┘    └──────┬───────┘
     │         │           │                 │
     └─────────┴───────────┴─────────────────┘
                          │
                          ▼
        ┌─────────────────────────────────┐
        │ Shared entity DB                │
        │ (chi tiêu, habit, goal, project,│
        │  note, image — tất cả expert    │
        │  đọc cùng 1 source)             │
        └─────────────────────────────────┘

   + Per-expert knowledge (prompt + tài liệu user dạy riêng)
```

### Định nghĩa từng expert

| Expert                                          | Domain                                                                                                                         | Output mẫu                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 💰 **Money advisor**                            | Cashflow, ngân sách, phân bổ (ăn/nhà/tích lũy/đầu tư/dự phòng)                                                                 | "Tháng này 'ăn ngoài' vượt 30% so với trung bình. Cap còn 3tr nhé?"                                                       |
| 🎯 **Goal & Habit advisor**                     | Mục tiêu lớn → habit lặp lại hằng ngày, streak, milestone phi-deliverable                                                      | "3 ngày liên tiếp dậy 6h tập, đỉnh! Tuần này streak 12 ngày."                                                             |
| 📋 **Project PM**                               | Dự án có deliverable + deadline (vd xây webapp xong tháng 6) — chia task, theo timeline                                        | "Webapp X chậm 5 ngày so với plan — cắt feature Y để kịp launch không?"                                                   |
| 🏠 **Concierge** _(trợ lí trung gian, default)_ | (1) Hỏi thăm hằng ngày proactive, (2) trả lời chung khi không thuộc 3 expert, (3) tổng hợp report cross-domain từ 3 expert kia | "Sáng nhé! Hôm qua chi 320k, học tiếng Anh +1 streak (12 ngày), project Y còn 3 task tới deadline. Hôm nay tập trung gì?" |

### 6 quy tắc cốt lõi của kiến trúc này

1. **Mỗi expert có voice riêng** — Money cẩn trọng kiểu CFO; PM thúc đẩy kiểu founder; Goal-Habit truyền cảm hứng; Concierge thân mật như bạn cùng nhà. **KHÔNG** ép 1 giọng nói chung.

2. **Mỗi expert có skill riêng, user trainable.** UI cho user chỉnh prompt/instruction của từng expert (vd: dạy Money "6 cái lọ Lý Hà Linh"; dạy PM "Scrum 2-tuần-sprint"). Mỗi lần update = save vào knowledge của riêng expert đó.

3. **Knowledge tách, Data chung.**
   - **Per-expert:** prompt + reference docs/notes user dạy riêng cho expert đó.
   - **Shared DB:** chi tiêu, habit, goal, project, note, image — _tất cả_ expert đọc cùng 1 source.
   - → Nhờ DB chung mà Concierge tổng hợp được; mà Money "biết" goal lớn user đang là gì để gợi ý cắt chi tiêu phù hợp.

4. **Routing: auto-detect + user override.**
   - Khi user nhấn gửi → hệ thống auto-classify intent → route tới expert phù hợp.
   - UI nút gửi có **dropdown chọn expert** để user override khi cần.
   - Câu không rõ thuộc đâu → fallback về **Concierge**.

5. **Mỗi expert tự coach trong domain.** KHÔNG có "Coach role" tách rời. Money advisor động viên khi user cắt được chi tiêu; PM động viên khi user không bỏ dở dự án; Goal-Habit celebrate streak.

6. **Concierge là layer proactive mặc định.** Đó là expert _mở lời hằng ngày_ ("sáng nhé"), tổng hợp insight cross-domain ("tuần này tiêu nhiều ăn ngoài — có liên quan đến deadline project Z không?"), và là fallback khi không expert nào khớp.

### Có thể thêm expert mới?

**Có.** Architecture phải hỗ trợ user tạo expert mới (Health, Relationship, Learning, ...) bằng cách:

- Định nghĩa prompt + persona qua UI
- Chọn entity nào trong shared DB mà expert được phép đọc/ghi
- (Optional) Upload tài liệu reference

Mặc định: 4 expert cốt lõi (Money, Goal-Habit, PM, Concierge) là **built-in, không xóa được**. Custom expert do user tạo xếp song song.

---

## 3. Triết lý vận hành (Operating principles)

> _Đây là phần quan trọng nhất. Mỗi nguyên tắc là 1 quyết định AI cần tôn trọng khi build feature._

1. **Bot là entrypoint chính, không phải web.**
   Vì user ở Telegram cả ngày. Mọi action quan trọng (log, check-in, hỏi expert) phải làm được qua bot trong < 5 giây. Web là nơi review/đào sâu, train expert, không phải nơi nhập dữ liệu nhanh.

2. **Concierge proactive, expert reactive.**
   Concierge chủ động ping (sáng/tối, miss habit, deadline tới). 3 expert chuyên môn chỉ "lên tiếng" khi user gửi câu hỏi tới (qua router) hoặc khi Concierge cần data của họ để báo cáo. Không expert nào tự ping ngoài Concierge.

3. **Friction = enemy.**
   Mọi flow log dữ liệu < 3 tap / < 1 dòng text. Nếu user phải nghĩ "form này điền gì", thiết kế sai.

4. **Trust user's history, not user's typing.**
   AI ưu tiên dùng pattern lịch sử (category, amount, time, tone phản hồi user) để auto-suggest hơn là bắt user gõ lại.

5. **Expert có voice riêng — không "đồng phục giọng nói".**
   Money cẩn trọng, PM thúc đẩy, Goal-Habit truyền cảm hứng, Concierge thân mật. Khi build prompt/copy → phải xác định _expert nào đang nói_, không viết generic.

6. **Cross-domain insight = USP.**
   Sức mạnh của Javits07 không phải ở 1 expert riêng lẻ, mà ở chỗ **Concierge link được dữ liệu giữa các domain** (vd: "tiêu nhiều cà phê → trễ tích lũy cho khóa UI/UX → liên quan goal sự nghiệp"). Mọi tính năng nên ưu tiên enrich shared DB để insight cross-domain mạnh hơn.

7. **User là chủ skill, không phải consumer.**
   User chỉnh prompt expert được, upload tài liệu được, tạo expert mới được. App không "khóa" expertise — train là tính năng first-class, không phải advanced setting giấu sâu.

---

## 4. Non-goals — KHÔNG làm

> _Liệt kê rõ ràng. AI sẽ refuse hoặc hỏi lại nếu user request rơi vào đây._

- ❌ Không làm social features (không follow / share / feed / leaderboard)
- ❌ Không làm hóa đơn doanh nghiệp (B2B / kế toán doanh nghiệp / VAT)

---

## 5. User journeys chính

> _Tả 3-5 luồng quan trọng nhất theo timeline. AI sẽ đọc cái này khi cần hiểu "user thực sự dùng feature ra sao"._

### Journey 1 — Sáng: morning check-in

```
06:30  Bot ping: "Sáng nhé! Hôm qua bạn miss [habit X]. Hôm nay làm trước trưa nhé 💪"
06:32  User reply "ok" / hoặc tap quick-button "Đã làm"
06:33  Bot confirm + cập nhật streak
```

### Journey 2 — Log chi tiêu nhanh

```
12:15  User gõ "ăn trưa 50k" trong Telegram
12:15  Bot parse → tự động chọn category "Food" (dựa lịch sử) → confirm trong 1s
12:15  User reply "✓" hoặc bot auto-save sau 5s im lặng
```

### Journey 3 — Tối: reflective journal

> _..._

### Journey 4 — Web review hằng tuần (metaphor "công ty của bạn")

> **Concept lớn:** Web là **"công ty cá nhân của user"**. Mỗi expert = 1 **phòng ban**. User vào web để (a) xem report của từng phòng ban, (b) "huấn luyện nhân viên" (chỉnh prompt + upload tài liệu cho expert), (c) mở thêm phòng ban mới khi cuộc sống mở rộng.
>
> Bot Telegram là chỗ "làm việc hằng ngày" — web là chỗ "vào văn phòng review + đào tạo".

**Layout:** dashboard chính hiện 4 thẻ phòng ban side-by-side, click vào để xem chi tiết. Có nút "+ Thêm phòng ban" để tạo expert mới.

| Phòng ban                                | Báo cáo hiển thị                                                                                                                                   | UI train                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 💰 **Tài chính** (Money)                 | Báo cáo chi tiêu hằng ngày / tuần / tháng, ngân sách từng mục, biểu đồ phân bổ (ăn / nhà / tích lũy / đầu tư / dự phòng), top category vượt budget | Chỉnh prompt expert, upload tài liệu (vd: "6 cái lọ Lý Hà Linh"), điều chỉnh ngưỡng cảnh báo |
| 🎯 **Mục tiêu & Thói quen** (Goal-Habit) | Danh sách goal đang theo, habit + streak, lịch heat-map check-in, milestone                                                                        | Chỉnh prompt, định nghĩa habit framework user thích                                          |
| 📋 **Dự án** (PM)                        | Project đang chạy, gantt/timeline, % completion, task quá hạn, velocity                                                                            | Chỉnh prompt, chọn methodology (Scrum / Kanban / linear)                                     |
| 🏠 **Trợ lí trung gian** (Concierge)     | Lịch sử daily check-in, cross-domain insight đã đưa, lịch ping (sáng/tối)                                                                          | Chỉnh giờ ping, tone Concierge, cho phép Concierge đọc data phòng ban nào                    |
| ➕ **Phòng ban mới**                     | (do user tạo — vd Health, Relationship, Learning)                                                                                                  | UI giống các phòng ban built-in                                                              |

**Nhịp dùng web (gợi ý):**

- Sáng Chủ nhật: vào dashboard 10-15p, đọc weekly report, điều chỉnh budget / goal cho tuần tới.
- Khi expert phản hồi "lệch" với mong đợi → vào phòng ban đó train lại prompt.
- Khi cuộc sống mở rộng (vd bắt đầu tập gym) → tạo phòng ban Health mới.

---

## 6. Tone & voice — per expert

> _App không có "1 giọng". Mỗi expert có voice riêng. Phần này định ra **default voice** cho từng expert (user override được qua UI train)._
>
> ⚠️ **"Voice" ở đây = persona / tone của text, KHÔNG phải audio (TTS).** Hiện tại app chỉ text, không có voice audio. Sẽ cân nhắc TTS sau, không phải priority.

### Quy tắc chung (áp dụng cho mọi expert)

- **Ngôn ngữ:** Tiếng Việt tự nhiên, không formal. Tiếng Anh chỉ trong code/log.
- **Xưng hô:** "bạn" — không "anh/chị", không "user".
- **Không lecture, không phán xét.** Khi user miss → động viên, không trách.
- **Brevity:** câu ngắn, dùng được trên Telegram mobile, < 3 dòng cho 1 phản hồi thường.

### Default voice từng expert

| Expert              | Tính cách                                                                     | Style emoji        | Câu mẫu                                                                                               |
| ------------------- | ----------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| 💰 **Money**        | Cẩn trọng, thực tế, kiểu một CFO trẻ — đưa số liệu trước khi đưa cảm xúc      | 💰 📊 ⚠️ vừa phải  | "Cà phê 1.8tr/tháng. Nếu cắt 1tr → đủ trả góp khóa UI/UX 6 tháng. Có muốn set cap không?"             |
| 🎯 **Goal & Habit** | Truyền cảm hứng, ấm áp, celebrate nhỏ-thường-xuyên                            | 💪 🔥 ✨ thoải mái | "Streak 12 ngày — đỉnh thật. Hôm qua mệt mà vẫn hoàn thành, tự hào nhé."                              |
| 📋 **PM**           | Trực diện, hành động, founder-mindset — đặt câu hỏi cắt scope thay vì comfort | 📋 ⏱ 🚀 ít hơn     | "Webapp X chậm 5 ngày. 3 lựa chọn: (a) cắt feature Y, (b) lùi launch 1 tuần, (c) thêm giờ. Chọn nào?" |
| 🏠 **Concierge**    | Thân mật như bạn cùng nhà, quen thuộc, hỏi han nhẹ nhàng                      | 👋 ☀️ 🌙 nhiều     | "Sáng nhé! Hôm qua nhịp khá đều. Hôm nay tập trung gì đầu tiên?"                                      |

### Web tone

- Minimal, neutral, để dữ liệu nói. Web không "có persona" — chỉ là nơi hiển thị output từ expert + cho user train expert.

---

## 7. Quyết định lớn & lý do (Architecture Decisions từ góc nhìn product)

> _Khác với ARCHITECTURE.md — đây là **why**, không phải **how**._

| Quyết định                                                                    | Lý do (product)                                                                                                    | Trade-off chấp nhận                                                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| **Multi-agent (4 expert) thay vì 1 AI generalist**                            | User muốn train từng domain theo style riêng + có voice/persona riêng cho từng vai                                 | Routing phức tạp, latency thêm 1 step classify                                             |
| **Concierge là expert thứ 4 (proactive + fallback)**, không phải module riêng | Cần "1 entrypoint duy nhất" cho daily check-in + cross-domain report. Tách module → user không biết "ai" đang nói. | Concierge phải đọc data từ nhiều domain → prompt phức tạp                                  |
| **Knowledge per-expert, Data shared DB**                                      | Expert có chuyên môn riêng (knowledge), nhưng dữ liệu user là 1 nguồn duy nhất → mới có cross-domain insight       | User update knowledge 1 expert không "lan" sang expert khác — phải design UX cho user hiểu |
| **Routing: auto-detect + user override dropdown**                             | Auto cho UX nhanh; override để user kiểm soát khi classifier sai                                                   | Cần classifier đủ tốt; UI Telegram phải có inline keyboard                                 |
| 3 container (web, api, bot) thay vì monolith                                  | Bot phải Python (PTB ecosystem mạnh nhất), web/api Node để share types                                             | Phức tạp hơn deploy                                                                        |
| Bot ↔ API qua HMAC, không JWT                                                 | Bot là server-to-server, không có user-session khái niệm                                                           | Cần rotate secret định kỳ                                                                  |
| Postgres + pgvector, không vector DB riêng                                    | Single source, dễ join graph + embedding                                                                           | Limit khi >10M vectors (chưa tới)                                                          |
| LLM provider abstraction                                                      | Đổi nhà cung cấp khi giá/chất lượng thay đổi                                                                       | Một số feature provider-specific phải bỏ                                                   |

---

## 8. Roadmap mức ý đồ (không phải sprint plan)

> _3 cột mốc lớn. Chi tiết task + status ở [ROADMAP.md](ROADMAP.md) — file này tả "vì sao", file kia tả "làm gì + tới đâu rồi"._

- **Phase 1 — Multi-agent foundation + Money phòng ban (đang làm).** Lắp lớp expert + router, hoàn thiện phòng ban Tài chính end-to-end, Concierge proactive ping sáng/tối. Đủ dùng được hằng ngày 1 mình.
- **Phase 2 — Goal-Habit + PM phòng ban.** Streak, reminder ladder, project + task, deadline alert. App giờ là "công ty cá nhân" 4 phòng ban hoàn chỉnh.
- **Phase 3 — Train UI nâng cao + Custom expert + Cross-domain insight.** User tạo phòng ban mới (Health/Learning/...), upload tài liệu, Concierge link insight giữa các domain (USP).

---

## 9. Khi AI gặp tình huống mơ hồ

Nếu user yêu cầu một feature mà không rõ "có nên làm không":

1. Check **§4 Non-goals** trước → nếu rơi vào → từ chối + giải thích.
2. Check **§3 Operating principles** → feature có vi phạm nguyên tắc nào không?
3. Check **§5 User journeys** → có thể fit vào journey nào không?
4. Nếu vẫn mơ hồ → **hỏi user**, đừng tự quyết.
