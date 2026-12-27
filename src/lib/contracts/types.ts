export const CONTRACT_CURRENCIES = [
  "USD",
  "EUR",
  "CNY",
  "JPY",
  "KRW",
] as const;

export type ContractCurrency = (typeof CONTRACT_CURRENCIES)[number];

export const CONTRACT_TRADE_TYPES = ["import", "export"] as const;
export type ContractTradeType = (typeof CONTRACT_TRADE_TYPES)[number];

export const CONTRACT_STATUSES = [
  "draft",
  "active",
  "hedged",
  "settled",
  "overdue",
  "cancelled",
] as const;

export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const TRADE_TYPE_LABELS: Record<ContractTradeType, string> = {
  import: "Nhập khẩu",
  export: "Xuất khẩu",
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  draft: "Bản nháp",
  active: "Đang theo dõi",
  hedged: "Đã phòng vệ",
  settled: "Đã thanh toán",
  overdue: "Quá hạn",
  cancelled: "Đã hủy",
};

export interface Contract {
  id: string;
  contractReference: string;
  supplier: string;
  tradeType: ContractTradeType;
  currency: ContractCurrency;
  contractAmount: number;
  signingDate: string; // YYYY-MM-DD
  paymentDueDate: string; // YYYY-MM-DD
  budgetExchangeRate: number;
  actualPaymentRate: number | null;
  status: ContractStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContractInput {
  contractReference: string;
  supplier: string;
  tradeType: ContractTradeType;
  currency: ContractCurrency;
  contractAmount: number;
  signingDate: string;
  paymentDueDate: string;
  budgetExchangeRate: number;
  actualPaymentRate: number | null;
  status: ContractStatus;
  notes?: string;
}

export type DeadlineAlertLevel =
  | "overdue"
  | "urgent"
  | "upcoming"
  | "normal"
  | "completed";

export interface ContractMetrics {
  budgetVnd: number;
  actualVnd: number | null;
  rateVarianceVnd: number | null;
  rateVariancePercent: number | null;
  daysUntilDue: number;
  deadlineAlert: DeadlineAlertLevel;
}

/**
 * Hợp đồng chuẩn cho tầng lưu trữ (Repository Pattern).
 * Cả LocalStorage (giai đoạn hiện tại) và Supabase (giai đoạn mở rộng) đều triển khai đúng interface này.
 */
export interface ContractRepository {
  readonly backendName: "local" | "supabase";
  list(): Promise<Contract[]>;
  getById(id: string): Promise<Contract | null>;
  create(input: ContractInput): Promise<Contract>;
  update(id: string, input: ContractInput): Promise<Contract>;
  delete(id: string): Promise<boolean>;
  resetDemoSeed(): Promise<Contract[]>;
}
