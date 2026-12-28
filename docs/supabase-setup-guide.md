# Hướng dẫn tích hợp Supabase cho FX Supply Chain

Tài liệu hướng dẫn từng bước thiết lập **Supabase Authentication (Email & Mật khẩu)**, 3 bảng dữ liệu (`profiles`, `contracts`, `simulation_history`) và chính sách bảo mật **Row Level Security (RLS)**.

> **Lưu ý**: Ứng dụng vẫn hoạt động đầy đủ ở **Chế độ Trình diễn DEMO** mà **không cần tài khoản Supabase**. Bạn chỉ cần làm theo hướng dẫn này khi muốn kích hoạt đăng nhập người dùng và lưu trữ đám mây thực tế.

---

## Bước 1: Tạo dự án Supabase

1. Truy cập [https://supabase.com](https://supabase.com) và đăng nhập.
2. Nhấn **New Project**, chọn Organization, đặt tên dự án (VD: `fx-supply-chain`), đặt mật khẩu cơ sở dữ liệu mạnh và chọn khu vực gần Việt Nam (VD: **Southeast Asia — Singapore**).
3. Chờ khoảng 1–2 phút để Supabase khởi tạo cơ sở dữ liệu PostgreSQL.

---

## Bước 2: Chạy SQL Migration tạo bảng và bật Row Level Security (RLS)

1. Trong Supabase Dashboard, vào mục **SQL Editor** ở thanh bên trái.
2. Nhấn **New query**.
3. Mở file [`supabase/migrations/001_fx_supply_chain_schema.sql`](../supabase/migrations/001_fx_supply_chain_schema.sql) trong mã nguồn, sao chép toàn bộ nội dung và dán vào SQL Editor.
4. Nhấn **Run** (hoặc `Ctrl + Enter`).
5. Kiểm tra kết quả trong mục **Table Editor** — phải thấy đủ 3 bảng:
   - `public.profiles` — Hồ sơ doanh nghiệp & người dùng (tự tạo qua trigger `on_auth_user_created`).
   - `public.contracts` — Danh mục hợp đồng gắn khóa ngoại `user_id -> auth.users(id)`.
   - `public.simulation_history` — Lịch sử mô phỏng rủi ro FX gắn `user_id -> auth.users(id)`.
6. Kiểm tra mục **Authentication -> Policies** — cả 3 bảng đều phải hiển thị **RLS enabled** với đủ 4 quyền `SELECT`, `INSERT`, `UPDATE`, `DELETE` ràng buộc `auth.uid() = id` (với `profiles`) hoặc `auth.uid() = user_id` (với `contracts` và `simulation_history`).

---

## Bước 3: Bật xác thực Email & Mật khẩu

1. Trong Supabase Dashboard, vào **Authentication -> Providers -> Email**.
2. Đảm bảo **Enable Email provider** đang bật.
3. Trong giai đoạn thử nghiệm nội bộ, nếu muốn đăng ký xong vào dùng ngay không cần bấm link xác nhận email, bạn có thể tạm tắt **Confirm email** (khi đưa lên môi trường sản xuất nên bật lại **Confirm email**).

---

## Bước 4: Lấy khóa kết nối và tạo file `.env.local`

1. Vào **Project Settings -> API** (hoặc **Connect -> App Frameworks**).
2. Sao chép 2 giá trị công khai sau:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **anon / public key** (khóa công khai áp dụng RLS)
3. Tạo file `.env.local` ở thư mục gốc dự án (từ file mẫu `.env.example`):

```env
FRANKFURTER_API_BASE_URL=https://api.frankfurter.dev/v2
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key-cua-ban>
```

### Quy tắc bảo mật bắt buộc
- **KHÔNG BAO GIỜ** sao chép khóa `service_role` vào `.env.local` phía frontend, không gắn tiền tố `NEXT_PUBLIC_`, và không đưa khóa bí mật vào mã nguồn trong `src/`.
- File `.env.local` đã được đưa vào `.gitignore` — tuyệt đối không commit file `.env.local` lên Git.

---

## Bước 5: Khởi động lại ứng dụng và kiểm thử tích hợp thực tế

1. Khởi động lại server Next.js sau khi tạo `.env.local`:
   ```bash
   npm run dev
   ```
2. Nhấn vào khung **Tài khoản** ở góc trên bên phải thanh điều hướng để mở hộp thoại **Đăng nhập / Đăng ký tài khoản Supabase**.
3. Thực hiện kịch bản kiểm thử đầy đủ:
   - **Đăng ký tài khoản A** (`userA@example.com`), cập nhật tên công ty trong Hồ sơ (`public.profiles`).
   - Vào `/contracts`, tạo 1 hợp đồng mới, kiểm tra nhãn **Supabase Cloud · Đã đăng nhập (RLS)** và xác nhận bản ghi xuất hiện trong Supabase **Table Editor -> `contracts`**.
   - Vào `/risk-simulator`, nhấn **Lưu kịch bản hiện tại**, xác nhận bản ghi xuất hiện trong `simulation_history`, tải lại trang để kiểm chứng dữ liệu bền vững.
   - **Kiểm thử cách ly RLS**: Đăng xuất tài khoản A, đăng ký **tài khoản B** (`userB@example.com`). Xác nhận tài khoản B **không nhìn thấy** hợp đồng hoặc lịch sử mô phỏng của tài khoản A.
   - **Kiểm thử Chế độ Trình diễn DEMO**: Nhấn **Trình diễn DEMO** trên Topbar — ứng dụng chuyển sang 8 hợp đồng mẫu (`DEMO-NK-*`, `DEMO-XK-*`) mà không ghi đè dữ liệu Supabase của tài khoản đang đăng nhập.

---

## Bước 6: Cấu hình khi triển khai lên Vercel

Khi triển khai lên Vercel, thêm 2 biến môi trường sau trong **Vercel Project Settings -> Environment Variables**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Sau đó kích hoạt **Redeploy** để bản build production nhận biến môi trường mới.
