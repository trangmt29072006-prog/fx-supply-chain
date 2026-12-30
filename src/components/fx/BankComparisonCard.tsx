"use client";

import * as React from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Info,
  Pencil,
  RotateCcw,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { formatExchangeRate } from "@/lib/calculations";
import {
  buildBankComparison,
  COMPARISON_CURRENCIES,
  formatSavingsVndVi,
  getDefaultComparisonAmount,
  validateCustomBankQuote,
  type BankComparisonRow,
  type BankId,
  type CustomBankQuotesMap,
} from "@/lib/calculations/bankComparison";
import type { VcbRatesResponse, VcbSupportedCode } from "@/lib/fx/vcbService";
import { cn } from "@/lib/utils";

interface BankComparisonCardProps {
  vcbData: VcbRatesResponse | null;
  vcbLoading: boolean;
  initialCurrency?: VcbSupportedCode;
}

function parseLocaleNumber(raw: string): number {
  const trimmed = raw.trim().replace(/\s+/g, "");
  if (!trimmed) return Number.NaN;

  // Hỗ trợ cả định dạng Việt Nam (25.800,50 hoặc 25.800) và quốc tế (25800.50)
  if (trimmed.includes(",") && trimmed.includes(".")) {
    const lastComma = trimmed.lastIndexOf(",");
    const lastDot = trimmed.lastIndexOf(".");
    if (lastComma > lastDot) {
      return Number(trimmed.replace(/\./g, "").replace(",", "."));
    }
    return Number(trimmed.replace(/,/g, ""));
  }

  if (trimmed.includes(",")) {
    const parts = trimmed.split(",");
    if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      return Number(trimmed.replace(/,/g, ""));
    }
    return Number(trimmed.replace(",", "."));
  }

  const dotParts = trimmed.split(".");
  if (
    dotParts.length > 1 &&
    dotParts.slice(1).every((segment) => segment.length === 3)
  ) {
    return Number(trimmed.replace(/\./g, ""));
  }

  return Number(trimmed);
}

function formatAmountDisplay(amount: number): string {
  return Math.round(amount).toLocaleString("vi-VN");
}

function renderSourceBadge(source: BankComparisonRow["source"]) {
  if (source === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap shrink-0 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Live
      </span>
    );
  }
  if (source === "custom") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 whitespace-nowrap shrink-0 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
        Tự nhập
      </span>
    );
  }
  if (source === "demo") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap shrink-0 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300">
        Mẫu DEMO
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Chưa khả dụng
    </span>
  );
}

export function BankComparisonCard({
  vcbData,
  vcbLoading,
  initialCurrency = "USD",
}: BankComparisonCardProps) {
  const [currency, setCurrency] =
    React.useState<VcbSupportedCode>(initialCurrency);
  const [amountInput, setAmountInput] = React.useState<string>(() =>
    String(getDefaultComparisonAmount(initialCurrency))
  );
  const [hasCustomAmount, setHasCustomAmount] = React.useState(false);
  const [customQuotes, setCustomQuotes] = React.useState<CustomBankQuotesMap>(
    {}
  );

  // Trạng thái nhập báo giá trực tiếp cho từng dòng ngân hàng
  const [editingBankId, setEditingBankId] = React.useState<
    Exclude<BankId, "vcb"> | null
  >(null);
  const [draftBuy, setDraftBuy] = React.useState<string>("");
  const [draftSell, setDraftSell] = React.useState<string>("");
  const [editError, setEditError] = React.useState<string | null>(null);

  const handleSelectCurrency = (nextCode: VcbSupportedCode) => {
    setCurrency(nextCode);
    setEditingBankId(null);
    setEditError(null);
    if (!hasCustomAmount) {
      setAmountInput(String(getDefaultComparisonAmount(nextCode)));
    }
  };

  const handleAmountChange = (val: string) => {
    setAmountInput(val);
    setHasCustomAmount(true);
  };

  const parsedTradeAmount = React.useMemo(() => {
    const n = parseLocaleNumber(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const activeVcbRate = React.useMemo(() => {
    return vcbData?.rates.find((r) => r.code === currency) ?? null;
  }, [vcbData, currency]);

  const comparison = React.useMemo(() => {
    return buildBankComparison({
      currency,
      tradeAmount: parsedTradeAmount,
      vcbRate: activeVcbRate,
      isVcbLive: Boolean(vcbData?.isLive),
      customQuotes: customQuotes[currency],
    });
  }, [currency, parsedTradeAmount, activeVcbRate, vcbData?.isLive, customQuotes]);

  const startEditing = (row: BankComparisonRow) => {
    if (!row.isEditable || row.id === "vcb") return;
    setEditingBankId(row.id);
    setDraftBuy(row.buyTransfer !== null ? String(row.buyTransfer) : "");
    setDraftSell(row.sell !== null ? String(row.sell) : "");
    setEditError(null);
  };

  const cancelEditing = () => {
    setEditingBankId(null);
    setEditError(null);
  };

  const saveEditing = (bankId: Exclude<BankId, "vcb">) => {
    const buyVal = parseLocaleNumber(draftBuy);
    const sellVal = parseLocaleNumber(draftSell);
    const check = validateCustomBankQuote(buyVal, sellVal);

    if (!check.valid) {
      setEditError(check.error);
      return;
    }

    setCustomQuotes((prev) => ({
      ...prev,
      [currency]: {
        ...(prev[currency] ?? {}),
        [bankId]: {
          buyTransfer: buyVal,
          sell: sellVal,
        },
      },
    }));
    setEditingBankId(null);
    setEditError(null);
  };

  const resetBankQuote = (bankId: Exclude<BankId, "vcb">) => {
    setCustomQuotes((prev) => {
      const nextForCurrency = { ...(prev[currency] ?? {}) };
      delete nextForCurrency[bankId];
      return {
        ...prev,
        [currency]: nextForCurrency,
      };
    });
    if (editingBankId === bankId) {
      setEditingBankId(null);
      setEditError(null);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      {/* HEADER + BỘ CHỌN NGOẠI TỆ & QUY MÔ GIAO DỊCH THỬ */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              So sánh tỷ giá giữa các ngân hàng thương mại
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Đối chiếu giá mua chuyển khoản, giá bán ra và chênh lệch Spread để
            chọn ngân hàng thanh toán tối ưu.
          </p>
        </div>

        {/* Bộ chọn nhanh ở góc trên khối */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Chọn ngoại tệ USD | EUR | CNY | JPY | KRW */}
          <div
            className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
            role="group"
            aria-label="Chọn ngoại tệ so sánh giữa các ngân hàng"
          >
            {COMPARISON_CURRENCIES.map((item) => {
              const active = currency === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleSelectCurrency(item.code)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "bg-[#2563EB] text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  )}
                >
                  {item.code}
                </button>
              );
            })}
          </div>

          {/* Ô nhỏ Quy mô giao dịch thử */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="bank-compare-trade-amount"
              className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
            >
              Quy mô giao dịch thử:
            </label>
            <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-800/80">
              <Input
                id="bank-compare-trade-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                aria-label="Quy mô giao dịch thử"
                className="h-9 w-28 sm:w-32 border-0 bg-transparent text-right text-xs sm:text-sm font-semibold text-slate-900 shadow-none focus:ring-0 tabular-nums dark:bg-transparent dark:text-white"
              />
              <span className="border-l border-[#E2E8F0] px-2.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                {currency}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* LỖI NHẬP LIỆU NẾU CÓ */}
      {editError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{editError}</span>
        </div>
      )}

      {/* BẢNG SO SÁNH 4 NGÂN HÀNG — DESKTOP & TABLET (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
              <th className="py-2.5 pr-3">Ngân hàng &amp; Nguồn</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                Mua chuyển khoản
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                Giá bán ra
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                Chênh lệch (Spread)
              </th>
              <th className="py-2.5 pl-3 text-left whitespace-nowrap">
                Đánh giá
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {comparison.rows.map((row) => {
              const isEditing = editingBankId === row.id;

              return (
                <tr
                  key={row.id}
                  className={cn(
                    "transition-colors",
                    isEditing
                      ? "bg-blue-50/50 dark:bg-blue-950/25"
                      : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  )}
                >
                  {/* Ngân hàng & Nguồn */}
                  <td className="py-3.5 pr-3 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-8 w-11 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold tracking-tight",
                          row.id === "vcb"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        )}
                      >
                        {row.shortCode}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {row.name}
                        </span>
                        {vcbLoading && row.id === "vcb" ? (
                          <span className="text-[11px] text-slate-400">
                            Đang tải...
                          </span>
                        ) : (
                          renderSourceBadge(row.source)
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Mua chuyển khoản */}
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    {isEditing ? (
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={draftBuy}
                        onChange={(e) => setDraftBuy(e.target.value)}
                        aria-label={`Tỷ giá mua chuyển khoản ${row.name}`}
                        className="ml-auto h-8 w-28 text-right text-xs font-semibold tabular-nums"
                      />
                    ) : (
                      <span
                        className={cn(
                          "text-sm tabular-nums",
                          row.isBestBuy
                            ? "font-bold text-[#2563EB] dark:text-blue-400"
                            : "font-medium text-slate-800 dark:text-slate-200"
                        )}
                      >
                        {row.buyTransfer !== null
                          ? `${formatExchangeRate(row.buyTransfer, "VND")} ₫`
                          : "—"}
                      </span>
                    )}
                  </td>

                  {/* Giá bán ra */}
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    {isEditing ? (
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={draftSell}
                        onChange={(e) => setDraftSell(e.target.value)}
                        aria-label={`Tỷ giá bán ra ${row.name}`}
                        className="ml-auto h-8 w-28 text-right text-xs font-semibold tabular-nums"
                      />
                    ) : (
                      <span
                        className={cn(
                          "text-sm font-bold tabular-nums",
                          row.isBestSell
                            ? "text-[#0D9488] dark:text-teal-300"
                            : "text-slate-900 dark:text-white"
                        )}
                      >
                        {row.sell !== null
                          ? `${formatExchangeRate(row.sell, "VND")} ₫`
                          : "—"}
                      </span>
                    )}
                  </td>

                  {/* Chênh lệch (Spread) */}
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    {row.spreadPercent !== null && row.spreadVnd !== null ? (
                      <div className="inline-flex flex-col items-end">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                          +
                          {row.spreadPercent.toLocaleString("vi-VN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          %
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-400 tabular-nums">
                          +{formatExchangeRate(row.spreadVnd, "VND")} ₫
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>

                  {/* Đánh giá + Nhập báo giá */}
                  <td className="py-3.5 pl-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.isBestSell && (
                          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-300">
                            Bán tốt nhất (Nhập khẩu)
                          </span>
                        )}
                        {row.isBestBuy && (
                          <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                            Mua tốt nhất (Xuất khẩu)
                          </span>
                        )}
                        {!row.isBestSell &&
                          !row.isBestBuy &&
                          row.sell !== null && (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              Mức tham chiếu
                            </span>
                          )}
                      </div>

                      {/* Thao tác nhập báo giá cho BIDV / VietinBank / Techcombank */}
                      {row.isEditable && row.id !== "vcb" && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  saveEditing(
                                    row.id as Exclude<BankId, "vcb">
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditing}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                Hủy
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditing(row)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#2563EB]/50 hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Pencil className="h-3 w-3" />
                                {row.source === "custom"
                                  ? "Sửa giá"
                                  : "Nhập báo giá"}
                              </button>
                              {row.source === "custom" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    resetBankQuote(
                                      row.id as Exclude<BankId, "vcb">
                                    )
                                  }
                                  title="Khôi phục mức mẫu DEMO"
                                  aria-label={`Khôi phục mức mẫu DEMO cho ${row.name}`}
                                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* DANH SÁCH THẺ RESPONSIVE CHO MOBILE (< md) */}
      <div className="space-y-3 md:hidden">
        {comparison.rows.map((row) => {
          const isEditing = editingBankId === row.id;

          return (
            <div
              key={row.id}
              className="rounded-xl border border-[#E2E8F0] bg-slate-50/50 p-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {row.shortCode}
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.name}
                  </span>
                  {renderSourceBadge(row.source)}
                </div>

                {row.isEditable && row.id !== "vcb" && !isEditing && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditing(row)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Pencil className="h-3 w-3" />
                      {row.source === "custom" ? "Sửa" : "Nhập báo giá"}
                    </button>
                    {row.source === "custom" && (
                      <button
                        type="button"
                        onClick={() =>
                          resetBankQuote(row.id as Exclude<BankId, "vcb">)
                        }
                        aria-label={`Khôi phục ${row.name}`}
                        className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Mua chuyển khoản
                      </label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={draftBuy}
                        onChange={(e) => setDraftBuy(e.target.value)}
                        className="h-9 text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Giá bán ra
                      </label>
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={draftSell}
                        onChange={(e) => setDraftSell(e.target.value)}
                        className="h-9 text-xs font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveEditing(row.id as Exclude<BankId, "vcb">)
                      }
                      className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Lưu báo giá
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Mua CK
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-white tabular-nums">
                      {row.buyTransfer !== null
                        ? `${formatExchangeRate(row.buyTransfer, "VND")} ₫`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Giá bán ra
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 font-bold tabular-nums",
                        row.isBestSell
                          ? "text-[#0D9488] dark:text-teal-300"
                          : "text-slate-900 dark:text-white"
                      )}
                    >
                      {row.sell !== null
                        ? `${formatExchangeRate(row.sell, "VND")} ₫`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Spread
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {row.spreadPercent !== null
                        ? `+${row.spreadPercent.toLocaleString("vi-VN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}%`
                        : "—"}
                    </div>
                  </div>
                </div>
              )}

              {(row.isBestSell || row.isBestBuy) && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {row.isBestSell && (
                    <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-300">
                      Bán tốt nhất (Nhập khẩu)
                    </span>
                  )}
                  {row.isBestBuy && (
                    <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                      Mua tốt nhất (Xuất khẩu)
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* HỘP TÓM TẮT LỢI ÍCH & GHI CHÚ MINH BẠCH */}
      <div className="rounded-xl border border-teal-200/80 bg-[#F0FDFA]/70 p-4 space-y-2 dark:border-teal-900/70 dark:bg-teal-950/30">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400 mt-0.5" />
          <p className="text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100">
            {comparison.tradeAmount > 0 &&
            comparison.bestSellBank &&
            comparison.worstSellBank ? (
              comparison.importSavingsVnd > 0 ? (
                <>
                  Với giao dịch{" "}
                  <strong className="tabular-nums">
                    {formatAmountDisplay(comparison.tradeAmount)} {currency}
                  </strong>
                  , chọn ngân hàng có giá bán thấp nhất (
                  <strong>{comparison.bestSellBank.name}</strong>) giúp tiết
                  kiệm khoảng{" "}
                  <strong className="text-[#0D9488] dark:text-teal-300 tabular-nums">
                    {formatSavingsVndVi(comparison.importSavingsVnd)}
                  </strong>{" "}
                  so với mức bán cao nhất trong bảng (
                  {comparison.worstSellBank.name}).
                </>
              ) : (
                <>
                  Với giao dịch{" "}
                  <strong className="tabular-nums">
                    {formatAmountDisplay(comparison.tradeAmount)} {currency}
                  </strong>
                  , mức giá bán giữa các ngân hàng trong bảng hiện đang ngang
                  nhau (chênh lệch <strong className="tabular-nums">0 ₫</strong>
                  ).
                </>
              )
            ) : (
              <>
                Nhập quy mô giao dịch lớn hơn 0 để ước tính số tiền VND tiết
                kiệm được giữa ngân hàng có giá bán thấp nhất và cao nhất.
              </>
            )}
          </p>
        </div>

        <div className="flex items-start gap-2 pl-6 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
          <span>
            Vietcombank cập nhật tự động (Live). Các ngân hàng khác đang ở mức
            minh họa DEMO — bạn có thể nhập báo giá thực tế từ ngân hàng để so
            sánh chính xác.
          </span>
        </div>
      </div>
    </Card>
  );
}
