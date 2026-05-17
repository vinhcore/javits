# FRONTEND-RULES — Anti-Hallucination Reference for `apps/web`

> **READ THIS FIRST.** This file prevents AI agents (and humans) from:
>
> - importing components that don't exist
> - inventing Tailwind utilities not in our theme
> - using fonts/colors not in the design system
> - referencing routes/features never built
> - confusing PLANNED with EXISTING
>
> **Default behavior**: when uncertain, **STOP and ASK**. Never write code
> referencing anything not listed in §3 (EXISTS) without explicit user approval.

---

## 0. How to use this file

Before writing or modifying code in `apps/web/`:

1. **Scan §1 (INVARIANTS)** — design + engineering hard rules.
2. **Scan §2 (FORBIDDEN)** — never do these.
3. **Verify the thing you're about to use is in §3 (EXISTS)**.
4. If it's only in §4 (PLANNED) → **STOP. Ask the user.**
5. For UI/visual decisions: also read [`apps/web/SKILL.md`](../apps/web/SKILL.md) (design system rules).

When generating code, **cite exact paths**
(e.g. _"reusing `Button` from `apps/web/src/shared/ui/Button.tsx:30`"_).

---

## 1. INVARIANTS — never violate

### 1.1 Engineering

| #    | Rule                                                                                                                                                                                                                                      | Reason                                                           |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| E-1  | **Never `fetch(...)` directly** in components/hooks. Use `api.get / api.post / api.patch / api.delete` from `apps/web/src/shared/lib/api.ts`.                                                                                             | Auth header injection + 401 auto-refresh + uniform error parsing |
| E-2  | **Never read tokens from `localStorage` directly.** Use `useAuthStore` selectors.                                                                                                                                                         | Single source of truth + reactive updates                        |
| E-3  | **Never `console.log` in committed code.** Remove before PR. (`console.warn` / `console.error` permitted for genuine error paths only.)                                                                                                   | Avoid noise in prod                                              |
| E-4  | **Server data goes through TanStack Query.** No `useEffect(() => fetch(...))` patterns.                                                                                                                                                   | Cache, refetch, dedup                                            |
| E-5  | **All form input validated by Zod** before submit.                                                                                                                                                                                        | Match backend contract                                           |
| E-6  | **Errors from API must be parsed via `instanceof ApiError`** then switched on `error.code`. The `code` is one of the closed list at `apps/api/lib/http/error.ts` — see [BACKEND-RULES §3.6](BACKEND-RULES.md#36-error-codes-closed-list). | Consistent UX                                                    |
| E-7  | **Routes are declared only in `apps/web/src/app/router.tsx`.** No nested `createBrowserRouter` calls anywhere else.                                                                                                                       | Single routing tree                                              |
| E-8  | **Auth gates** go on parent route via `<RequireAuth />`. No auth check inside a feature page (it has already passed the gate).                                                                                                            | Avoid double-checking + ensures consistency                      |
| E-9  | **Components in `src/shared/ui/`** must not import from `src/features/**`. They are leaf-level.                                                                                                                                           | Dependency direction: features → shared, never reverse           |
| E-10 | **Component file = component name.** Default exports **only** for route-level pages (for future `lazy()`). Everything else: named exports.                                                                                                | Predictable imports                                              |

### 1.2 Design system (locked)

> Source of truth: [`apps/web/SKILL.md`](../apps/web/SKILL.md) and `apps/web/src/index.css`.
> Changes require explicit user approval.

| #    | Rule                                                                                                                                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-1  | **Aesthetic locked**: "Editorial Field Notebook". Don't drift toward generic SaaS dashboard.                                                                                                                                                                 |
| D-2  | **Fonts allowed**: only `Instrument Serif`, `Cabinet Grotesk`, `EB Garamond`, `JetBrains Mono`. Use via Tailwind classes `font-display / font-sans / font-serif / font-mono`. **Never** add `Inter`, `Roboto`, `Arial`, `system-ui` as custom font.          |
| D-3  | **Color tokens allowed**: only those defined in `apps/web/src/index.css` `@theme` block. **Never** use Tailwind built-in palette utilities (`bg-blue-500`, `text-purple-600`, `bg-gray-100`, etc.).                                                          |
| D-4  | **Vermilion is the single accent color.** Use `bg-vermilion` / `text-vermilion` only for: CTAs, active state, important marks, wax-seal element, error indicators in form. Never as a large background.                                                      |
| D-5  | **Corners are square or near-square.** Allowed radii: `rounded-[var(--radius-xs)]` (1px), `-sm` (2px), `-` (3px), `-lg` (4px), and `rounded-full` only for: avatars, wax-seal element, decorative dots. **Never** `rounded-md`, `rounded-xl`, `rounded-2xl`. |
| D-6  | **Shadows**: only `shadow-[var(--shadow-paper)]` or `shadow-[var(--shadow-seal)]` or none. **Never** `shadow-md`, `shadow-lg`, `shadow-xl`.                                                                                                                  |
| D-7  | **Gradients**: forbidden except the SVG noise grain in `body` (already set). No `bg-gradient-to-*`.                                                                                                                                                          |
| D-8  | **Animations** are limited to: `ink-rise`, `seal-press`, `ink-link` (defined in `index.css`). New animations require user approval.                                                                                                                          |
| D-9  | **Numerals always use `class="num"`** (sets `font-mono` + `tabular-nums lining-nums`). Money columns must align.                                                                                                                                             |
| D-10 | **Marginalia is signature** — keep visible on dashboard + at least one other page. Don't strip it for "cleaner" layouts.                                                                                                                                     |
| D-11 | **Layout grid**: 12-col container `max-w-[1200px]`, content typically `col-span-9`, marginalia gutter `col-span-3`. Asymmetric — don't center everything.                                                                                                    |
| D-12 | **Emoji**: forbidden in permanent UI strings. Allowed only in user-generated content the user has typed.                                                                                                                                                     |

### 1.3 Tailwind v4 specifics

| #   | Rule                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-1 | Theme is configured **in CSS** at `apps/web/src/index.css` via `@theme { ... }`. **Do not create `tailwind.config.ts`** — that's v3 syntax.                                                            |
| T-2 | Custom utilities use arbitrary value syntax: `bg-[var(--color-paper)]` or token-name syntax: `bg-paper` (since `--color-paper` is in `@theme`). Both work. Prefer the token-name form for readability. |
| T-3 | Dark mode is class-based (`.dark` on `<html>`). **No** `media` strategy. Toggle is **PLANNED — not implemented yet**.                                                                                  |

---

## 2. FORBIDDEN — common AI mistakes that ship bugs

| #    | Don't                                                                                                                     | Do instead                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| F-1  | Don't `npx shadcn add button` or `npx shadcn init`.                                                                       | This project does **not** use shadcn CLI. UI primitives are hand-written at `apps/web/src/shared/ui/`.                       |
| F-2  | Don't add Material UI / Chakra / Mantine / Radix UI / Headless UI as dependencies.                                        | Build primitives in `src/shared/ui/`. Radix may be acceptable for **one** future case (Dialog) — propose first.              |
| F-3  | Don't replace Tailwind v4 with v3 by adding `tailwind.config.ts`.                                                         | Edit `apps/web/src/index.css` `@theme` block.                                                                                |
| F-4  | Don't import from `react-router` (v7 namespace).                                                                          | Use `react-router-dom` v6.                                                                                                   |
| F-5  | Don't add a state-management library (Redux, Jotai, Recoil, Valtio).                                                      | TanStack Query (server) + Zustand (client) is sufficient. Local state via `useState` / `useReducer`.                         |
| F-6  | Don't commit `console.log`.                                                                                               | Remove before PR.                                                                                                            |
| F-7  | Don't render `JSON.stringify(data)` as fallback UI.                                                                       | Either show explicit empty state (with copy that fits the editorial tone) or skeleton.                                       |
| F-8  | Don't use Tailwind's `text-gray-*`, `bg-gray-*`, `bg-zinc-*`, etc.                                                        | Use `text-ink`, `text-ink-2`, `text-ink-soft`, `text-ink-faint`.                                                             |
| F-9  | Don't add `motion`/`framer-motion` package yet.                                                                           | Use the 3 CSS animations in `index.css`.                                                                                     |
| F-10 | Don't add chart libraries (recharts/visx/chart.js) yet.                                                                   | Charts are **PLANNED**. Propose first.                                                                                       |
| F-11 | Don't add `cytoscape` package yet.                                                                                        | Graph view is **PLANNED Phase 3**.                                                                                           |
| F-12 | Don't change the brand mark string `javits·07`. The italic + middot is intentional.                                       | If user wants rebrand, it's a separate decision.                                                                             |
| F-13 | Don't import from `react-hook-form` — **not installed**.                                                                  | For now use `useState` + Zod `safeParse`.                                                                                    |
| F-14 | Don't reference `import.meta.env.VITE_X` for vars not declared in `vite.config.ts`.                                       | Add the var in `vite.config.ts#define` first.                                                                                |
| F-15 | Don't auto-format dates with `date-fns` or `dayjs` — **neither installed**.                                               | Use `formatDate` / `formatRelative` from `apps/web/src/shared/lib/format.ts`.                                                |
| F-16 | Don't reach for `useContext` for app-wide state.                                                                          | Use Zustand.                                                                                                                 |
| F-17 | Don't add `<head>` tags via `react-helmet`. Use `index.html` directly or, if dynamic per route, propose a solution first. |                                                                                                                              |
| F-18 | Don't render unsanitized user markdown.                                                                                   | When notes feature lands, use a vetted lib (proposed: `marked` + `DOMPurify`). Until then: treat note content as plain text. |
| F-19 | Don't bypass the auth refresh single-flight in `api.ts`.                                                                  | If you think you need parallel refresh, you don't — there's a singleton `refreshInFlight` promise.                           |
| F-20 | Don't add a Service Worker / PWA manifest yet.                                                                            | PWA is **Phase 4**.                                                                                                          |

---

## 3. EXISTS — current code state (verified at last update)

> When in doubt, run `find apps/web/src -type f` to confirm reality vs. this list.

### 3.1 Configuration files

| Path                          | Purpose                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `apps/web/package.json`       | `@javits/web` workspace, scripts: `dev`, `build`, `preview`, `lint`, `typecheck`    |
| `apps/web/tsconfig.json`      | references `tsconfig.app.json` + `tsconfig.node.json`                               |
| `apps/web/tsconfig.app.json`  | strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, alias `@/*` → `./src/*` |
| `apps/web/tsconfig.node.json` | for `vite.config.ts` only                                                           |
| `apps/web/vite.config.ts`     | React + Tailwind v4 plugin, env loaded from monorepo root + local `.env`            |
| `apps/web/index.html`         | font preconnect + CDN load (Google Fonts + Fontshare), theme-color                  |
| `apps/web/.eslintrc.cjs`      | TS + react-hooks + react-refresh                                                    |
| `apps/web/public/favicon.svg` | wax-seal "j7" monogram                                                              |

### 3.2 Dependencies actually installed (production)

From `apps/web/package.json`:

```
@tanstack/react-query  class-variance-authority  clsx
react  react-dom  react-router-dom
tailwind-merge  zod  zustand
```

Dev only:

```
@tailwindcss/vite  tailwindcss  vite  @vitejs/plugin-react
@types/* (node, react, react-dom)
@typescript-eslint/eslint-plugin  @typescript-eslint/parser
eslint  eslint-plugin-react-hooks  eslint-plugin-react-refresh
typescript
```

If you import any package **not in this list** → it doesn't exist. STOP.

### 3.3 Source files (`apps/web/src/`)

#### Bootstrap

| Path            | Exports                                                                               |
| --------------- | ------------------------------------------------------------------------------------- |
| `src/main.tsx`  | side-effect (mount React)                                                             |
| `src/App.tsx`   | `App` (named, but imported in `main.tsx`)                                             |
| `src/index.css` | side-effect (Tailwind import + `@theme` tokens + base styles + 3 animation utilities) |

#### App layer

| Path                 | Exports                                                              |
| -------------------- | -------------------------------------------------------------------- |
| `src/app/router.tsx` | `router` (BrowserRouter instance), `RequireAuth`, `RedirectIfAuthed` |

#### Shared lib

| Path                           | Exports                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `src/shared/lib/api.ts`        | `api` (object: `get/post/patch/delete`), `ApiError` class                                   |
| `src/shared/lib/auth-store.ts` | `useAuthStore` (Zustand), type `AuthUser`, persisted at localStorage key `javits.auth`      |
| `src/shared/lib/format.ts`     | `formatMoney(amount, currency='VND', locale='vi-VN')`, `formatDate(d)`, `formatRelative(d)` |
| `src/shared/lib/cn.ts`         | `cn(...inputs)` — clsx + twMerge                                                            |

#### Shared UI primitives

> These are **the only design system primitives that exist**. Do not import from anywhere else for buttons/inputs/cards.

| Path                           | Exports                                          | Variants/props                                                                         |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `src/shared/ui/Button.tsx`     | `Button` (forwardRef), type `ButtonProps`        | `variant`: `seal` / `ink` / `outline` / `ghost` / `danger`; `size`: `sm` / `md` / `lg` |
| `src/shared/ui/Input.tsx`      | `Input` (forwardRef), type `InputProps`          | underline-only; prop `invalid?: boolean`                                               |
| `src/shared/ui/Card.tsx`       | `Card`, `CardHeader`, `CardTitle`, `CardEyebrow` | hairline border + paper bg                                                             |
| `src/shared/ui/Marginalia.tsx` | `Marginalia` (italic sidenote)                   | optional `number` prop (renders roman `1.` in vermilion)                               |
| `src/shared/ui/WaxSeal.tsx`    | `WaxSeal`                                        | props: `label`, `size?` (default 64); auto-plays `seal-press` animation                |
| `src/shared/ui/TallyMarks.tsx` | `TallyMarks`                                     | prop: `count` (groups of 5 with diagonal slash)                                        |

#### Shared layout

| Path                             | Exports                                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/shared/layout/AppShell.tsx` | `AppShell` (default Outlet wrapper for authed routes; masthead + 12-col body + colophon) |

#### Features — auth

| Path                               | Exports                                                                 |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `src/features/auth/AuthLayout.tsx` | `AuthLayout` (props: `eyebrow`, `title`, `intro`, `footer`, `children`) |
| `src/features/auth/LoginPage.tsx`  | `LoginPage`                                                             |
| `src/features/auth/SignupPage.tsx` | `SignupPage`                                                            |

#### Features — expenses

| Path                                     | Exports        |
| ---------------------------------------- | -------------- |
| `src/features/expenses/ExpensesPage.tsx` | `ExpensesPage` |

> Other feature folders (`habits`, `goals`, `projects`, `notes`, `images`, `graph`) **DO NOT EXIST**. See §4.

#### Pages

| Path                          | Exports         |
| ----------------------------- | --------------- |
| `src/pages/DashboardPage.tsx` | `DashboardPage` |
| `src/pages/NotFoundPage.tsx`  | `NotFoundPage`  |

### 3.4 Routes registered (closed list)

Source: `src/app/router.tsx`.

```
/login    → LoginPage    (RedirectIfAuthed)
/signup   → SignupPage   (RedirectIfAuthed)
/         → DashboardPage (RequireAuth + AppShell)
/expenses → ExpensesPage  (RequireAuth + AppShell)
*         → NotFoundPage
```

If a request asks for `/habits` / `/goals` / `/notes` / `/graph` / etc. — **the route is not implemented. Do not navigate there.**

### 3.5 Design tokens (CSS @theme — closed list)

Source: `apps/web/src/index.css`.

#### Colors (Tailwind utilities derived from these tokens)

```
paper  paper-2  paper-3
ink    ink-2    ink-soft  ink-faint
vermilion  vermilion-2  vermilion-3
moss  moss-2  moss-3
ochre  ochre-3
indigo-quiet
```

Use as: `bg-paper`, `text-ink`, `border-vermilion`, etc.

> **Important**: `paper-2` is `bg-paper-2` etc. — Tailwind generates utilities from `--color-*` token names.

#### Fonts (utility classes)

```
font-display  font-sans  font-serif  font-mono
```

#### Type scale (utility classes via tokens)

```
text-display-xl  text-display-lg  text-display
text-h1  text-h2  text-h3
```

> For ad-hoc display sizes use Tailwind's arbitrary value: `text-[clamp(2.5rem,6vw,4.75rem)]`.

#### Radii

```
rounded-[var(--radius-xs)]   1px
rounded-[var(--radius-sm)]   2px
rounded-[var(--radius)]      3px
rounded-[var(--radius-lg)]   4px
rounded-full                  (only for avatars / seals)
```

#### Shadows

```
shadow-[var(--shadow-paper)]
shadow-[var(--shadow-seal)]
shadow-[var(--shadow-press)]   (inset)
```

#### Animations (utilities)

```
ink-rise     page entrance fade-up
seal-press   wax seal first paint
ink-link     underline ink-bleed on hover/active
```

### 3.6 Environment variables (build-time, Vite)

Source: `apps/web/vite.config.ts`.

```
VITE_API_BASE_URL    (default: http://localhost:3001)
VITE_APP_NAME        (default: Javits07)
```

If you reference any other `import.meta.env.VITE_X` → **STOP. Add to vite.config.ts first.**

### 3.7 Auth flow (current, end-to-end)

1. User submits login form → `LoginPage.onSubmit` → `api.post('/api/v1/auth/login', { email, password })`.
2. Backend returns `{ user, access, refresh }`.
3. `useAuthStore.setSession(user, access, refresh)` persists to localStorage.
4. Subsequent `api.*` calls auto-attach `Authorization: Bearer <access>`.
5. On 401, `api.ts` triggers `doRefresh()` (single-flight), calls `/api/v1/auth/refresh`, retries original request once.
6. If refresh also fails → `clear()` store → React re-renders, `RequireAuth` redirects to `/login`.

---

## 4. PLANNED — DOES NOT EXIST YET

The following appear in higher-level docs (`SKILL.md`, `docs/Bot.md`,
roadmaps) as design intent but are **not implemented**. Do not import
or assume their existence.

### 4.1 Feature modules NOT built

- `src/features/habits/**`
- `src/features/goals/**`
- `src/features/projects/**`
- `src/features/notes/**`
- `src/features/images/**`
- `src/features/graph/**` (Cytoscape graph view)
- `src/features/coach/**`

### 4.2 UI primitives NOT built

- `Dialog` / `Modal` (no Radix wrapper yet)
- `Dropdown` / `Menu`
- `Tooltip`
- `Toast` / `Sonner`
- `Avatar`
- `Badge` / `Tag`
- `Tabs`
- `Switch` / `Checkbox` (use native `<input>` for now)

If you need one of these → propose an implementation matching aesthetic, then build it in `src/shared/ui/`.

### 4.3 Hooks NOT built

- `useTheme()` / dark mode toggle (CSS supports `.dark` class but no toggle wired)
- `useDebouncedValue`
- `useMediaQuery`
- `useLocalStorage` (we use Zustand persist instead)
- Feature-specific query hooks (`useHabits`, `useGoals`, etc.)

### 4.4 Packages NOT installed (don't import)

- `react-hook-form` + `@hookform/resolvers`
- `framer-motion` / `motion`
- `cytoscape`, `cytoscape-fcose`
- `recharts`, `visx`, `chart.js`
- `marked`, `react-markdown`, `dompurify`
- `date-fns`, `dayjs`, `luxon`
- `socket.io-client`, `pusher-js`
- `@tanstack/react-table`
- `react-helmet` / `react-helmet-async`

### 4.5 Patterns NOT yet adopted

- Code splitting via `lazy()` + `<Suspense>`
- MSW for mocking
- Playwright E2E tests
- Vitest setup (config not yet added — `package.json` has no `test` script)
- Storybook
- i18n (the app is currently mixed Vietnamese + English in copy — don't try to extract strings yet)

### 4.6 Build / deploy NOT done

- `apps/web/.env.local` is not committed and not auto-loaded by Caddy build
- No CI workflow
- No source-map upload to Sentry

### 4.7 Component aspirations from docs

The following appear in `SKILL.md` or `Bot.md` as future plans but are
**not built**:

- Photo upload UI
- Voice note UI
- Knowledge graph rendering (Cytoscape)
- Habit checkin button on dashboard
- Coach reply streaming
- Theme toggle (light / dark switcher)

---

## 5. Naming — closed lists

### 5.1 File names

- Components: `PascalCase.tsx` matching the export.
- Hooks: `useCamelCase.ts`.
- Utils: `kebab-case.ts` (e.g. `auth-store.ts`, `api.ts`).
- Types-only files: `types.ts` colocated.

### 5.2 Component names

- Primitives in `shared/ui/`: short, PascalCase (`Button`, `Card`, `Marginalia`).
- Pages in `pages/` or `features/<feature>/`: `<Name>Page.tsx`.
- Layouts: `<Name>Layout.tsx` (e.g. `AuthLayout`, `AppShell`).
- Dialogs (when added): `<Name>Dialog.tsx`.

### 5.3 Tailwind class ordering

Prefer the order: layout → spacing → sizing → color → typography → border → effects.
ESLint plugin `tailwindcss/classnames-order` is **not** installed yet —
follow the order manually.

### 5.4 Query keys

- Single resource: `['<resource>']`
- Filtered list: `['<resource>', { ...filters }]`
- Single item: `['<resource>', id]`
- Sub-list: `['<resource>', id, '<sub>']`

Examples seen in code: `['expenses']`. Pattern matches TanStack Query docs.

---

## 6. Adding a feature — recipe (with verification gates)

### Step 1 — Decide: feature or page?

- **Feature**: ≥ 2 components, has its own queries/state. → `src/features/<name>/`
- **Standalone page**: 1 component, no domain state. → `src/pages/<Name>Page.tsx`

### Step 2 — Folder & files (if feature)

```
src/features/<name>/
├── <Name>Page.tsx               # main page
├── components/                  # feature-internal components
│   └── <Name>Card.tsx
├── hooks/
│   └── use<Name>.ts             # query + mutation hooks
└── types.ts                     # local types
```

**VERIFY**: `pnpm -F @javits/web typecheck` passes.

### Step 3 — Hooks (queries / mutations)

Pattern (from existing `ExpensesPage.tsx`):

```ts
export function use<Items>() {
  return useQuery({
    queryKey: ['<items>'],
    queryFn: () => api.get<{ items: Item[] }>('/api/v1/<items>'),
  });
}

export function useCreate<Item>() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewItem) => api.post('/api/v1/<items>', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['<items>'] }),
  });
}
```

### Step 4 — UI

**Reuse primitives** from `src/shared/ui/`. If a primitive is missing:

- Stop. Check §4.2.
- If it should exist — propose to user, build in `src/shared/ui/`, document in §3.3.

Do **not**:

- Re-implement a Button locally.
- Use Tailwind utilities outside the locked palette (§1.2 D-3).

### Step 5 — Route + nav

Edit `src/app/router.tsx`:

```ts
{ element: <RequireAuth />, children: [
  { element: <AppShell />, children: [
    // ...
    { path: '/<name>', element: <NamePage /> },
  ]},
]}
```

Edit `src/shared/layout/AppShell.tsx#navItems`:

```ts
{ to: '/<name>', label: '<Name>', section: '<roman>' },
```

### Step 6 — Backend contract verification

Before writing fetch calls: confirm the backend endpoint exists.

```bash
curl -fsS http://localhost:3001/api/v1/<resource> -H "authorization: Bearer $TOKEN" | jq .
```

If it 404s → the endpoint is in **BACKEND-RULES §4 PLANNED** — implement backend first.

### Step 7 — Update docs

- Add table row to **§3.3** of this file.
- Remove from **§4.1** if applicable.
- Update `apps/web/SKILL.md` if you added a new primitive.

---

## 7. Verification commands

Before generating code claiming `X` exists:

```bash
# Does file X exist?
test -f apps/web/src/<path> && echo OK || echo MISSING

# Is a component exported?
grep -n "export.*\bMyComponent\b" apps/web/src/shared/ui/MyComponent.tsx

# What primitives are available?
ls apps/web/src/shared/ui/

# What features exist?
ls apps/web/src/features/

# What routes are registered?
grep "path:" apps/web/src/app/router.tsx

# Is package X installed?
grep '"<package>"' apps/web/package.json

# What design tokens are defined?
grep "^\s*--" apps/web/src/index.css

# Is env var declared?
grep "VITE_" apps/web/vite.config.ts
```

If a verification fails → the thing you assumed is **not real**. Stop and ask.

---

## 8. When in doubt — escalation path

```
Is the thing in §3 EXISTS?
   ├─ Yes → use it as documented.
   └─ No → Is it in §4 PLANNED?
              ├─ Yes → STOP. Tell user "X is planned, not implemented. Want me to scaffold it?"
              └─ No → Run §7 verify commands.
                        ├─ Confirms exists → update §3 (this doc was stale).
                        └─ Confirms missing → ASK user before proceeding.

Is the thing a design choice (font, color, layout)?
   └─ Re-read §1.2 (locked design rules) and apps/web/SKILL.md.
       If still unclear → ASK. Do not invent design tokens.
```

**Never** silently invent. Hallucinated UI is harder to spot in review than
hallucinated logic — it compiles and renders even when wrong.
