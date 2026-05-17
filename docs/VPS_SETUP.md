# Hướng dẫn thiết lập VPS sạch từ đầu để chạy Javits07

Tài liệu này hướng dẫn bạn từng bước từ cấu hình một **VPS hoàn toàn mới (Ubuntu 22.04 LTS / 24.04 LTS khuyến nghị)** thành một máy chủ production chạy Docker hoàn chỉnh, sẵn sàng nhận deploy tự động từ GitHub Actions.

---

## BƯỚC 1: Kết nối SSH vào VPS của bạn

Mở terminal trên máy tính cá nhân của bạn và chạy lệnh sau (thay thế bằng IP VPS của bạn):

```bash
ssh root@<IP_CUA_VPS>
```

---

## BƯỚC 2: Cài đặt Docker & Docker Compose (Tự động bằng 1 dòng lệnh)

Sau khi đã đăng nhập vào VPS, hãy sao chép và chạy đoạn script tự động sau. Script này sẽ cập nhật hệ thống, cài đặt Docker Engine, Docker Compose mới nhất, cấu hình khởi động cùng hệ thống và tạo các thư mục cần thiết:

```bash
curl -fsSL https://get.docker.com -o get-docker.sh && sh get-docker.sh && \
systemctl enable --now docker && \
mkdir -p /opt/javits/infra/caddy /opt/javits/apps/api && \
echo "=== ĐÃ CÀI ĐẶT DOCKER THÀNH CÔNG ===" && \
docker --version && docker compose version
```

---

## BƯỚC 3: Tạo File Môi Trường `.env` trên VPS

Tất cả các biến môi trường nhạy cảm (Secrets, Token, DB Password) sẽ được lưu trực tiếp trên VPS thông qua tệp `/opt/javits/.env`. Điều này giúp đảm bảo an toàn tuyệt đối và không bị lộ mã nguồn.

1. Di chuyển vào thư mục dự án trên VPS:
   ```bash
   cd /opt/javits
   ```

2. Tạo và chỉnh sửa file `.env`:
   ```bash
   nano .env
   ```

3. Dán và cấu hình các giá trị thực tế của bạn (sử dụng các phím mũi tên để di chuyển, `Ctrl + O` -> `Enter` để lưu, `Ctrl + X` để thoát nano):

   ```env
   # --- DOMAIN & HTTPS (Thay thế bằng tên miền thực tế của bạn) ---
   WEB_DOMAIN=yourdomain.com
   API_DOMAIN=api.yourdomain.com
   ACME_EMAIL=your-email@example.com

   # --- POSTGRES DATABASE CONFIG ---
   POSTGRES_USER=javits
   POSTGRES_PASSWORD=nhap_mat_khau_database_rat_manh_o_day
   POSTGRES_DB=javits

   # --- BACKEND API CONFIG ---
   NODE_ENV=production
   # DATABASE_URL: Trỏ đến container postgres nội bộ trong docker network
   DATABASE_URL=postgresql://javits:nhap_mat_khau_database_rat_manh_o_day@postgres:5432/javits?schema=public
   PORT=3001
   
   # Sinh khóa ngẫu nhiên bằng lệnh: openssl rand -base64 48
   JWT_SECRET=thay_the_bang_chuoi_jwt_secret_rat_dai_va_kho
   JWT_REFRESH_SECRET=thay_the_bang_chuoi_jwt_refresh_secret_rat_dai_va_kho
   
   # Sinh khóa ngẫu nhiên bằng lệnh: openssl rand -hex 32
   INTERNAL_API_KEY=key_dung_chung_giua_api_va_bot_hmac

   # --- TELEGRAM BOT CONFIG ---
   TELEGRAM_BOT_TOKEN=token_bot_lay_tu_botfather

   # --- AI LLM PROVIDERS CONFIG ---
   LLM_PROVIDER=gemini  # Hoặc anthropic / openai
   GEMINI_API_KEY=api_key_gemini_neu_dung
   ANTHROPIC_API_KEY=api_key_anthropic_neu_dung
   OPENAI_API_KEY=api_key_openai_neu_dung

   # --- OPTIONAL: S3 STORAGE (Chỉ điền nếu muốn lưu ảnh lên S3) ---
   # S3_ACCESS_KEY_ID=
   # S3_SECRET_ACCESS_KEY=
   # S3_BUCKET=
   # S3_REGION=
   # S3_ENDPOINT=
   ```

---

## BƯỚC 4: Tạo Cặp Khóa SSH để kết nối giữa GitHub & VPS

Để GitHub Actions có thể tự động đăng nhập và chạy các lệnh deploy trên VPS mà không cần mật khẩu, chúng ta sử dụng cơ chế bảo mật SSH Key.

1. **Sinh cặp khóa SSH trên VPS (hoặc máy cá nhân của bạn):**
   Chạy lệnh sau trên VPS để tạo khóa chuyên dụng cho việc deploy:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/javits_deploy_key -N ""
   ```

2. **Cấp quyền cho khóa vừa tạo trên VPS:**
   Thêm public key vào danh sách các khóa được phép đăng nhập:
   ```bash
   cat ~/.ssh/javits_deploy_key.pub >> ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   chmod 700 ~/.ssh
   ```

3. **Lấy Private Key để cấu hình trên GitHub:**
   In nội dung của **Private Key** ra màn hình và sao chép TOÀN BỘ nội dung (bao gồm cả dòng bắt đầu bằng `-----BEGIN ...` và kết thúc bằng `-----END ...`):
   ```bash
   cat ~/.ssh/javits_deploy_key
   ```
   *Hãy lưu giữ chuỗi này cẩn thận, không chia sẻ cho bất kỳ ai!*

---

## BƯỚC 5: Cấu hình Secrets trên GitHub Repository

Bây giờ, hãy mở trình duyệt, truy cập vào kho chứa mã nguồn của bạn trên GitHub (`https://github.com/vinhcore/javits`):

1. Vào mục **Settings** -> bên cột trái chọn **Secrets and variables** -> click **Actions**.
2. Click chọn nút **New repository secret** ở góc phải để thêm từng secret sau:

| Tên Secret | Giá trị cần nhập | Ví dụ |
| :--- | :--- | :--- |
| **`VPS_HOST`** | Địa chỉ IP Public của VPS của bạn | `123.45.67.89` |
| **`VPS_USER`** | User đăng nhập VPS (Bạn đang dùng root) | `root` |
| **`VPS_SSH_KEY`** | Dán toàn bộ nội dung **Private Key** đã copy ở Bước 4 | `-----BEGIN OPENSSH PRIVATE KEY-----...` |
| **`VPS_DEPLOY_PATH`** | Thư mục deploy đã tạo ở Bước 2 trên VPS | `/opt/javits` |
| **`WEB_DOMAIN`** | Tên miền chính của ứng dụng Web | `javits.vn` (hoặc IP nếu dùng dev test) |

---

## BƯỚC 6: Push Code & Kích hoạt Auto Deploy 🚀

Giờ đây mọi thứ đã sẵn sàng! Bạn chỉ cần add các file cấu hình mới này vào git và push lên GitHub nhánh `main`:

```bash
# Thực hiện trên máy tính cá nhân của bạn (thư mục Javits07)
git add .
git commit -m "feat(ops): add github actions ci/cd workflow, docker-compose prod, and vps setup documentation"
git push origin main
```

**Cách theo dõi tiến độ:**
1. Vào GitHub repo của bạn -> chọn tab **Actions**.
2. Bạn sẽ thấy luồng build **Javits07 CI/CD Pipeline** bắt đầu chạy.
3. Khi tất cả các bước chuyển sang màu xanh lá cây, ứng dụng của bạn đã được deploy thành công lên VPS sạch!

---

## Lệnh Quản trị Nhanh trên VPS (Dành cho bạn)

Sau khi deploy thành công, bạn có thể SSH vào VPS bất cứ lúc nào để kiểm tra:

- **Xem trạng thái các container đang chạy:**
  ```bash
  cd /opt/javits
  docker compose -f docker-compose.prod.yml ps
  ```

- **Xem log hệ thống thời gian thực (ví dụ xem lỗi backend):**
  ```bash
  docker compose -f docker-compose.prod.yml logs -f api
  ```

- **Khởi động lại toàn bộ hệ thống bằng tay:**
  ```bash
  docker compose -f docker-compose.prod.yml restart
  ```

- **Dừng hệ thống:**
  ```bash
  docker compose -f docker-compose.prod.yml down
  ```
