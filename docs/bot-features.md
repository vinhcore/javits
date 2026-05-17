# Bot/Agent Implemented Features

> Danh sách các tính năng Bot (Agentic AI) đã hoàn thành cho cả Web và Bot.

- [x] **2026-05-10**: **Internationalization (i18n) Support**:
    - Cài đặt và cấu hình `i18next`, `react-i18next` cho frontend.
    - Xây dựng hệ thống đa ngôn ngữ (Tiếng Việt & Tiếng Anh).
    - Triển khai `Language Switcher` (chuyển đổi ngôn ngữ) tại header (`AppShell`).
    - Dịch thuật toàn bộ các trang cốt lõi: Dashboard, Expenses, Settings, Connect Telegram.
    - Bắt đầu dịch thuật hệ thống Chuyên gia (Experts): Lobby và Concierge page.
    - Cập nhật `SKILL.md` của bot để phản ánh kiến trúc mới (LLM xử lý tại Backend).

- [x] **2026-05-10**: **Bot Smart Add & LLM Integration**:
    - Tích hợp công cụ `expense.smart_add` vào bot để xử lý tin nhắn ngôn ngữ tự nhiên.
    - Cập nhật handler `fallback.py` của bot để ưu tiên dùng `smart_add` (LLM) trước khi dùng regex.
    - Đảm bảo bot sử dụng cấu hình LLM (Gemini/Anthropic) của từng user được lưu trong DB.

- [x] **2026-05-10**: **Architecture Documentation**:
    - Cập nhật `SKILL.md` phản ánh việc di chuyển logic LLM sang Backend API.
    - Đồng bộ hóa tài liệu `Bot.md` với thực tế triển khai.
