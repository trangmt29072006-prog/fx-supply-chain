# Tích hợp tỷ giá tham chiếu — Frankfurter API v2

Tài liệu kỹ thuật dành cho đội ngũ phát triển nền tảng **FX Supply Chain**.

## 1. Kiến trúc tách lớp (Service Layer)

Toàn bộ logic gọi API và bộ nhớ đệm (cache) được tách riêng khỏi giao diện React:

- `src/lib/fx/types.ts` — Kiểu dữ liệu chuẩn hóa cho tiền tệ, tỷ giá tham chiếu mới nhất, chuỗi lịch sử và metadata nguồn.
- `src/lib/fx/cache.ts` — Bộ nhớ đệm TTL dùng chung trên máy chủ (`TtlCache`).
- `src/lib/fx/frankfurterService.ts` — Lớp dịch vụ máy chủ gọi `https://api.frankfurter.dev/v2`, luôn kiểm tra `/v2/currencies` trước khi truy vấn bất kỳ cặp tiền tệ nào.
- `src/app/api/fx/currencies/route.ts` — `GET /api/fx/currencies`
- `src/app/api/fx/latest/route.ts` — `GET /api/fx/latest?pairs=USD/VND,EUR/VND,...`
- `src/app/api/fx/history/route.ts` — `GET /api/fx/history?base=USD&quote=VND&days=30`
- `src/lib/fx/client.ts` & `src/hooks/useFxRates.ts` — Lớp client nội bộ (có cache 5 phút phía trình duyệt) và React hooks cho UI.

Không có khóa bí mật (API key) nào được đặt ở frontend. Nếu cần đổi địa chỉ API ở môi trường triển khai, cấu hình biến môi trường máy chủ `FRANKFURTER_API_BASE_URL` (mặc định `https://api.frankfurter.dev/v2`).

## 2. Kết quả kiểm chứng hỗ trợ tiền tệ (Frankfurter API v2)

Kiểm chứng trực tiếp qua `GET https://api.frankfurter.dev/v2/currencies` (tổng cộng 200 mã tiền tệ/tài sản):

| Mã ISO | Tên tiếng Việt | Trạng thái trên `/v2/currencies` | Phạm vi lịch sử quan sát |
| --- | --- | --- | --- |
| `USD` | Đô la Mỹ | Hỗ trợ | `1948-06-21` → hiện tại |
| `VND` | Đồng Việt Nam | Hỗ trợ (tổng hợp 36 nguồn NHTW) | `1984-01-04` → hiện tại |
| `CNY` | Nhân dân tệ | Hỗ trợ | `1981-01-02` → hiện tại |
| `EUR` | Đồng Euro | Hỗ trợ | `1999-01-01` → hiện tại |
| `JPY` | Yên Nhật | Hỗ trợ | `1969-12-01` → hiện tại |
| `KRW` | Won Hàn Quốc | Hỗ trợ | `1981-01-02` → hiện tại |

### Các cặp tỷ giá đã kiểm thử thành công (Mới nhất & Lịch sử)

- **Cặp VND trọng điểm**: `USD/VND`, `EUR/VND`, `CNY/VND`, `JPY/VND`, `KRW/VND`
- **Cặp chéo quốc tế**: `EUR/USD`, `USD/CNY`, `USD/JPY`, `USD/KRW`

### Các trường hợp KHÔNG được hỗ trợ (và cách hệ thống xử lý)

1. **Mã không tồn tại trên `/v2/currencies` hoặc mã không chuẩn ISO**: ví dụ `NTD` (cách gọi phổ biến nhưng không chuẩn ISO của Đài tệ — mã ISO chuẩn là `TWD`), hoặc mã tiền tệ đã ngừng lưu hành (`ZWL`, `SLL`, `BYR`). API trả `HTTP 422` và lớp dịch vụ chặn ngay ở bước kiểm tra `/v2/currencies`, trả `status: "unsupported"` và `rate: null`.
2. **Nhà cung cấp đơn lẻ không niêm yết VND**: ví dụ khi giới hạn chỉ lấy dữ liệu từ Ngân hàng Trung ương Châu Âu (`providers=ECB`), cặp `USD/VND` trả `HTTP 404` vì ECB không công bố tỷ giá VND.
3. **Cặp trùng mã (`VND/VND`)**: bị từ chối rõ ràng ở bước kiểm tra đầu vào.

Trong mọi trường hợp chưa hỗ trợ, **hệ thống không bao giờ tự tạo/bịa tỷ giá**. Giao diện `/exchange-rates` cung cấp 2 lựa chọn dự phòng có nhãn minh bạch:
- **Nhập tỷ giá tham chiếu thủ công** (`Tỷ giá nhập thủ công`)
- **Dữ liệu minh họa dự phòng** (`Dữ liệu DEMO (Dự phòng)`)

## 3. Phân biệt Tỷ giá tham chiếu và Tỷ giá ngân hàng thương mại

- **Tỷ giá tham chiếu (Reference Rate — Frankfurter API v2)**: tỷ giá trung bình/tham chiếu tổng hợp từ các ngân hàng trung ương, dùng để theo dõi xu hướng thị trường và đánh giá biến động. **Tuyệt đối không gọi là tỷ giá bán của ngân hàng thương mại.**
- **Tỷ giá mua/bán ngân hàng thương mại (Bid/Ask)**: tỷ giá thực tế khi doanh nghiệp mua ngoại tệ thanh toán L/C, T/T tại Vietcombank, BIDV, Techcombank, VietinBank... Hiện bảng này được tách riêng và dán nhãn rõ **Dữ liệu DEMO**.

## 4. Chính sách bộ nhớ đệm (Caching)

| Dữ liệu | Cache máy chủ (`TtlCache`) | HTTP `Cache-Control` | Cache trình duyệt |
| --- | --- | --- | --- |
| `/api/fx/currencies` | 12 giờ | `s-maxage=3600` | 5 phút |
| `/api/fx/latest` | 15 phút | `s-maxage=300` | 5 phút |
| `/api/fx/history` | 30 phút | `s-maxage=600` | 5 phút |

Người dùng có thể nhấn nút **Làm mới** trên giao diện (`?refresh=1`) để bỏ qua cache khi cần cập nhật lại.
