"use client";

import * as React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  useCommercialBankRates,
  useFxHistory,
  useFxLatestRates,
  useFxSupportedCurrencies,
  useVcbRates,
} from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import type { VcbSupportedCode } from "@/lib/fx/vcbService";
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

export default function ExchangeRatesPage() {
  const [selectedCurrency, setSelectedCurrency] =
    React.useState<VcbSupportedCode>("USD");
  const [selectedDays, setSelectedDays] = React.useState<number>(30);
  const [quickAmount, setQuickAmount] = React.useState<string>("10000");
  const [showAdvancedConverter, setShowAdvancedConverter] =
    React.useState(false);

  const banksHook = useCommercialBankRates();
  const vcbHook = useVcbRates();
  const latestRefHook = useFxLatestRates([...PRIMARY_VND_PAIRS]);
  const historyHook = useFxHistory(selectedCurrency, "VND", selectedDays);
  const currenciesHook = useFxSupportedCurrencies();

  const handleRefreshAll = () => {
    banksHook.refresh();
    vcbHook.refresh();
    latestRefHook.refresh();
    historyHook.refresh();
  };

  // Bản ghi Vietcombank Live ưu tiên từ /api/fx/banks (fallback sang /api/fx/vcb)
  const activeVcbRate = React.useMemo(() => {
    const vcbBank = banksHook.data?.banks.find(
      (b) => b.id === "vcb" && b.status === "live"
    );
    if (vcbBank && vcbBank.rates[selectedCurrency]?.sell !== null) {
      return vcbBank.rates[selectedCurrency];
    }
    return (
      vcbHook.data?.rates.find((r) => r.code === selectedCurrency) ?? null
    );
  }, [banksHook.data, vcbHook.data, selectedCurrency]);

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

  // Thanh "Quy đổi nhanh" ưu tiên Giá bán Vietcombank Live; nếu VCB đang lỗi thì dùng Frankfurter v2 kèm nhãn minh bạch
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

  // Đối chiếu trực tiếp Tỷ giá liên ngân hàng (Frankfurter v2) vs Giá bán ra Vietcombank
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
        description="So sánh tỷ giá ngân hàng thương mại Live và xu hướng liên ngân hàng."
        breadcrumbs={[{ label: "Tỷ giá ngoại tệ" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            {banksHook.data && banksHook.data.liveCount > 0 ? (
              <Badge variant="success" dot>
                Cập nhật tự động · {banksHook.data.liveCount}/
                {banksHook.data.totalBanks} ngân hàng Live
              </Badge>
            ) : banksHook.loading ? (
              <Badge variant="neutral">Đang kết nối tỷ giá ngân hàng...</Badge>
            ) : (
              <Badge variant="warning">
                Nguồn ngân hàng tạm gián đoạn · Dùng Frankfurter v2
              </Badge>
            )}
          </div>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshAll}
            disabled={banksHook.loading || latestRefHook.loading}
            leftIcon={
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  (banksHook.loading || latestRefHook.loading) && "animate-spin"
                )}
              />
            }
          >
            Làm mới tỷ giá
          </Button>
        }
      />

      {/* THANH QUY ĐỔI NHANH THEO GIÁ BÁN VIETCOMBANK LIVE */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center flex-1">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              Quy đổi nhanh:
            </span>

            <div className="flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50/70 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-800/70">
              <Input
                id="quick-convert-amount"
                type="text"
                inputMode="decimal"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                aria-label="Số tiền ngoại tệ cần quy đổi"
                className="h-10 w-32 sm:w-36 border-0 bg-transparent text-sm font-bold text-slate-900 shadow-none focus:ring-0 dark:bg-transparent dark:text-white tabular-nums"
              />
              <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />
              <Select
                id="quick-convert-currency"
                value={selectedCurrency}
                onChange={(e) =>
                  setSelectedCurrency(e.target.value as VcbSupportedCode)
                }
                aria-label="Chọn ngoại tệ quy đổi nhanh"
                className="h-10 w-24 border-0 bg-transparent text-xs font-bold text-slate-900 shadow-none focus:ring-0 dark:bg-transparent dark:text-white"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="CNY">CNY</option>
                <option value="JPY">JPY</option>
                <option value="KRW">KRW</option>
              </Select>
            </div>

            <ArrowRight className="hidden sm:block h-4 w-4 text-slate-400 shrink-0" />

            <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/60 px-3.5 h-10 min-w-[210px] dark:border-blue-900/70 dark:bg-blue-950/35">
              <span className="text-sm sm:text-base font-bold text-[#2563EB] dark:text-blue-400 tabular-nums whitespace-nowrap">
                {convertedQuickVnd !== null
                  ? formatVnd(convertedQuickVnd)
                  : "—"}
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 border border-[#E2E8F0] dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700">
                VND
              </span>
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              {quickUnitRate !== null ? (
                <>
                  {quickRateSourceLabel}:{" "}
                  <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                    {formatExchangeRate(quickUnitRate, "VND")} ₫/
                    {selectedCurrency}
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

      {/* BỐ CỤC 2 CỘT CHÍNH: Trái 1 thẻ gộp Ngân hàng thương mại Live · Phải Biểu đồ Xu hướng 30 ngày */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] items-start">
        {/* CỘT TRÁI: Thẻ duy nhất "Tỷ giá ngân hàng thương mại hôm nay" (Tab So sánh / Đủ 5 ngoại tệ) */}
        <BankComparisonCard
          banksData={banksHook.data}
          loading={banksHook.loading}
          error={banksHook.error}
          selectedCurrency={selectedCurrency}
          onSelectCurrency={setSelectedCurrency}
          onRefresh={banksHook.refresh}
        />

        {/* CỘT PHẢI: Biểu đồ xu hướng 30 ngày + Nhận định & So sánh (giữ nguyên) */}
        <Card className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Xu hướng {selectedCurrency}/VND ({activeTimeframeTitle})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Nguồn: Frankfurter API v2 · Đối chiếu Vietcombank
              </p>
            </div>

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

          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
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
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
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

          {/* Hộp Nhận định & So sánh (Insight) */}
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
                    <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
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
                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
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
                      <strong className="text-slate-900 dark:text-white tabular-nums">
                        {formatExchangeRate(comparisonInsight.diffVnd, "VND")} ₫
                      </strong>{" "}
                      ({formatPercentVi(comparisonInsight.diffPct)}). Đây là
                      phần biên độ giao dịch ngân hàng thương mại; doanh nghiệp
                      nhập khẩu nên ưu tiên dùng <strong>Giá bán ngân hàng</strong>{" "}
                      khi dự toán dòng tiền thanh toán thực tế.
                    </>
                  ) : (
                    <>
                      Giá bán ra Vietcombank đang thấp hơn tỷ giá tham chiếu
                      liên ngân hàng{" "}
                      <strong className="text-slate-900 dark:text-white tabular-nums">
                        {formatExchangeRate(
                          Math.abs(comparisonInsight.diffVnd),
                          "VND"
                        )}{" "}
                        ₫
                      </strong>{" "}
                      ({formatPercentVi(comparisonInsight.diffPct)}). Bạn có thể
                      đối chiếu trực tiếp giữa các ngân hàng ở cột bên trái
                      trước khi chốt thanh toán.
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

      {/* KHU VỰC TÍNH TỶ GIÁ CHÉO (BID – ASK) — GIỮ NGUYÊN */}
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
