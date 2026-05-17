# Backend Implemented Features

> Danh sách các tính năng Backend đã hoàn thành.
> Agent đọc file này để nắm bắt context thay vì quét toàn bộ source code.

- [x] **Auth System**: Login, Signup, JWT with Refresh Tokens, Password Hashing (Argon2).
- [x] **Database Schema**: Core tables for Users, Expenses, Habits, Goals.
- [x] **Expense API**: CRUD endpoints for expense tracking.
- [x] **MCP Registry**: Infrastructure for bot-to-api tool calling.
- [x] **HMAC Security**: Secure communication for Bot.
- [x] **2026-05-09**: Seed 6 default categories (savings/rent/daily_food/utilities/snacks/reserve) on user signup + Google OAuth first login. Adds Category.code (unique per user) + Category.targetPercent fields. Migration: 20260509215748_add_category_code_and_target. Domain: lib/domain/category.ts with seedDefaultCategories(userId).
- [x] **2026-05-09**: BYOK LLM config (UserLlmConfig table, AES-256-GCM at rest). GET/PUT/DELETE /api/v1/settings/llm. Crypto helper at lib/auth/crypto.ts. Env: LLM_CONFIG_ENC_KEY required.
- [x] **2026-05-09**: Smart-add expense via user LLM: domain classifyExpense + smartAddExpense, MCP tool expense.smart_add, getLLMForUser builds per-user provider. LLM returns {amount, category_code, note}; categoryId resolved from user category.code.
- [x] **2026-05-10**: S0 — multi-agent expert seed (4 built-in: Money/Goal-Habit/PM/Concierge) + router classifyIntent (heuristic + LLM fallback to Concierge) + REST GET/PATCH /api/v1/experts + MCP tool expert.route + bot wires expert_route before reply
- [x] S0 — Bot localization (VI) & Onboarding instructions.
- [x] S0 — Bot Monorepo integration (package.json for Turbo).
- [ ] S1 — Goal & Habit advisor logic.
