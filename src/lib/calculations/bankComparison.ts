/**
 * Động cơ thuần (pure functions) cho module "So sánh tỷ giá giữa các ngân hàng thương mại".
 *
 * Nguyên tắc minh bạch dữ liệu:
 * - Chỉ duy nhất Vietcombank gắn nguồn "live" khi nhận được dữ liệu thật từ /api/fx/vcb.
 * - BIDV, VietinBank, Techcombank mặc định gắn nguồn "demo" (Mẫu DEMO) dựa trên chênh lệch
 *   biên độ tham khảo phổ biến của ngân hàng thương mại Việt Nam.
 * - Khi người dùng nhập trực tiếp báo giá thực tế, nguồn của ngân hàng đó chuyển sang "custom" (Tự nhập).
 */

import type { VcbRateItem, VcbSupportedCode } from "@/lib/fx/vcbService";
import { roundVnd } from "./validation";

export type BankId = "vcb" | "bidv" | "vietinbank" | "techcombank";

export type BankQuoteSource = "live" | "demo" | "custom" | "unavailable";

export interface CustomBankQuote {
  buyTransfer: number;
  sell: number;
}

export type CustomBankQuotesMap = Partial<
  Record<VcbSupportedCode, Partial<Record<Exclude<BankId, "vcb">, CustomBankQuote>>>
>;

export interface BankComparisonRow {
  id: BankId;
  name: string;
  shortCode: string;
  source: BankQuoteSource;
  buyTransfer: number | null;
  sell: number | null;
  spreadVnd: number | null;
  spreadPercent: number | null;
  isBestSell: boolean;
  isBestBuy: boolean;
  isEditable: boolean;
}

export interface BankComparisonSummary {
  currency: VcbSupportedCode;
  tradeAmount: number;
  rows: BankComparisonRow[];
  bestSellBank: BankComparisonRow | null;
  worstSellBank: BankComparisonRow | null;
  bestBuyBank: BankComparisonRow | null;
  sellDiffPerUnit: number;
  importSavingsVnd: number;
  customCount: number;
  hasLiveVcb: boolean;
}

export const COMPARISON_CURRENCIES: ReadonlyArray<{
  code: VcbSupportedCode;
  nameVi: string;
  defaultAmount: number;
}> = [
  { code: "USD", nameVi: "Đô la Mỹ", defaultAmount: 100000 },
  { code: "EUR", nameVi: "Đồng Euro", defaultAmount: 100000 },
  { code: "CNY", nameVi: "Nhân dân tệ", defaultAmount: 500000 },
  { code: "JPY", nameVi: "Yên Nhật", defaultAmount: 10000000 },
  { code: "KRW", nameVi: "Won Hàn Quốc", defaultAmount: 100000000 },
];

export function getDefaultComparisonAmount(code: VcbSupportedCode): number {
  return (
    COMPARISON_CURRENCIES.find((c) => c.code === code)?.defaultAmount ?? 100000
  );
}

/**
 * Mức nền tham khảo DEMO dự phòng chỉ dùng khi API Vietcombank tạm gián đoạn.
 */
const FALLBACK_DEMO_BASE: Record<
  VcbSupportedCode,
  { buyTransfer: number; sell: number }
> = {
  USD: { buyTransfer: 25780, sell: 26160 },
  EUR: { buyTransfer: 27150, sell: 28300 },
  CNY: { buyTransfer: 3540, sell: 3690 },
  JPY: { buyTransfer: 162.1, sell: 171.8 },
  KRW: { buyTransfer: 17.6, sell: 19.1 },
};

/**
 * Biên độ tham khảo DEMO tương đối (tính theo % so với mức chuẩn VCB) cho 3 ngân hàng chưa kết nối API trực tiếp.
 */
const DEMO_BANK_PROFILES: ReadonlyArray<{
  id: Exclude<BankId, "vcb">;
  name: string;
  shortCode: string;
  buyOffsetRatio: number;
  sellOffsetRatio: number;
}> = [
  {
    id: "bidv",
    name: "BIDV",
    shortCode: "BIDV",
    buyOffsetRatio: 0.0006,
    sellOffsetRatio: -0.0004,
  },
  {
    id: "vietinbank",
    name: "VietinBank",
    shortCode: "CTG",
    buyOffsetRatio: 0.001,
    sellOffsetRatio: 0.0006,
  },
  {
    id: "techcombank",
    name: "Techcombank",
    shortCode: "TCB",
    buyOffsetRatio: -0.0004,
    sellOffsetRatio: -0.0014,
  },
];

function roundBankRate(value: number, currency: VcbSupportedCode): number {
  if (currency === "JPY" || currency === "KRW") {
    return Math.round(value * 100) / 100;
  }
  return Math.round(value);
}

export function validateCustomBankQuote(
  buyTransfer: number,
  sell: number
): { valid: true } | { valid: false; error: string } {
  if (!Number.isFinite(buyTransfer) || buyTransfer <= 0) {
    return {
      valid: false,
      error: "Tỷ giá mua chuyển khoản phải là số lớn hơn 0.",
    };
  }
  if (!Number.isFinite(sell) || sell <= 0) {
    return {
      valid: false,
      error: "Tỷ giá bán ra phải là số lớn hơn 0.",
    };
  }
  if (sell < buyTransfer) {
    return {
      valid: false,
      error: "Tỷ giá bán ra phải lớn hơn hoặc bằng tỷ giá mua chuyển khoản.",
    };
  }
  return { valid: true };
}

function buildRowMetrics(
  base: Omit<
    BankComparisonRow,
    "spreadVnd" | "spreadPercent" | "isBestSell" | "isBestBuy"
  >
): BankComparisonRow {
  const validRates =
    base.buyTransfer !== null &&
    base.sell !== null &&
    base.buyTransfer > 0 &&
    base.sell > 0;

  const spreadVnd = validRates
    ? Math.round((base.sell! - base.buyTransfer!) * 100) / 100
    : null;
  const spreadPercent =
    validRates && spreadVnd !== null
      ? Math.round((spreadVnd / base.buyTransfer!) * 10000) / 100
      : null;

  return {
    ...base,
    spreadVnd,
    spreadPercent,
    isBestSell: false,
    isBestBuy: false,
  };
}

/**
 * Xây dựng bảng so sánh 4 ngân hàng (Vietcombank Live + 3 ngân hàng DEMO/Tự nhập)
 * và tự động xếp hạng "Bán tốt nhất (Nhập khẩu)", "Mua tốt nhất (Xuất khẩu)" cùng ước tính tiết kiệm VND.
 */
export function buildBankComparison(params: {
  currency: VcbSupportedCode;
  tradeAmount: number;
  vcbRate: VcbRateItem | null;
  isVcbLive: boolean;
  customQuotes?: Partial<Record<Exclude<BankId, "vcb">, CustomBankQuote>>;
}): BankComparisonSummary {
  const { currency, vcbRate, isVcbLive, customQuotes } = params;
  const safeAmount =
    Number.isFinite(params.tradeAmount) && params.tradeAmount > 0
      ? params.tradeAmount
      : 0;

  const hasLiveVcb =
    Boolean(isVcbLive) &&
    vcbRate !== null &&
    vcbRate.buyTransfer !== null &&
    vcbRate.sell !== null &&
    vcbRate.buyTransfer > 0 &&
    vcbRate.sell > 0;

  const demoAnchor = hasLiveVcb
    ? { buyTransfer: vcbRate!.buyTransfer!, sell: vcbRate!.sell! }
    : FALLBACK_DEMO_BASE[currency];

  const vcbRow = buildRowMetrics({
    id: "vcb",
    name: "Vietcombank",
    shortCode: "VCB",
    source: hasLiveVcb ? "live" : "unavailable",
    buyTransfer: hasLiveVcb ? vcbRate!.buyTransfer : null,
    sell: hasLiveVcb ? vcbRate!.sell : null,
    isEditable: false,
  });

  let customCount = 0;

  const peerRows: BankComparisonRow[] = DEMO_BANK_PROFILES.map((profile) => {
    const custom = customQuotes?.[profile.id];
    if (
      custom &&
      validateCustomBankQuote(custom.buyTransfer, custom.sell).valid
    ) {
      customCount += 1;
      return buildRowMetrics({
        id: profile.id,
        name: profile.name,
        shortCode: profile.shortCode,
        source: "custom",
        buyTransfer: custom.buyTransfer,
        sell: custom.sell,
        isEditable: true,
      });
    }

    const demoBuy = roundBankRate(
      demoAnchor.buyTransfer * (1 + profile.buyOffsetRatio),
      currency
    );
    const rawDemoSell = roundBankRate(
      demoAnchor.sell * (1 + profile.sellOffsetRatio),
      currency
    );
    const demoSell = Math.max(demoBuy, rawDemoSell);

    return buildRowMetrics({
      id: profile.id,
      name: profile.name,
      shortCode: profile.shortCode,
      source: "demo",
      buyTransfer: demoBuy,
      sell: demoSell,
      isEditable: true,
    });
  });

  const rows: BankComparisonRow[] = [vcbRow, ...peerRows];

  const validSellRows = rows.filter(
    (r) => r.sell !== null && Number.isFinite(r.sell) && r.sell > 0
  );
  const validBuyRows = rows.filter(
    (r) =>
      r.buyTransfer !== null &&
      Number.isFinite(r.buyTransfer) &&
      r.buyTransfer > 0
  );

  let bestSellBank: BankComparisonRow | null = null;
  let worstSellBank: BankComparisonRow | null = null;
  let bestBuyBank: BankComparisonRow | null = null;

  if (validSellRows.length > 0) {
    const minSell = Math.min(...validSellRows.map((r) => r.sell!));
    const maxSell = Math.max(...validSellRows.map((r) => r.sell!));

    for (const r of rows) {
      if (r.sell !== null && r.sell === minSell) {
        r.isBestSell = true;
        if (!bestSellBank) bestSellBank = r;
      }
      if (r.sell !== null && r.sell === maxSell) {
        if (!worstSellBank) worstSellBank = r;
      }
    }
  }

  if (validBuyRows.length > 0) {
    const maxBuy = Math.max(...validBuyRows.map((r) => r.buyTransfer!));
    for (const r of rows) {
      if (r.buyTransfer !== null && r.buyTransfer === maxBuy) {
        r.isBestBuy = true;
        if (!bestBuyBank) bestBuyBank = r;
      }
    }
  }

  const sellDiffPerUnit =
    bestSellBank?.sell !== null &&
    bestSellBank?.sell !== undefined &&
    worstSellBank?.sell !== null &&
    worstSellBank?.sell !== undefined
      ? Math.max(
          0,
          Math.round((worstSellBank.sell - bestSellBank.sell) * 100) / 100
        )
      : 0;

  const importSavingsVnd = roundVnd(sellDiffPerUnit * safeAmount);

  return {
    currency,
    tradeAmount: safeAmount,
    rows,
    bestSellBank,
    worstSellBank,
    bestBuyBank,
    sellDiffPerUnit,
    importSavingsVnd,
    customCount,
    hasLiveVcb,
  };
}

/**
 * Định dạng số tiền tiết kiệm VND dễ đọc cho câu tóm tắt (vd: "5,3 triệu ₫", "1,25 tỷ ₫", "850.000 ₫").
 */
export function formatSavingsVndVi(amountVnd: number): string {
  const abs = Math.abs(amountVnd);
  if (abs >= 1_000_000_000) {
    return `${(amountVnd / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${(amountVnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} triệu ₫`;
  }
  return `${Math.round(amountVnd).toLocaleString("vi-VN")} ₫`;
}
