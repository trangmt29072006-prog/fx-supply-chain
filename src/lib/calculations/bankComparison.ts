/**
 * Động cơ thuần (pure functions) cho khối "Tỷ giá ngân hàng thương mại hôm nay".
 *
 * Nguyên tắc 100% dữ liệu thật:
 * - TUYỆT ĐỐI không chứa bất kỳ mảng số liệu DEMO hay tỷ giá hardcode nào.
 * - Mỗi ngân hàng chỉ nhận 1 trong 3 trạng thái minh bạch:
 *   + "live": số liệu lấy trực tiếp từ /api/fx/banks (nguồn chính thức từng ngân hàng / AllRatesToday).
 *   + "custom": người dùng chủ động nhập báo giá thực tế từ ngân hàng (để so sánh khi nguồn live gián đoạn hoặc có giá ưu đãi riêng).
 *   + "unavailable": chưa kết nối được nguồn live (hiển thị trạng thái trung thực, không tự bịa số).
 */

import {
  classifyBankSpreadLevel,
  type CommercialBankData,
  type CommercialBankId,
  type SpreadLevel,
} from "@/lib/fx/banksService";
import type { VcbSupportedCode } from "@/lib/fx/vcbService";
import { roundVnd } from "./validation";

export type BankQuoteSource = "live" | "custom" | "unavailable";

export interface CustomBankQuote {
  buyTransfer: number;
  sell: number;
}

export type CustomBankQuotesMap = Partial<
  Record<VcbSupportedCode, Partial<Record<CommercialBankId, CustomBankQuote>>>
>;

export interface BankComparisonRow {
  id: CommercialBankId;
  name: string;
  shortCode: string;
  source: BankQuoteSource;
  sourceLabel: string;
  updatedAtDisplayVi: string;
  buyTransfer: number | null;
  sell: number | null;
  spreadVnd: number | null;
  spreadPercent: number | null;
  spreadLevel: SpreadLevel;
  isBestSell: boolean;
  isBestBuy: boolean;
  error?: string;
}

export interface BankComparisonSummary {
  currency: VcbSupportedCode;
  tradeAmount: number;
  rows: BankComparisonRow[];
  validBankCount: number;
  liveBankCount: number;
  bestSellBank: BankComparisonRow | null;
  worstSellBank: BankComparisonRow | null;
  bestBuyBank: BankComparisonRow | null;
  sellDiffPerUnit: number;
  importSavingsVnd: number;
  singleBankTotalVnd: number | null;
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

function buildMetrics(
  buyTransfer: number | null,
  sell: number | null
): {
  spreadVnd: number | null;
  spreadPercent: number | null;
  spreadLevel: SpreadLevel;
} {
  const valid =
    buyTransfer !== null && sell !== null && buyTransfer > 0 && sell > 0;
  if (!valid) {
    return { spreadVnd: null, spreadPercent: null, spreadLevel: "unknown" };
  }
  const spreadVnd = Math.round((sell - buyTransfer) * 100) / 100;
  const spreadPercent = Math.round((spreadVnd / buyTransfer) * 10000) / 100;
  return {
    spreadVnd,
    spreadPercent,
    spreadLevel: classifyBankSpreadLevel(spreadPercent),
  };
}

/**
 * Xây dựng bảng so sánh 100% dữ liệu LIVE (kèm tùy chọn báo giá tự nhập nếu người dùng muốn bổ sung).
 */
export function buildLiveBankComparison(params: {
  currency: VcbSupportedCode;
  tradeAmount: number;
  banks: CommercialBankData[];
  customQuotes?: Partial<Record<CommercialBankId, CustomBankQuote>>;
}): BankComparisonSummary {
  const { currency, banks, customQuotes } = params;
  const safeAmount =
    Number.isFinite(params.tradeAmount) && params.tradeAmount > 0
      ? params.tradeAmount
      : 0;

  let liveBankCount = 0;

  const rows: BankComparisonRow[] = banks.map((bank) => {
    const custom = customQuotes?.[bank.id];
    const hasCustom =
      custom !== undefined &&
      validateCustomBankQuote(custom.buyTransfer, custom.sell).valid;

    if (hasCustom && custom) {
      const metrics = buildMetrics(custom.buyTransfer, custom.sell);
      return {
        id: bank.id,
        name: bank.name,
        shortCode: bank.shortCode,
        source: "custom",
        sourceLabel: "Báo giá tự nhập",
        updatedAtDisplayVi: "Vừa nhập",
        buyTransfer: custom.buyTransfer,
        sell: custom.sell,
        ...metrics,
        isBestSell: false,
        isBestBuy: false,
      };
    }

    const rateItem = bank.rates[currency];
    const hasLiveRate =
      bank.status === "live" &&
      rateItem &&
      rateItem.buyTransfer !== null &&
      rateItem.sell !== null &&
      rateItem.buyTransfer > 0 &&
      rateItem.sell > 0;

    if (hasLiveRate) {
      liveBankCount += 1;
      const metrics = buildMetrics(rateItem.buyTransfer, rateItem.sell);
      return {
        id: bank.id,
        name: bank.name,
        shortCode: bank.shortCode,
        source: "live",
        sourceLabel: bank.source,
        updatedAtDisplayVi: bank.updatedAtDisplayVi,
        buyTransfer: rateItem.buyTransfer,
        sell: rateItem.sell,
        ...metrics,
        isBestSell: false,
        isBestBuy: false,
      };
    }

    return {
      id: bank.id,
      name: bank.name,
      shortCode: bank.shortCode,
      source: "unavailable",
      sourceLabel: bank.source,
      updatedAtDisplayVi: bank.updatedAtDisplayVi,
      buyTransfer: null,
      sell: null,
      spreadVnd: null,
      spreadPercent: null,
      spreadLevel: "unknown",
      isBestSell: false,
      isBestBuy: false,
      error: bank.error ?? "Chưa kết nối được nguồn live",
    };
  });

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
        if (validSellRows.length >= 2) {
          r.isBestSell = true;
        }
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
        if (validBuyRows.length >= 2) {
          r.isBestBuy = true;
        }
        if (!bestBuyBank) bestBuyBank = r;
      }
    }
  }

  const sellDiffPerUnit =
    validSellRows.length >= 2 &&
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
  const singleBankTotalVnd =
    validSellRows.length === 1 &&
    bestSellBank?.sell !== null &&
    bestSellBank?.sell !== undefined &&
    safeAmount > 0
      ? roundVnd(bestSellBank.sell * safeAmount)
      : null;

  return {
    currency,
    tradeAmount: safeAmount,
    rows,
    validBankCount: validSellRows.length,
    liveBankCount,
    bestSellBank,
    worstSellBank,
    bestBuyBank,
    sellDiffPerUnit,
    importSavingsVnd,
    singleBankTotalVnd,
  };
}

/**
 * Định dạng số tiền tiết kiệm VND tự nhiên theo chuẩn tiếng Việt (vd: "1,9 triệu ₫", "750.000 ₫").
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
