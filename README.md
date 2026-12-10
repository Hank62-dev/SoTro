<div align="center">

<img src="frontend/public/logo.png" alt="Sổ Trọ" width="112" />

# Sổ Trọ

**Chốt số điện nước và gửi phiếu thu VietQR qua Zalo trong 5 giây.**

Ứng dụng web (PWA) cho chủ nhà trọ: ghi chỉ số ngay trên điện thoại, tự tính tiền,
xuất ảnh phiếu thu kèm mã VietQR để khách quét là chuyển khoản đúng số tiền, đúng nội dung.

[**Dùng thử ngay →**](https://sotronhanh.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react)
![.NET](https://img.shields.io/badge/.NET-8-512BD4?logo=dotnet)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-SQLite-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa)

</div>

---

## Tính năng

| | |
|---|---|
| **Chốt số 3 chạm** | Chạm vào phòng, nhập 2 chỉ số điện và nước, bấm “Chốt số”. Chỉ số cũ được điền sẵn, tiền tự tính. |
| **Phiếu thu VietQR** | Ảnh PNG sắc nét (rộng 420px), kèm mã QR có sẵn số tiền và nội dung chuyển khoản (`P101 T12`). |
| **Gửi thẳng Zalo** | Dùng Web Share API để mở menu chia sẻ của điện thoại; trên máy tính thì tải ảnh về. |
| **Theo dõi công nợ** | Xem theo từng tháng, lọc *Chưa chốt / Chờ thu / Đã thu*, có thanh tiến độ tiền đã thu. |
| **Dùng được khi mất sóng** | Cài như app (PWA). Toàn bộ dữ liệu nằm trong máy, vẫn chốt số được ở tầng hầm. |
| **Sao lưu & Excel** | Xuất file JSON hoặc Excel (tổng hợp tháng, chi tiết phiếu, danh sách phòng). Khôi phục được từ cả hai: file Excel kèm sheet ẩn chứa bản sao lưu đầy đủ; Excel cũ hoặc tự điền theo mẫu thì app dựng lại phòng và phiếu thu. |
| **Nhiều nhà trọ** | Mỗi nhà có tên, tài khoản nhận tiền và đơn giá riêng; chạm tên nhà trên đầu trang để chuyển. |
| **Đồng bộ nhiều máy** | Dùng chung dữ liệu trên điện thoại và máy tính. Dữ liệu được **mã hoá đầu-cuối** trước khi rời máy. |
| **Nhắc nợ** *(Pro)* | Gom các tháng chưa thu theo phòng, gửi phiếu nhắc nợ (ảnh có QR đúng tổng nợ) hoặc tin nhắn kèm số tài khoản. |
| **Gửi phiếu hàng loạt** *(Pro)* | Tạo ảnh phiếu của mọi phòng chờ thu và gửi một lần (VD: vào nhóm Zalo của nhà trọ). |
| **Báo cáo năm** *(Pro)* | Tổng thu, còn nợ, điện nước đã dùng, doanh thu theo tháng và theo phòng. |
| **Phiếu mang thương hiệu** *(Pro)* | Logo nhà trọ ở đầu phiếu, lời nhắn riêng thay dòng quảng cáo ở cuối phiếu. |
| **Bản Pro** | Thanh toán một lần bằng VietQR, tự kích hoạt qua webhook SePay. Mỗi mã dùng được trên tối đa 3 thiết bị. |

### Quyền riêng tư

Tên khách thuê, số phòng, chỉ số và lịch sử hoá đơn **lưu trên thiết bị của chủ trọ** (IndexedDB).
Khi bật đồng bộ (bản Pro), dữ liệu được mã hoá AES-256-GCM ngay trên máy bằng khoá sinh từ mật khẩu đồng bộ
(PBKDF2-SHA256, 600.000 vòng). Máy chủ chỉ giữ khối dữ liệu đã mã hoá, không có khoá để đọc.
Nhờ vậy ứng dụng giảm tối đa rủi ro về bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).

---

## Kiến trúc

```text
┌───────────────────────────────┐        ┌────────────────────────────────────┐
│  Frontend · Next.js PWA       │        │  Backend · ASP.NET Core 8          │
│  IndexedDB (Dexie)            │ HTTPS  │  Api ──▶ Business ──▶ Data         │
│  · cài đặt, phòng, hoá đơn    │───────▶│  · đơn hàng, license, kích hoạt    │
│  · ảnh phiếu thu + VietQR     │        │  · PostgreSQL / SQLite (EF Core)   │
└───────────────────────────────┘        └─────────────────▲──────────────────┘
                                                           │ webhook (API key)
                         Chủ trọ quét VietQR ──▶ Ngân hàng ─┴─ SePay
```

**Luồng mua bản Pro**

1. App gửi `POST /api/orders` kèm `deviceId`, nhận về mã đơn và mã QR thanh toán.
2. Chủ trọ chuyển khoản với nội dung `SOTRO TN123456` (tiền tố đổi được qua `Licensing:TransferContentPrefix`).
3. SePay gọi `POST /api/webhooks/sepay`. Backend kiểm tra API key, số tiền và chống xử lý trùng, rồi cấp license.
4. App hỏi trạng thái đơn qua `GET /api/orders/{code}/status` cho tới khi nhận được mã `PRO-XXXX-XXXX-XXXX`.

**Đồng bộ nhiều máy (Pro)**

1. Máy đầu tiên tạo mật khẩu đồng bộ; các máy sau nhập mã Pro rồi nhập đúng mật khẩu đó.
2. Mỗi lượt: `POST /api/sync/pull` → giải mã → gộp với dữ liệu trên máy → mã hoá → `POST /api/sync/push` kèm phiên bản đã đọc.
3. Máy khác vừa ghi (409) → kéo lại và gộp tiếp. Gộp theo từng bản ghi: bản sửa sau thắng; bản ghi đã xoá được ghi dấu để không "sống lại".
4. Chỉ thiết bị đã kích hoạt với mã Pro mới đọc/ghi được bản đồng bộ của mã đó.

---

## Công nghệ

**Frontend**: Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 ·
shadcn/ui (Radix) · lucide-react · Dexie · react-hook-form + zod · html-to-image · ExcelJS · Serwist (PWA)

**Backend**: .NET 8 Minimal API · EF Core 8 · PostgreSQL (Npgsql) / SQLite · Rate Limiting · Docker

**Hạ tầng**: Vercel (frontend) · Render (backend) · SePay (biến động số dư) · VietQR (ảnh QR, danh sách ngân hàng)

---

## Cấu trúc thư mục

```text
.
├── frontend/                      # Next.js PWA
│   ├── src/app/                   # Trang: / (phòng), /settings, /backup
│   ├── src/components/            # billing · rooms · licensing · settings · ui (shadcn)
│   ├── src/lib/                   # db, repo, billing, vietqr, export-image, export-excel...
│   ├── src/config/env.ts          # Đọc & kiểm tra biến môi trường (zod)
│   └── .env.example
└── backend/
    ├── RentBill.Api/              # Lớp trình bày: endpoint, xác thực webhook, CORS, rate limit
    ├── RentBill.Business/         # Lớp nghiệp vụ: services, quy tắc sinh mã, cấu hình gói
    ├── RentBill.Data/             # Lớp dữ liệu: entities, DbContext, repositories, unit of work
    └── Dockerfile
```

---

## Chạy local

**Yêu cầu:** Node.js 22+, pnpm 11+, .NET SDK 8.

### Backend

```bash
cd backend/RentBill.Api
cp appsettings.example.json appsettings.json   # file này đã được gitignore
```

Điền vào `appsettings.json`: mục `Payee` (tài khoản nhận tiền) và `Sepay.WebhookApiKey`.
Sau đó chạy `dotnet run`, API sẽ lên ở `http://localhost:5036`. Kiểm tra bằng `GET /health`.

### Frontend

```bash
cd frontend
cp .env.example .env.local
pnpm install
pnpm dev            # http://localhost:3000
```

> Toàn bộ tính năng quản lý phòng và phiếu thu chạy được **không cần backend**.
> Backend chỉ cần cho phần nâng cấp Pro và nhập mã kích hoạt.
> PWA và chế độ offline chỉ bật khi chạy bản build: `pnpm build && pnpm start`.

---

## Cấu hình

Ứng dụng không hard-code giá trị cấu hình. Nếu thiếu hoặc sai một biến bắt buộc, ứng dụng **dừng ngay khi khởi động** và báo rõ thiếu biến nào.

### Frontend (`frontend/.env.example`)

| Biến | Ý nghĩa |
|---|---|
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_SHORT_NAME`, `NEXT_PUBLIC_APP_DESCRIPTION` | Tên và mô tả ứng dụng |
| `NEXT_PUBLIC_WATERMARK_TEXT` | Dòng chữ cuối phiếu thu ở bản Free |
| `NEXT_PUBLIC_THEME_COLOR` | Màu thanh trạng thái khi cài app (đặt trong ngoặc kép, ví dụ `"#2563eb"`) |
| `NEXT_PUBLIC_API_BASE_URL` | URL backend |
| `NEXT_PUBLIC_ORDER_POLL_INTERVAL_MS` | Chu kỳ hỏi trạng thái đơn hàng |
| `NEXT_PUBLIC_FREE_ROOM_LIMIT`, `NEXT_PUBLIC_FREE_HOUSE_LIMIT` | Số phòng / số nhà tối đa ở bản Free |
| `NEXT_PUBLIC_SYNC_*` | Đồng bộ: số vòng PBKDF2, độ trễ trước khi đẩy, chu kỳ kéo, độ dài mật khẩu tối thiểu (có mặc định) |
| `NEXT_PUBLIC_VIETQR_*` | API danh sách ngân hàng, URL ảnh QR, template, định dạng ảnh (`svg`) |
| `NEXT_PUBLIC_BANKS_CACHE_HOURS` | Số giờ giữ danh sách ngân hàng trong máy |
| `NEXT_PUBLIC_TRANSFER_NOTE_MAX_LENGTH` | Độ dài tối đa nội dung chuyển khoản |
| `NEXT_PUBLIC_RECEIPT_WIDTH_PX`, `NEXT_PUBLIC_RECEIPT_PIXEL_RATIO` | Kích thước và độ nét ảnh phiếu thu |

### Backend (`appsettings.json` hoặc biến môi trường)

Khi đặt bằng biến môi trường, dùng `__` thay cho dấu `:`, ví dụ `Sepay__WebhookApiKey`.

| Khoá | Ý nghĩa |
|---|---|
| `Database:Provider` | `Sqlite` hoặc `Postgres` |
| `Database:ConnectionString` | Nhận cả dạng `Host=...;` và URI `postgresql://...` |
| `Licensing:*` | Giá gói Pro, số thiết bị cho mỗi mã, định dạng mã đơn và mã license, thời hạn đơn |
| `Payee:*` | Ngân hàng, số tài khoản, tên chủ tài khoản nhận tiền bản quyền |
| `Sepay:WebhookApiKey` | Khoá xác thực webhook (**bí mật**) |
| `Cors:AllowedOrigins` | Các domain frontend được phép gọi API |
| `Sync:MaxPayloadBytes` | Dung lượng tối đa một bản đồng bộ (mặc định 5 MB) |
| `RateLimiting:*` | Giới hạn số request mỗi phút trên mỗi IP cho từng endpoint |

---

## Deploy

### Frontend lên Vercel

1. Import repo, đặt **Root Directory** = `frontend`.
2. Thêm các biến `NEXT_PUBLIC_*` theo `.env.example`, trong đó `NEXT_PUBLIC_API_BASE_URL` là URL của backend.

### Backend lên Render

1. Tạo **Web Service** chọn **Docker**, đặt Root Directory = `backend`, Dockerfile Path = `./Dockerfile`, Health Check Path = `/health`.
2. Thêm biến môi trường:

   ```env
   Database__Provider=Postgres
   Database__ConnectionString=postgresql://...
   Payee__BankBin=...
   Payee__BankName=...
   Payee__AccountNumber=...
   Payee__AccountName=...
   Sepay__WebhookApiKey=...
   Cors__AllowedOrigins__0=https://sotronhanh.vercel.app
   ```

3. Trên **my.sepay.vn**, tạo webhook trỏ tới `https://<service>.onrender.com/api/webhooks/sepay`, kiểu xác thực **API Key**, content type `application/json`.

> Không dùng SQLite trên Render vì ổ đĩa sẽ bị xoá mỗi lần deploy.
> Gói Free của Render tắt service khi không có truy cập và database Free tự xoá sau 30 ngày,
> nên khi chạy thật hãy dùng gói trả phí hoặc Postgres của Neon/Supabase.

---

## Bảo mật

- Webhook SePay được xác thực bằng `Authorization: Apikey <key>`, so sánh khoá bằng hàm chạy hết cùng một khoảng thời gian (constant-time) để chống timing attack.
- Mỗi giao dịch SePay chỉ được xử lý một lần nhờ unique index trên mã giao dịch. Chỉ nhận giao dịch **tiền vào** và **đủ số tiền**.
- Mã license sinh bằng bộ sinh số ngẫu nhiên an toàn (CSPRNG), không dùng các ký tự dễ nhầm (`0 O 1 I L`).
- API trả mã license **chỉ cho đúng thiết bị đã tạo đơn**. Khi nhập sai mã, API không cho biết mã sai hay đã bị thu hồi.
- Có giới hạn số request theo IP cho các endpoint tạo đơn, kích hoạt mã và hỏi trạng thái. CORS chỉ cho phép domain frontend.
- Không commit bí mật: `appsettings.json` và `.env*` đều đã được gitignore (trừ các file mẫu).
