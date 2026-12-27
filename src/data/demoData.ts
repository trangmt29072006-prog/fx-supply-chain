import type { FxTrendPoint } from "@/components/charts/FxTrendChart";
import type { ExposureBarPoint } from "@/components/charts/ExposureBarChart";
import type { ScenarioChartPoint } from "@/components/charts/ScenarioBarChart";

/**
 * TẬP DỮ LIỆU MINH HỌA (DEMO) CHO TOÀN BỘ GIAO DIỆN FX SUPPLY CHAIN.
 * Lưu ý cho nhóm phát triển:
 * - Toàn bộ số liệu dưới đây là dữ liệu mẫu tĩnh (DEMO), KHÔNG phải dữ liệu trực tiếp.
 * - Khi tích hợp backend/API ở giai đoạn sau, hãy thay thế dần các hằng số này bằng fetch/server calls.
 */

export const DEMO_USD_TREND: FxTrendPoint[] = [
  { date: "14/12", rate: 25360, average: 25390 },
  { date: "15/12", rate: 25375, average: 25392 },
  { date: "16/12", rate: 25390, average: 25395 },
  { date: "17/12", rate: 25380, average: 25398 },
  { date: "18/12", rate: 25405, average: 25402 },
  { date: "19/12", rate: 25420, average: 25406 },
  { date: "20/12", rate: 25410, average: 25410 },
  { date: "21/12", rate: 25435, average: 25415 },
  { date: "22/12", rate: 25445, average: 25420 },
  { date: "23/12", rate: 25430, average: 25425 },
  { date: "24/12", rate: 25455, average: 25430 },
  { date: "25/12", rate: 25465, average: 25435 },
  { date: "26/12", rate: 25470, average: 25440 },
  { date: "27/12", rate: 25480, average: 25445 },
];

export const DEMO_CURRENCY_TRENDS: Record<
  "USD/VND" | "EUR/VND" | "CNY/VND" | "JPY/VND",
  FxTrendPoint[]
> = {
  "USD/VND": DEMO_USD_TREND,
  "EUR/VND": [
    { date: "14/12", rate: 26680, average: 26720 },
    { date: "16/12", rate: 26710, average: 26725 },
    { date: "18/12", rate: 26745, average: 26730 },
    { date: "20/12", rate: 26790, average: 26740 },
    { date: "22/12", rate: 26760, average: 26745 },
    { date: "24/12", rate: 26820, average: 26755 },
    { date: "27/12", rate: 26850, average: 26770 },
  ],
  "CNY/VND": [
    { date: "14/12", rate: 3495, average: 3502 },
    { date: "16/12", rate: 3500, average: 3503 },
    { date: "18/12", rate: 3508, average: 3505 },
    { date: "20/12", rate: 3512, average: 3507 },
    { date: "22/12", rate: 3505, average: 3508 },
    { date: "24/12", rate: 3518, average: 3510 },
    { date: "27/12", rate: 3525, average: 3512 },
  ],
  "JPY/VND": [
    { date: "14/12", rate: 164.2, average: 165.0 },
    { date: "16/12", rate: 164.8, average: 165.1 },
    { date: "18/12", rate: 165.5, average: 165.2 },
    { date: "20/12", rate: 165.1, average: 165.3 },
    { date: "22/12", rate: 165.9, average: 165.4 },
    { date: "24/12", rate: 166.3, average: 165.5 },
    { date: "27/12", rate: 166.8, average: 165.7 },
  ],
};

export const DEMO_MONTHLY_EXPOSURE: ExposureBarPoint[] = [
  { month: "Thg 1", hedged: 190, unhedged: 140 },
  { month: "Thg 2", hedged: 220, unhedged: 165 },
  { month: "Thg 3", hedged: 260, unhedged: 125 },
  { month: "Thg 4", hedged: 210, unhedged: 190 },
  { month: "Thg 5", hedged: 280, unhedged: 205 },
  { month: "Thg 6", hedged: 310, unhedged: 175 },
];

export interface DemoContract {
  id: string;
  code: string;
  supplier: string;
  country: string;
  goods: string;
  currency: "USD" | "EUR" | "CNY" | "JPY";
  amountFormatted: string;
  vndEstimateFormatted: string;
  paymentMethod: "L/C 60 ngày" | "T/T trả sau" | "L/C trả ngay" | "D/A 45 ngày";
  dueDate: string;
  daysLeft: number;
  hedgeStatus: "Đã phòng vệ" | "Phòng vệ một phần" | "Chưa phòng vệ";
  status: "Sắp đến hạn" | "Đang theo dõi" | "Đã chốt tỷ giá";
}

export const DEMO_CONTRACTS: DemoContract[] = [
  {
    id: "ct-1",
    code: "HD-2026-014",
    supplier: "Shenzhen Precision Components Ltd.",
    country: "Trung Quốc",
    goods: "Linh kiện bảng mạch công nghiệp",
    currency: "USD",
    amountFormatted: "$85.000",
    vndEstimateFormatted: "2,17 tỷ ₫",
    paymentMethod: "L/C 60 ngày",
    dueDate: "30/12/2026",
    daysLeft: 3,
    hedgeStatus: "Chưa phòng vệ",
    status: "Sắp đến hạn",
  },
  {
    id: "ct-2",
    code: "HD-2026-019",
    supplier: "Busan Polymer & Resin Corp.",
    country: "Hàn Quốc",
    goods: "Hạt nhựa nguyên sinh HDPE",
    currency: "USD",
    amountFormatted: "$62.500",
    vndEstimateFormatted: "1,59 tỷ ₫",
    paymentMethod: "T/T trả sau",
    dueDate: "02/01/2027",
    daysLeft: 6,
    hedgeStatus: "Phòng vệ một phần",
    status: "Sắp đến hạn",
  },
  {
    id: "ct-3",
    code: "HD-2026-022",
    supplier: "Hamburg Industrial Machinery GmbH",
    country: "Đức",
    goods: "Cụm cảm biến dây chuyền đóng gói",
    currency: "EUR",
    amountFormatted: "€42.000",
    vndEstimateFormatted: "1,13 tỷ ₫",
    paymentMethod: "L/C trả ngay",
    dueDate: "03/01/2027",
    daysLeft: 7,
    hedgeStatus: "Đã phòng vệ",
    status: "Đã chốt tỷ giá",
  },
  {
    id: "ct-4",
    code: "HD-2026-025",
    supplier: "Osaka Steel & Alloys Co.",
    country: "Nhật Bản",
    goods: "Thép cuộn cán nguội tiêu chuẩn JIS",
    currency: "JPY",
    amountFormatted: "¥14.500.000",
    vndEstimateFormatted: "2,42 tỷ ₫",
    paymentMethod: "D/A 45 ngày",
    dueDate: "14/01/2027",
    daysLeft: 18,
    hedgeStatus: "Đã phòng vệ",
    status: "Đã chốt tỷ giá",
  },
  {
    id: "ct-5",
    code: "HD-2026-028",
    supplier: "Guangzhou Packaging Automation",
    country: "Trung Quốc",
    goods: "Vật tư màng bao bì xuất khẩu",
    currency: "CNY",
    amountFormatted: "¥480.000",
    vndEstimateFormatted: "1,69 tỷ ₫",
    paymentMethod: "T/T trả sau",
    dueDate: "22/01/2027",
    daysLeft: 26,
    hedgeStatus: "Chưa phòng vệ",
    status: "Đang theo dõi",
  },
  {
    id: "ct-6",
    code: "HD-2026-031",
    supplier: "Pacific Chemical Logistics Pte.",
    country: "Singapore",
    goods: "Dung môi công nghiệp đạt chuẩn ISO",
    currency: "USD",
    amountFormatted: "$110.000",
    vndEstimateFormatted: "2,80 tỷ ₫",
    paymentMethod: "L/C 60 ngày",
    dueDate: "05/02/2027",
    daysLeft: 40,
    hedgeStatus: "Phòng vệ một phần",
    status: "Đang theo dõi",
  },
];

export interface DemoActivity {
  id: string;
  title: string;
  detail: string;
  actor: string;
  time: string;
  category: "Thanh toán" | "Tỷ giá" | "Hợp đồng" | "Phòng vệ";
}

export const DEMO_RECENT_ACTIVITIES: DemoActivity[] = [
  {
    id: "act-1",
    title: "Cập nhật lịch nhắc hạn thanh toán HD-2026-014",
    detail: "Còn 3 ngày đến hạn thanh toán L/C $85.000 cho nhà cung cấp Shenzhen.",
    actor: "Nguyễn Minh Khôi",
    time: "25 phút trước",
    category: "Thanh toán",
  },
  {
    id: "act-2",
    title: "Ghi nhận tỷ giá tham chiếu mẫu cuối ngày",
    detail: "Cặp USD/VND mẫu niêm yết ở mức 25.480 VND (+0,35% trong 7 ngày).",
    actor: "Hệ thống DEMO",
    time: "2 giờ trước",
    category: "Tỷ giá",
  },
  {
    id: "act-3",
    title: "Hoàn tất hồ sơ chốt kỳ hạn mẫu cho HD-2026-022",
    detail: "Tỷ lệ bảo vệ đạt 100% giá trị hợp đồng €42.000 (dữ liệu minh họa).",
    actor: "Trần Thu Hà",
    time: "Hôm qua, 16:40",
    category: "Phòng vệ",
  },
  {
    id: "act-4",
    title: "Thêm hợp đồng mua hàng mẫu HD-2026-031",
    detail: "Lô dung môi công nghiệp nhập khẩu từ Singapore, kỳ hạn L/C 60 ngày.",
    actor: "Lê Quốc Bảo",
    time: "25/12/2026",
    category: "Hợp đồng",
  },
];

export interface DemoCurrencyQuote {
  pair: "USD/VND" | "EUR/VND" | "CNY/VND" | "JPY/VND";
  name: string;
  buyTransfer: string;
  sellRate: string;
  change7d: string;
  trend: "up" | "down";
}

export const DEMO_CURRENCY_QUOTES: DemoCurrencyQuote[] = [
  {
    pair: "USD/VND",
    name: "Đô la Mỹ",
    buyTransfer: "25.190",
    sellRate: "25.480",
    change7d: "+0,35%",
    trend: "up",
  },
  {
    pair: "EUR/VND",
    name: "Đồng Euro",
    buyTransfer: "26.410",
    sellRate: "26.850",
    change7d: "+0,62%",
    trend: "up",
  },
  {
    pair: "CNY/VND",
    name: "Nhân dân tệ",
    buyTransfer: "3.465",
    sellRate: "3.525",
    change7d: "+0,28%",
    trend: "up",
  },
  {
    pair: "JPY/VND",
    name: "Yên Nhật",
    buyTransfer: "162,4",
    sellRate: "166,8",
    change7d: "-0,18%",
    trend: "down",
  },
];

export interface DemoBankRate {
  id: string;
  bank: string;
  pair: "USD/VND" | "EUR/VND" | "CNY/VND" | "JPY/VND";
  buyTransfer: string;
  sellRate: string;
  spread: string;
  updatedAt: string;
}

export const DEMO_BANK_RATES: DemoBankRate[] = [
  {
    id: "br-1",
    bank: "Vietcombank (Mẫu)",
    pair: "USD/VND",
    buyTransfer: "25.190 ₫",
    sellRate: "25.480 ₫",
    spread: "290 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-2",
    bank: "BIDV (Mẫu)",
    pair: "USD/VND",
    buyTransfer: "25.185 ₫",
    sellRate: "25.485 ₫",
    spread: "300 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-3",
    bank: "Techcombank (Mẫu)",
    pair: "USD/VND",
    buyTransfer: "25.200 ₫",
    sellRate: "25.475 ₫",
    spread: "275 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-4",
    bank: "VietinBank (Mẫu)",
    pair: "USD/VND",
    buyTransfer: "25.180 ₫",
    sellRate: "25.490 ₫",
    spread: "310 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-5",
    bank: "Vietcombank (Mẫu)",
    pair: "EUR/VND",
    buyTransfer: "26.410 ₫",
    sellRate: "26.850 ₫",
    spread: "440 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-6",
    bank: "BIDV (Mẫu)",
    pair: "EUR/VND",
    buyTransfer: "26.395 ₫",
    sellRate: "26.870 ₫",
    spread: "475 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-7",
    bank: "Vietcombank (Mẫu)",
    pair: "CNY/VND",
    buyTransfer: "3.465 ₫",
    sellRate: "3.525 ₫",
    spread: "60 ₫",
    updatedAt: "DEMO 09:00",
  },
  {
    id: "br-8",
    bank: "Techcombank (Mẫu)",
    pair: "JPY/VND",
    buyTransfer: "162,4 ₫",
    sellRate: "166,8 ₫",
    spread: "4,4 ₫",
    updatedAt: "DEMO 09:00",
  },
];

export interface DemoRiskScenario {
  id: string;
  label: string;
  shockLabel: string;
  estimatedImpactVnd: string;
  marginEffect: string;
  riskLevel: "Thấp" | "Trung bình" | "Cao";
  summary: string;
}

export const DEMO_RISK_SCENARIOS: DemoRiskScenario[] = [
  {
    id: "sc-base",
    label: "Kịch bản cơ sở (DEMO)",
    shockLabel: "Biến động 0%",
    estimatedImpactVnd: "11,80 tỷ ₫",
    marginEffect: "Ổn định kế hoạch",
    riskLevel: "Thấp",
    summary:
      "Tổng chi phí thanh toán dự kiến theo tỷ giá tham chiếu mẫu hiện tại cho danh mục hợp đồng mở.",
  },
  {
    id: "sc-moderate",
    label: "Kịch bản biến động vừa (DEMO)",
    shockLabel: "USD/VND +2%",
    estimatedImpactVnd: "12,04 tỷ ₫",
    marginEffect: "+240 triệu ₫ chi phí mẫu",
    riskLevel: "Trung bình",
    summary:
      "Minh họa tác động khi tỷ giá tăng 2% lên nhóm hợp đồng chưa phòng vệ trong quý tới.",
  },
  {
    id: "sc-stress",
    label: "Kịch bản căng thẳng (DEMO)",
    shockLabel: "USD/VND +5%",
    estimatedImpactVnd: "12,39 tỷ ₫",
    marginEffect: "+590 triệu ₫ chi phí mẫu",
    riskLevel: "Cao",
    summary:
      "Minh họa mức độ nhạy cảm của biên lợi nhuận nhập khẩu khi tỷ giá biến động mạnh bất lợi.",
  },
];

export const DEMO_SCENARIO_CHART: ScenarioChartPoint[] = [
  { scenario: "USD -2% (Mẫu)", costBillionVnd: 11.56 },
  { scenario: "Cơ sở (Mẫu)", costBillionVnd: 11.8, highlight: true },
  { scenario: "USD +2% (Mẫu)", costBillionVnd: 12.04 },
  { scenario: "USD +5% (Mẫu)", costBillionVnd: 12.39 },
];

export interface DemoAdvisoryItem {
  id: string;
  title: string;
  priority: "Ưu tiên cao" | "Khuyến nghị" | "Theo dõi";
  category: string;
  summary: string;
  rationale: string;
  nextStep: string;
}

export const DEMO_ADVISORY_ITEMS: DemoAdvisoryItem[] = [
  {
    id: "adv-1",
    title: "Cân nhắc chốt tỷ giá kỳ hạn cho hợp đồng HD-2026-014",
    priority: "Ưu tiên cao",
    category: "Phòng vệ ngắn hạn",
    summary:
      "Khoản thanh toán mẫu $85.000 còn 3 ngày đến hạn hiện chưa được bảo vệ tỷ giá.",
    rationale:
      "Trong kịch bản minh họa, biến động tỷ giá cận ngày thanh toán có thể làm tăng chi phí VND ngoài dự toán lô hàng.",
    nextStep:
      "Đối chiếu hạn mức ngoại tệ với ngân hàng giao dịch chính và chuẩn bị chứng từ thanh toán L/C.",
  },
  {
    id: "adv-2",
    title: "Nâng tỷ lệ phòng vệ danh mục từ 58% lên vùng mục tiêu 70%",
    priority: "Khuyến nghị",
    category: "Chính sách FX",
    summary:
      "Danh mục mẫu Quý I đang tập trung hơn 65% giá trị nghĩa vụ bằng đồng USD.",
    rationale:
      "Phân bổ tỷ lệ phòng vệ từng phần giúp doanh nghiệp XNK ổn định giá vốn hàng bán khi lập báo giá khách hàng nội địa.",
    nextStep:
      "Rà soát các hợp đồng có kỳ hạn thanh toán từ 30–60 ngày trong mục Hợp đồng & Thanh toán.",
  },
  {
    id: "adv-3",
    title: "Theo dõi chênh lệch tỷ giá bán ra giữa các ngân hàng đối tác",
    priority: "Theo dõi",
    category: "Tối ưu chi phí chuyển tiền",
    summary:
      "Mức chênh lệch mua–bán mẫu giữa các ngân hàng dao động từ 275 ₫ đến 310 ₫/USD.",
    rationale:
      "Với khối lượng thanh toán nhập khẩu thường xuyên, tối ưu tỷ giá mua ngoại tệ giúp giảm đáng kể chi phí tài chính.",
    nextStep:
      "Tham khảo bảng so sánh tại phân hệ Tỷ giá ngoại tệ trước khi thực hiện lệnh mua ngoại tệ.",
  },
];

export interface DemoKnowledgeArticle {
  id: string;
  title: string;
  category:
    | "Quản trị tỷ giá"
    | "Công cụ phòng vệ"
    | "Thanh toán quốc tế"
    | "Chi phí nhập khẩu";
  readTime: string;
  level: "Cơ bản" | "Thực hành" | "Quản trị";
  summary: string;
  keyPoints: string[];
}

export const DEMO_KNOWLEDGE_ARTICLES: DemoKnowledgeArticle[] = [
  {
    id: "kn-1",
    title: "Hợp đồng ngoại tệ kỳ hạn (FX Forward) cho doanh nghiệp nhập khẩu",
    category: "Công cụ phòng vệ",
    readTime: "5 phút đọc",
    level: "Cơ bản",
    summary:
      "Giải thích cách cố định tỷ giá mua ngoại tệ cho các khoản thanh toán tương lai bằng USD, EUR hoặc JPY.",
    keyPoints: [
      "Giúp doanh nghiệp biết chính xác chi phí VND tại ngày thanh toán hợp đồng nhập khẩu.",
      "Phù hợp với lô hàng có thời hạn thanh toán rõ ràng như L/C 30–90 ngày hoặc T/T trả chậm.",
      "Cần đối chiếu hồ sơ chứng từ thương mại hợp lệ theo quy định quản lý ngoại hối hiện hành.",
    ],
  },
  {
    id: "kn-2",
    title: "Cách đọc bảng tỷ giá ngân hàng và quản trị chênh lệch mua - bán",
    category: "Quản trị tỷ giá",
    readTime: "4 phút đọc",
    level: "Cơ bản",
    summary:
      "Phân biệt tỷ giá mua tiền mặt, mua chuyển khoản và tỷ giá bán ra khi hạch toán chi phí mua hàng quốc tế.",
    keyPoints: [
      "Doanh nghiệp nhập khẩu mua ngoại tệ thanh toán thường áp dụng tỷ giá bán chuyển khoản.",
      "Theo dõi spread giúp đánh giá chi phí giao dịch thực tế giữa các ngân hàng đối tác.",
      "Nên tách bạch tỷ giá kế toán và tỷ giá thanh toán thực tế khi lập ngân sách.",
    ],
  },
  {
    id: "kn-3",
    title: "Cấu trúc giá vốn hàng nhập khẩu (Landed Cost) từ FOB đến kho",
    category: "Chi phí nhập khẩu",
    readTime: "6 phút đọc",
    level: "Thực hành",
    summary:
      "Tổng hợp các thành phần chi phí chính: giá trị hàng hóa, cước vận tải quốc tế, bảo hiểm, thuế và phí cảng.",
    keyPoints: [
      "Giá tính thuế nhập khẩu phụ thuộc vào điều kiện Incoterms (FOB, CIF, EXW).",
      "Biến động tỷ giá tác động đồng thời đến tiền hàng ngoại tệ và số thuế quy đổi sang VND.",
      "Thiết lập biên dự phòng tỷ giá giúp tránh sụt giảm lợi nhuận khi thời gian vận chuyển kéo dài.",
    ],
  },
  {
    id: "kn-4",
    title: "Quản lý lịch thanh toán L/C và T/T nhằm giảm áp lực dòng tiền",
    category: "Thanh toán quốc tế",
    readTime: "5 phút đọc",
    level: "Quản trị",
    summary:
      "Phương pháp lập lịch đáo hạn tập trung để chủ động nguồn VND và lựa chọn thời điểm mua ngoại tệ hợp lý.",
    keyPoints: [
      "Thiết lập cảnh báo sớm trước 7–14 ngày với các bộ chứng từ L/C sắp đến hạn.",
      "Tránh dồn quá nhiều khoản thanh toán ngoại tệ lớn vào cùng một tuần lễ.",
      "Phối hợp chặt chẽ giữa bộ phận thu mua, xuất nhập khẩu và tài chính kế toán.",
    ],
  },
  {
    id: "kn-5",
    title: "Xây dựng chính sách phòng vệ tỷ giá tối giản cho doanh nghiệp vừa và nhỏ",
    category: "Quản trị tỷ giá",
    readTime: "7 phút đọc",
    level: "Quản trị",
    summary:
      "Khung nguyên tắc xác định ngưỡng chịu đựng rủi ro và tỷ lệ phòng vệ mục tiêu theo từng quý.",
    keyPoints: [
      "Xác định rõ tỷ lệ chi phí nguyên liệu nhập khẩu trong cơ cấu giá thành sản phẩm.",
      "Áp dụng cơ chế phòng vệ theo tầng (layered hedging) thay vì chờ dự đoán đỉnh/đáy tỷ giá.",
      "Đánh giá định kỳ hàng tháng giữa tỷ giá thực hiện và tỷ giá ngân sách đầu năm.",
    ],
  },
  {
    id: "kn-6",
    title: "Những lưu ý khi nhập khẩu hàng hóa định giá bằng EUR, CNY và JPY",
    category: "Thanh toán quốc tế",
    readTime: "4 phút đọc",
    level: "Thực hành",
    summary:
      "Đa dạng hóa đồng tiền thanh toán giúp mở rộng nhà cung cấp nhưng đòi hỏi theo dõi chéo nhiều cặp tỷ giá.",
    keyPoints: [
      "Biến động cặp EUR/VND và JPY/VND thường có biên độ cao hơn so với USD/VND.",
      "Kiểm tra phí chuyển tiền quốc tế và ngân hàng trung gian đối với từng loại ngoại tệ.",
      "Ghi nhận tập trung tất cả nghĩa vụ ngoại tệ trên cùng một bảng quy đổi VND tham chiếu.",
    ],
  },
];
