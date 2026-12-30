"use client";

import * as React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { FxTrendChart } from "@/components/charts/FxTrendChart";
import { BankComparisonCard } from "@/components/fx/BankComparisonCard";
import { BidAskCrossRateCard } from "@/components/fx/BidAskCrossRateCard";
import { CurrencyConverterCard } from "@/components/fx/CurrencyConverterCard";
import { FxSourceMetaBar } from "@/components/fx/FxSourceMetaBar";
import {
  useFxHistory,
  useFxLatestRates,
  useFxSupportedCurrencies,
  useVcbRates,
} from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import type { VcbRateItem, VcbSupportedCode } from "@/lib/fx/vcbService";
import {
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundVnd,
} from "@/lib/calculations";
import { cn } from "@/lib/utils";

const PRIMARY_VND_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
] as const;

const CURRENCY_META: Record<
  VcbSupportedCode,
  { nameVi: string; shortFlag: string; badgeBg: string }
> = {
  USD: {
    nameVi: "Đô la Mỹ",
    shortFlag: "US",
    badgeBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  EUR: {
    nameVi: "Đồng Euro",
    shortFlag: "EU",
    badgeBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  CNY: {
    nameVi: "Nhân dân tệ",
    shortFlag: "CN",
    badgeBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  JPY: {
    nameVi: "Yên Nhật",
    shortFlag: "JP",
    badgeBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  KRW: {
    nameVi: "Won Hàn Quốc",
    shortFlag: "KR",
    badgeBg:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
};

const TIMEFRAME_PILLS = [
  { days: 7, label: "7N", title: "7 ngày" },
  { days: 30, label: "1T", title: "30 ngày" },
  { days: 90, label: "3T", title: "90 ngày" },
] as const;

function parseNumericAmount(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(/,/g, ".");
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function spreadBadgeProps(item: VcbRateItem): {
  label: string;
  className: string;
} {
  if (item.spreadPercent === null) {
    return {
      label: "Không khả dụng",
      className:
        "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    };
  }
  const pctStr = `+${item.spreadPercent.toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

  if (item.spreadLevel === "low") {
    return {
      label: `${pctStr} · Thấp`,
      className:
        "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
    };
  }
  if (item.spreadLevel === "medium") {
    return {
      label: `${pctStr} · TB`,
      className:
        "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
    };
  }
  return {
    label: `${pctStr} · Cao`,
    className:
      "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/70",
  };
}

export default function ExchangeRatesPage() {
  const [selectedCurrency, setSelectedCurrency] =
    React.useState<VcbSupportedCode>("USD");
  const [selectedDays, setSelectedDays] = React.useState<number>(30);
  const [quickAmount, setQuickAmount] = React.useState<string>("10000");
  const [showAdvancedConverter, setShowAdvancedConverter] =
    React.useState(false);

  const vcbHook = useVcbRates();
  const latestRefHook = useFxLatestRates([...PRIMARY_VND_PAIRS]);
  const historyHook = useFxHistory(selectedCurrency, "VND", selectedDays);
  const currenciesHook = useFxSupportedCurrencies();

  const handleRefreshAll = () => {
    vcbHook.refresh();
    latestRefHook.refresh();
    historyHook.refresh();
  };

  // Bản ghi Vietcombank & tỷ giá tham chiếu Frankfurter của đồng tiền đang chọn
  const activeVcbRate = React.useMemo(() => {
    return (
      vcbHook.data?.rates.find((r) => r.code === selectedCurrency) ?? null
    );
  }, [vcbHook.data, selectedCurrency]);

  const activeRefQuote = React.useMemo(() => {
    return (
      latestRefHook.data?.quotes.find(
        (q) =>
          q.pair === `${selectedCurrency}/VND` &&
          q.status === "available" &&
          q.rate !== null
      ) ?? null
    );
  }, [latestRefHook.data, selectedCurrency]);

  // Thanh "Quy đổi nhanh" ưu tiên Giá bán Vietcombank Live; nếu VCB đang lỗi thì dùng tỷ giá tham chiếu Frankfurter kèm nhãn minh bạch
  const quickUnitRate = activeVcbRate?.sell ?? activeRefQuote?.rate ?? null;
  const quickRateSourceLabel = activeVcbRate?.sell
    ? "theo giá bán Vietcombank"
    : activeRefQuote?.rate
      ? "theo tỷ giá tham chiếu Frankfurter"
      : "đang tải tỷ giá";

  const parsedQuickAmount = parseNumericAmount(quickAmount);
  const convertedQuickVnd =
    quickUnitRate !== null ? roundVnd(parsedQuickAmount * quickUnitRate) : null;

  // Dữ liệu biểu đồ xu hướng 7N / 1T / 3T từ Frankfurter API v2
  const chartPoints = React.useMemo(() => {
    if (!historyHook.data || historyHook.data.status !== "available") return [];
    return historyHook.data.points.map((pt) => ({
      date: pt.displayDate,
      rate: pt.rate,
      average: pt.average,
    }));
  }, [historyHook.data]);

  const periodDelta = React.useMemo(() => {
    if (chartPoints.length < 2) return null;
    const first = chartPoints[0].rate;
    const last = chartPoints[chartPoints.length - 1].rate;
    if (!first) return null;
    const diff = last - first;
    const pct = (diff / first) * 100;
    return { diff, pct };
  }, [chartPoints]);

  // So sánh trực tiếp Tỷ giá liên ngân hàng (Frankfurter v2) vs Giá bán ra Vietcombank
  const comparisonInsight = React.useMemo(() => {
    const interbank = activeRefQuote?.rate ?? null;
    const vcbSell = activeVcbRate?.sell ?? null;
    if (interbank === null || vcbSell === null || interbank <= 0) return null;

    const diffVnd = vcbSell - interbank;
    const diffPct = (diffVnd / interbank) * 100;
    return {
      interbank,
      vcbSell,
      diffVnd,
      diffPct,
    };
  }, [activeRefQuote, activeVcbRate]);

  const activeTimeframeTitle =
    TIMEFRAME_PILLS.find((t) => t.days === selectedDays)?.title ?? "30 ngày";

  const simulatorHref = React.useMemo(() => {
    const params = new URLSearchParams({
      currency: selectedCurrency,
      amount: String(parsedQuickAmount > 0 ? parsedQuickAmount : 10000),
    });
    if (quickUnitRate !== null) {
      params.set("rate", String(quickUnitRate));
    }
    return `/risk-simulator?${params.toString()}`;
  }, [selectedCurrency, parsedQuickAmount, quickUnitRate]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tỷ giá ngoại tệ thực tế"
        description="Tỷ giá Vietcombank Live và tham chiếu Frankfurter v2."
        breadcrumbs={[{ label: "Tỷ giá ngoại tệ" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            {vcbHook.data?.isLive ? (
              <Badge variant="success" dot>
                Cập nhật tự động · Vietcombank Live
              </Badge>
            ) : vcbHook.loading ? (
              <Badge variant="neutral">Đang kết nối Vietcombank XML...</Badge>
            ) : (
              <Badge variant="warning">
                Vietcombank tạm gián đoạn · Dùng Frankfurter v2
              </Badge>
            )}
          </div>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshAll}
            disabled={vcbHook.loading || latestRefHook.loading}
            leftIcon={
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  (vcbHook.loading || latestRefHook.loading) && "animate-spin"
                )}
              />
            }
          >
            Làm mới tỷ giá
          </Button>
        }
      />

      {/* THANH QUY ĐỔI NHANH THEO GIÁ BÁN VIETCOMBANK LIVE (ẢNH 4) */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center flex-1">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              Quy đổi nhanh:
            </span>

            {/* Ô nhập số tiền + chọn ngoại tệ */}
            <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50/70 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-800/70">
              <Input
                id="quick-convert-amount"
                type="text"
                inputMode="decimal"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                aria-label="Số tiền ngoại tệ cần quy đổi"
                className="h-10 w-32 sm:w-36 border-0 bg-transparent font-mono text-sm font-bold text-slate-900 shadow-none focus:ring-0 dark:bg-transparent dark:text-white tabular-nums"
              />
              <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />
              <Select
                id="quick-convert-currency"
                value={selectedCurrency}
                onChange={(e) =>
                  setSelectedCurrency(e.target.value as VcbSupportedCode)
                }
                aria-label="Chọn ngoại tệ quy đổi nhanh"
                className="h-10 w-24 border-0 bg-transparent font-mono text-xs font-bold text-slate-900 shadow-none focus:ring-0 dark:bg-transparent dark:text-white"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="CNY">CNY</option>
                <option value="JPY">JPY</option>
                <option value="KRW">KRW</option>
              </Select>
            </div>

            <ArrowRight className="hidden sm:block h-4 w-4 text-slate-400 shrink-0" />

            {/* Ô kết quả quy đổi VND */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/60 px-3.5 h-10 min-w-[210px] dark:border-blue-900/70 dark:bg-blue-950/35">
              <span className="font-mono text-sm sm:text-base font-bold text-[#2563EB] dark:text-blue-400 tabular-nums whitespace-nowrap">
                {convertedQuickVnd !== null
                  ? formatVnd(convertedQuickVnd)
                  : "—"}
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 border border-[#E2E8F0] dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700">
                VND
              </span>
            </div>

            {/* Chú thích tỷ giá đang áp dụng */}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {quickUnitRate !== null ? (
                <>
                  {quickRateSourceLabel}:{" "}
                  <strong className="font-mono text-slate-800 dark:text-slate-200">
                    {formatExchangeRate(quickUnitRate, "VND")} ₫/{selectedCurrency}
                  </strong>
                </>
              ) : (
                "Đang tải tỷ giá quy đổi..."
              )}
            </span>
          </div>

          <LinkButton
            href={simulatorHref}
            variant="primary"
            size="md"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="shrink-0 whitespace-nowrap"
          >
            Mô phỏng rủi ro đơn này
          </LinkButton>
        </div>
      </Card>

      {/* BỐ CỤC 2 CỘT CHÍNH: Trái Bảng Vietcombank Live · Phải Biểu đồ 30 ngày & Nhận định */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* CỘT TRÁI (7/12): Bảng tỷ giá Vietcombank hôm nay */}
        <Card className="xl:col-span-7 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Bảng tỷ giá Vietcombank hôm nay
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Nguồn: Vietcombank (cập nhật tự động) · Đơn vị: VND
              </p>
            </div>

            {vcbHook.data && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <span>{vcbHook.data.updatedAtDisplayVi}</span>
              </div>
            )}
          </div>

          {vcbHook.loading ? (
            <LoadingState variant="table" />
          ) : vcbHook.error ? (
            <ErrorState
              title="Không thể tải bảng tỷ giá trực tiếp từ Vietcombank"
              description={vcbHook.error}
              onRetry={vcbHook.refresh}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">
                    <th className="py-2.5 pr-2">Ngoại tệ</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Mua CK
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Giá bán ra
                    </th>
                    <th className="py-2.5 pl-2 text-right whitespace-nowrap">
                      Chênh lệch (Spread)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {(vcbHook.data?.rates ?? []).map((item) => {
                    const meta = CURRENCY_META[item.code];
                    const isSelected = selectedCurrency === item.code;
                    const spreadBadge = spreadBadgeProps(item);

                    return (
                      <tr
                        key={item.code}
                        onClick={() => setSelectedCurrency(item.code)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isSelected
                            ? "bg-blue-50/60 dark:bg-blue-950/30"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                        )}
                      >
                        {/* Ngoại tệ */}
                        <td className="py-3 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold",
                                meta.badgeBg
                              )}
                            >
                              {meta.shortFlag}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                  {item.code}
                                </span>
                                {isSelected && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                {meta.nameVi}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Mua chuyển khoản */}
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                            {item.buyTransfer !== null
                              ? `${formatExchangeRate(item.buyTransfer, "VND")} ₫`
                              : "—"}
                          </span>
                        </td>

                        {/* Giá bán ra (Doanh nghiệp trả) — Làm nổi bật */}
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <div className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                            {item.sell !== null
                              ? `${formatExchangeRate(item.sell, "VND")} ₫`
                              : "—"}
                          </div>
                          <div className="text-[10px] font-medium text-[#2563EB]/80 dark:text-blue-400/80">
                            Doanh nghiệp trả
                          </div>
                        </td>

                        {/* Chênh lệch (Spread) */}
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                              spreadBadge.className
                            )}
                          >
                            {spreadBadge.label}
                          </span>
                          {item.spreadVnd !== null && (
                            <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-400 tabular-nums">
                              +{formatExchangeRate(item.spreadVnd, "VND")} ₫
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

          {/* Hộp Giải thích cho doanh nghiệp (giống ảnh 4) */}
          <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-start gap-2.5">
              <Lightbulb className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400 mt-0.5" />
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <strong className="font-semibold text-slate-900 dark:text-white">
                  Giải thích cho doanh nghiệp:{" "}
                </strong>
                <strong>Giá bán ra</strong> là mức tỷ giá doanh nghiệp phải trả
                khi mua ngoại tệ từ ngân hàng để thanh toán hợp đồng nhập khẩu.{" "}
                <strong>Spread (Chênh lệch)</strong> là khoảng cách giữa giá mua
                chuyển khoản và giá bán ra — spread càng thấp thì chi phí chuyển
                đổi ngoại tệ càng tối ưu.
              </div>
            </div>
          </div>
        </Card>

        {/* CỘT PHẢI (5/12): Biểu đồ xu hướng 30 ngày + Nhận định & So sánh */}
        <Card className="xl:col-span-5 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Xu hướng {selectedCurrency}/VND ({activeTimeframeTitle})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Nguồn: Frankfurter API v2 · Đối chiếu Vietcombank
              </p>
            </div>

            {/* Bộ chọn 7N / 1T / 3T */}
            <div
              className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
              role="group"
              aria-label="Chọn khung thời gian biểu đồ"
            >
              {TIMEFRAME_PILLS.map((tf) => {
                const active = selectedDays === tf.days;
                return (
                  <button
                    key={tf.days}
                    type="button"
                    onClick={() => setSelectedDays(tf.days)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                      active
                        ? "bg-[#2563EB] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    )}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Con số nổi bật + % thay đổi trong kỳ */}
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-mono text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
              {activeVcbRate?.sell !== null && activeVcbRate?.sell !== undefined
                ? `${formatExchangeRate(activeVcbRate.sell, "VND")} ₫`
                : activeRefQuote?.rate !== null &&
                    activeRefQuote?.rate !== undefined
                  ? `${formatExchangeRate(activeRefQuote.rate, "VND")} ₫`
                  : "—"}
            </span>

            {periodDelta && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums",
                  periodDelta.pct > 0
                    ? "bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/60 dark:text-red-300"
                    : "bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300"
                )}
              >
                {periodDelta.pct > 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {formatPercentVi(periodDelta.pct)} (so với {activeTimeframeTitle}{" "}
                trước)
              </span>
            )}
          </div>

          {/* Biểu đồ xu hướng Recharts */}
          {historyHook.loading ? (
            <LoadingState variant="page" />
          ) : historyHook.error ? (
            <ErrorState
              title="Không thể tải biểu đồ lịch sử từ Frankfurter API v2"
              description={historyHook.error}
              onRetry={historyHook.refresh}
            />
          ) : chartPoints.length > 0 ? (
            <FxTrendChart
              data={chartPoints}
              unit="VND"
              height={220}
              seriesLabel={`Tham chiếu ${selectedCurrency}/VND`}
              yAxisOrientation="left"
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Chưa có dữ liệu chuỗi thời gian cho cặp {selectedCurrency}/VND.
            </div>
          )}

          {/* Hộp Nhận định & So sánh (Insight) — Đối chiếu Liên ngân hàng vs Giá bán Vietcombank */}
          <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA]/70 p-4 space-y-3 dark:border-teal-900/70 dark:bg-teal-950/35">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-teal-300">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#0D9488]" />
              <span>Nhận định &amp; So sánh (Insight)</span>
            </div>

            {comparisonInsight ? (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Liên ngân hàng (Frankfurter v2)
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {formatExchangeRate(comparisonInsight.interbank, "VND")} ₫
                    </div>
                    {activeRefQuote?.observationDate && (
                      <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                        Quan sát:{" "}
                        {formatObservationDateVi(
                          activeRefQuote.observationDate
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Giá bán Vietcombank
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5 font-mono">
                      <span className="text-sm font-bold text-[#2563EB] dark:text-blue-400 tabular-nums whitespace-nowrap">
                        {formatExchangeRate(comparisonInsight.vcbSell, "VND")} ₫
                      </span>
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums whitespace-nowrap",
                          comparisonInsight.diffPct > 0
                            ? "text-[#0D9488] dark:text-teal-400"
                            : "text-[#EF4444] dark:text-red-400"
                        )}
                      >
                        ({formatPercentVi(comparisonInsight.diffPct)})
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                      Niêm yết bán ra thực tế
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {comparisonInsight.diffVnd >= 0 ? (
                    <>
                      Giá bán ra Vietcombank đang cao hơn tỷ giá tham chiếu liên
                      ngân hàng{" "}
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {formatExchangeRate(comparisonInsight.diffVnd, "VND")} ₫
                      </strong>{" "}
                      ({formatPercentVi(comparisonInsight.diffPct)}). Đây là
                      phần biên độ giao dịch ngân hàng thương mại; doanh nghiệp
                      nhập khẩu nên ưu tiên dùng{" "}
                      <strong>Giá bán Vietcombank</strong> khi dự toán dòng
                      tiền thanh toán thực tế.
                    </>
                  ) : (
                    <>
                      Giá bán ra Vietcombank đang thấp hơn tỷ giá tham chiếu
                      liên ngân hàng{" "}
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {formatExchangeRate(
                          Math.abs(comparisonInsight.diffVnd),
                          "VND"
                        )}{" "}
                        ₫
                      </strong>{" "}
                      ({formatPercentVi(comparisonInsight.diffPct)}). Bạn có thể
                      so sánh thêm báo giá thực tế từ ngân hàng giao dịch trước
                      khi chốt thanh toán.
                    </>
                  )}
                </p>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Đang đối chiếu tỷ giá tham chiếu liên ngân hàng (Frankfurter API
                v2) với giá bán niêm yết từ Vietcombank cho đồng{" "}
                <strong>{selectedCurrency}</strong>.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* SO SÁNH TỶ GIÁ GIỮA CÁC NGÂN HÀNG THƯƠNG MẠI (VIETCOMBANK LIVE + DEMO / TỰ NHẬP) */}
      <BankComparisonCard
        vcbData={vcbHook.data}
        vcbLoading={vcbHook.loading}
        initialCurrency="USD"
      />

      {/* KHU VỰC TÍNH TỶ GIÁ CHÉO (BID – ASK) THEO 3 CÔNG THỨC CHUẨN */}
      <BidAskCrossRateCard
        vcbData={vcbHook.data}
        vcbLoading={vcbHook.loading}
        vcbError={vcbHook.error}
        onRetryVcb={vcbHook.refresh}
      />

      {/* BỘ CÔNG CỤ CHUYÊN SÂU TÙY CHỌN (QUY ĐỔI ĐA CHIỀU & KIỂM CHỨNG NGUỒN API) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <CheckCircle2 className="h-4 w-4 text-[#0D9488] shrink-0" />
            <span>
              <strong className="text-slate-900 dark:text-white">
                Quy đổi đa chiều &amp; Tỷ giá chéo (EUR/USD, USD/JPY...):
              </strong>{" "}
              Hỗ trợ đảo chiều cặp tiền tệ và hiển thị đầy đủ công thức quy đổi
              tham chiếu.
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowAdvancedConverter((prev) => !prev)}
            rightIcon={
              showAdvancedConverter ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )
            }
          >
            {showAdvancedConverter
              ? "Thu gọn công cụ đa chiều"
              : "Mở quy đổi đa chiều"}
          </Button>
        </div>

        {showAdvancedConverter && (
          <div className="space-y-4">
            <CurrencyConverterCard
              quotes={latestRefHook.data?.quotes ?? []}
              sourceName={
                latestRefHook.data?.metadata.source ??
                "Frankfurter API v2 (Tỷ giá tham chiếu)"
              }
              loading={latestRefHook.loading}
              error={latestRefHook.error}
              onRefresh={latestRefHook.refresh}
            />

            <FxSourceMetaBar
              metadata={
                latestRefHook.data?.metadata ??
                historyHook.data?.metadata ??
                null
              }
              loading={latestRefHook.loading || historyHook.loading}
              onRefresh={handleRefreshAll}
            />

            {currenciesHook.data && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Tiền tệ đã kiểm chứng trên Frankfurter API v2:
                </span>
                {currenciesHook.data.targetVerification.map((item) => (
                  <Badge
                    key={item.code}
                    variant={item.supported ? "teal" : "neutral"}
                  >
                    {item.code}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
