# FX Supply Chain — Nền tảng Quản trị Rủi ro Tỷ giá Xuất Nhập Khẩu

**FX Supply Chain** là nền tảng web SaaS (giao diện tiếng Việt) hỗ trợ doanh nghiệp xuất nhập khẩu Việt Nam theo dõi tỷ giá tham chiếu, quy đổi ngoại tệ, ước tính chi phí nhập khẩu (Landed Cost), mô phỏng kịch bản rủi ro tỷ giá, nhận gợi ý hỗ trợ quyết định theo quy tắc minh bạch và quản lý danh mục hợp đồng thanh toán ngoại tệ.

- **Công nghệ**: Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, Recharts, Vitest.
- **Nguồn tỷ giá tham chiếu**: [Frankfurter API v2](https://api.frankfurter.dev/v2) (tổng hợp tỷ giá tham chiếu từ các ngân hàng trung ương, không yêu cầu API key).

---

## 1. Phân biệt nguồn dữ liệu: Dữ liệu thật vs. Dữ liệu cục bộ vs. Dữ liệu DEMO

Hệ thống luôn gắn nhãn minh bạch nguồn gốc dữ liệu trên giao diện:

| Phân hệ / Tính năng | Nguồn dữ liệu | Ghi chú nghiệp vụ |
| --- | --- | --- |
| **Tỷ giá tham chiếu** (`USD/VND`, `EUR/VND`, `CNY/VND`, `JPY/VND`, `KRW/VND` & các cặp chéo) trên `/dashboard` và `/exchange-rates` | **Dữ liệu thật (Live API)** — Frankfurter API v2 (`/api/fx/*`) | Là **tỷ giá tham chiếu thị trường** tổng hợp từ ngân hàng trung ương, **KHÔNG phải tỷ giá mua/bán giao dịch tại ngân hàng thương mại**. Có hiển thị ngày quan sát thực tế, thời điểm tải gần nhất và bộ nhớ đệm (cache). |
| **Lịch sử tỷ giá (7N / 14N / 30N / 90N)** & **Kiểm chứng `/v2/currencies`** | **Dữ liệu thật (Live API)** — Frankfurter API v2 | Kiểm tra hỗ trợ 6 đồng tiền trọng điểm (`USD`, `VND`, `CNY`, `EUR`, `JPY`, `KRW`) trực tiếp trên `/v2/currencies`. Không tự bịa số liệu cho cặp chưa hỗ trợ. |
| **Công cụ quy đổi ngoại tệ**, **Tính chi phí nhập khẩu**, **Mô phỏng rủi ro FX**, **Trợ lý hỗ trợ quyết định FX** | **Tính toán trực tiếp (Pure Engine)** từ tỷ giá tham chiếu thật & dữ liệu người dùng nhập | Công thức và diễn giải hiển thị công khai trên giao diện, được kiểm thử tự động bởi Vitest (`npm test`). |
| **Quản lý hợp đồng & lịch thanh toán** (`/contracts`, `/contracts/[id]`, KPI hợp đồng trên `/dashboard`) | **Lưu cục bộ (LocalStorage)** với dữ liệu khởi tạo mẫu — sẵn sàng chuyển sang **Supabase** | Hỗ trợ đầy đủ Tạo / Xem chi tiết / Sửa / Xóa, cảnh báo hạn thanh toán và xuất báo cáo CSV (UTF-8 BOM cho Excel). |
| **Bảng so sánh tỷ giá mua/bán ngân hàng thương mại** (Vietcombank, BIDV, Techcombank, VietinBank) | **Dữ liệu minh họa (DEMO)** | Tách biệt hoàn toàn khỏi tỷ giá tham chiếu Frankfurter API v2; cần tích hợp API ngân hàng thương mại ở giai đoạn tiếp theo. |
| **Biểu đồ cơ cấu phòng vệ 6 tháng**, **Nhật ký hoạt động gần đây**, **Thông báo mẫu**, **Thư viện tri thức** (`/knowledge`) | **Dữ liệu minh họa (DEMO)** | Nội dung mẫu phục vụ trực quan hóa giao diện và đào tạo người dùng. |
| **Chế độ Trình diễn (Demo Presentation Mode)** | **Dữ liệu trình diễn (DEMO)** | Nạp tạm 8 hợp đồng mẫu (`DEMO-NK-*`, `DEMO-XK-*`) và 3 kịch bản trình diễn; sao lưu và khôi phục lại dữ liệu cục bộ của người dùng khi tắt. |

---

## 2. Yêu cầu hệ thống & Cách cài đặt, khởi chạy

### Yêu cầu
- **Node.js** phiên bản `20.x` trở lên (đã kiểm thử trên Node.js LTS `26.15.1`).
- **npm** đi kèm Node.js.

### Cài đặt và chạy môi trường phát triển

```bash
# 1. Di chuyển vào thư mục dự án
cd fx-supply-chain

# 2. Cài đặt các gói phụ thuộc
npm install

# 3. Khởi chạy server phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000` (tự động chuyển hướng tới `/dashboard`).

> **Lưu ý cho Windows PowerShell**: Nếu máy bật chính sách chặn script PowerShell (`ExecutionPolicy`), hãy dùng `npm.cmd` thay cho `npm`:
> ```powershell
> npm.cmd install
> npm.cmd run dev
> ```

### Các lệnh kiểm tra & chạy bản production cục bộ

```bash
# Chạy toàn bộ kiểm thử tự động (Vitest — 31 test cases)
npm test

# Kiểm tra kiểu TypeScript
npm run typecheck

# Đóng gói bản production
npm run build

# Chạy bản production vừa đóng gói
npm run start
```

---

## 3. Chế độ Trình diễn (Demo Presentation Mode)

Trên thanh điều hướng trên cùng (Topbar), nhấn nút **Trình diễn DEMO** để:
1. **Bật Chế độ Trình diễn**: tự động sao lưu hợp đồng hiện có của bạn và nạp 8 hợp đồng XNK mẫu đa ngoại tệ (`USD`, `EUR`, `CNY`, `JPY`, `KRW`) gồm đủ trạng thái (quá hạn, sắp đến hạn, đã phòng vệ, xuất khẩu, đã tất toán).
2. **Mở nhanh 3 kịch bản mẫu**: chuyển thẳng sang `/import-cost`, `/risk-simulator` hoặc `/advisor` với thông số đã điền sẵn và nhãn **Kịch bản DEMO** nổi bật.
3. **Tắt trình diễn**: khôi phục nguyên trạng dữ liệu cục bộ trước đó của bạn.

---

## 4. Hướng dẫn cấu hình tích hợp

Sao chép file mẫu [`.env.example`](.env.example) thành `.env.local` khi cần tùy chỉnh biến môi trường cục bộ:

```bash
cp .env.example .env.local
```

### 4.1. Frankfurter API v2 (Hoạt động mặc định, không cần API key)
- Hệ thống gọi trực tiếp `https://api.frankfurter.dev/v2` qua các Next.js Route Handlers nội bộ (`/api/fx/currencies`, `/api/fx/latest`, `/api/fx/history`) có bộ nhớ đệm TTL (`12 giờ` danh mục tiền tệ, `15 phút` tỷ giá mới nhất, `30 phút` lịch sử).
- Có thể ghi đè địa chỉ API ở phía máy chủ bằng biến `FRANKFURTER_API_BASE_URL` (không cần tiền tố `NEXT_PUBLIC_`).
- Xem chi tiết kiểm chứng tiền tệ tại [`docs/fx-api-integration.md`](docs/fx-api-integration.md).

### 4.2. Kích hoạt xác thực & cơ sở dữ liệu Supabase (tùy chọn)
Tầng dữ liệu Hợp đồng, Hồ sơ người dùng và Lịch sử mô phỏng đã được tích hợp sẵn `@supabase/supabase-js` kèm chính sách bảo mật **Row Level Security (RLS)**:
1. Tạo dự án trên [Supabase](https://supabase.com/).
2. Mở **SQL Editor** và chạy toàn bộ file [`supabase/migrations/001_fx_supply_chain_schema.sql`](supabase/migrations/001_fx_supply_chain_schema.sql) (tạo 3 bảng `profiles`, `contracts`, `simulation_history`, trigger tự tạo profile và bật RLS đầy đủ).
3. Bật đăng nhập **Email** trong **Authentication -> Providers**.
4. Khai báo 2 biến môi trường công khai trong `.env.local` (hoặc trên Vercel):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-public-key>
   ```
5. Xem hướng dẫn từng bước và kịch bản kiểm thử RLS tại [`docs/supabase-setup-guide.md`](docs/supabase-setup-guide.md).
6. **Quy tắc bảo mật**: tuyệt đối **không** commit `.env.local` và **không** đưa khóa `service_role` vào mã nguồn frontend hay biến `NEXT_PUBLIC_*`.

---

## 5. Hướng dẫn triển khai lên Vercel

Dự án đã được chuẩn bị sẵn sàng cho **Vercel** (`vercel.json`, `.gitignore`, `.env.example`, kiểm tra `npm run build` không lỗi). *(Lưu ý: cần thực hiện các bước dưới đây trên tài khoản Vercel của bạn để hoàn tất triển khai thực tế.)*

1. Đẩy mã nguồn lên kho Git (GitHub / GitLab / Bitbucket) — kiểm tra kỹ không commit `.env.local` hay `.npmrc` cá nhân (đã được liệt kê trong `.gitignore`).
2. Đăng nhập [Vercel Dashboard](https://vercel.com/new) và chọn **Import Git Repository**.
3. Giữ nguyên cấu hình mặc định của Next.js:
   - **Framework Preset**: `Next.js`
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
4. Trong mục **Environment Variables**, khai báo (tùy chọn):
   - `FRANKFURTER_API_BASE_URL` (mặc định không cần khai báo sẽ dùng `https://api.frankfurter.dev/v2`)
   - Chỉ khai báo `NEXT_PUBLIC_CONTRACTS_BACKEND=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` khi bạn đã hoàn tất cấu hình bảng Supabase & RLS.
5. Nhấn **Deploy** và sau khi deploy hoàn tất, kiểm tra các đường dẫn sau trên domain production:
   - `/dashboard` — xác nhận KPI tỷ giá USD/VND và biểu đồ 30 ngày tải từ `/api/fx/*`.
   - `/exchange-rates` — xác nhận 5 cặp VND, công cụ quy đổi ngoại tệ và kiểm chứng `/v2/currencies`.
   - `/import-cost`, `/risk-simulator`, `/advisor`, `/contracts`, `/knowledge`.

---

## 6. Hạn chế hiện tại (Known Limitations)

1. **Tỷ giá ngân hàng thương mại chưa kết nối trực tuyến**: Frankfurter API v2 cung cấp tỷ giá tham chiếu tổng hợp ngân hàng trung ương; bảng so sánh mua/bán của ngân hàng thương mại Việt Nam hiện là dữ liệu **DEMO**.
2. **Chưa tích hợp biểu thuế hải quan HS Code chính thức**: Công cụ **Tính chi phí nhập khẩu** ở phiên bản MVP yêu cầu người dùng tự nhập thuế nhập khẩu, cước vận chuyển và bảo hiểm; kết quả chỉ phục vụ ước tính giá vốn nội bộ, không thay thế tờ khai hải quan.
3. **Trợ lý FX là công cụ hỗ trợ quyết định theo quy tắc (rule-based)**: Không dự báo tỷ giá tương lai, không cam kết kết quả và không phải lời khuyên đầu tư hay giao dịch ngoại hối cá nhân hóa.
4. **Chưa có đăng nhập / phân quyền người dùng**: Chế độ mặc định lưu hợp đồng trong `localStorage` của trình duyệt hiện tại; khi triển khai nhiều người dùng cần bật Supabase Authentication + RLS.
5. **Bộ nhớ đệm máy chủ dạng in-memory**: Trên môi trường serverless (như Vercel Functions), cache in-memory (`TtlCache`) tồn tại theo vòng đời từng instance và kết hợp với HTTP `Cache-Control` (`s-maxage`, `stale-while-revalidate`) cùng cache phía trình duyệt.

---

## 7. Cấu trúc thư mục chính

```text
src/
├── app/
│   ├── api/fx/                # Route Handlers: /currencies, /latest, /history
│   ├── dashboard/             # Trang Tổng quan
│   ├── exchange-rates/        # Tỷ giá tham chiếu, lịch sử, Quy đổi ngoại tệ (Module 1)
│   ├── import-cost/           # Tính chi phí nhập khẩu (Module 2)
│   ├── risk-simulator/        # Mô phỏng rủi ro FX (Module 3)
│   ├── advisor/               # Trợ lý hỗ trợ quyết định FX
│   ├── contracts/             # Quản lý hợp đồng & trang chi tiết /[id]
│   └── knowledge/             # Thư viện tri thức (DEMO)
├── components/
│   ├── ui/                    # Button, LinkButton, Card, Badge, Form, Table, Modal, States
│   ├── charts/                # ChartCard, FxTrendChart, ExposureBarChart, ScenarioBarChart
│   ├── navigation/            # AppShell, Sidebar, Topbar, PageHeader, Breadcrumbs
│   ├── fx/                    # FxSourceMetaBar, CurrencyConverterCard
│   ├── advisor/               # FxAdvisorView
│   ├── contracts/             # ContractFormModal
│   └── dashboard/             # DashboardView
├── hooks/                     # useFxRates, useContracts
└── lib/
    ├── fx/                    # Frankfurter v2 service, TTL cache, client fetcher
    ├── calculations/          # Pure calculation engine + validators + formatters
    ├── advisor/               # Transparent rule-based FX Advisor engine
    ├── contracts/             # Types, validation, CSV export, local & Supabase repositories
    └── demo/                  # Demo Presentation Mode presets & backup/restore
supabase/migrations/           # 001_create_contracts.sql
tests/                         # 31 Vitest unit tests (calculations, advisor, contracts)
```
