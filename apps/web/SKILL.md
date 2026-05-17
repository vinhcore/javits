# `@javits/web` — Frontend (React + Vite + TS)

> Đọc file này TRƯỚC khi sửa code/UI trong `apps/web/`. Đây là sản phẩm thương mại
> — design quality không phải optional.
>
> **Đồng thời bắt buộc** đọc [`docs/FRONTEND-RULES.md`](../../docs/FRONTEND-RULES.md)
> — anti-hallucination ref (§3 EXISTS / §4 PLANNED, locked design tokens,
> forbidden imports). Nếu mâu thuẫn, FRONTEND-RULES.md là ground truth.

---

## 1. Aesthetic direction (đã khoá — đừng đổi mà không nói)

**"Editorial Field Notebook"** — early-20th-century research journal.
Warm linen paper · iron-gall ink · single vermilion accent (như sáp niêm phong) ·
moss green cho growth/streak · asymmetric grid với sidenote gutter.

Lý do chọn aesthetic này: sản phẩm là Second Brain / habit tracker / journal.
Aesthetic SaaS dashboard generic (purple gradients, Inter, even-weight palette)
sẽ làm sản phẩm vô danh. Notebook aesthetic match đúng "công cụ để giữ kỷ
luật âm thầm".

### Tham chiếu

Anthropic skill `frontend-design` (https://github.com/anthropics/skills/tree/main/skills/frontend-design):

- **CRITICAL** "Choose a clear conceptual direction and execute it with precision."
- **NEVER** dùng Inter / Roboto / Arial / system-ui làm default.
- **NEVER** dùng purple gradient on white.
- Match implementation complexity to vision.

---

## 2. Type stack — đã khoá

| Use                                  | Family               | CDN          |
| ------------------------------------ | -------------------- | ------------ |
| Display (h1-h2, brand)               | **Instrument Serif** | Google Fonts |
| UI sans (buttons, labels, body sans) | **Cabinet Grotesk**  | Fontshare    |
| Body serif (notes, long-form)        | **EB Garamond**      | Google Fonts |
| Mono (numbers, code)                 | **JetBrains Mono**   | Google Fonts |

Tokens: `font-display`, `font-sans`, `font-serif`, `font-mono` (Tailwind).
Numerals luôn dùng class `num` (tabular-nums + lining-nums).

---

## 3. Color tokens — đã khoá

CSS custom properties trong `src/index.css` `@theme`:

| Token                            | Light                    | Role                            |
| -------------------------------- | ------------------------ | ------------------------------- |
| `paper`                          | `oklch(0.953 0.018 85)`  | Bg chính (warm cream)           |
| `paper-2`                        | aged page edge           | Card bg                         |
| `paper-3`                        | margin rule              | Divider, borders                |
| `ink`                            | `oklch(0.180 0.020 60)`  | Text chính (warm black)         |
| `ink-2`, `ink-soft`, `ink-faint` | progressively lighter    | Hierarchy                       |
| `vermilion`                      | `oklch(0.555 0.200 30)`  | **THE accent** — dùng tiết kiệm |
| `vermilion-2`, `vermilion-3`     | press / tinted bg        | Hover state, tag bg             |
| `moss`                           | `oklch(0.500 0.075 130)` | Streak progress, growth         |
| `ochre`                          | `oklch(0.680 0.130 75)`  | Highlight, warning              |

**Quy tắc**: Vermilion là accent **duy nhất** dùng cho call-to-action, active
state, important marks. KHÔNG bao giờ dùng vermilion làm bg lớn (chỉ small
shapes như seal, underline, dot). Moss và ochre là phụ trợ semantic.

Dark mode: invert `paper` ↔ `ink`, vermilion sáng hơn (`oklch(0.700 0.180 30)`).

---

## 4. Hard rules — đừng vi phạm

1. **KHÔNG** thêm font khác ngoài 4 ở §2 mà không thảo luận.
2. **KHÔNG** dùng `border-radius: 999px` cho card/button (chỉ cho avatar / wax seal). Editorial = corners gần vuông.
3. **KHÔNG** drop shadow heavy / Material elevation. Dùng `--shadow-paper` / `--shadow-seal`.
4. **KHÔNG** dùng emoji trong UI permanent. (Emoji OK trong note content do user nhập.)
5. **KHÔNG** dùng gradients trừ noise/grain. Solid colors only.
6. **KHÔNG** dùng `purple-*` / `blue-*` tailwind utilities. Chỉ dùng tokens đã định nghĩa.
7. **KHÔNG** call API trực tiếp từ component — dùng `api.*` từ `shared/lib/api.ts` + TanStack Query.
8. **KHÔNG** đặt secret/token vào localStorage ngoài `auth-store` (đã quản lý refresh rotation).
9. Animations chỉ dùng ở **high-impact moments** (page enter, streak increment, page transition). KHÔNG micro-interaction tràn lan.
10. Marginalia (`<Marginalia>`) là signature element — đừng remove khỏi pages chính.

---

## 5. Layout grid

Desktop (≥1024px): 12-col, max-width 1200px, gutter 8/12.

- Content chính: col 1-9 (`col-span-9`)
- Marginalia gutter: col 10-12 (`col-span-3`) — sidenotes, AI hints, footnotes
- Margin trang: 40px (lg:px-10)
- Padding dọc page: py-12 lg:py-16

Mobile: single column. Marginalia inline italic block dưới nội dung tham chiếu.

Pattern asymmetric: header dashboard có col-9 text + col-3 wax seal lệch phải. KHÔNG center mọi thứ.

---

## 6. Components hiện có (`src/shared/ui/`)

| Component                                           | Note                                                                                            |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `Button`                                            | variants: `seal` (vermilion CTA), `ink` (filled), `outline`, `ghost`, `danger`. Square corners. |
| `Input`                                             | Underline-only — không boxed. Vermilion underline on focus.                                     |
| `Card` + `CardHeader` + `CardTitle` + `CardEyebrow` | Hairline border, shadow paper, square. Eyebrow dùng cho mono uppercase label.                   |
| `Marginalia`                                        | Italic sidenote + optional roman numeral. **Signature element.**                                |
| `WaxSeal`                                           | Vermilion circle stamp. Animated in via `seal-press`. Dùng cho dates, achievements.             |
| `TallyMarks`                                        | Hand-drawn-look streak bars (groups of 5).                                                      |

Khi thêm component mới: copy patterns trên (square, hairline, monoscript labels, vermilion sparingly).

---

## 7. Pages structure

```
src/
├── app/router.tsx           # routes + auth guard
├── shared/
│   ├── layout/AppShell.tsx  # masthead + 12-col body + colophon footer
│   ├── lib/                 # api fetch, auth store, format, cn
│   └── ui/                  # primitives (xem §6)
├── features/
│   ├── auth/                # AuthLayout, LoginPage, SignupPage
│   └── expenses/            # ExpensesPage
└── pages/
    ├── DashboardPage.tsx    # "Today" — entry page
    └── NotFoundPage.tsx     # 404 errata
```

Add new feature module:

1. `features/<name>/` chứa pages + components đặc thù.
2. Import vào `app/router.tsx`.
3. Add nav item vào `AppShell.tsx#navItems` với roman numeral section.
4. Reuse primitives từ `shared/ui` — đừng đẻ Button mới.

---

## 8. State & data

- **Server state**: TanStack Query (`useQuery`, `useMutation`).
- **Auth state**: Zustand (`useAuthStore`) — persisted ở localStorage.
- **Local form state**: `useState` (đơn giản; dùng `react-hook-form` nếu form > 5 fields).
- **Validation**: Zod schemas — định nghĩa cùng nơi với form.

---

## 9. Animation budget

Cho phép:

- `ink-rise` — page entrance fade-up (đã apply ở `AppShell` outlet)
- `seal-press` — wax seal first paint, streak counter increment
- `ink-link` — underline ink-bleed cho nav/links

Cấm:

- Hover scale > 1.03
- Bouncy springs cho UI common
- Auto-playing carousels
- Scroll-jacking

---

## 10. Run

```bash
# Từ apps/web/ (tự đọc env từ root .env qua Vite loadEnv):
pnpm dev          # http://localhost:5173
pnpm build        # tsc -b && vite build → dist/
pnpm preview      # preview prod build
pnpm lint
pnpm typecheck
```

Cần `apps/api` chạy ở `:3001` để test auth flow end-to-end.
