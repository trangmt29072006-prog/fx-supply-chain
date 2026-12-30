"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Lightbulb,
  Pencil,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { formatExchangeRate, formatVnd } from "@/lib/calculations";
import {
  buildLiveBankComparison,
  COMPARISON_CURRENCIES,
  formatSavingsVndVi,
  getDefaultComparisonAmount,
  validateCustomBankQuote,
  type BankComparisonRow,
  type CustomBankQuotesMap,
} from "@/lib/calculations/bankComparison";
import {
  BANK_TARGET_CURRENCIES,
  type BanksRatesResponse,
  type CommercialBankId,
  type SpreadLevel,
} from "@/lib/fx/banksService";
import type { VcbSupportedCode } from "@/lib/fx/vcbService";
import { cn } from "@/lib/utils";

type BankCardTab = "compare" | "all-currencies";

interface BankComparisonCardProps {
  banksData: BanksRatesResponse | null;
  loading: boolean;
  error: string | null;
  selectedCurrency: VcbSupportedCode;
  onSelectCurrency: (currency: VcbSupportedCode) => void;
  onRefresh: () => void;
}

const CURRENCY_FLAGS: Record<VcbSupportedCode, string> = {
  USD: "US",
  EUR: "EU",
  CNY: "CN",
  JPY: "JP",
  KRW: "KR",
};

function parseLocaleNumber(raw: string): number {
  const trimmed = raw.trim().replace(/\s+/g, "");
  if (!trimmed) return Number.NaN;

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

function getSpreadPill(
  spreadPercent: number | null,
  level: SpreadLevel
): { label: string; className: string } {
  if (spreadPercent === null) {
    return {
      label: "—",
      className:
        "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
    };
  }

  const pct = `+${spreadPercent.toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

  if (level === "low") {
    return {
      label: `${pct} · Thấp`,
      className:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
    };
  }
  if (level === "medium") {
    return {
      label: `${pct} · TB`,
      className:
        "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
    };
  }
  return {
    label: `${pct} · Cao`,
    className:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/70",
  };
}

function renderSourceTag(source: BankComparisonRow["source"]) {
  if (source === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 whitespace-nowrap shrink-0 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Live
      </span>
    );
  }
  if (source === "custom") {
    return (
      <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 whitespace-nowrap shrink-0 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
        Tự nhập
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      Gián đoạn
    </span>
  );
}

export function BankComparisonCard({
  banksData,
  loading,
  error,
  selectedCurrency,
  onSelectCurrency,
  onRefresh,
}: BankComparisonCardProps) {
  const [activeTab, setActiveTab] = React.useState<BankCardTab>("compare");
  const [amountInput, setAmountInput] = React.useState<string>(() =>
    String(getDefaultComparisonAmount(selectedCurrency))
  );
  const [hasCustomAmount, setHasCustomAmount] = React.useState(false);
  const [selectedBankId, setSelectedBankId] =
    React.useState<CommercialBankId>("vcb");
  const [customQuotes, setCustomQuotes] = React.useState<CustomBankQuotesMap>(
    {}
  );

  // Chỉnh sửa trực tiếp khi người dùng muốn tự nhập báo giá cho ngân hàng gián đoạn
  const [editingBankId, setEditingBankId] =
    React.useState<CommercialBankId | null>(null);
  const [draftBuy, setDraftBuy] = React.useState<string>("");
  const [draftSell, setDraftSell] = React.useState<string>("");
  const [editError, setEditError] = React.useState<string | null>(null);

  // Đồng bộ số tiền mặc định theo ngoại tệ khi người dùng chưa tự sửa
  React.useEffect(() => {
    if (!hasCustomAmount) {
      setAmountInput(String(getDefaultComparisonAmount(selectedCurrency)));
    }
    setEditingBankId(null);
    setEditError(null);
  }, [selectedCurrency, hasCustomAmount]);

  const liveBanks = React.useMemo(() => {
    return (banksData?.banks ?? []).filter((b) => b.status === "live");
  }, [banksData]);

  // Đảm bảo ngân hàng đang chọn ở Tab 2 luôn thuộc danh sách có dữ liệu Live
  React.useEffect(() => {
    if (liveBanks.length === 0) return;
    if (!liveBanks.some((b) => b.id === selectedBankId)) {
      setSelectedBankId(liveBanks[0].id);
    }
  }, [liveBanks, selectedBankId]);

  const parsedTradeAmount = React.useMemo(() => {
    const n = parseLocaleNumber(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  const comparison = React.useMemo(() => {
    return buildLiveBankComparison({
      currency: selectedCurrency,
      tradeAmount: parsedTradeAmount,
      banks: banksData?.banks ?? [],
      customQuotes: customQuotes[selectedCurrency],
    });
  }, [banksData, selectedCurrency, parsedTradeAmount, customQuotes]);

  const activeBankForAllCurrencies = React.useMemo(() => {
    return (
      liveBanks.find((b) => b.id === selectedBankId) ?? liveBanks[0] ?? null
    );
  }, [liveBanks, selectedBankId]);

  const startManualInput = (row: BankComparisonRow) => {
    setEditingBankId(row.id);
    setDraftBuy(row.buyTransfer !== null ? String(row.buyTransfer) : "");
    setDraftSell(row.sell !== null ? String(row.sell) : "");
    setEditError(null);
  };

  const cancelManualInput = () => {
    setEditingBankId(null);
    setEditError(null);
  };

  const saveManualInput = (bankId: CommercialBankId) => {
    const buyVal = parseLocaleNumber(draftBuy);
    const sellVal = parseLocaleNumber(draftSell);
    const check = validateCustomBankQuote(buyVal, sellVal);

    if (!check.valid) {
      setEditError(check.error);
      return;
    }

    setCustomQuotes((prev) => ({
      ...prev,
      [selectedCurrency]: {
        ...(prev[selectedCurrency] ?? {}),
        [bankId]: {
          buyTransfer: buyVal,
          sell: sellVal,
        },
      },
    }));
    setEditingBankId(null);
    setEditError(null);
  };

  const clearManualQuote = (bankId: CommercialBankId) => {
    setCustomQuotes((prev) => {
      const nextForCcy = { ...(prev[selectedCurrency] ?? {}) };
      delete nextForCcy[bankId];
      return {
        ...prev,
        [selectedCurrency]: nextForCcy,
      };
    });
    if (editingBankId === bankId) {
      setEditingBankId(null);
      setEditError(null);
    }
  };

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      {/* TIÊU ĐỀ THẺ DUY NHẤT + BADGE LIVE + GIỜ CẬP NHẬT + NÚT LÀM MỚI */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Tỷ giá ngân hàng thương mại hôm nay
            </h2>
            {banksData && banksData.liveCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live · {banksData.liveCount}/{banksData.totalBanks} ngân hàng
              </span>
            ) : loading ? (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Đang kết nối nguồn Live...
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300">
                Tạm gián đoạn
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {banksData
              ? `Cập nhật: ${banksData.updatedAtDisplayVi} · Đơn vị: VND`
              : "Tỷ giá mua chuyển khoản và giá bán ra thực tế từ ngân hàng Việt Nam"}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#2563EB]/50 hover:text-[#2563EB] disabled:opacity-60 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", loading && "animate-spin")}
          />
          Làm mới
        </button>
      </div>

      {/* 2 TAB CHUYỂN ĐỔI RÕ RÀNG */}
      <div
        className="inline-flex w-full sm:w-auto items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/80"
        role="tablist"
        aria-label="Chế độ xem tỷ giá ngân hàng"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "compare"}
          onClick={() => setActiveTab("compare")}
          className={cn(
            "flex-1 sm:flex-initial rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "compare"
              ? "bg-[#2563EB] text-white shadow-2xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          )}
        >
          So sánh ngân hàng
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "all-currencies"}
          onClick={() => setActiveTab("all-currencies")}
          className={cn(
            "flex-1 sm:flex-initial rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "all-currencies"
              ? "bg-[#2563EB] text-white shadow-2xs"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          )}
        >
          Đủ 5 ngoại tệ
        </button>
      </div>

      {/* TRẠNG THÁI TẢI / LỖI TỔNG */}
      {loading && !banksData ? (
        <LoadingState variant="table" />
      ) : error && !banksData ? (
        <ErrorState
          title="Chưa kết nối được nguồn tỷ giá ngân hàng Live"
          description={error}
          onRetry={onRefresh}
        />
      ) : activeTab === "compare" ? (
        /* ==================== TAB 1: SO SÁNH NGÂN HÀNG ==================== */
        <div className="space-y-4">
          {/* Hàng điều khiển gọn: chọn ngoại tệ + Quy mô giao dịch */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
              role="group"
              aria-label="Chọn nhanh ngoại tệ so sánh"
            >
              {COMPARISON_CURRENCIES.map((c) => {
                const active = selectedCurrency === c.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => onSelectCurrency(c.code)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                      active
                        ? "bg-[#2563EB] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    )}
                  >
                    {c.code}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="bank-trade-amount"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                Quy mô giao dịch:
              </label>
              <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-white focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-800/80">
                <Input
                  id="bank-trade-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setHasCustomAmount(true);
                  }}
                  aria-label="Quy mô giao dịch thử"
                  className="h-8 w-24 sm:w-28 border-0 bg-transparent text-right text-xs font-semibold text-slate-900 shadow-none focus:ring-0 tabular-nums dark:bg-transparent dark:text-white"
                />
                <span className="border-l border-[#E2E8F0] px-2 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  {selectedCurrency}
                </span>
              </div>
            </div>
          </div>

          {editError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{editError}</span>
            </div>
          )}

          {/* BẢNG DESKTOP / TABLET (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                  <th className="py-2 pr-1.5">Ngân hàng</th>
                  <th className="py-2 px-1.5 text-right whitespace-nowrap">
                    Mua CK
                  </th>
                  <th className="py-2 px-1.5 text-right whitespace-nowrap">
                    Giá bán ra
                  </th>
                  <th className="py-2 px-1.5 text-right whitespace-nowrap">
                    Spread
                  </th>
                  <th className="py-2 pl-1.5 text-left whitespace-nowrap">
                    Đánh giá
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {comparison.rows.map((row) => {
                  const isEditing = editingBankId === row.id;
                  const spreadPill = getSpreadPill(
                    row.spreadPercent,
                    row.spreadLevel
                  );
                  const shortTime =
                    row.updatedAtDisplayVi.split("·")[1]?.trim() ??
                    row.updatedAtDisplayVi;

                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        "transition-colors",
                        row.isBestSell
                          ? "bg-teal-50/45 dark:bg-teal-950/20"
                          : row.isBestBuy
                            ? "bg-blue-50/35 dark:bg-blue-950/20"
                            : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      )}
                    >
                      {/* Ngân hàng + Live badge gọn 2 dòng để không chiếm bề ngang */}
                      <td className="py-2.5 pr-1.5 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                            {row.name}
                          </span>
                          <div className="flex items-center gap-1">
                            {renderSourceTag(row.source)}
                            {row.source === "live" && (
                              <span className="text-[10px] text-slate-400 dark:text-slate-400 tabular-nums">
                                {shortTime}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Nếu đang sửa thủ công */}
                      {isEditing ? (
                        <>
                          <td className="py-2.5 px-1.5 text-right">
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={draftBuy}
                              onChange={(e) => setDraftBuy(e.target.value)}
                              aria-label={`Mua chuyển khoản ${row.name}`}
                              className="ml-auto h-8 w-20 text-right text-xs font-semibold tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 text-right">
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={draftSell}
                              onChange={(e) => setDraftSell(e.target.value)}
                              aria-label={`Giá bán ra ${row.name}`}
                              className="ml-auto h-8 w-20 text-right text-xs font-semibold tabular-nums"
                            />
                          </td>
                          <td colSpan={2} className="py-2.5 pl-1.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => saveManualInput(row.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={cancelManualInput}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                Hủy
                              </button>
                            </div>
                          </td>
                        </>
                      ) : row.source === "unavailable" ? (
                        /* Ngân hàng tạm thời chưa kết nối được Live: tuyệt đối không bịa số */
                        <td colSpan={4} className="py-2.5 pl-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              Chưa kết nối được nguồn live
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={onRefresh}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#2563EB]/50 hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Thử lại
                              </button>
                              <button
                                type="button"
                                onClick={() => startManualInput(row)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-100/70 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                Nhập báo giá
                              </button>
                            </div>
                          </div>
                        </td>
                      ) : (
                        /* Dữ liệu Live (hoặc người dùng đã tự nhập) */
                        <>
                          {/* Mua chuyển khoản */}
                          <td className="py-2.5 px-1.5 text-right whitespace-nowrap">
                            <span
                              className={cn(
                                "text-xs sm:text-[13px] tabular-nums",
                                row.isBestBuy
                                  ? "font-bold text-[#2563EB] dark:text-blue-400"
                                  : "font-medium text-slate-800 dark:text-slate-200"
                              )}
                            >
                              {row.buyTransfer !== null
                                ? `${formatExchangeRate(row.buyTransfer, "VND")} ₫`
                                : "—"}
                            </span>
                          </td>

                          {/* Giá bán ra */}
                          <td className="py-2.5 px-1.5 text-right whitespace-nowrap">
                            <span
                              className={cn(
                                "text-xs sm:text-[13px] font-bold tabular-nums",
                                row.isBestSell
                                  ? "text-[#0D9488] dark:text-teal-300"
                                  : "text-slate-900 dark:text-white"
                              )}
                            >
                              {row.sell !== null
                                ? `${formatExchangeRate(row.sell, "VND")} ₫`
                                : "—"}
                            </span>
                          </td>

                          {/* Chênh lệch (Spread) */}
                          <td className="py-2.5 px-1.5 text-right whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                                spreadPill.className
                              )}
                            >
                              {spreadPill.label}
                            </span>
                            {row.spreadVnd !== null && (
                              <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-400 tabular-nums">
                                +{formatExchangeRate(row.spreadVnd, "VND")} ₫
                              </div>
                            )}
                          </td>

                          {/* Đánh giá */}
                          <td className="py-2.5 pl-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              {row.isBestSell && (
                                <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10.5px] font-semibold text-teal-800 whitespace-nowrap dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-300">
                                  Bán rẻ nhất · Nhập khẩu
                                </span>
                              )}
                              {row.isBestBuy && (
                                <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700 whitespace-nowrap dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                                  Mua cao nhất · Xuất khẩu
                                </span>
                              )}
                              {!row.isBestSell && !row.isBestBuy && (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                                  Mức thị trường
                                </span>
                              )}
                              {row.source === "custom" && (
                                <button
                                  type="button"
                                  onClick={() => clearManualQuote(row.id)}
                                  title="Xóa báo giá tự nhập"
                                  aria-label={`Xóa báo giá tự nhập ${row.name}`}
                                  className="ml-1 inline-flex items-center rounded-md border border-slate-200 p-1 text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:hover:text-white cursor-pointer"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* DANH SÁCH THẺ RESPONSIVE CHO MOBILE (< md) */}
          <div className="space-y-2.5 md:hidden">
            {comparison.rows.map((row) => {
              const isEditing = editingBankId === row.id;
              const spreadPill = getSpreadPill(
                row.spreadPercent,
                row.spreadLevel
              );

              return (
                <div
                  key={row.id}
                  className={cn(
                    "rounded-xl border p-3.5 space-y-2.5",
                    row.isBestSell
                      ? "border-teal-200/80 bg-teal-50/40 dark:border-teal-900/70 dark:bg-teal-950/20"
                      : "border-[#E2E8F0] bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.name}
                      </span>
                      {renderSourceTag(row.source)}
                    </div>
                    {row.source === "live" && (
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {row.updatedAtDisplayVi}
                      </span>
                    )}
                    {row.source === "custom" && !isEditing && (
                      <button
                        type="button"
                        onClick={() => clearManualQuote(row.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Xóa
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            Mua CK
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
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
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
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={cancelManualInput}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => saveManualInput(row.id)}
                          className="rounded-lg bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white"
                        >
                          Lưu báo giá
                        </button>
                      </div>
                    </div>
                  ) : row.source === "unavailable" ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Chưa kết nối được nguồn live
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onRefresh}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Thử lại
                        </button>
                        <button
                          type="button"
                          onClick={() => startManualInput(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                        >
                          <Pencil className="h-3 w-3" />
                          Nhập báo giá
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Mua CK
                          </div>
                          <div
                            className={cn(
                              "mt-0.5 font-semibold tabular-nums",
                              row.isBestBuy
                                ? "text-[#2563EB] dark:text-blue-400 font-bold"
                                : "text-slate-900 dark:text-white"
                            )}
                          >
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
                          <div className="mt-0.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                                spreadPill.className
                              )}
                            >
                              {spreadPill.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      {(row.isBestSell || row.isBestBuy) && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {row.isBestSell && (
                            <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-300">
                              Bán rẻ nhất · Nhập khẩu
                            </span>
                          )}
                          {row.isBestBuy && (
                            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
                              Mua cao nhất · Xuất khẩu
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* DẢI TÓM TẮT NGẮN GỌN NGAY DƯỚI BẢNG */}
          <div className="rounded-xl border border-teal-200/80 bg-[#F0FDFA]/70 px-4 py-3 dark:border-teal-900/70 dark:bg-teal-950/30">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400 mt-0.5" />
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                {comparison.validBankCount >= 2 &&
                comparison.bestSellBank &&
                comparison.worstSellBank &&
                comparison.tradeAmount > 0 ? (
                  comparison.importSavingsVnd > 0 ? (
                    <>
                      Với giao dịch{" "}
                      <strong className="tabular-nums">
                        {Math.round(comparison.tradeAmount).toLocaleString(
                          "vi-VN"
                        )}{" "}
                        {selectedCurrency}
                      </strong>
                      , chọn <strong>{comparison.bestSellBank.name}</strong>{" "}
                      giúp tiết kiệm{" "}
                      <strong className="text-[#0D9488] dark:text-teal-300 tabular-nums">
                        {formatSavingsVndVi(comparison.importSavingsVnd)}
                      </strong>{" "}
                      so với mức bán cao nhất ({comparison.worstSellBank.name}).
                    </>
                  ) : (
                    <>
                      Với giao dịch{" "}
                      <strong className="tabular-nums">
                        {Math.round(comparison.tradeAmount).toLocaleString(
                          "vi-VN"
                        )}{" "}
                        {selectedCurrency}
                      </strong>
                      , giá bán ra giữa các ngân hàng hiện đang ngang nhau
                      (chênh lệch <strong className="tabular-nums">0 ₫</strong>
                      ).
                    </>
                  )
                ) : comparison.validBankCount === 1 &&
                  comparison.bestSellBank &&
                  comparison.bestSellBank.sell !== null ? (
                  <>
                    Hiện có{" "}
                    <strong>{comparison.bestSellBank.name} (Live)</strong> niêm
                    yết giá bán{" "}
                    <strong className="tabular-nums">
                      {formatExchangeRate(comparison.bestSellBank.sell, "VND")}{" "}
                      ₫/{selectedCurrency}
                    </strong>
                    {comparison.singleBankTotalVnd !== null && (
                      <>
                        {" "}
                        — quy đổi{" "}
                        <strong className="tabular-nums">
                          {Math.round(comparison.tradeAmount).toLocaleString(
                            "vi-VN"
                          )}{" "}
                          {selectedCurrency}
                        </strong>{" "}
                        tương đương{" "}
                        <strong className="text-[#2563EB] dark:text-blue-400 tabular-nums">
                          {formatVnd(comparison.singleBankTotalVnd)}
                        </strong>
                        .
                      </>
                    )}
                  </>
                ) : (
                  <>
                    Nhập quy mô giao dịch lớn hơn 0 hoặc bấm{" "}
                    <strong>Làm mới</strong> để so sánh tỷ giá thực tế giữa các
                    ngân hàng.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== TAB 2: ĐỦ 5 NGOẠI TỆ ==================== */
        <div className="space-y-4">
          {liveBanks.length === 0 ? (
            <ErrorState
              title="Chưa có ngân hàng nào kết nối Live"
              description="Vui lòng bấm Thử lại để cập nhật bảng tỷ giá 5 ngoại tệ."
              onRetry={onRefresh}
            />
          ) : (
            <>
              {/* Bộ chọn ngân hàng đang có dữ liệu Live */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
                  role="group"
                  aria-label="Chọn ngân hàng xem đủ 5 ngoại tệ"
                >
                  {liveBanks.map((bank) => {
                    const active =
                      activeBankForAllCurrencies?.id === bank.id;
                    return (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => setSelectedBankId(bank.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                          active
                            ? "bg-[#2563EB] text-white shadow-2xs"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        )}
                      >
                        {bank.name}
                      </button>
                    );
                  })}
                </div>

                {activeBankForAllCurrencies && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Cập nhật {activeBankForAllCurrencies.name}:{" "}
                    {activeBankForAllCurrencies.updatedAtDisplayVi}
                  </span>
                )}
              </div>

              {/* Bảng đủ 5 đồng tiền USD, EUR, CNY, JPY, KRW */}
              {activeBankForAllCurrencies && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                        <th className="py-2 pr-2">Ngoại tệ</th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">
                          Mua CK
                        </th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">
                          Giá bán ra
                        </th>
                        <th className="py-2 pl-2 text-right whitespace-nowrap">
                          Chênh lệch (Spread)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {BANK_TARGET_CURRENCIES.map((c) => {
                        const item = activeBankForAllCurrencies.rates[c.code];
                        const isSelected = selectedCurrency === c.code;
                        const spreadPill = getSpreadPill(
                          item?.spreadPercent ?? null,
                          item?.spreadLevel ?? "unknown"
                        );

                        return (
                          <tr
                            key={c.code}
                            onClick={() => onSelectCurrency(c.code)}
                            className={cn(
                              "cursor-pointer transition-colors",
                              isSelected
                                ? "bg-blue-50/60 dark:bg-blue-950/30"
                                : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                            )}
                          >
                            <td className="py-3 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                  {CURRENCY_FLAGS[c.code]}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                      {c.code}
                                    </span>
                                    {isSelected && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    {c.nameVi}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-2 text-right whitespace-nowrap">
                              <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                                {item?.buyTransfer !== null &&
                                item?.buyTransfer !== undefined
                                  ? `${formatExchangeRate(item.buyTransfer, "VND")} ₫`
                                  : "—"}
                              </span>
                            </td>

                            <td className="py-3 px-2 text-right whitespace-nowrap">
                              <div className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                                {item?.sell !== null && item?.sell !== undefined
                                  ? `${formatExchangeRate(item.sell, "VND")} ₫`
                                  : "—"}
                              </div>
                              <div className="text-[10px] font-medium text-[#2563EB]/80 dark:text-blue-400/80">
                                Doanh nghiệp trả
                              </div>
                            </td>

                            <td className="py-3 pl-2 text-right whitespace-nowrap">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                                  spreadPill.className
                                )}
                              >
                                {spreadPill.label}
                              </span>
                              {item?.spreadVnd !== null &&
                                item?.spreadVnd !== undefined && (
                                  <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                                    +{formatExchangeRate(item.spreadVnd, "VND")}{" "}
                                    ₫
                                  </div>
                                )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Giải thích nhanh cho doanh nghiệp */}
              <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex items-start gap-2">
                  <Lightbulb className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400 mt-0.5" />
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      Mẹo đọc nhanh:{" "}
                    </strong>
                    <strong>Giá bán ra</strong> là mức doanh nghiệp trả khi mua
                    ngoại tệ nhập khẩu; <strong>Mua CK</strong> là mức doanh
                    nghiệp xuất khẩu thu về khi bán ngoại tệ cho ngân hàng.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
