"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Info,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FxTrendChart } from "@/components/charts/FxTrendChart";
import {
  buildCurrencySlices,
  CurrencyDonutChart,
} from "@/components/charts/CurrencyDonutChart";
import {
  DEMO_RECENT_ACTIVITIES,
  DEMO_USD_TREND,
} from "@/data/demoData";
import {
  computeContractMetrics,
  TRADE_TYPE_LABELS,
} from "@/lib/contracts";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxHistory, useFxLatestRates } from "@/hooks/useFxRates";
import { useAuth } from "@/context/AuthContext";
import { formatObservationDateVi } from "@/lib/fx/client";
import { cn } from "@/lib/utils";

const DASHBOARD_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
];

const RANGE_OPTIONS = [
  { days: 7, label: "7D" },
  { days: 14, label: "14D" },
  { days: 30, label: "1M" },
  { days: 90, label: "3M" },
] as const;

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toLocaleString("vi-VN", {
      maximumFractionDigits: 2,
    })} tỷ`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("vi-VN", {
      maximumFractionDigits: 1,
    })} tr`;
  }
  return formatVnd(value);
}

function MiniSparkline({
  color,
  points,
}: {
  color: string;
  points: string;
}) {
  return (
    <svg
      viewBox="0 0 80 32"
      className="h-9 w-20 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function DashboardView() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [selectedDays, setSelectedDays] = React.useState<number>(30);
  const [useDemoChartFallback, setUseDemoChartFallback] = React.useState(false);

  const latestRates = useFxLatestRates(DASHBOARD_PAIRS);
  const usdHistory = useFxHistory("USD", "VND", selectedDays);
  const { contracts, loading: contractsLoading, backendName } = useContracts();

  const greetingName = React.useMemo(() => {
    const raw = profile?.fullName?.trim();
    if (raw) {
      const parts = raw.split(/\s+/);
      return parts.slice(-2).join(" ");
    }
    if (user?.email) return user.email.split("@")[0];
    return "Thu Trang";
  }, [profile, user]);

  const enrichedContracts = React.useMemo(
    () =>
      contracts.map((contract) => ({
        contract,
        metrics: computeContractMetrics(contract),
      })),
    [contracts]
  );

  const activeContracts = React.useMemo(
    () =>
      enrichedContracts.filter(
        ({ contract }) =>
          contract.status !== "settled" && contract.status !== "cancelled"
      ),
    [enrichedContracts]
  );

  const hedgedCount = React.useMemo(
    () =>
      activeContracts.filter(({ contract }) => contract.status === "hedged")
        .length,
    [activeContracts]
  );

  const totalOpenBudgetVnd = React.useMemo(
    () =>
      activeContracts.reduce((sum, { metrics }) => sum + metrics.budgetVnd, 0),
    [activeContracts]
  );

  const currencySlices = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const { contract, metrics } of activeContracts) {
      map[contract.currency] = (map[contract.currency] ?? 0) + metrics.budgetVnd;
    }
    return buildCurrencySlices(map);
  }, [activeContracts]);

  const urgentContracts = React.useMemo(
    () =>
      activeContracts
        .filter(
          ({ metrics }) =>
            metrics.deadlineAlert === "overdue" ||
            metrics.deadlineAlert === "urgent"
        )
        .sort((a, b) => a.metrics.daysUntilDue - b.metrics.daysUntilDue),
    [activeContracts]
  );

  const upcomingList = React.useMemo(
    () =>
      [...activeContracts]
        .sort((a, b) => a.metrics.daysUntilDue - b.metrics.daysUntilDue)
        .slice(0, 4),
    [activeContracts]
  );

  const usdQuote =
    latestRates.data?.quotes.find((q) => q.pair === "USD/VND") ?? null;
  const usdChange = usdQuote?.change7dPercent ?? null;

  const chartData = React.useMemo(() => {
    if (useDemoChartFallback) return DEMO_USD_TREND;
    const pts = usdHistory.data?.points ?? [];
    return pts.map((p) => ({
      date: p.displayDate,
      rate: p.rate,
      average: p.average,
    }));
  }, [usdHistory.data, useDemoChartFallback]);

  const handleRefreshAll = () => {
    setUseDemoChartFallback(false);
    latestRates.refresh();
    usdHistory.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Welcome Header theo định hướng Modern Enterprise SaaS */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-navy-900">
            Xin chào, {greetingName}!
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Cùng theo dõi tình hình tài chính, biến động tỷ giá trực tiếp và quản trị rủi ro ngoại hối hiệu quả hơn.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="teal" dot>
            Frankfurter API v2 · Trực tiếp
          </Badge>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  (latestRates.loading || usdHistory.loading) && "animate-spin"
                )}
              />
            }
            onClick={handleRefreshAll}
          >
            Làm mới
          </Button>
          <LinkButton
            href="/contracts"
            variant="primary"
            size="sm"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            className="bg-blue-600 border-blue-600 hover:bg-blue-700"
          >
            Hợp đồng
          </LinkButton>
        </div>
      </div>

      {/* Hàng 1: 4 Thẻ KPI màu pastel tinh tế kèm mini sparkline */}
      <section
        aria-label="Chỉ số tổng quan tài chính"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* KPI 1: Tổng giá trị thanh toán FX */}
        <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 sm:p-5 transition-all hover:shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs">
                <DollarSign className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-600 truncate">
                  Tổng giá trị thanh toán FX
                </p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-navy-900 tabular-nums truncate">
                  {contractsLoading
                    ? "Đang tải..."
                    : formatCompactVnd(totalOpenBudgetVnd)}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <span className="text-[11px] font-medium text-blue-700">
              {backendName === "supabase" ? "Supabase Cloud" : "Kho cục bộ"} ·{" "}
              {activeContracts.length} HĐ mở
            </span>
            <MiniSparkline
              color="#2563EB"
              points="2,26 16,22 28,24 42,15 56,17 70,9 78,6"
            />
          </div>
        </div>

        {/* KPI 2: Tỷ giá tham chiếu USD/VND (API thật) */}
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 sm:p-5 transition-all hover:shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-600 truncate">
                  Tỷ giá USD/VND (API v2)
                </p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-navy-900 tabular-nums truncate">
                  {latestRates.loading && !usdQuote
                    ? "..."
                    : usdQuote?.rate
                      ? `${formatExchangeRate(usdQuote.rate, "VND")} ₫`
                      : "—"}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums",
                usdChange !== null && usdChange > 0
                  ? "text-rose-600"
                  : "text-emerald-700"
              )}
            >
              {usdChange !== null ? (
                <>
                  {usdChange > 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {usdChange > 0 ? "+" : ""}
                  {usdChange.toFixed(2)}% (7N)
                </>
              ) : (
                formatObservationDateVi(usdQuote?.observationDate ?? null)
              )}
            </span>
            <MiniSparkline
              color="#10B981"
              points="2,24 18,20 30,22 45,14 60,16 78,10"
            />
          </div>
        </div>

        {/* KPI 3: Thanh toán sắp đến hạn */}
        <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4 sm:p-5 transition-all hover:shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white shadow-xs">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-600 truncate">
                  Thanh toán sắp đến hạn
                </p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-navy-900 tabular-nums">
                  {contractsLoading ? "..." : `${urgentContracts.length} khoản mục`}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-amber-800">
              Quá hạn hoặc trong 7 ngày tới
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-amber-400/70 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
        </div>

        {/* KPI 4: Hợp đồng hiệu lực */}
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/80 p-4 sm:p-5 transition-all hover:shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-xs">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-600 truncate">
                  Hợp đồng hiệu lực
                </p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-navy-900 tabular-nums">
                  {contractsLoading ? "..." : `${activeContracts.length} hợp đồng`}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <span className="text-[11px] font-medium text-indigo-700">
              {hedgedCount} hợp đồng đã phòng vệ
            </span>
            <MiniSparkline
              color="#6366F1"
              points="2,28 14,22 26,25 40,18 54,14 66,16 78,8"
            />
          </div>
        </div>
      </section>

      {/* Hàng 2: Bento Grid 3 cột (Biểu đồ USD/VND + Donut cơ cấu tiền tệ + Cảnh báo & Lịch thanh toán) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Cột trái (5/12): Biến động tỷ giá USD/VND */}
        <Card className="xl:col-span-5 flex flex-col">
          <CardHeader className="gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600 shrink-0" />
              <CardTitle>Biến động tỷ giá USD/VND</CardTitle>
            </div>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => {
                    setUseDemoChartFallback(false);
                    setSelectedDays(opt.days);
                  }}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                    selectedDays === opt.days
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-navy-900"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between gap-3">
            {usdHistory.loading && chartData.length === 0 ? (
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
            ) : usdHistory.error && !useDemoChartFallback ? (
              <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                <p>Chưa tải được chuỗi lịch sử từ Frankfurter API v2.</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleRefreshAll}
                  >
                    Thử lại
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setUseDemoChartFallback(true)}
                  >
                    Xem dữ liệu DEMO
                  </Button>
                </div>
              </div>
            ) : (
              <FxTrendChart
                data={chartData}
                height={255}
                unit="₫"
                seriesLabel={
                  useDemoChartFallback
                    ? "Tỷ giá minh họa (DEMO)"
                    : "Tỷ giá tham chiếu USD/VND"
                }
                averageLabel="Trung bình kỳ"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span>
                Nguồn:{" "}
                <strong className="text-teal-700">
                  {useDemoChartFallback ? "Dữ liệu DEMO dự phòng" : "Frankfurter API v2"}
                </strong>
              </span>
              <span>
                Cập nhật:{" "}
                {formatObservationDateVi(
                  usdHistory.data?.metadata.observationDate ?? null
                )}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Cột giữa (4/12): Cơ cấu thanh toán theo tiền tệ (Donut Chart từ HĐ thực tế) */}
        <Card className="xl:col-span-4 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Cơ cấu thanh toán theo tiền tệ</CardTitle>
              <CardDescription className="mt-0.5">
                Phân bổ tỷ trọng theo danh mục hợp đồng mở hiện tại.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <CurrencyDonutChart
              slices={currencySlices}
              centerLabel={formatCompactVnd(totalOpenBudgetVnd)}
              centerSublabel={`${activeContracts.length} HĐ mở`}
            />
          </CardContent>
        </Card>

        {/* Cột phải (3/12): Cảnh báo rủi ro tỷ giá + Lịch thanh toán sắp đến hạn */}
        <div className="xl:col-span-3 flex flex-col gap-4">
          {/* Cảnh báo rủi ro tỷ giá */}
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-rose-700 font-semibold text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Cảnh báo rủi ro tỷ giá</span>
              </div>
              <Link
                href="/risk-simulator"
                className="text-[11px] font-semibold text-rose-700 hover:underline whitespace-nowrap"
              >
                Xem chi tiết →
              </Link>
            </div>
            <p className="text-xs leading-relaxed text-rose-950">
              {urgentContracts.length > 0
                ? `Hiện có ${urgentContracts.length} hợp đồng quá hạn hoặc sắp đến hạn ≤ 7 ngày. Nên mô phỏng biên độ ±2% đến ±5% trước khi chốt ngoại tệ.`
                : "Chưa có khoản thanh toán khẩn cấp trong 7 ngày tới. Theo dõi sát biến động USD/VND."}
            </p>
          </div>

          {/* Lịch thanh toán sắp đến hạn */}
          <Card className="flex-1">
            <CardHeader className="py-3.5 px-4">
              <CardTitle className="text-sm">Lịch thanh toán sắp đến hạn</CardTitle>
              <Link
                href="/contracts"
                className="text-[11px] font-semibold text-blue-600 hover:underline whitespace-nowrap"
              >
                Xem tất cả →
              </Link>
            </CardHeader>
            <CardContent className="p-3 space-y-2">
              {upcomingList.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Không có hợp đồng mở sắp đến hạn.
                </p>
              ) : (
                upcomingList.map(({ contract, metrics }) => {
                  const isOverdue = metrics.daysUntilDue < 0;
                  const isUrgent =
                    metrics.daysUntilDue >= 0 && metrics.daysUntilDue <= 7;
                  return (
                    <button
                      key={contract.id}
                      type="button"
                      onClick={() => router.push(`/contracts/${contract.id}`)}
                      className="w-full rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-left transition-colors hover:border-blue-200 hover:bg-blue-50/40 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-slate-500">
                          {contract.paymentDueDate}
                        </span>
                        <span className="font-mono text-xs font-bold text-navy-900 tabular-nums">
                          {formatCurrencyAmount(
                            contract.contractAmount,
                            contract.currency
                          )}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600 truncate">
                          {TRADE_TYPE_LABELS[contract.tradeType]} ·{" "}
                          {contract.supplier}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                            isOverdue
                              ? "bg-rose-100 text-rose-700"
                              : isUrgent
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-700"
                          )}
                        >
                          {isOverdue
                            ? `Quá ${Math.abs(metrics.daysUntilDue)} ngày`
                            : `Còn ${metrics.daysUntilDue} ngày`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Hàng 3: Hoạt động gần đây (DEMO) + Tổng quan nhanh tỷ giá trực tiếp */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Hoạt động gần đây (DEMO) */}
        <Card className="xl:col-span-6">
          <CardHeader className="py-3.5">
            <div className="flex items-center gap-2">
              <CardTitle>Hoạt động gần đây</CardTitle>
              <DemoBadge label="DEMO" />
            </div>
            <Link
              href="/contracts"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Xem tất cả →
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-100">
            {DEMO_RECENT_ACTIVITIES.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.category === "Tỷ giá" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : item.category === "Thanh toán" ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                  ) : (
                    <Info className="h-4 w-4 shrink-0 text-blue-600" />
                  )}
                  <span className="text-slate-700 truncate font-medium">
                    {item.title}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {item.time}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Tổng quan nhanh: 5 cặp tỷ giá trực tiếp */}
        <Card className="xl:col-span-6">
          <CardHeader className="py-3.5">
            <div className="flex items-center gap-2">
              <CardTitle>Tổng quan nhanh ngoại tệ</CardTitle>
              <Badge variant="teal">Live API v2</Badge>
            </div>
            <Link
              href="/exchange-rates"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Vietcombank & Biểu đồ →
            </Link>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-100">
            {DASHBOARD_PAIRS.map((pair) => {
              const q = latestRates.data?.quotes.find((x) => x.pair === pair);
              const change = q?.change7dPercent ?? null;
              return (
                <div
                  key={pair}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <span className="font-medium text-slate-600">
                    Tỷ giá {pair} (Tham chiếu)
                  </span>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm font-bold text-navy-900 tabular-nums">
                      {latestRates.loading && !q
                        ? "..."
                        : q?.rate
                          ? `${formatExchangeRate(q.rate, "VND")} ₫`
                          : "—"}
                    </span>
                    <span
                      className={cn(
                        "w-16 text-right font-mono text-[11px] font-semibold tabular-nums",
                        change === null
                          ? "text-slate-400"
                          : change > 0
                            ? "text-rose-600"
                            : change < 0
                              ? "text-emerald-600"
                              : "text-slate-500"
                      )}
                    >
                      {change === null
                        ? "—"
                        : `${change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}${change.toFixed(2)}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
