# 🚀 Cẩm nang Triển khai VPS Nhanh (Cheat Sheet)

Tài liệu này tổng hợp các bước chuẩn bị, cấu hình và khắc phục sự cố nhanh nhất khi triển khai dự án Javits07 lên VPS (đặc biệt là Oracle Cloud).

---

## 1. Mở Port Tường Lửa (Bắt buộc trên Oracle Cloud)
Mặc định OCI sẽ chặn cổng web. Phải mở ở cả 2 nơi:

**A. Trên hệ điều hành VPS (Terminal):**
```bash
sudo firewall-cmd --permanent --zone=public --add-service=http
sudo firewall-cmd --permanent --zone=public --add-service=https
sudo firewall-cmd --reload
```

**B. Trên giao diện Web Oracle Cloud:**
- Vào VCN -> Subnet -> **Default Security List**.
- Thêm **Ingress Rules** cho Port 80 và 443:
  - Source Type: `CIDR`
  - **Source CIDR**: `0.0.0.0/0`
  - **Source Port Range**: *(để trống - KHÔNG NHẬP GÌ)*
  - **Destination Port Range**: `80` (làm tương tự thêm 1 rule cho `443`)

---

## 2. Cấu hình Domain (trong `/opt/javits/.env`)
Sử dụng kiến trúc **Single Domain Routing**, tất cả chạy trên 1 tên miền duy nhất (`/` cho Web, `/api/*` cho API, `/telegram/webhook` cho Bot).

**Nếu dùng ngrok (Test tạm, chưa có tên miền):**
Bắt buộc phải có chữ `http://` để Caddy không cố đăng ký SSL.
```env
WEB_DOMAIN=http://dazzler-isotope-overview.ngrok-free.dev
```

**Nếu dùng tên miền thật (Production):**
Không ghi `http://`, Caddy sẽ tự động cấp chứng chỉ HTTPS (ổ khóa xanh).
```env
WEB_DOMAIN=javits.vn
```

---

## 3. Quy trình Deploy Chuẩn (CI/CD với GHCR)

Hệ thống của bạn dùng GitHub Actions để tự động Build Docker Image và đẩy lên GHCR. Dưới đây là luồng chuẩn để cập nhật:

Di chuyển vào thư mục dự án trên VPS: `cd /opt/javits`

**Bước 1: Cập nhật file hạ tầng (Caddyfile, docker-compose):**
*(GitHub Actions chỉ build Image, không copy file cấu hình sang VPS nên bạn cần kéo file cấu hình mới về)*
```bash
git pull
```

**Bước 2: Kéo (Pull) Image mới nhất từ GHCR về VPS:**
```bash
sudo docker compose -f docker-compose.prod.yml pull
```

**Bước 3: Khởi động / Cập nhật Container (Zero-downtime cho Database):**
Lệnh này sẽ khởi động lại các app (`web`, `api`, `bot`, `caddy`) với image mới nhất mà không làm tắt Postgres.
```bash
sudo docker compose -f docker-compose.prod.yml up -d --force-recreate --no-deps caddy web api bot
```

**Bước 4: Cập nhật Database (Prisma Migrate):**
Chạy lệnh sau để apply các thay đổi mới nhất vào database thực tế (rất quan trọng khi có lỗi thiếu column/table):
```bash
sudo docker exec -it javits-api npx -y prisma@5.22.0 migrate deploy --schema apps/api/prisma/schema.prisma
```

---

## 4. Bắt Bệnh (Troubleshooting)

**A. Lỗi trang trắng / Chuyển hướng sai / Lỗi SSL:**
Kiểm tra ngay log của Caddy xem nó có gặp vấn đề cấp chứng chỉ hay định tuyến không:
```bash
sudo docker logs javits-caddy --tail 50
```

**B. Lỗi API (Ví dụ: Prisma không nhận Database):**
```bash
sudo docker logs javits-api --tail 50
```

**C. Lỗi Telegram Bot không nhận tin nhắn:**
Đảm bảo bạn đã reload lại Caddy nếu đổi link ngrok, kiểm tra webhook đã bắn đúng về cổng 8443 chưa:
```bash
sudo docker logs javits-bot --tail 50
```
