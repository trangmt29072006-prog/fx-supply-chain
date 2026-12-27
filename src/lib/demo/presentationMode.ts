import type { Contract } from "@/lib/contracts/types";

/**
 * CHẾ ĐỘ TRÌNH DIỄN (DEMO PRESENTATION MODE)
 * - Cung cấp bộ hợp đồng XNK thực tế và 3 kịch bản trình diễn chuẩn hóa.
 * - Sao lưu dữ liệu cục bộ của người dùng trước khi bật và khôi phục nguyên vẹn khi tắt.
 * - Luôn gắn nhãn rõ ràng là DỮ LIỆU TRÌNH DIỄN (DEMO).
 */

export const PRESENTATION_MODE_KEY = "fx_supply_chain_presentation_mode_v1";
export const CONTRACTS_STORAGE_KEY = "fx_supply_chain_contracts_v1";
export const CONTRACTS_BACKUP_KEY = "fx_supply_chain_contracts_backup_v1";
export const PRESENTATION_EVENT = "fx-supply-chain-presentation-changed";

export interface DemoScenarioPreset {
  id: "import-electronics" | "export-coffee" | "import-machinery";
  title: string;
  badgeLabel: string;
  description: string;
  tradeType: "import" | "export";
  currency: "USD" | "EUR";
  contractValue: number;
  paymentDate: string;
  referenceRateFallback: number;
  customShockPercent: number;
  // Thông số cho Module Tính chi phí nhập khẩu (nếu áp dụng)
  productName: string;
  shippingCostVnd: number;
  insuranceCostVnd: number;
  importTaxVnd: number;
  otherCostsVnd: number;
  quantity: number;
  budgetVnd: number;
}

export const PRESENTATION_SCENARIOS: DemoScenarioPreset[] = [
  {
    id: "import-electronics",
    title: "Nhập khẩu linh kiện điện tử (USD)",
    badgeLabel: "Nhập khẩu · 85.000 USD",
    description:
      "Lô linh kiện từ Thâm Quyến sắp đến hạn L/C — kiểm tra chi phí nhập khẩu, kịch bản USD +3,5% và khuyến nghị phòng vệ.",
    tradeType: "import",
    currency: "USD",
    contractValue: 85000,
    paymentDate: "2026-12-30",
    referenceRateFallback: 26016,
    customShockPercent: 3.5,
    productName: "Lô linh kiện bảng mạch SMT (Kịch bản DEMO)",
    shippingCostVnd: 95000000,
    insuranceCostVnd: 18500000,
    importTaxVnd: 112000000,
    otherCostsVnd: 44000000,
    quantity: 500,
    budgetVnd: 2450000000,
  },
  {
    id: "export-coffee",
    title: "Xuất khẩu cà phê Robusta (USD)",
    badgeLabel: "Xuất khẩu · 120.000 USD",
    description:
      "Khoản phải thu xuất khẩu sang Bắc Âu — minh họa rủi ro tỷ giá USD/VND giảm -3,5% làm giảm giá trị quy đổi VND.",
    tradeType: "export",
    currency: "USD",
    contractValue: 120000,
    paymentDate: "2027-01-22",
    referenceRateFallback: 26016,
    customShockPercent: -3.5,
    productName: "Lô cà phê nhân Robusta xuất khẩu (Kịch bản DEMO)",
    shippingCostVnd: 68000000,
    insuranceCostVnd: 14000000,
    importTaxVnd: 0,
    otherCostsVnd: 32000000,
    quantity: 40,
    budgetVnd: 3150000000,
  },
  {
    id: "import-machinery",
    title: "Nhập khẩu dây chuyền đóng gói (EUR)",
    badgeLabel: "Nhập khẩu · 42.000 EUR",
    description:
      "Thiết bị công nghiệp từ Hamburg — theo dõi chênh lệch EUR/VND và tác động kịch bản +4,5% lên ngân sách thu mua.",
    tradeType: "import",
    currency: "EUR",
    contractValue: 42000,
    paymentDate: "2027-01-05",
    referenceRateFallback: 27825,
    customShockPercent: 4.5,
    productName: "Cụm cảm biến dây chuyền đóng gói Đức (Kịch bản DEMO)",
    shippingCostVnd: 74000000,
    insuranceCostVnd: 21000000,
    importTaxVnd: 58500000,
    otherCostsVnd: 36000000,
    quantity: 12,
    budgetVnd: 1350000000,
  },
];

export const PRESENTATION_DEMO_CONTRACTS: Contract[] = [
  {
    id: "demo-ct-001",
    contractReference: "DEMO-NK-2026-001",
    supplier: "Shenzhen Precision Components Ltd. (DEMO)",
    tradeType: "import",
    currency: "USD",
    contractAmount: 85000,
    signingDate: "2026-11-01",
    paymentDueDate: "2026-12-30",
    budgetExchangeRate: 25650,
    actualPaymentRate: null,
    status: "active",
    notes: "[Dữ liệu trình diễn DEMO] L/C 60 ngày · Sắp đến hạn trong 3 ngày.",
    createdAt: "2026-11-01T08:00:00.000Z",
    updatedAt: "2026-12-26T09:00:00.000Z",
  },
  {
    id: "demo-ct-002",
    contractReference: "DEMO-NK-2026-002",
    supplier: "Pacific Chemical Logistics Pte. (DEMO)",
    tradeType: "import",
    currency: "USD",
    contractAmount: 42500,
    signingDate: "2026-10-18",
    paymentDueDate: "2026-12-24",
    budgetExchangeRate: 25700,
    actualPaymentRate: null,
    status: "overdue",
    notes: "[Dữ liệu trình diễn DEMO] Cảnh báo quá hạn 3 ngày cần xử lý chứng từ.",
    createdAt: "2026-10-18T08:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
  },
  {
    id: "demo-ct-003",
    contractReference: "DEMO-NK-2026-003",
    supplier: "Busan Polymer & Resin Corp. (DEMO)",
    tradeType: "import",
    currency: "KRW",
    contractAmount: 95000000,
    signingDate: "2026-11-15",
    paymentDueDate: "2027-01-02",
    budgetExchangeRate: 19.25,
    actualPaymentRate: null,
    status: "active",
    notes: "[Dữ liệu trình diễn DEMO] Nhập hạt nhựa HDPE thanh toán bằng KRW.",
    createdAt: "2026-11-15T07:30:00.000Z",
    updatedAt: "2026-12-22T14:00:00.000Z",
  },
  {
    id: "demo-ct-004",
    contractReference: "DEMO-NK-2026-004",
    supplier: "Hamburg Industrial Machinery GmbH (DEMO)",
    tradeType: "import",
    currency: "EUR",
    contractAmount: 42000,
    signingDate: "2026-11-20",
    paymentDueDate: "2027-01-05",
    budgetExchangeRate: 27900,
    actualPaymentRate: null,
    status: "hedged",
    notes: "[Dữ liệu trình diễn DEMO] Đã phòng vệ kỳ hạn FX Forward 100%.",
    createdAt: "2026-11-20T09:00:00.000Z",
    updatedAt: "2026-12-23T11:00:00.000Z",
  },
  {
    id: "demo-ct-005",
    contractReference: "DEMO-XK-2026-005",
    supplier: "Nordic Coffee Roasters AB (DEMO)",
    tradeType: "export",
    currency: "USD",
    contractAmount: 120000,
    signingDate: "2026-11-25",
    paymentDueDate: "2027-01-22",
    budgetExchangeRate: 25950,
    actualPaymentRate: null,
    status: "active",
    notes: "[Dữ liệu trình diễn DEMO] Hợp đồng xuất khẩu cà phê · Khoản phải thu USD.",
    createdAt: "2026-11-25T08:00:00.000Z",
    updatedAt: "2026-12-24T10:30:00.000Z",
  },
  {
    id: "demo-ct-006",
    contractReference: "DEMO-NK-2026-006",
    supplier: "Osaka Steel & Alloys Co. (DEMO)",
    tradeType: "import",
    currency: "JPY",
    contractAmount: 16800000,
    signingDate: "2026-11-28",
    paymentDueDate: "2027-01-18",
    budgetExchangeRate: 162.0,
    actualPaymentRate: null,
    status: "hedged",
    notes: "[Dữ liệu trình diễn DEMO] Thép cuộn JIS · Đã chốt tỷ giá ngân hàng.",
    createdAt: "2026-11-28T09:00:00.000Z",
    updatedAt: "2026-12-24T15:00:00.000Z",
  },
  {
    id: "demo-ct-007",
    contractReference: "DEMO-NK-2026-007",
    supplier: "Guangzhou Packaging Automation (DEMO)",
    tradeType: "import",
    currency: "CNY",
    contractAmount: 520000,
    signingDate: "2026-10-15",
    paymentDueDate: "2026-12-18",
    budgetExchangeRate: 3840,
    actualPaymentRate: 3885,
    status: "settled",
    notes: "[Dữ liệu trình diễn DEMO] Đã tất toán T/T · Ghi nhận chênh lệch tỷ giá thực tế.",
    createdAt: "2026-10-15T06:00:00.000Z",
    updatedAt: "2026-12-18T16:00:00.000Z",
  },
  {
    id: "demo-ct-008",
    contractReference: "DEMO-XK-2026-008",
    supplier: "EuroTextiles Retail Group (DEMO)",
    tradeType: "export",
    currency: "EUR",
    contractAmount: 65000,
    signingDate: "2026-10-28",
    paymentDueDate: "2026-12-20",
    budgetExchangeRate: 28000,
    actualPaymentRate: 27840,
    status: "settled",
    notes: "[Dữ liệu trình diễn DEMO] Xuất khẩu dệt may · Đã thu ngoại tệ EUR.",
    createdAt: "2026-10-28T08:00:00.000Z",
    updatedAt: "2026-12-20T15:30:00.000Z",
  },
];

export function isDemoPresentationActive(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(PRESENTATION_MODE_KEY) === "1";
}

export function enableDemoPresentationMode(): void {
  if (typeof window === "undefined") return;
  const alreadyActive = isDemoPresentationActive();
  if (!alreadyActive) {
    const existing = window.localStorage.getItem(CONTRACTS_STORAGE_KEY);
    if (existing) {
      window.localStorage.setItem(CONTRACTS_BACKUP_KEY, existing);
    }
  }
  window.localStorage.setItem(
    CONTRACTS_STORAGE_KEY,
    JSON.stringify(PRESENTATION_DEMO_CONTRACTS)
  );
  window.localStorage.setItem(PRESENTATION_MODE_KEY, "1");
  window.dispatchEvent(new Event(PRESENTATION_EVENT));
}

export function disableDemoPresentationMode(): void {
  if (typeof window === "undefined") return;
  const backup = window.localStorage.getItem(CONTRACTS_BACKUP_KEY);
  if (backup) {
    window.localStorage.setItem(CONTRACTS_STORAGE_KEY, backup);
    window.localStorage.removeItem(CONTRACTS_BACKUP_KEY);
  }
  window.localStorage.removeItem(PRESENTATION_MODE_KEY);
  window.dispatchEvent(new Event(PRESENTATION_EVENT));
}

export function getDemoScenarioById(
  id: string | null
): DemoScenarioPreset | null {
  if (!id) return null;
  return PRESENTATION_SCENARIOS.find((s) => s.id === id) ?? null;
}
