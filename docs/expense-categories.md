# Phân tích & phân loại chi tiêu — Javits.07

> Tài liệu này định nghĩa **6 nhóm chi tiêu chuẩn** mà bot và web app dùng để
> tự động phân loại entry, đặt ngân sách, và cảnh báo lệch hướng.
> Biểu đồ dưới đây dùng Mermaid — render được trên GitHub, VSCode preview,
> Obsidian. Số tỷ lệ là **gợi ý mặc định**, user có thể override trong
> Settings (sẽ xây sau).

---

## 1. Mục tiêu phân loại

1. **Hiểu được dòng tiền** — biết tháng này tiêu nhiều ở đâu, ít ở đâu.
2. **Bảo vệ tiết kiệm** — số tiết kiệm là _plan đầu tiên_, không phải _phần dư_.
3. **Phân biệt nhu cầu / muốn** — ăn uống hàng ngày là nhu cầu, ăn vặt là muốn.
4. **Có quỹ dự phòng** — không bị động khi đám cưới, ốm đau, sửa xe.
5. **Bot tự gán category** — user gõ "50k trà sữa" → bot biết là _Ăn vặt_.

---

## 2. 6 nhóm chi tiêu

| #   | Nhóm                  | Tính chất                             | Tỷ lệ gợi ý |
| --- | --------------------- | ------------------------------------- | ----------: |
| 1   | **Tiết kiệm**         | Chuyển khoản đi trước, không động đến |     **20%** |
| 2   | **Tiền nhà**          | Cố định mỗi tháng                     |     **25%** |
| 3   | **Ăn uống hàng ngày** | Nhu cầu, dao động ít                  |     **20%** |
| 4   | **Phí sinh hoạt**     | Cố định / bán cố định                 |     **10%** |
| 5   | **Ăn vặt & giải trí** | Có thể kiểm soát, nén được            |     **10%** |
| 6   | **Dự phòng**          | Quỹ chìm, không tiêu đều              |     **10%** |
| 7   | **Chứng khoán**       | Đầu tư dài hạn / trung hạn            |      **0%** |
| 8   | **Crypto**            | Đầu tư rủi ro cao / tài sản số        |      **0%** |
| 9   | **Vàng**              | Tích trữ tài sản an toàn              |      **0%** |
|     | _Linh tinh_           | _Buffer_                              |        _5%_ |

Tổng = **100%** (theo mô hình _zero-based budget_ — mỗi đồng đều có nhà, các mục đầu tư được quản lý theo nhu cầu riêng không nằm trong hạn mức tiêu dùng).

---

## 3. Biểu đồ phân bổ đề xuất

```mermaid
pie showData
  title Phân bổ thu nhập tháng (gợi ý)
  "Tiền nhà" : 25
  "Ăn uống hàng ngày" : 20
  "Tiết kiệm" : 20
  "Phí sinh hoạt" : 10
  "Ăn vặt & giải trí" : 10
  "Dự phòng" : 10
  "Linh tinh" : 5
```

---

## 4. Định nghĩa chi tiết từng nhóm

### 4.1. Tiết kiệm (savings)

- **Mục đích:** Pay-yourself-first. Tự động chuyển vào tài khoản riêng đầu tháng.
- **Ví dụ:** Gửi tiết kiệm ngân hàng, tích luỹ tài chính, heo đất.
- **Keywords bot:** `tiết kiệm`, `gửi tiết kiệm`, `savings`, `tích luỹ`, `heo đất`.
- **Quy tắc:** không tiêu vào, chỉ rút khi đạt mục tiêu (mua nhà, học phí, nghỉ việc).

### 4.2. Tiền nhà (rent / housing)

- **Mục đích:** Trả thuê / trả góp / phí chung cư.
- **Ví dụ:** Tiền thuê nhà, phí quản lý chung cư, lãi vay mua nhà.
- **Keywords bot:** `tiền nhà`, `thuê nhà`, `rent`, `phí chung cư`, `quản lý`.
- **Quy tắc:** cố định, lập lại hàng tháng. Nếu > 30% thu nhập → cảnh báo.

### 4.3. Ăn uống hàng ngày (daily meals)

- **Mục đích:** 3 bữa cơ bản — không phải ăn vặt, không phải nhậu.
- **Ví dụ:** Cơm bụi, phở, bún, mì, đi chợ nấu ăn.
- **Keywords bot:** `cơm`, `phở`, `bún`, `mì`, `cháo`, `ăn trưa`, `ăn tối`, `đi chợ`, `meal`, `lunch`, `dinner`, `breakfast`, `siêu thị thực phẩm`.
- **Quy tắc:** Mức trần hợp lý ≈ 20% thu nhập. Vượt → coach hỏi: "đi ăn ngoài có nhiều hơn cần không?"

### 4.4. Phí sinh hoạt (utilities)

- **Mục đích:** Hạ tầng không thể thiếu.
- **Ví dụ:** Điện, nước, internet, gas, xăng/đi lại, điện thoại, gói phim/nhạc.
- **Keywords bot:** `điện`, `nước`, `internet`, `wifi`, `gas`, `xăng`, `xe`, `grab`, `taxi`, `điện thoại`, `cước`, `netflix`, `spotify`, `youtube premium`.
- **Quy tắc:** Bán cố định. Theo dõi xu hướng tăng tháng-trên-tháng.

### 4.5. Ăn vặt & giải trí (snacks & leisure)

- **Mục đích:** Vui sống, không tội lỗi nhưng phải bounded.
- **Ví dụ:** Trà sữa, cafe với bạn, chè, bánh ngọt, uống bia, xem phim rạp,
  game pass, sách giải trí.
- **Keywords bot:** `trà sữa`, `cafe`, `chè`, `bánh`, `kem`, `bia`, `rượu`,
  `nhậu`, `karaoke`, `phim`, `cinema`, `game`, `manga`, `bubble tea`, `coffee`,
  `snack`, `dessert`, `boba`.
- **Quy tắc:** Trần 10%. Bot có thể nudge: "tuần này 5 lần trà sữa rồi 👀".

### 4.6. Dự phòng (sinking fund)

- **Mục đích:** Sự kiện không đều — đừng để chúng phá ngân sách.
- **Ví dụ:** Đám cưới bạn bè, đi viện / thuốc thang, sửa xe, mất điện thoại,
  quà sinh nhật, du lịch.
- **Keywords bot:** `đám cưới`, `mừng cưới`, `phong bì`, `đi viện`, `thuốc`,
  `bệnh viện`, `khám`, `sửa xe`, `bảo trì`, `quà`, `birthday gift`, `du lịch`,
  `vé máy bay`, `khách sạn`.
- **Quy tắc:** Tích lũy đều 10%/tháng. Tháng nào không dùng → roll over,
  không cộng vào "tiêu vặt".

### 4.7. Chứng khoán (invest_stocks)

- **Mục đích:** Đầu tư cổ phiếu, trái phiếu, chứng chỉ quỹ dài hạn hoặc trung hạn.
- **Ví dụ:** Mua cổ phiếu SSI, VND, mua chứng chỉ quỹ ETF, nạp tiền vào tài khoản chứng khoán VPS.
- **Keywords bot:** `chứng khoán`, `mua cổ phiếu`, `vps`, `trading`, `chứng chỉ quỹ`, `etf`, `cổ phiếu`.

### 4.8. Crypto (invest_crypto)

- **Mục đích:** Đầu tư tiền mã hóa, tài sản số.
- **Ví dụ:** Mua Bitcoin, Ethereum, USDT, nạp tiền vào ví sàn Binance.
- **Keywords bot:** `crypto`, `bitcoin`, `btc`, `eth`, `usdt`, `tiền ảo`, `coin`, `binance`.

### 4.9. Vàng (invest_gold)

- **Mục đích:** Tích trữ tài sản an toàn chống lạm phát.
- **Ví dụ:** Mua vàng nhẫn, chỉ vàng SJC, mua vàng tại tiệm Doji, PNJ.
- **Keywords bot:** `vàng`, `nhẫn vàng`, `chỉ vàng`, `sjc`, `tiệm vàng`, `mua vàng`.

---

## 5. Khung mẫu cho thu nhập 15.000.000 đ/tháng

```mermaid
%%{init: {"theme": "base", "themeVariables": {"primaryColor": "#22d3ee"}}}%%
xychart-beta
  title "Phân bổ tháng (đơn vị: triệu đồng)"
  x-axis ["Nhà", "Ăn ngày", "Tiết kiệm", "Sinh hoạt", "Vặt & vui", "Dự phòng", "Linh tinh"]
  y-axis "Triệu đồng" 0 --> 4
  bar [3.75, 3.0, 3.0, 1.5, 1.5, 1.5, 0.75]
```

| Nhóm              |    Tỷ lệ |    Số tiền (đ) |
| ----------------- | -------: | -------------: |
| Tiền nhà          |      25% |      3.750.000 |
| Ăn uống hàng ngày |      20% |      3.000.000 |
| Tiết kiệm         |      20% |      3.000.000 |
| Phí sinh hoạt     |      10% |      1.500.000 |
| Ăn vặt & giải trí |      10% |      1.500.000 |
| Dự phòng          |      10% |      1.500.000 |
| Linh tinh         |       5% |        750.000 |
| **Tổng**          | **100%** | **15.000.000** |

---

## 6. Logic bot tự động phân loại

```mermaid
flowchart TD
  A[Tin nhắn user] --> B{Có số ở đầu?}
  B -- không --> Z[Unknown / hint]
  B -- có --> C[Parse amount]
  C --> D{Có keyword khớp 1 nhóm?}
  D -- có --> E[Gán category nhóm đó]
  D -- không --> F[Linh tinh]
  E --> G[Lưu expense]
  F --> G
  G --> H[Reply: ✓ + emoji nhóm]
```

**Mapping keyword → category** (dùng cho `apps/bot/src/javits_bot/intent.py`
phase tiếp theo — hiện chưa wire, mới regex amount):

| Category code | Display           | Emoji | Keywords (lowercase, partial-match)                                       |
| ------------- | ----------------- | :---: | ------------------------------------------------------------------------- |
| `savings`       | Tiết kiệm         |  🐖   | tiết kiệm, gửi tiết kiệm, savings, tích luỹ, heo đất                      |
| `rent`          | Tiền nhà          |  🏠   | tiền nhà, thuê nhà, rent, chung cư, quản lý                               |
| `daily_food`    | Ăn uống hàng ngày |  🍚   | cơm, phở, bún, mì, cháo, ăn trưa, ăn tối, lunch, dinner, đi chợ           |
| `utilities`     | Phí sinh hoạt     |  💡   | điện, nước, internet, wifi, gas, xăng, grab, taxi, cước, netflix, spotify |
| `snacks`        | Ăn vặt & giải trí |  🍡   | trà sữa, cafe, chè, bánh, kem, bia, nhậu, karaoke, phim, game, boba       |
| `reserve`       | Dự phòng          |  🚑   | đám cưới, mừng cưới, phong bì, đi viện, thuốc, sửa xe, quà, du lịch       |
| `invest_stocks` | Chứng khoán       |  📈   | chứng khoán, cổ phiếu, vps, trading, chứng chỉ quỹ, etf, cổ phiếu         |
| `invest_crypto` | Crypto            |  🪙   | crypto, bitcoin, btc, eth, usdt, tiền ảo, coin, binance                   |
| `invest_gold`   | Vàng              |  🟡   | vàng, nhẫn vàng, chỉ vàng, sjc, tiệm vàng, mua vàng                       |
| `misc`          | Linh tinh         |   •   | (fallback khi không khớp)                                                 |

---

## 7. Cảnh báo & nudge

| Trigger                                        | Nudge mẫu                                                              |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| Ăn vặt > 80% trần tháng + còn ≥ 7 ngày         | "Đã 80% ngân sách ăn vặt rồi, còn 7 ngày nữa. Nén lại tuần này nhé?"   |
| Tiền nhà > 30% thu nhập                        | "Tiền nhà chiếm 32% thu nhập — ngưỡng khuyên < 30%. Cân nhắc dài hạn." |
| Chưa ghi tiết kiệm trong tháng & đã qua mùng 5 | "Tháng này chưa thấy chuyển tiết kiệm. Pay yourself first 🐖."         |
| Dự phòng tháng trước không dùng                | "Quỹ dự phòng tháng X dư 1.5tr, đã chuyển sang tháng này (rolling)."   |
| Streak ghi chép > 14 ngày                      | "Đã 14 ngày liên tục có entry — đường dài là nhờ những bước nhỏ."      |

---

## 8. Roadmap implement

| Bước                                                | Trạng thái                   | Module ảnh hưởng                                                |
| --------------------------------------------------- | ---------------------------- | --------------------------------------------------------------- |
| Schema `Category` (`name`, `code`, `color`, `icon`) | ✅ tồn tại (không có `code`) | `apps/api/prisma/schema.prisma`                                 |
| Seed 6 category mặc định khi user signup            | ⏳ TODO                      | `apps/api/lib/domain/auth.ts` (issueSession) hoặc trigger riêng |
| Keyword classifier ở bot                            | ⏳ TODO                      | `apps/bot/src/javits_bot/intent.py`                             |
| Endpoint `GET /api/v1/budget/summary`               | ⏳ TODO                      | aggregate spend per category vs target                          |
| UI biểu đồ ở web Dashboard                          | ⏳ TODO                      | thay card "ledger today" bằng pie chart per category            |
| Nudge engine                                        | ⏳ TODO                      | scheduled job ở bot, gọi LLM coach                              |

---

## 9. Tham chiếu

- **50/30/20 rule** — Elizabeth Warren (2005). 50% needs / 30% wants / 20% savings & debt.
- **Pay-Yourself-First** — David Bach, _The Automatic Millionaire_.
- **Sinking funds** — kỹ thuật của personal-finance influencer Dave Ramsey (chia nhỏ
  expense lớn ra theo tháng để không bị shock).

> _Tỷ lệ trên là khung khởi đầu. Sau 2-3 tháng dữ liệu thật, Javits coach sẽ
> điều chỉnh đề xuất dựa trên pattern thực tế của user._
