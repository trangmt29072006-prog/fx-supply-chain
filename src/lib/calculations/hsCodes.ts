/**
 * Bộ dữ liệu tham khảo các nhóm mã HS Code nhập khẩu phổ biến tại Việt Nam.
 * Mục đích: Hỗ trợ sinh viên và bộ phận thu mua ước tính nhanh thuế suất nhập khẩu
 * theo Biểu thuế MFN và các FTA chính (ACFTA Form E, EVFTA EUR.1, VKFTA/VJEPA).
 * LƯU Ý: Chỉ mang tính tham khảo lập ngân sách nội bộ — luôn đối chiếu Biểu thuế XNK
 * hiện hành và chứng nhận xuất xứ (C/O) khi khai báo hải quan chính thức.
 */

export type TariffRegime = "mfn" | "acfta" | "evfta" | "vkfta";

export interface HsCodeReferenceItem {
  code: string;
  name: string;
  category:
    | "Điện tử & Linh kiện"
    | "Máy móc & Thiết bị"
    | "Nhựa & Hóa chất"
    | "Kim loại & Thép"
    | "Dệt may & Da giày"
    | "Nông sản & Thực phẩm";
  mfnRate: number;
  acftaRate: number;
  evftaRate: number;
  vkftaRate: number;
  vatRate: number;
  note: string;
}

export const TARIFF_REGIME_LABELS: Record<
  TariffRegime,
  { short: string; full: string }
> = {
  mfn: { short: "MFN ưu đãi", full: "Thuế nhập khẩu ưu đãi (MFN)" },
  acfta: { short: "ACFTA (Form E)", full: "Ưu đãi Trung Quốc / ASEAN (Form E)" },
  evfta: { short: "EVFTA (EUR.1)", full: "Ưu đãi Liên minh Châu Âu (EUR.1)" },
  vkfta: { short: "VKFTA / VJEPA", full: "Ưu đãi Hàn Quốc / Nhật Bản (AK / AJ)" },
};

export const HS_CODE_CATALOG: HsCodeReferenceItem[] = [
  {
    code: "8542.31",
    name: "Mạch tích hợp điện tử (IC, bộ xử lý, vi điều khiển SMT)",
    category: "Điện tử & Linh kiện",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Nhóm linh kiện điện tử công nghệ cao, đa số được hưởng thuế NK 0% theo cam kết ITA.",
  },
  {
    code: "8534.00",
    name: "Bảng mạch in (PCB) chưa lắp ráp linh kiện",
    category: "Điện tử & Linh kiện",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Thường nhập khẩu từ Thâm Quyến, Đài Loan, Hàn Quốc phục vụ lắp ráp.",
  },
  {
    code: "8507.60",
    name: "Pin và ắc quy Lithium-ion công nghiệp",
    category: "Điện tử & Linh kiện",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Cần lưu ý chứng từ hàng nguy hiểm (MSDS / UN38.3) khi vận chuyển.",
  },
  {
    code: "8541.43",
    name: "Tế bào quang điện đã lắp thành mô-đun / tấm pin năng lượng mặt trời",
    category: "Điện tử & Linh kiện",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Thuế NK MFN 0%, VAT áp dụng theo quy định hiện hành.",
  },
  {
    code: "8422.40",
    name: "Máy đóng gói hoặc bọc hàng công nghiệp tự động",
    category: "Máy móc & Thiết bị",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 8,
    note: "Máy móc thiết bị dây chuyền sản xuất (Đức, Nhật, Trung Quốc).",
  },
  {
    code: "8479.89",
    name: "Máy móc và thiết bị cơ khí có chức năng riêng biệt (dây chuyền nhà máy)",
    category: "Máy móc & Thiết bị",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 8,
    note: "Kiểm tra phân loại chi tiết 8 số và quy định nhập khẩu máy đã qua sử dụng.",
  },
  {
    code: "8414.80",
    name: "Máy nén khí công nghiệp và bơm chân không",
    category: "Máy móc & Thiết bị",
    mfnRate: 5,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 8,
    note: "Nếu có C/O Form E, EUR.1 hoặc Form AK hợp lệ thường được giảm về 0%.",
  },
  {
    code: "3901.20",
    name: "Hạt nhựa nguyên sinh Polyetylen tỷ trọng cao (HDPE)",
    category: "Nhựa & Hóa chất",
    mfnRate: 3,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Nguyên liệu nhựa đầu vào phổ biến cho bao bì và ép phun.",
  },
  {
    code: "3902.10",
    name: "Hạt nhựa Polypropylen (PP) dạng nguyên sinh",
    category: "Nhựa & Hóa chất",
    mfnRate: 3,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Cần C/O hợp lệ để hưởng thuế suất FTA 0% thay vì MFN 3%.",
  },
  {
    code: "3926.90",
    name: "Sản phẩm và linh kiện bằng nhựa đúc kỹ thuật",
    category: "Nhựa & Hóa chất",
    mfnRate: 12,
    acftaRate: 0,
    evftaRate: 3,
    vkftaRate: 0,
    vatRate: 10,
    note: "Chênh lệch MFN (12%) và Form E (0%) rất lớn — nên yêu cầu nhà cung cấp làm C/O.",
  },
  {
    code: "7208.39",
    name: "Thép cuộn cán nóng (HRC) không hợp kim",
    category: "Kim loại & Thép",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Lưu ý kiểm tra các biện pháp phòng vệ thương mại / chống bán phá giá từng thời điểm.",
  },
  {
    code: "7210.49",
    name: "Thép tấm cán phẳng mạ kẽm công nghiệp",
    category: "Kim loại & Thép",
    mfnRate: 10,
    acftaRate: 5,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 10,
    note: "Thuế suất phụ thuộc độ dày, xuất xứ và quy định phòng vệ thương mại.",
  },
  {
    code: "5208.11",
    name: "Vải dệt thoi từ bông (Cotton ≥ 85%, chưa tẩy trắng)",
    category: "Dệt may & Da giày",
    mfnRate: 12,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 8,
    note: "Nguyên liệu sản xuất xuất khẩu (E31) có thể thuộc diện miễn thuế theo loại hình.",
  },
  {
    code: "5407.61",
    name: "Vải dệt thoi từ sợi filament Polyester tổng hợp",
    category: "Dệt may & Da giày",
    mfnRate: 12,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 8,
    note: "Kiểm tra quy tắc xuất xứ từ vải trở đi khi tái xuất sang EU (EVFTA).",
  },
  {
    code: "0901.11",
    name: "Cà phê nhân chưa rang, chưa khử cafein",
    category: "Nông sản & Thực phẩm",
    mfnRate: 15,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 5,
    vatRate: 5,
    note: "Yêu cầu kiểm dịch thực vật (Phytosanitary Certificate) khi nhập khẩu.",
  },
  {
    code: "1001.99",
    name: "Lúa mì nguyên hạt làm nguyên liệu chế biến thực phẩm",
    category: "Nông sản & Thực phẩm",
    mfnRate: 0,
    acftaRate: 0,
    evftaRate: 0,
    vkftaRate: 0,
    vatRate: 5,
    note: "Nguyên liệu đầu vào sản xuất thức ăn chăn nuôi và bột mì.",
  },
];

export function getRateForRegime(
  item: HsCodeReferenceItem,
  regime: TariffRegime
): number {
  switch (regime) {
    case "acfta":
      return item.acftaRate;
    case "evfta":
      return item.evftaRate;
    case "vkfta":
      return item.vkftaRate;
    default:
      return item.mfnRate;
  }
}
