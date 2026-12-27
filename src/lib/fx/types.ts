/**
 * Kiểu dữ liệu dùng chung cho lớp dịch vụ tỷ giá tham chiếu (Frankfurter API v2).
 * LƯU Ý NGHIỆP VỤ:
 * Dữ liệu từ Frankfurter API v2 là "Tỷ giá tham chiếu" (reference rate tổng hợp từ các
 * ngân hàng trung ương), KHÔNG phải tỷ giá mua/bán của ngân hàng thương mại.
 */

export const FX_SOURCE_NAME = "Frankfurter API v2 (Tỷ giá tham chiếu)";
export const FX_SOURCE_DETAIL =
  "Tỷ giá tham chiếu tổng hợp từ các ngân hàng trung ương qua Frankfurter API v2 (api.frankfurter.dev/v2)";

export const TARGET_CURRENCY_CODES = [
  "USD",
  "VND",
  "CNY",
  "EUR",
  "JPY",
  "KRW",
] as const;

export type TargetCurrencyCode = (typeof TARGET_CURRENCY_CODES)[number];

export interface SupportedCurrency {
  isoCode: string;
  name: string;
  symbol: string | null;
  type: string;
  startDate: string;
  endDate: string;
}

export interface TargetCurrencyVerification {
  code: TargetCurrencyCode;
  vietnameseName: string;
  supported: boolean;
  officialName: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface PairSupportResult {
  pair: string;
  base: string;
  quote: string;
  supported: boolean;
  reason?: string;
}

export interface FxRateMetadata {
  source: string;
  sourceDetail: string;
  rateKind: "reference";
  observationDate: string | null;
  retrievedAt: string;
  cached: boolean;
  cacheTtlSeconds: number;
}

export interface ReferenceRateQuote {
  pair: string;
  base: string;
  quote: string;
  status: "available" | "unsupported" | "unavailable";
  rate: number | null;
  previousRate7d: number | null;
  change7dPercent: number | null;
  observationDate: string | null;
  reason?: string;
}

export interface FxCurrenciesResponse {
  currencies: SupportedCurrency[];
  totalCount: number;
  targetVerification: TargetCurrencyVerification[];
  metadata: FxRateMetadata;
}

export interface FxLatestRatesResponse {
  quotes: ReferenceRateQuote[];
  metadata: FxRateMetadata;
}

export interface FxHistoryPoint {
  date: string;
  displayDate: string;
  rate: number;
  average?: number;
}

export interface FxHistoryResponse {
  pair: string;
  base: string;
  quote: string;
  days: number;
  status: "available" | "unsupported" | "unavailable";
  points: FxHistoryPoint[];
  latestRate: number | null;
  periodChangePercent: number | null;
  periodMin: number | null;
  periodMax: number | null;
  reason?: string;
  metadata: FxRateMetadata;
}
