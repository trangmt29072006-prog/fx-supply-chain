"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  Info,
  Search,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/States";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import { DataTable, type DataTableColumn } from "@/components/ui/Table";
import { ChartCard } from "@/components/charts/ChartCard";
import { FxTrendChart } from "@/components/charts/FxTrendChart";
import { FxSourceMetaBar } from "@/components/fx/FxSourceMetaBar";
import { CurrencyConverterCard } from "@/components/fx/CurrencyConverterCard";
import { VcbCommercialRatesCard } from "@/components/fx/VcbCommercialRatesCard";
import {
  DEMO_BANK_RATES,
  DEMO_CURRENCY_TRENDS,
  type DemoBankRate,
} from "@/data/demoData";
import {
  useFxHistory,
  useFxLatestRates,
  useFxSupportedCurrencies,
} from "@/hooks/useFxRates";
import {
  fetchLatestReferenceRates,
  formatObservationDateVi,
  formatReferenceRate,
  formatRetrievedTimeVi,
} from "@/lib/fx/client";
import type { ReferenceRateQuote } from "@/lib/fx/types";
import { cn } from "@/lib/utils";

const PRIMARY_VND_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
] as const;

const CROSS_PAIRS = ["EUR/USD", "USD/CNY", "USD/JPY", "USD/KRW"] as const;

const PAIR_NAMES: Record<string, string> = {
  "USD/VND": "Đô la Mỹ / Đồng Việt Nam",
  "EUR/VND": "Đồng Euro / Đồng Việt Nam",
  "CNY/VND": "Nhân dân tệ / Đồng Việt Nam",
  "JPY/VND": "Yên Nhật / Đồng Việt Nam",
  "KRW/VND": "Won Hàn Quốc / Đồng Việt Nam",
  "EUR/USD": "Đồng Euro / Đô la Mỹ",
  "USD/CNY": "Đô la Mỹ / Nhân dân tệ",
  "USD/JPY": "Đô la Mỹ / Yên Nhật",
  "USD/KRW": "Đô la Mỹ / Won Hàn Quốc",
};

const TIMEFRAME_OPTIONS = [
  { days: 7, label: "7 ngày" },
  { days: 14, label: "14 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
] as const;

const DEMO_FALLBACK_REFERENCE_VALUES: Record<string, number> = {
  "USD/VND": 25480,
  "EUR/VND": 26850,
  "CNY/VND": 3525,
  "JPY/VND": 166.8,
  "KRW/VND": 18.65,
  "NTD/VND": 785,
};

interface CustomLookupState {
  loading: boolean;
  error: string | null;
  quote: ReferenceRateQuote | null;
  retrievedAt: string | null;
  providerLabel: string;
}

export default function ExchangeRatesPage() {
  const [selectedPair, setSelectedPair] = React.useState<string>("USD/VND");
  const [selectedDays, setSelectedDays] = React.useState<number>(30);
  const [bankSearch, setBankSearch] = React.useState("");
  const [pairFilter, setPairFilter] = React.useState<string>("ALL");
  const [useChartDemoFallback, setUseChartDemoFallback] = React.useState(false);

  // State cho bộ tra cứu cặp tùy chọn & dự phòng cặp chưa hỗ trợ
  const [lookupBase, setLookupBase] = React.useState("NTD");
  const [lookupQuote, setLookupQuote] = React.useState("VND");
  const [lookupProvider, setLookupProvider] = React.useState<string>("");
  const [lookupState, setLookupState] = React.useState<CustomLookupState>({
    loading: false,
    error: null,
    quote: null,
    retrievedAt: null,
    providerLabel: "Mặc định (Frankfurter v2)",
  });
  const [manualRateInput, setManualRateInput] = React.useState("");
  const [appliedManualRate, setAppliedManualRate] = React.useState<{
    pair: string;
    rate: number;
    enteredAt: string;
  } | null>(null);
  const [demoFallbackPair, setDemoFallbackPair] = React.useState<{
    pair: string;
    rate: number;
  } | null>(null);

  const [selectedBase, selectedQuote] = selectedPair.split("/");

  const currenciesHook = useFxSupportedCurrencies();
  const latestVndHook = useFxLatestRates([...PRIMARY_VND_PAIRS]);
  const historyHook = useFxHistory(selectedBase, selectedQuote, selectedDays);

  const handleSelectPair = (pair: string) => {
    setSelectedPair(pair);
    setUseChartDemoFallback(false);
  };

  const handleRefreshAll = () => {
    setUseChartDemoFallback(false);
    currenciesHook.refresh();
    latestVndHook.refresh();
    historyHook.refresh();
  };

  const runCustomLookup = React.useCallback(
    async (baseCode: string, quoteCode: string, providerCode: string) => {
      const cleanBase = baseCode.trim().toUpperCase();
      const cleanQuote = quoteCode.trim().toUpperCase();
      if (!cleanBase || !cleanQuote) return;

      setAppliedManualRate(null);
      setDemoFallbackPair(null);
      setManualRateInput("");
      setLookupState({
        loading: true,
        error: null,
        quote: null,
        retrievedAt: null,
        providerLabel: providerCode
          ? `Chỉ nhà cung cấp ${providerCode}`
          : "Tổng hợp (Frankfurter API v2)",
      });

      try {
        const res = await fetchLatestReferenceRates(
          [`${cleanBase}/${cleanQuote}`],
          { provider: providerCode || undefined }
        );
        setLookupState({
          loading: false,
          error: null,
          quote: res.quotes[0] ?? null,
          retrievedAt: res.metadata.retrievedAt,
          providerLabel: providerCode
            ? `Chỉ nhà cung cấp ${providerCode}`
            : "Tổng hợp (Frankfurter API v2)",
        });
      } catch (err) {
        setLookupState({
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : "Không thể kiểm tra cặp ngoại tệ.",
          quote: null,
          retrievedAt: null,
          providerLabel: providerCode
            ? `Chỉ nhà cung cấp ${providerCode}`
            : "Tổng hợp (Frankfurter API v2)",
        });
      }
    },
    []
  );

  const handleApplyManualRate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(manualRateInput.replace(",", "."));
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    const pair =
      lookupState.quote?.pair ??
      `${lookupBase.trim().toUpperCase()}/${lookupQuote.trim().toUpperCase()}`;

    setDemoFallbackPair(null);
    setAppliedManualRate({
      pair,
      rate: numeric,
      enteredAt: new Date().toISOString(),
    });
  };

  const handleEnableDemoFallback = () => {
    const pair =
      lookupState.quote?.pair ??
      `${lookupBase.trim().toUpperCase()}/${lookupQuote.trim().toUpperCase()}`;
    const sampleRate = DEMO_FALLBACK_REFERENCE_VALUES[pair] ?? 1000;
    setAppliedManualRate(null);
    setDemoFallbackPair({ pair, rate: sampleRate });
  };

  const chartPoints = React.useMemo(() => {
    if (useChartDemoFallback) {
      const demoKey = selectedPair as keyof typeof DEMO_CURRENCY_TRENDS;
      return DEMO_CURRENCY_TRENDS[demoKey] ?? [];
    }
    if (!historyHook.data || historyHook.data.status !== "available") return [];
    return historyHook.data.points.map((pt) => ({
      date: pt.displayDate,
      rate: pt.rate,
      average: pt.average,
    }));
  }, [historyHook.data, selectedPair, useChartDemoFallback]);

  const filteredBankRates = React.useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return DEMO_BANK_RATES.filter((row) => {
      const matchesPair = pairFilter === "ALL" || row.pair === pairFilter;
      const matchesQuery =
        !q ||
        row.bank.toLowerCase().includes(q) ||
        row.pair.toLowerCase().includes(q);
      return matchesPair && matchesQuery;
    });
  }, [bankSearch, pairFilter]);

  const bankColumns: DataTableColumn<DemoBankRate>[] = [
    {
      key: "bank",
      header: "Ngân hàng thương mại (Mẫu)",
      render: (row) => (
        <span className="font-semibold text-navy-900">{row.bank}</span>
      ),
    },
    {
      key: "pair",
      header: "Cặp ngoại tệ",
      render: (row) => <Badge variant="navy">{row.pair}</Badge>,
    },
    {
      key: "buyTransfer",
      header: "Mua chuyển khoản (DEMO)",
      align: "right",
      render: (row) => (
        <span className="font-mono text-slate-700 tabular-nums">
          {row.buyTransfer}
        </span>
      ),
    },
    {
      key: "sellRate",
      header: "Bán ra (DEMO)",
      align: "right",
      render: (row) => (
        <span className="font-mono font-semibold text-navy-900 tabular-nums">
          {row.sellRate}
        </span>
      ),
    },
    {
      key: "spread",
      header: "Chênh lệch mua–bán",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {row.spread}
        </span>
      ),
    },
    {
      key: "updatedAt",
      header: "Trạng thái nguồn",
      align: "right",
      render: (row) => <DemoBadge label={row.updatedAt} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tỷ giá ngoại tệ tham chiếu"
        description="Tích hợp tỷ giá tham chiếu trực tiếp và dữ liệu lịch sử từ Frankfurter API v2 cho các cặp tiền tệ đã được kiểm chứng hỗ trợ."
        breadcrumbs={[{ label: "Tỷ giá ngoại tệ" }]}
        badge={
          <Badge variant="teal" dot>
            Tỷ giá tham chiếu · Frankfurter API v2
          </Badge>
        }
      />

      {/* Thông báo phân biệt rõ Tỷ giá tham chiếu vs Tỷ giá mua/bán ngân hàng thương mại */}
      <div
        className="flex items-start gap-3 rounded-xl border border-teal-200/90 bg-teal-50/70 px-4 py-3 text-teal-950"
        role="note"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <div className="text-xs sm:text-sm leading-relaxed">
          <strong className="font-semibold">
            Phân biệt tỷ giá tham chiếu và tỷ giá ngân hàng thương mại:{" "}
          </strong>
          <span>
            Dữ liệu trực tiếp phía trên là{" "}
            <strong>tỷ giá tham chiếu (Reference Rate)</strong> tổng hợp từ các
            ngân hàng trung ương qua Frankfurter API v2 — dùng để theo dõi xu
            hướng và lập kế hoạch,{" "}
            <strong>không phải tỷ giá mua/bán giao dịch tại ngân hàng thương mại</strong>.
            Bảng tỷ giá mua/bán ngân hàng thương mại bên dưới vẫn là dữ liệu
            minh họa (DEMO).
          </span>
        </div>
      </div>

      {/* Thanh metadata nguồn, ngày quan sát, thời điểm tải gần nhất, trạng thái cache */}
      <FxSourceMetaBar
        metadata={latestVndHook.data?.metadata ?? historyHook.data?.metadata ?? null}
        loading={latestVndHook.loading || historyHook.loading}
        onRefresh={handleRefreshAll}
      />

      {/* 5 Thẻ tỷ giá tham chiếu VND trực tiếp */}
      <section aria-label="Tỷ giá tham chiếu các cặp VND chính">
        {latestVndHook.loading ? (
          <LoadingState variant="cards" />
        ) : latestVndHook.error ? (
          <ErrorState
            title="Không thể tải tỷ giá tham chiếu mới nhất từ Frankfurter API v2"
            description={latestVndHook.error}
            onRetry={latestVndHook.refresh}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {(latestVndHook.data?.quotes ?? []).map((quote) => {
              const isSelected = selectedPair === quote.pair;
              const isAvailable =
                quote.status === "available" && quote.rate !== null;
              const change = quote.change7dPercent;

              return (
                <button
                  key={quote.pair}
                  type="button"
                  onClick={() => handleSelectPair(quote.pair)}
                  className={cn(
                    "text-left rounded-2xl border bg-white p-4 transition-all cursor-pointer flex flex-col justify-between",
                    isSelected
                      ? "border-teal-600 ring-2 ring-teal-500/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 shadow-2xs"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-navy-900">
                          {quote.pair}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-snug">
                          {PAIR_NAMES[quote.pair] ?? quote.pair}
                        </div>
                      </div>
                      {isAvailable && change !== null ? (
                        <Badge
                          variant={
                            change > 0
                              ? "warning"
                              : change < 0
                                ? "teal"
                                : "neutral"
                          }
                          className="gap-0.5 shrink-0 px-2"
                        >
                          {change > 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : change < 0 ? (
                            <ArrowDownRight className="h-3 w-3" />
                          ) : null}
                          <span className="tabular-nums">
                            {change > 0 ? "+" : ""}
                            {change.toFixed(2).replace(".", ",")}%
                          </span>
                        </Badge>
                      ) : (
                        <Badge variant="danger">Không hỗ trợ</Badge>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="text-[11px] text-slate-400">
                        Tỷ giá tham chiếu (1 {quote.base})
                      </div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-navy-900 tabular-nums">
                        {isAvailable
                          ? `${formatReferenceRate(quote.rate, quote.quote)} ₫`
                          : "Không khả dụng"}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                    <span>
                      Quan sát:{" "}
                      <strong className="font-mono text-slate-700 tabular-nums">
                        {formatObservationDateVi(quote.observationDate)}
                      </strong>
                    </span>
                    <span className="text-teal-700 font-medium">7N</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Công cụ quy đổi ngoại tệ (Module 1) */}
      <CurrencyConverterCard
        quotes={latestVndHook.data?.quotes ?? []}
        sourceName={
          latestVndHook.data?.metadata.source ??
          "Frankfurter API v2 (Tỷ giá tham chiếu)"
        }
        loading={latestVndHook.loading}
        error={latestVndHook.error}
        onRefresh={latestVndHook.refresh}
      />

      {/* Biểu đồ lịch sử tỷ giá tham chiếu */}
      <ChartCard
        title={`Lịch sử tỷ giá tham chiếu ${selectedPair}`}
        description="Chuỗi thời gian quan sát thực tế từ Frankfurter API v2 — có thể chuyển đổi cặp VND, cặp chéo quốc tế và khung thời gian."
        badge={
          useChartDemoFallback ? (
            <DemoBadge label="Dự phòng DEMO" />
          ) : (
            <Badge variant="teal" dot>
              Tỷ giá tham chiếu trực tiếp
            </Badge>
          )
        }
        rightSlot={
          <div className="flex flex-wrap gap-1.5">
            {TIMEFRAME_OPTIONS.map((opt) => (
              <Button
                key={opt.days}
                size="sm"
                variant={selectedDays === opt.days ? "primary" : "secondary"}
                onClick={() => setSelectedDays(opt.days)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        }
        footerNote={
          useChartDemoFallback
            ? "* Đang dùng dữ liệu minh họa dự phòng (DEMO) vì API không khả dụng."
            : `* Nguồn: Frankfurter API v2 (${selectedPair}, ${selectedDays} ngày gần nhất tính đến ngày quan sát ${formatObservationDateVi(historyHook.data?.metadata.observationDate ?? null)}). Tỷ giá tham chiếu không phải tỷ giá bán của ngân hàng thương mại.`
        }
      >
        <div className="space-y-4">
          {/* Thanh chọn cặp ngoại tệ (VND + Cặp chéo) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PRIMARY_VND_PAIRS.map((pair) => (
              <Button
                key={pair}
                size="sm"
                variant={selectedPair === pair ? "teal" : "secondary"}
                onClick={() => handleSelectPair(pair)}
              >
                {pair}
              </Button>
            ))}
            <span className="mx-1 hidden sm:inline-block h-5 w-px bg-slate-200" />
            {CROSS_PAIRS.map((pair) => (
              <Button
                key={pair}
                size="sm"
                variant={selectedPair === pair ? "primary" : "ghost"}
                onClick={() => handleSelectPair(pair)}
              >
                {pair}
              </Button>
            ))}
          </div>

          {/* Thanh tóm tắt thống kê thực tế của kỳ lịch sử */}
          {historyHook.data &&
            historyHook.data.status === "available" &&
            !useChartDemoFallback && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs">
                <div>
                  <div className="text-slate-500">Mới nhất (Tham chiếu)</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-navy-900 tabular-nums">
                    {formatReferenceRate(
                      historyHook.data.latestRate,
                      selectedQuote
                    )}{" "}
                    {selectedQuote}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Thấp nhất ({selectedDays}N)</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    {formatReferenceRate(
                      historyHook.data.periodMin,
                      selectedQuote
                    )}{" "}
                    {selectedQuote}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Cao nhất ({selectedDays}N)</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    {formatReferenceRate(
                      historyHook.data.periodMax,
                      selectedQuote
                    )}{" "}
                    {selectedQuote}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Biến động kỳ</div>
                  <div
                    className={cn(
                      "mt-0.5 font-mono text-sm font-semibold tabular-nums",
                      (historyHook.data.periodChangePercent ?? 0) > 0
                        ? "text-amber-700"
                        : "text-teal-700"
                    )}
                  >
                    {historyHook.data.periodChangePercent !== null
                      ? `${historyHook.data.periodChangePercent > 0 ? "+" : ""}${historyHook.data.periodChangePercent.toFixed(2).replace(".", ",")}%`
                      : "—"}
                  </div>
                </div>
              </div>
            )}

          {historyHook.loading && !useChartDemoFallback ? (
            <div className="h-[300px] rounded-xl border border-slate-100 bg-slate-50/70 animate-pulse flex items-center justify-center text-xs text-slate-400">
              Đang tải dữ liệu lịch sử {selectedPair} ({selectedDays} ngày)...
            </div>
          ) : historyHook.error && !useChartDemoFallback ? (
            <div className="space-y-3">
              <ErrorState
                title={`Không thể tải lịch sử tỷ giá ${selectedPair}`}
                description={historyHook.error}
                onRetry={historyHook.refresh}
              />
              {selectedPair in DEMO_CURRENCY_TRENDS && (
                <div className="flex justify-center">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setUseChartDemoFallback(true)}
                  >
                    Hiển thị dữ liệu minh họa dự phòng (DEMO)
                  </Button>
                </div>
              )}
            </div>
          ) : historyHook.data &&
            historyHook.data.status !== "available" &&
            !useChartDemoFallback ? (
            <EmptyState
              icon={<AlertCircle className="h-6 w-6 text-amber-600" />}
              title={`Cặp ${selectedPair} hiện không khả dụng trên Frankfurter API v2`}
              description={
                historyHook.data.reason ??
                "Hệ thống không tự bịa số liệu cho các cặp tiền tệ chưa được hỗ trợ."
              }
            />
          ) : (
            <FxTrendChart
              data={chartPoints}
              unit={selectedQuote}
              height={300}
              seriesLabel={
                useChartDemoFallback
                  ? "Tỷ giá minh họa (DEMO)"
                  : `Tỷ giá tham chiếu (${selectedPair})`
              }
              averageLabel={`Trung bình ${selectedDays} ngày`}
            />
          )}
        </div>
      </ChartCard>

      {/* Hàng 2 cột: Ma trận kiểm chứng tiền tệ hỗ trợ + Tra cứu & Dự phòng cặp chưa hỗ trợ */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Kiểm chứng trực tiếp từ /v2/currencies */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Kiểm chứng danh sách tiền tệ hỗ trợ</CardTitle>
                <Badge variant="teal">
                  {currenciesHook.data
                    ? `${currenciesHook.data.totalCount} mã trên /v2/currencies`
                    : "Đang kiểm tra"}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Hệ thống kiểm tra trực tiếp endpoint{" "}
                <code className="font-mono text-navy-900">/v2/currencies</code>{" "}
                trước khi cho phép truy vấn bất kỳ cặp ngoại tệ nào.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent>
            {currenciesHook.loading ? (
              <LoadingState variant="table" />
            ) : currenciesHook.error ? (
              <ErrorState
                title="Không thể kiểm chứng danh sách tiền tệ"
                description={currenciesHook.error}
                onRetry={currenciesHook.refresh}
              />
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 overflow-hidden">
                  {(currenciesHook.data?.targetVerification ?? []).map(
                    (item) => (
                      <div
                        key={item.code}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <Badge variant="navy" className="font-mono">
                            {item.code}
                          </Badge>
                          <div>
                            <div className="font-semibold text-navy-900">
                              {item.vietnameseName}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {item.officialName ?? "Không tìm thấy trên API"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {item.startDate && item.endDate && (
                            <span className="hidden sm:inline font-mono text-[11px] text-slate-500 tabular-nums">
                              {item.startDate} → {item.endDate}
                            </span>
                          )}
                          {item.supported ? (
                            <Badge variant="success" className="gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              Hỗ trợ
                            </Badge>
                          ) : (
                            <Badge variant="danger" className="gap-1">
                              <XCircle className="h-3 w-3" />
                              Chưa hỗ trợ
                            </Badge>
                          )}
                        </div>
                      </div>
                    )
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500">
                  Lưu ý kiểm chứng: cả 6 đồng tiền trọng điểm (
                  <strong>USD, VND, CNY, EUR, JPY, KRW</strong>) đều được hỗ trợ
                  ở chế độ tổng hợp của Frankfurter API v2. Riêng một số nhà
                  cung cấp đơn lẻ (ví dụ chỉ chọn <strong>ECB</strong>) không
                  niêm yết VND, và các mã không chuẩn ISO (ví dụ{" "}
                  <code className="font-mono">NTD</code> thay cho{" "}
                  <code className="font-mono">TWD</code>) sẽ bị từ chối rõ ràng
                  thay vì tự bịa tỷ giá.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cột phải: Tra cứu cặp tùy chọn & Chế độ dự phòng cho cặp chưa hỗ trợ */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Tra cứu cặp tùy chọn & Dự phòng cặp chưa hỗ trợ</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Kiểm tra bất kỳ cặp tiền tệ nào. Nếu không được hỗ trợ, bạn có thể nhập tỷ giá thủ công hoặc chọn dữ liệu DEMO dự phòng.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Nút kiểm thử nhanh các trường hợp hỗ trợ & chưa hỗ trợ */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 mr-1">
                Thử nhanh:
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLookupBase("KRW");
                  setLookupQuote("VND");
                  setLookupProvider("");
                  void runCustomLookup("KRW", "VND", "");
                }}
              >
                KRW/VND (Hỗ trợ)
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLookupBase("NTD");
                  setLookupQuote("VND");
                  setLookupProvider("");
                  void runCustomLookup("NTD", "VND", "");
                }}
              >
                NTD/VND (Không hỗ trợ)
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLookupBase("USD");
                  setLookupQuote("VND");
                  setLookupProvider("ECB");
                  void runCustomLookup("USD", "VND", "ECB");
                }}
              >
                USD/VND chỉ ECB (Không hỗ trợ)
              </Button>
            </div>

            {/* Biểu mẫu tra cứu */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Đồng tiền gốc" htmlFor="lookup-base">
                  <Input
                    id="lookup-base"
                    value={lookupBase}
                    onChange={(e) => setLookupBase(e.target.value.toUpperCase())}
                    placeholder="USD"
                    className="font-mono uppercase h-9"
                  />
                </FormField>

                <FormField label="Đồng tiền định giá" htmlFor="lookup-quote">
                  <Input
                    id="lookup-quote"
                    value={lookupQuote}
                    onChange={(e) => setLookupQuote(e.target.value.toUpperCase())}
                    placeholder="VND"
                    className="font-mono uppercase h-9"
                  />
                </FormField>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <FormField
                  label="Nguồn kiểm tra"
                  htmlFor="lookup-provider"
                  className="flex-1"
                >
                  <Select
                    id="lookup-provider"
                    value={lookupProvider}
                    onChange={(e) => setLookupProvider(e.target.value)}
                    className="h-9"
                  >
                    <option value="">Mặc định (Frankfurter API v2)</option>
                    <option value="ECB">Chỉ nguồn ECB</option>
                  </Select>
                </FormField>

                <Button
                  size="sm"
                  variant="primary"
                  className="h-9 shrink-0 whitespace-nowrap sm:px-5"
                  disabled={lookupState.loading}
                  onClick={() =>
                    void runCustomLookup(
                      lookupBase,
                      lookupQuote,
                      lookupProvider
                    )
                  }
                >
                  Kiểm tra
                </Button>
              </div>
            </div>

            {/* Kết quả tra cứu */}
            {lookupState.loading && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 animate-pulse">
                Đang xác thực mã tiền tệ trên /v2/currencies và truy vấn Frankfurter API v2...
              </div>
            )}

            {lookupState.error && (
              <ErrorState
                title="Lỗi truy vấn cặp ngoại tệ"
                description={lookupState.error}
                onRetry={() =>
                  void runCustomLookup(lookupBase, lookupQuote, lookupProvider)
                }
              />
            )}

            {!lookupState.loading &&
              !lookupState.error &&
              lookupState.quote &&
              lookupState.quote.status === "available" && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="success" dot>
                        Được hỗ trợ trực tiếp
                      </Badge>
                      <span className="font-mono text-xs font-bold text-navy-900">
                        {lookupState.quote.pair}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {lookupState.providerLabel}
                    </span>
                  </div>

                  <div className="font-mono text-2xl font-bold text-navy-900 tabular-nums">
                    1 {lookupState.quote.base} ={" "}
                    {formatReferenceRate(
                      lookupState.quote.rate,
                      lookupState.quote.quote
                    )}{" "}
                    {lookupState.quote.quote}
                  </div>

                  <div className="text-[11px] text-slate-600">
                    Tỷ giá tham chiếu · Ngày quan sát:{" "}
                    <strong>
                      {formatObservationDateVi(
                        lookupState.quote.observationDate
                      )}
                    </strong>{" "}
                    · Tải lúc:{" "}
                    <strong>
                      {formatRetrievedTimeVi(lookupState.retrievedAt)}
                    </strong>
                  </div>
                </div>
              )}

            {!lookupState.loading &&
              !lookupState.error &&
              lookupState.quote &&
              lookupState.quote.status !== "available" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3.5">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-amber-950">
                          Cặp {lookupState.quote.pair} hiện không khả dụng trên
                          API
                        </span>
                        <Badge variant="danger">Chưa hỗ trợ</Badge>
                      </div>
                      <p className="text-amber-900/90 leading-relaxed">
                        {lookupState.quote.reason ??
                          "Frankfurter API v2 không hỗ trợ cặp tiền tệ này. Hệ thống tuyệt đối không tự tạo tỷ giá giả."}
                      </p>
                    </div>
                  </div>

                  {/* Phương án dự phòng: Nhập thủ công hoặc dùng DEMO dự phòng */}
                  <div className="rounded-lg border border-amber-200/80 bg-white p-3.5 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                      <Edit3 className="h-3.5 w-3.5 text-teal-600" />
                      <span>
                        Phương án dự phòng cho {lookupState.quote.pair}: nhập tỷ
                        giá thủ công hoặc dùng dữ liệu DEMO
                      </span>
                    </div>

                    <form
                      onSubmit={handleApplyManualRate}
                      className="space-y-2.5"
                    >
                      <Input
                        value={manualRateInput}
                        onChange={(e) => setManualRateInput(e.target.value)}
                        placeholder={`Nhập tỷ giá tham chiếu thủ công cho 1 ${lookupState.quote.base}...`}
                        inputMode="decimal"
                        className="h-9 font-mono w-full"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" size="sm" variant="primary">
                          Áp dụng thủ công
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleEnableDemoFallback}
                        >
                          Dùng mẫu DEMO
                        </Button>
                      </div>
                    </form>

                    {appliedManualRate && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy-200 bg-navy-50/70 px-3 py-2 text-xs">
                        <div>
                          <Badge variant="navy" className="mr-2">
                            Tỷ giá nhập thủ công
                          </Badge>
                          <span className="font-mono font-bold text-navy-900 tabular-nums">
                            1 {appliedManualRate.pair.split("/")[0]} ={" "}
                            {formatReferenceRate(
                              appliedManualRate.rate,
                              appliedManualRate.pair.split("/")[1]
                            )}{" "}
                            {appliedManualRate.pair.split("/")[1]}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Nhập lúc{" "}
                          {formatRetrievedTimeVi(appliedManualRate.enteredAt)}
                        </span>
                      </div>
                    )}

                    {demoFallbackPair && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs">
                        <div>
                          <DemoBadge
                            label="Dữ liệu DEMO (Dự phòng)"
                            className="mr-2"
                          />
                          <span className="font-mono font-bold text-amber-950 tabular-nums">
                            1 {demoFallbackPair.pair.split("/")[0]} ≈{" "}
                            {formatReferenceRate(
                              demoFallbackPair.rate,
                              demoFallbackPair.pair.split("/")[1]
                            )}{" "}
                            {demoFallbackPair.pair.split("/")[1]}
                          </span>
                        </div>
                        <span className="text-[11px] text-amber-800">
                          Chỉ dùng minh họa giao diện
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
          </CardContent>
        </Card>
      </section>

      {/* Bảng tỷ giá mua/bán thực tế từ Vietcombank (XML trực tiếp) */}
      <VcbCommercialRatesCard />

      {/* Bảng tỷ giá mua/bán ngân hàng thương mại (Tách biệt hoàn toàn, giữ nguyên nhãn DEMO) */}
      <Card className="overflow-hidden">
        <CardHeader className="sm:flex-col sm:items-stretch gap-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>
                  Bảng tỷ giá mua/bán ngân hàng thương mại
                </CardTitle>
                <DemoBadge label="Dữ liệu DEMO — Ngân hàng thương mại" />
              </div>
              <CardDescription className="mt-1">
                Tỷ giá mua chuyển khoản / bán ra tại ngân hàng thương mại thường có biên độ (spread) khác với tỷ giá tham chiếu Frankfurter API v2 ở trên. Bảng này hiện sử dụng dữ liệu minh họa (DEMO) cho đến khi tích hợp API từng ngân hàng.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Tìm ngân hàng thương mại..."
                className="h-9 pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
              <Select
                value={pairFilter}
                onChange={(e) => setPairFilter(e.target.value)}
                className="h-9 w-full sm:w-44"
                aria-label="Lọc cặp ngoại tệ"
              >
                <option value="ALL">Tất cả cặp tiền</option>
                <option value="USD/VND">USD/VND</option>
                <option value="EUR/VND">EUR/VND</option>
                <option value="CNY/VND">CNY/VND</option>
                <option value="JPY/VND">JPY/VND</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <DataTable
          columns={bankColumns}
          data={filteredBankRates}
          rowKey={(row) => row.id}
          emptyTitle="Không tìm thấy ngân hàng phù hợp"
          emptyDescription="Không có dòng tỷ giá ngân hàng mẫu nào khớp với từ khóa hoặc cặp ngoại tệ bạn đã chọn."
          emptyAction={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setBankSearch("");
                setPairFilter("ALL");
              }}
            >
              Đặt lại bộ lọc
            </Button>
          }
        />
      </Card>
    </div>
  );
}
