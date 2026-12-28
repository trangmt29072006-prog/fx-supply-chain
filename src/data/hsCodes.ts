/**
 * Danh mục mã HS tham khảo phổ biến cho doanh nghiệp nhập khẩu Việt Nam (dữ liệu tham khảo MVP).
 * Lưu ý: Thuế suất MFN & VAT dưới đây dùng để hỗ trợ điền nhanh ước tính giá vốn nội bộ,
 * KHÔNG thay thế biểu thuế xuất nhập khẩu chính thức của Tổng cục Hải quan.
 */

export interface HsCodePreset {
  code: string;
  label: string;
  productName: string;
  description: string;
  mfnDutyPercent: number;
  vatPercent: number;
  defaultUnit: string;
}

export const HS_CODE_PRESETS: HsCodePreset[] = [
  {
    code: "3901.20",
    label: "HS 3901.20 - Hạt nhựa HDPE",
    productName: "Hạt nhựa nguyên sinh HDPE",
    description: "Polyme từ etylen, dạng nguyên sinh, tỷ trọng ≥ 0,94 g/cm³",
    mfnDutyPercent: 3,
    vatPercent: 10,
    defaultUnit: "Tấn (Tons)",
  },
  {
    code: "8534.00",
    label: "HS 8534.00 - Bảng mạch in công nghiệp",
    productName: "Linh kiện bảng mạch công nghiệp (PCB)",
    description: "Mạch in nhiều lớp dùng trong lắp ráp thiết bị điện tử công nghiệp",
    mfnDutyPercent: 0,
    vatPercent: 10,
    defaultUnit: "Bộ (Sets)",
  },
  {
    code: "7209.16",
    label: "HS 7209.16 - Thép cuộn cán nguội",
    productName: "Thép cuộn cán nguội tiêu chuẩn JIS",
    description: "Sản phẩm sắt hoặc thép không hợp kim cán phẳng, chiều dày > 1mm đến < 3mm",
    mfnDutyPercent: 5,
    vatPercent: 10,
    defaultUnit: "Tấn (Tons)",
  },
  {
    code: "8422.40",
    label: "HS 8422.40 - Máy đóng gói công nghiệp",
    productName: "Cụm máy đóng gói tự động",
    description: "Máy đóng gói hoặc bọc hàng công nghiệp khác (kèm cảm biến điều khiển)",
    mfnDutyPercent: 0,
    vatPercent: 10,
    defaultUnit: "Bộ (Sets)",
  },
  {
    code: "3920.10",
    label: "HS 3920.10 - Màng bao bì nhựa PE",
    productName: "Vật tư màng bao bì xuất khẩu PE",
    description: "Tấm, phiến, màng, lá và dải khác bằng polyme từ etylen, chưa gia cố",
    mfnDutyPercent: 6,
    vatPercent: 10,
    defaultUnit: "Cuộn (Rolls)",
  },
  {
    code: "2905.11",
    label: "HS 2905.11 - Dung môi công nghiệp",
    productName: "Dung môi công nghiệp đạt chuẩn ISO",
    description: "Rượu mạch hở và các dẫn xuất halogen hóa, sulfo hóa dùng trong công nghiệp",
    mfnDutyPercent: 3,
    vatPercent: 10,
    defaultUnit: "Phuy (Drums)",
  },
];
