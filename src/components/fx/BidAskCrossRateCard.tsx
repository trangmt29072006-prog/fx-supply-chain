"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/States";
import {
  BID_ASK_QUICK_EXAMPLES,
  calculateBidAskCrossRate,
  convertBusinessCrossAmount,
  formatBidAskNumber,
  getPairLabels,
  type BidAskQuickExample,
  type BusinessTradeDirection,
  type CrossRateQuotingType,
} from "@/lib/calculations/bidAskCrossRate";
import type {
  VcbExtendedRateItem,
  VcbRatesResponse,
} from "@/lib/fx/vcbService";
import { formatExchangeRate } from "@/lib/calculations";
import { cn } from "@/lib/utils";

type CrossRateMode = "vcb_live" | "custom";

const QUOTING_TYPE_OPTIONS: ReadonlyArray<{
  value: CrossRateQuotingType;
  label: string;
  hint: string;
}> = [
  {
    value: "direct_direct",
    label: "1. Hai đồng trực tiếp",
    hint: "Biết A/C và B/C",
  },
  {
    value: "indirect_indirect",
    label: "2. Hai đồng gián tiếp",
    hint: "Biết C/A và C/B",
  },
  {
    value: "mixed_direct_indirect",
    label: "3. Trực tiếp & Gián tiếp",
    hint: "Biết A/C và C/B",
  },
];

function parseNumericInput(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(/,/g, ".");
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

export interface BidAskCrossRateCardProps {
  vcbData: VcbRatesResponse | null;
  vcbLoading: boolean;
  vcbError: string | null;
  onRetryVcb: () => void;
}

export function BidAskCrossRateCard({
  vcbData,
  vcbLoading,
  vcbError,
  onRetryVcb,
}: BidAskCrossRateCardProps) {
  const [mode, setMode] = React.useState<CrossRateMode>("vcb_live");

  // Chế độ A: Tự động từ Vietcombank Live (trung gian C = VND)
  const [vcbCurrencyA, setVcbCurrencyA] = React.useState<string>("EUR");
  const [vcbCurrencyB, setVcbCurrencyB] = React.useState<string>("USD");

  // Chế độ B: Nhập tùy chỉnh (3 dạng yết giá) — khởi tạo sẵn theo Ví dụ 1
  const [quotingType, setQuotingType] =
    React.useState<CrossRateQuotingType>("direct_direct");
  const [customA, setCustomA] = React.useState<string>("GBP");
  const [customB, setCustomB] = React.useState<string>("USD");
  const [customC, setCustomC] = React.useState<string>("VND");
  const [pair1Bid, setPair1Bid] = React.useState<string>("34120");
  const [pair1Ask, setPair1Ask] = React.useState<string>("34165");
  const [pair2Bid, setPair2Bid] = React.useState<string>("21210");
  const [pair2Ask, setPair2Ask] = React.useState<string>("21240");

  // Quy đổi thử cho doanh nghiệp
  const [tradeDirection, setTradeDirection] =
    React.useState<BusinessTradeDirection>("sell_A_for_B");
  const [tradeAmount, setTradeAmount] = React.useState<string>("10000");

  // Danh sách toàn bộ ngoại tệ Vietcombank có cả Mua CK (Bid) và Bán (Ask)
  const vcbOptions: VcbExtendedRateItem[] = React.useMemo(() => {
    if (!vcbData) return [];
    if (vcbData.allRates && vcbData.allRates.length > 0) {
      return vcbData.allRates;
    }
    return vcbData.rates
      .filter((r) => r.buyTransfer !== null && r.sell !== null)
      .map((r) => ({
        code: r.code,
        nameVi: r.nameVi,
        buyCash: r.buyCash,
        buyTransfer: r.buyTransfer as number,
        sell: r.sell as number,
      }));
  }, [vcbData]);

  const vcbQuoteA = React.useMemo(
    () => vcbOptions.find((r) => r.code === vcbCurrencyA) ?? null,
    [vcbOptions, vcbCurrencyA]
  );
  const vcbQuoteB = React.useMemo(
    () => vcbOptions.find((r) => r.code === vcbCurrencyB) ?? null,
    [vcbOptions, vcbCurrencyB]
  );

  const handleSwapVcb = () => {
    setVcbCurrencyA(vcbCurrencyB);
    setVcbCurrencyB(vcbCurrencyA);
  };

  const handleApplyExample = (ex: BidAskQuickExample) => {
    setMode("custom");
    setQuotingType(ex.quotingType);
    setCustomA(ex.currencyA);
    setCustomB(ex.currencyB);
    setCustomC(ex.currencyC);
    setPair1Bid(ex.pair1Bid);
    setPair1Ask(ex.pair1Ask);
    setPair2Bid(ex.pair2Bid);
    setPair2Ask(ex.pair2Ask);
  };

  const customPairLabels = React.useMemo(
    () => getPairLabels(quotingType, customA, customB, customC),
    [quotingType, customA, customB, customC]
  );

  // Tính kết quả tỷ giá chéo Bid – Ask cho chế độ đang chọn
  const crossResult = React.useMemo(() => {
    if (mode === "vcb_live") {
      if (!vcbQuoteA || !vcbQuoteB) return null;
      return calculateBidAskCrossRate({
        quotingType: "direct_direct",
        currencyA: vcbQuoteA.code,
        currencyB: vcbQuoteB.code,
        currencyC: "VND",
        pair1Bid: vcbQuoteA.buyTransfer,
        pair1Ask: vcbQuoteA.sell,
        pair2Bid: vcbQuoteB.buyTransfer,
        pair2Ask: vcbQuoteB.sell,
      });
    }

    return calculateBidAskCrossRate({
      quotingType,
      currencyA: customA,
      currencyB: customB,
      currencyC: customC,
      pair1Bid: parseNumericInput(pair1Bid),
      pair1Ask: parseNumericInput(pair1Ask),
      pair2Bid: parseNumericInput(pair2Bid),
      pair2Ask: parseNumericInput(pair2Ask),
    });
  }, [
    mode,
    vcbQuoteA,
    vcbQuoteB,
    quotingType,
    customA,
    customB,
    customC,
    pair1Bid,
    pair1Ask,
    pair2Bid,
    pair2Ask,
  ]);

  const fieldError = (field: string): string | undefined => {
    if (!crossResult || crossResult.ok) return undefined;
    return crossResult.errors.find((e) => e.field === field)?.message;
  };

  const businessConversion = React.useMemo(() => {
    if (!crossResult || !crossResult.ok) return null;
    return convertBusinessCrossAmount({
      amount: parseNumericInput(tradeAmount),
      direction: tradeDirection,
      cross: crossResult,
    });
  }, [crossResult, tradeAmount, tradeDirection]);

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      {/* Đầu khu vực: Tiêu đề + Tab 2 chế độ */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Tính tỷ giá chéo (Bid – Ask)
            </h2>
            {mode === "vcb_live" && vcbData?.isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857] dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300 tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                Vietcombank Live · {vcbData.updatedAtDisplayVi}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tính tỷ giá mua (Bid), tỷ giá bán (Ask) và chênh lệch Spread cho các cặp ngoại tệ chéo theo 3 dạng yết giá chuẩn.
          </p>
        </div>

        {/* 2 Tab chuyển chế độ */}
        <div
          className="inline-flex flex-wrap items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800 self-start"
          role="tablist"
          aria-label="Chọn chế độ tính tỷ giá chéo"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "vcb_live"}
            onClick={() => setMode("vcb_live")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
              mode === "vcb_live"
                ? "bg-[#2563EB] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            Tính tự động từ Vietcombank Live
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "custom"}
            onClick={() => setMode("custom")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
              mode === "custom"
                ? "bg-[#2563EB] text-white shadow-2xs"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            Nhập tỷ giá tùy chỉnh (3 dạng)
          </button>
        </div>
      </div>

      {/* Bố cục 2 cột: Trái nhập thông số · Phải kết quả trực quan & Quy đổi thử */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* CỘT TRÁI (6/12): Thông số đầu vào */}
        <div className="xl:col-span-6 space-y-4">
          {mode === "vcb_live" ? (
            vcbLoading ? (
              <LoadingState variant="table" />
            ) : vcbError ? (
              <ErrorState
                title="Không thể tải danh sách ngoại tệ Vietcombank"
                description={vcbError}
                onRetry={onRetryVcb}
              />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                  <div>
                    <label
                      htmlFor="vcb-cross-a"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Đồng tiền yết giá (A)
                    </label>
                    <Select
                      id="vcb-cross-a"
                      value={vcbCurrencyA}
                      onChange={(e) => setVcbCurrencyA(e.target.value)}
                    >
                      {vcbOptions.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.code} — {item.nameVi}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex justify-center pb-0.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleSwapVcb}
                      title="Đảo chiều cặp A/B"
                      aria-label="Đảo chiều đồng tiền A và B"
                      className="h-10 w-full sm:w-10 px-0"
                    >
                      <ArrowLeftRight className="h-4 w-4 text-slate-700 dark:text-slate-200" />
                    </Button>
                  </div>

                  <div>
                    <label
                      htmlFor="vcb-cross-b"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Đồng tiền định giá (B)
                    </label>
                    <Select
                      id="vcb-cross-b"
                      value={vcbCurrencyB}
                      onChange={(e) => setVcbCurrencyB(e.target.value)}
                    >
                      {vcbOptions.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.code} — {item.nameVi}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Bảng hiển thị 2 cặp tỷ giá nguồn từ Vietcombank đang dùng */}
                {vcbQuoteA && vcbQuoteB && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>Dữ liệu nguồn Vietcombank (Trung gian C = VND)</span>
                      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Công thức 1: A/VND &amp; B/VND
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {vcbQuoteA.code}/VND
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>Mua CK (Bid):</span>
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {formatExchangeRate(vcbQuoteA.buyTransfer, "VND")} ₫
                          </strong>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>Bán ra (Ask):</span>
                          <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
                            {formatExchangeRate(vcbQuoteA.sell, "VND")} ₫
                          </strong>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {vcbQuoteB.code}/VND
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>Mua CK (Bid):</span>
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {formatExchangeRate(vcbQuoteB.buyTransfer, "VND")} ₫
                          </strong>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          <span>Bán ra (Ask):</span>
                          <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
                            {formatExchangeRate(vcbQuoteB.sell, "VND")} ₫
                          </strong>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Lấy <strong>Mua chuyển khoản</strong> làm Tỷ giá mua (Bid)
                      và <strong>Giá bán ra</strong> làm Tỷ giá bán (Ask) trực
                      tiếp từ nguồn Vietcombank.
                    </p>
                  </div>
                )}
              </div>
            )
          ) : (
            /* CHẾ ĐỘ B: NHẬP TỶ GIÁ TÙY CHỈNH (3 DẠNG YẾT GIÁ + 3 VÍ DỤ NHANH) */
            <div className="space-y-4">
              {/* 3 nút Ví dụ nhanh */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Ví dụ nhanh (nhấn để nạp số liệu chuẩn):
                </div>
                <div className="flex flex-wrap gap-2">
                  {BID_ASK_QUICK_EXAMPLES.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleApplyExample(ex)}
                      title={ex.description}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      <Calculator className="h-3.5 w-3.5 shrink-0" />
                      <span>{ex.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Chọn 1 trong 3 dạng yết giá */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Chọn dạng yết giá đầu vào
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {QUOTING_TYPE_OPTIONS.map((opt) => {
                    const active = quotingType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setQuotingType(opt.value)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer",
                          active
                            ? "border-[#2563EB] bg-blue-50/60 text-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white"
                            : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        )}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 ô mã tiền tệ A, B, C */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="custom-curr-a"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Đồng A (Yết giá)
                  </label>
                  <Input
                    id="custom-curr-a"
                    value={customA}
                    maxLength={6}
                    onChange={(e) => setCustomA(e.target.value.toUpperCase())}
                    placeholder="VD: GBP"
                    className="h-9 uppercase font-semibold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-curr-b"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Đồng B (Định giá)
                  </label>
                  <Input
                    id="custom-curr-b"
                    value={customB}
                    maxLength={6}
                    onChange={(e) => setCustomB(e.target.value.toUpperCase())}
                    placeholder="VD: USD"
                    className="h-9 uppercase font-semibold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-curr-c"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Đồng C (Trung gian)
                  </label>
                  <Input
                    id="custom-curr-c"
                    value={customC}
                    maxLength={6}
                    onChange={(e) => setCustomC(e.target.value.toUpperCase())}
                    placeholder="VD: VND"
                    className="h-9 uppercase font-semibold"
                  />
                </div>
              </div>

              {/* 2 cặp số liệu Mua (Bid) – Bán (Ask) */}
              <div className="space-y-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Cặp 1: {customPairLabels.pair1Label}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pair1-bid"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Tỷ giá mua (Bid)
                      </label>
                      <Input
                        id="pair1-bid"
                        type="text"
                        inputMode="decimal"
                        value={pair1Bid}
                        onChange={(e) => setPair1Bid(e.target.value)}
                        className="h-9 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pair1-ask"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Tỷ giá bán (Ask)
                      </label>
                      <Input
                        id="pair1-ask"
                        type="text"
                        inputMode="decimal"
                        value={pair1Ask}
                        onChange={(e) => setPair1Ask(e.target.value)}
                        className={cn(
                          "h-9 bg-white dark:bg-slate-900 tabular-nums",
                          fieldError("pair1Ask") &&
                            "border-[#EF4444] focus:border-[#EF4444] focus:ring-red-500/20"
                        )}
                      />
                    </div>
                  </div>
                  {(fieldError("pair1Bid") || fieldError("pair1Ask")) && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                      {fieldError("pair1Ask") ?? fieldError("pair1Bid")}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Cặp 2: {customPairLabels.pair2Label}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pair2-bid"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Tỷ giá mua (Bid)
                      </label>
                      <Input
                        id="pair2-bid"
                        type="text"
                        inputMode="decimal"
                        value={pair2Bid}
                        onChange={(e) => setPair2Bid(e.target.value)}
                        className="h-9 bg-white dark:bg-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pair2-ask"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Tỷ giá bán (Ask)
                      </label>
                      <Input
                        id="pair2-ask"
                        type="text"
                        inputMode="decimal"
                        value={pair2Ask}
                        onChange={(e) => setPair2Ask(e.target.value)}
                        className={cn(
                          "h-9 bg-white dark:bg-slate-900 tabular-nums",
                          fieldError("pair2Ask") &&
                            "border-[#EF4444] focus:border-[#EF4444] focus:ring-red-500/20"
                        )}
                      />
                    </div>
                  </div>
                  {(fieldError("pair2Bid") || fieldError("pair2Ask")) && (
                    <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">
                      {fieldError("pair2Ask") ?? fieldError("pair2Bid")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CỘT PHẢI (6/12): 3 Ô SỐ LIỆU LỚN + CÔNG THỨC & BƯỚC TÍNH + QUY ĐỔI THỬ */}
        <div className="xl:col-span-6 space-y-4">
          {!crossResult ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Đang chờ dữ liệu tỷ giá để tính tỷ giá chéo...
            </div>
          ) : !crossResult.ok ? (
            <div
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-3 dark:border-red-900/70 dark:bg-red-950/40"
              role="alert"
            >
              <AlertCircle className="h-5 w-5 shrink-0 text-[#EF4444] mt-0.5" />
              <div className="space-y-1 text-xs text-red-900 dark:text-red-200">
                <div className="font-semibold">
                  Không thể tính tỷ giá chéo — vui lòng kiểm tra lại số liệu
                </div>
                <ul className="list-disc pl-4 space-y-1">
                  {crossResult.errors.map((err, idx) => (
                    <li key={`${err.field}-${idx}`}>{err.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <>
              {/* 3 Ô SỐ LIỆU LỚN SẮC NÉT (sans-serif + tabular-nums) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA]/70 p-4 dark:border-teal-900/70 dark:bg-teal-950/35">
                  <div className="text-xs font-medium text-[#0F766E] dark:text-teal-300">
                    Tỷ giá mua (Bid) {crossResult.targetPairLabel}
                  </div>
                  <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {formatBidAskNumber(
                      crossResult.bid,
                      crossResult.displayDecimals
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    1 {crossResult.currencyA} → {crossResult.currencyB}
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 dark:border-blue-900/70 dark:bg-blue-950/35">
                  <div className="text-xs font-medium text-[#2563EB] dark:text-blue-300">
                    Tỷ giá bán (Ask) {crossResult.targetPairLabel}
                  </div>
                  <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {formatBidAskNumber(
                      crossResult.ask,
                      crossResult.displayDecimals
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    1 {crossResult.currencyA} → {crossResult.currencyB}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Bid – Ask Spread
                  </div>
                  <div className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {formatBidAskNumber(
                      crossResult.spreadAbs,
                      crossResult.displayDecimals
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                    +{crossResult.spreadPercent.toLocaleString("vi-VN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    % chênh lệch
                  </div>
                </div>
              </div>

              {/* Hộp Công thức & bước tính minh bạch */}
              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <CheckCircle2 className="h-4 w-4 text-[#0D9488] shrink-0" />
                  <span>Công thức &amp; bước tính ({crossResult.targetPairLabel})</span>
                </div>

                <div className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 tabular-nums">
                  <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <div className="font-semibold text-[#0F766E] dark:text-teal-300">
                      {crossResult.bidFormulaSymbolic}
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                      = {crossResult.bidFormulaSubstituted}{" "}
                      {crossResult.currencyB}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
                    <div className="font-semibold text-[#2563EB] dark:text-blue-400">
                      {crossResult.askFormulaSymbolic}
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                      = {crossResult.askFormulaSubstituted}{" "}
                      {crossResult.currencyB}
                    </div>
                  </div>
                </div>
              </div>

              {/* Thanh nhỏ Quy đổi thử cho doanh nghiệp */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Quy đổi thử cho doanh nghiệp
                </div>

                {/* Chọn chiều giao dịch */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setTradeDirection("sell_A_for_B")}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      tradeDirection === "sell_A_for_B"
                        ? "border-[#0D9488] bg-[#F0FDFA] text-[#0F766E] dark:border-teal-600 dark:bg-teal-950/50 dark:text-teal-200"
                        : "border-[#E2E8F0] bg-slate-50/70 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    Doanh nghiệp bán <strong>{crossResult.currencyA}</strong> lấy{" "}
                    <strong>{crossResult.currencyB}</strong>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Áp dụng: × Tỷ giá mua (Bid)
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTradeDirection("sell_B_for_A")}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      tradeDirection === "sell_B_for_A"
                        ? "border-[#2563EB] bg-blue-50/70 text-[#1D4ED8] dark:border-blue-600 dark:bg-blue-950/50 dark:text-blue-200"
                        : "border-[#E2E8F0] bg-slate-50/70 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    Doanh nghiệp bán <strong>{crossResult.currencyB}</strong> để mua{" "}
                    <strong>{crossResult.currencyA}</strong>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Áp dụng: ÷ Tỷ giá bán (Ask)
                    </div>
                  </button>
                </div>

                {/* Ô nhập số tiền & kết quả nhận được */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50/80 dark:border-slate-700 dark:bg-slate-800/70 sm:w-48 shrink-0">
                    <Input
                      id="cross-trade-amount"
                      type="text"
                      inputMode="decimal"
                      value={tradeAmount}
                      onChange={(e) => setTradeAmount(e.target.value)}
                      aria-label="Số tiền cần quy đổi thử"
                      className="h-9.5 border-0 bg-transparent text-sm font-semibold shadow-none focus:ring-0 tabular-nums dark:bg-transparent"
                    />
                    <span className="pr-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                      {tradeDirection === "sell_A_for_B"
                        ? crossResult.currencyA
                        : crossResult.currencyB}
                    </span>
                  </div>

                  <div className="flex-1 rounded-xl border border-blue-200/70 bg-blue-50/50 px-3.5 py-2 dark:border-blue-900/70 dark:bg-blue-950/35">
                    {businessConversion && businessConversion.valid ? (
                      <>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Số tiền {businessConversion.outputCurrency} nhận được:
                        </div>
                        <div className="text-base font-bold text-[#2563EB] dark:text-blue-300 tabular-nums">
                          {businessConversion.outputAmount.toLocaleString(
                            "vi-VN",
                            {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }
                          )}{" "}
                          {businessConversion.outputCurrency}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Nhập số tiền lớn hơn 0 để xem kết quả quy đổi.
                      </div>
                    )}
                  </div>
                </div>

                {businessConversion && businessConversion.valid && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Phép tính ({businessConversion.appliedRateLabel}):{" "}
                    <strong className="font-medium text-slate-700 dark:text-slate-200">
                      {businessConversion.formulaText}
                    </strong>
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
