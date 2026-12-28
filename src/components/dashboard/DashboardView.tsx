"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChevronRight,
  FileText,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { FxTrendChart } from "@/components/charts/FxTrendChart";
import { DEMO_USD_TREND } from "@/data/demoData";
import { computeContractMetrics, type Contract } from "@/lib/contracts";
import { formatCurrencyAmount, formatExchangeRate, formatVnd } from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxHistory, useFxLatestRates, useVcbRates } from "@/hooks/useFxRates";
import {
  formatObservationDateVi,
  formatReferenceRate,
  formatRetrievedTimeVi,
} from "@/lib/fx/client";
import { cn } from "@/lib/utils";

const DASHBOARD_PAIRS = ["USD/VND"];

const TIMEFRAME_TABS = [
  { key: "7N", days: 7, label: "7 ngày" },
  { key: "1T", days: 30, label: "30 ngày" },
  { key: "3T", days: 90, label: "90 ngày" },
] as const;

const HERO_STEPS = [
  {
    label: "1. Nhập đơn",
    href: "/contracts",
    icon: FileText,
  },
  {
    label: "2. Tính giá",
    href: "/import-cost",
    icon: Calculator,
  },
  {
    label: "3. Khóa rủi ro",
    href: "/risk-simulator",
    icon: ShieldCheck,
  },
] as const;

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatCompactVnd(vnd: number): string {
  if (!Number.isFinite(vnd) || vnd === 0) return "0 ₫";
  if (Math.abs(vnd) >= 1_000_000_000) {
    const billions = vnd / 1_000_000_000;
    return `${billions.toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} tỷ ₫`;
  }
  if (Math.abs(vnd) >= 1_000_000) {
    const millions = vnd / 1_000_000;
    return `${millions.toLocaleString("vi-VN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })} triệu ₫`;
  }
  return formatVnd(vnd);
}

export function DashboardView() {
  const [selectedDays, setSelectedDays] = React.useState<number>(30);
  const [useDemoChartFallback, setUseDemoChartFallback] = React.useState(false);

  const latestUsd = useFxLatestRates(DASHBOARD_PAIRS);
  const vcbRates = useVcbRates();
  const usdHistory = useFxHistory("USD", "VND", selectedDays);
  const {
    contracts,
    loading: contractsLoading,
    storageMode,
  } = useContracts();

  const activeTimeframe =
    TIMEFRAME_TABS.find((t) => t.days === selectedDays) ?? TIMEFRAME_TABS[1];

  const enrichedContracts = React.useMemo(
    () =>
      contracts.map((contract) => ({
        contract,
        metrics: computeContractMetrics(contract),
      })),
    [contracts]
  );

  // Các hợp đồng đang mở (chưa tất toán, chưa hủy)
  const openContracts = React.useMemo(
    () =>
      enrichedContracts.filter(
        ({ contract }) =>
          contract.status !== "settled" && contract.status !== "cancelled"
      ),
    [enrichedContracts]
  );

  // Hợp đồng đến hạn trong 30 ngày tới (bao gồm hợp đồng quá hạn cần xử lý)
  const dueWithin30Days = React.useMemo(
    () => openContracts.filter(({ metrics }) => metrics.daysUntilDue <= 30),
    [openContracts]
  );

  const dueWithin7Days = React.useMemo(
    () => openContracts.filter(({ metrics }) => metrics.daysUntilDue <= 7),
    [openContracts]
  );

  const due30TotalVnd = React.useMemo(
    () =>
      dueWithin30Days.reduce((sum, { metrics }) => sum + metrics.budgetVnd, 0),
    [dueWithin30Days]
  );

  // Hợp đồng mở chưa phòng vệ FX
  const unhedgedOpen = React.useMemo(
    () => openContracts.filter(({ contract }) => contract.status !== "hedged"),
    [openContracts]
  );

  const hedgedOpenCount = openContracts.length - unhedgedOpen.length;

  const overdueCount = React.useMemo(
    () =>
      openContracts.filter(({ metrics }) => metrics.deadlineAlert === "overdue")
        .length,
    [openContracts]
  );

  // Đánh giá mức rủi ro tổng thể & tỷ lệ phòng vệ
  const riskAssessment = React.useMemo(() => {
    if (openContracts.length === 0) {
      return {
        label: "Thấp",
        tone: "low" as const,
        pillText: "Chỉ số phòng vệ: 100% · An toàn",
      };
    }

    const hedgedPct = Math.round(
      (hedgedOpenCount / openContracts.length) * 100
    );
    const unhedgedRatio = unhedgedOpen.length / openContracts.length;

    if (overdueCount > 0 || unhedgedRatio >= 0.7) {
      return {
        label: "Cao",
        tone: "high" as const,
        pillText: `Phòng vệ ${hedgedPct}% · ${unhedgedOpen.length}/${openContracts.length} HĐ chưa khóa FX`,
      };
    }
    if (unhedgedRatio >= 0.3) {
      return {
        label: "Trung bình",
        tone: "medium" as const,
        pillText: `Chỉ số phòng vệ: ${hedgedPct}% · ${unhedgedOpen.length} HĐ chưa khóa`,
      };
    }
    return {
      label: "Thấp",
      tone: "low" as const,
      pillText: `Chỉ số phòng vệ: ${hedgedPct}% · An toàn`,
    };
  }, [
    openContracts.length,
    hedgedOpenCount,
    unhedgedOpen.length,
    overdueCount,
  ]);

  // Danh sách "Cần xử lý ngay": ưu tiên hợp đồng quá hạn & sắp đến hạn chưa phòng vệ FX
  const actionItems = React.useMemo(() => {
    const sorted = [...unhedgedOpen].sort(
      (a, b) => a.metrics.daysUntilDue - b.metrics.daysUntilDue
    );
    return sorted.slice(0, 3);
  }, [unhedgedOpen]);

  const usdQuote = latestUsd.data?.quotes[0] ?? null;
  const usdChange7d = usdQuote?.change7dPercent ?? null;
  const vcbUsdSell =
    vcbRates.data?.rates.find((r) => r.code === "USD")?.sell ?? null;

  const usdTrendPoints = React.useMemo(() => {
    if (useDemoChartFallback) return DEMO_USD_TREND;
    if (!usdHistory.data || usdHistory.data.status !== "available") return [];
    return usdHistory.data.points.map((pt) => ({
      date: pt.displayDate,
      rate: pt.rate,
      average: pt.average,
    }));
  }, [usdHistory.data, useDemoChartFallback]);

  const topUrgentContract: Contract | null = actionItems[0]?.contract ?? null;

  // Hộp "Đề xuất" bằng ngôn ngữ tự nhiên dựa trên dữ liệu thực tế từ Frankfurter API v2
  const fxInsightText = React.useMemo(() => {
    const periodPct = usdHistory.data?.periodChangePercent ?? null;
    const contractRefText = topUrgentContract
      ? `cho đơn hàng ${topUrgentContract.contractReference} (hạn ${formatDateVi(topUrgentContract.paymentDueDate)})`
      : "cho các đơn hàng nhập khẩu sắp thanh toán";

    if (useDemoChartFallback) {
      return `Đang hiển thị dữ liệu minh họa (DEMO dự phòng). Khi kết nối lại tỷ giá tham chiếu, hãy mô phỏng rủi ro ${contractRefText} để chuẩn bị quỹ dự phòng.`;
    }

    if (periodPct === null) {
      return `Theo dõi tỷ giá tham chiếu USD/VND từ Frankfurter API v2 và chủ động mô phỏng kịch bản ±2% đến ±5% ${contractRefText}.`;
    }

    const absPct = Math.abs(periodPct).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    if (periodPct > 0.1) {
      return `Tỷ giá USD/VND biến động +${absPct}% trong ${activeTimeframe.label} qua — khuyến nghị mô phỏng rủi ro hoặc trao đổi ngân hàng khóa tỷ giá kỳ hạn (Forward) ${contractRefText}.`;
    }
    if (periodPct < -0.1) {
      return `Tỷ giá USD/VND giảm ${absPct}% trong ${activeTimeframe.label} qua — thuận lợi cho chi phí nhập khẩu; doanh nghiệp xuất khẩu nên kiểm tra tác động lên khoản thu ${contractRefText}.`;
    }
    return `Tỷ giá USD/VND ổn định (${periodPct >= 0 ? "+" : ""}${absPct}%) trong ${activeTimeframe.label} qua — phù hợp để rà soát ngân sách và khóa một phần tỷ giá ${contractRefText}.`;
  }, [
    usdHistory.data?.periodChangePercent,
    activeTimeframe.label,
    topUrgentContract,
    useDemoChartFallback,
  ]);

  const handleRefreshFx = () => {
    setUseDemoChartFallback(false);
    latestUsd.refresh();
    vcbRates.refresh();
    usdHistory.refresh();
  };

  return (
    <div className="space-y-6">
      {/* 1. HERO BANNER GỌN (~230px TRÊN DESKTOP) — THẤY NGAY BANNER + 3 KPI + ĐẦU BIỂU ĐỒ */}
      <section
        aria-label="Quy trình quản trị tỷ giá 3 bước"
        className="relative overflow-hidden rounded-2xl border border-[#1E3A8A]/25 bg-[#0F172A] shadow-xs"
      >
        {/* Ảnh nền cảng container & thẻ tỷ giá phủ kín banner */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dashboard-hero.png"
          alt="Cảng vận tải biển quốc tế và dữ liệu tỷ giá USD sang VND"
          className="absolute inset-0 h-full w-full object-cover object-right select-none"
        />

        {/* Lớp phủ gradient tối từ trái sang phải giúp chữ trắng sắc nét */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/95 via-[#1D4ED8]/55 to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/60 via-transparent to-[#0F172A]/20 sm:hidden"
          aria-hidden="true"
        />

        {/* Nội dung chính nửa bên trái banner (compact height ~225px-245px trên desktop) */}
        <div className="relative z-10 flex flex-col justify-between gap-3.5 p-5 sm:px-7 sm:py-5.5 max-w-[660px]">
          <div className="space-y-2">
            {/* Nhãn trạng thái thực tế ngắn gọn thay cho khẩu hiệu quảng cáo */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-100 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {vcbRates.data?.isLive || latestUsd.data
                  ? "Cập nhật tỷ giá hôm nay · Live"
                  : "Đang đồng bộ tỷ giá trực tiếp"}
              </span>
              {storageMode !== "supabase" && (
                <span className="inline-flex items-center rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200 backdrop-blur-md">
                  {storageMode === "demo_presentation"
                    ? "Trình diễn DEMO"
                    : "Hợp đồng mẫu DEMO"}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-white leading-snug">
              Quản trị tỷ giá &amp; Chi phí nhập khẩu
            </h1>

            <p className="text-xs sm:text-sm leading-relaxed text-blue-100/90 max-w-lg">
              Theo dõi tỷ giá thực tế, tính giá vốn về kho và phòng vệ rủi ro
              trong 3 bước.
            </p>
          </div>

          {/* 3 nút bước kính mờ + nút trắng CTA gọn gàng */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {HERO_STEPS.map((step, index) => {
              const StepIcon = step.icon;
              return (
                <React.Fragment key={step.label}>
                  <Link
                    href={step.href}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/22 hover:border-white/40"
                  >
                    <StepIcon className="h-3.5 w-3.5 text-blue-200 shrink-0" />
                    <span>{step.label}</span>
                  </Link>
                  {index < HERO_STEPS.length - 1 && (
                    <ChevronRight
                      className="hidden sm:block h-3.5 w-3.5 text-white/40 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              );
            })}

            <Link
              href="/import-cost"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#0F172A] shadow-sm transition-colors hover:bg-blue-50 sm:ml-1"
            >
              <span>Bắt đầu tính giá nhập</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#2563EB]" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. 3 THẺ KPI CHUẨN FINTECH (STRIPE / LINEAR / WISE — TỐI GIẢN, SẮC NÉT, KHÔNG KHUNG ICON RƯỜM RÀ) */}
      <section
        aria-label="Chỉ số cốt lõi hôm nay"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {/* KPI 1: USD/VND hôm nay */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              USD/VND hôm nay
            </span>
            {!latestUsd.loading && !latestUsd.error && usdChange7d !== null && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums whitespace-nowrap",
                  usdChange7d > 0
                    ? "bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/60 dark:text-red-300"
                    : "bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300"
                )}
              >
                {usdChange7d > 0 ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {usdChange7d > 0 ? "+" : ""}
                {usdChange7d.toFixed(2).replace(".", ",")}% (7N)
              </span>
            )}
          </div>

          <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {latestUsd.loading
              ? "Đang tải..."
              : latestUsd.error || !usdQuote || usdQuote.status !== "available"
                ? "Không khả dụng"
                : `${formatReferenceRate(usdQuote.rate, "VND")} ₫`}
          </div>

          <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            {latestUsd.error ? (
              "Chưa kết nối được Frankfurter API v2"
            ) : vcbUsdSell !== null ? (
              <>
                Frankfurter v2 · Bán VCB:{" "}
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                  {formatExchangeRate(vcbUsdSell, "VND")} ₫
                </span>
              </>
            ) : (
              `Tham chiếu Frankfurter · ${formatObservationDateVi(usdQuote?.observationDate ?? null)}`
            )}
          </p>
        </Card>

        {/* KPI 2: Sắp thanh toán */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sắp thanh toán (30 ngày)
            </span>
            {!contractsLoading && dueWithin7Days.length > 0 && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 tabular-nums whitespace-nowrap">
                {dueWithin7Days.length} đơn ≤ 7N
              </span>
            )}
          </div>

          <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {contractsLoading ? "Đang tải..." : formatCompactVnd(due30TotalVnd)}
          </div>

          <p className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            {contractsLoading
              ? "Đang đồng bộ danh sách hợp đồng..."
              : `${dueWithin30Days.length} đơn hàng đến hạn thanh toán`}
          </p>
        </Card>

        {/* KPI 3: Mức rủi ro hiện tại */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Mức rủi ro hiện tại
            </span>
            {!contractsLoading && (
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  riskAssessment.tone === "high"
                    ? "bg-[#EF4444]"
                    : riskAssessment.tone === "medium"
                      ? "bg-amber-500"
                      : "bg-[#0D9488]"
                )}
              />
            )}
          </div>

          <div className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {contractsLoading ? "Đang đánh giá..." : riskAssessment.label}
          </div>

          <p className="text-xs leading-snug text-slate-500 dark:text-slate-400 tabular-nums">
            {contractsLoading ? "Đang tính tỷ lệ phòng vệ..." : riskAssessment.pillText}
          </p>
        </Card>
      </section>

      {/* 3. HÀNG DƯỚI 2 CỘT: BIỂU ĐỒ DIỄN BIẾN USD/VND + ĐỀ XUẤT (TRÁI) & CẦN XỬ LÝ NGAY (PHẢI) */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Diễn biến tỷ giá USD/VND (7N / 1T / 3T) + Hộp Đề xuất */}
        <Card className="xl:col-span-7 p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Diễn biến tỷ giá USD/VND ({activeTimeframe.label})
                </h2>
                {useDemoChartFallback && <DemoBadge label="DEMO dự phòng" />}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {useDemoChartFallback
                  ? "Đang hiển thị dữ liệu mẫu (DEMO) vì chưa kết nối được API."
                  : `Nguồn: Frankfurter API v2 · Quan sát ${formatObservationDateVi(usdHistory.data?.metadata.observationDate ?? null)} · Tải lúc ${formatRetrievedTimeVi(usdHistory.data?.metadata.retrievedAt ?? null)}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Bộ chuyển khung thời gian 7N / 1T / 3T */}
              <div
                className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
                role="group"
                aria-label="Chọn khung thời gian biểu đồ tỷ giá"
              >
                {TIMEFRAME_TABS.map((tab) => {
                  const active = selectedDays === tab.days;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setUseDemoChartFallback(false);
                        setSelectedDays(tab.days);
                      }}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-[#2563EB] text-white shadow-2xs"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                      )}
                    >
                      {tab.key}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleRefreshFx}
                disabled={usdHistory.loading}
                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Làm mới tỷ giá"
                aria-label="Làm mới tỷ giá"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    usdHistory.loading && "animate-spin"
                  )}
                />
              </button>
            </div>
          </div>

          {/* Biểu đồ diện tích Cobalt Blue */}
          <div>
            {usdHistory.loading && !useDemoChartFallback ? (
              <div className="h-[245px] rounded-xl border border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40 animate-pulse flex items-center justify-center text-xs text-slate-400">
                Đang tải dữ liệu lịch sử USD/VND ({activeTimeframe.label})...
              </div>
            ) : usdHistory.error && !useDemoChartFallback ? (
              <div className="space-y-3">
                <ErrorState
                  title="Không thể tải biểu đồ tỷ giá USD/VND"
                  description={usdHistory.error}
                  onRetry={handleRefreshFx}
                />
                <div className="flex justify-center">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setUseDemoChartFallback(true)}
                  >
                    Xem dữ liệu minh họa dự phòng (DEMO)
                  </Button>
                </div>
              </div>
            ) : usdTrendPoints.length === 0 ? (
              <EmptyState
                title="Chưa có dữ liệu lịch sử cho khung thời gian này"
                description="Vui lòng nhấn Làm mới để thử tải lại từ Frankfurter API v2."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleRefreshFx}
                  >
                    Thử tải lại
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2">
                {usdHistory.data?.latestRate && !useDemoChartFallback && (
                  <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono font-semibold text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                      <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                      Hôm nay:{" "}
                      {formatReferenceRate(usdHistory.data.latestRate, "VND")} ₫
                    </span>
                    {usdHistory.data.periodChangePercent !== null && (
                      <span
                        className={cn(
                          "font-mono font-semibold",
                          usdHistory.data.periodChangePercent > 0
                            ? "text-[#EF4444] dark:text-red-400"
                            : "text-[#0D9488] dark:text-teal-400"
                        )}
                      >
                        ({usdHistory.data.periodChangePercent > 0 ? "+" : ""}
                        {usdHistory.data.periodChangePercent
                          .toFixed(2)
                          .replace(".", ",")}
                        %)
                      </span>
                    )}
                  </div>
                )}
                <FxTrendChart
                  data={usdTrendPoints}
                  unit="VND"
                  height={230}
                  seriesLabel={
                    useDemoChartFallback
                      ? "Tỷ giá minh họa (DEMO)"
                      : "Tỷ giá tham chiếu USD/VND"
                  }
                  yAxisOrientation="right"
                />
              </div>
            )}
          </div>

          {/* Hộp "Đề xuất" bằng ngôn ngữ tự nhiên màu Teal dịu */}
          <div className="flex items-start gap-3 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-4 py-3 text-xs leading-relaxed text-[#134E4A] dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-200">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400" />
            <div>
              <strong className="font-semibold">Đề xuất: </strong>
              <span>{fxInsightText}</span>{" "}
              <span className="opacity-75">
                (Gợi ý hỗ trợ theo quy tắc, không phải dự báo tỷ giá.)
              </span>
            </div>
          </div>
        </Card>

        {/* Cột phải: Khung "Cần xử lý ngay" cho các hợp đồng sắp đến hạn kèm nút "Mô phỏng ngay ->" */}
        <Card className="xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Cần xử lý ngay
                </h2>
                {!contractsLoading && (
                  <Badge variant="neutral">
                    {unhedgedOpen.length} việc cần làm
                  </Badge>
                )}
              </div>
              {storageMode !== "supabase" && <DemoBadge label="DEMO" />}
            </div>

            {contractsLoading ? (
              <LoadingState variant="table" />
            ) : actionItems.length === 0 ? (
              <EmptyState
                title="Không có hợp đồng cần xử lý gấp"
                description="Tất cả các hợp đồng đang mở đều đã được khóa phòng vệ FX hoặc đã tất toán."
                action={
                  <LinkButton href="/contracts" size="sm" variant="secondary">
                    Xem danh sách hợp đồng
                  </LinkButton>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {actionItems.map(({ contract, metrics }) => {
                  const isOverdue = metrics.deadlineAlert === "overdue";
                  return (
                    <div
                      key={contract.id}
                      className="space-y-2 py-3.5 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          href={`/contracts/${contract.id}`}
                          className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 hover:text-[#2563EB] dark:text-white dark:hover:text-blue-400"
                        >
                          {contract.supplier}
                        </Link>
                        <div className="shrink-0 text-right">
                          <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatCompactVnd(metrics.budgetVnd)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-medium tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200">
                            {contract.contractReference}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">·</span>
                          <span className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {formatCurrencyAmount(
                              contract.contractAmount,
                              contract.currency
                            )}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">·</span>
                          <span
                            className={cn(
                              "font-medium tabular-nums whitespace-nowrap",
                              isOverdue
                                ? "text-[#EF4444] dark:text-red-400"
                                : metrics.daysUntilDue <= 7
                                  ? "text-amber-700 dark:text-amber-300"
                                  : "text-slate-600 dark:text-slate-300"
                            )}
                          >
                            {isOverdue
                              ? `Quá hạn ${Math.abs(metrics.daysUntilDue)}N`
                              : `Hạn ${metrics.daysUntilDue}N`}
                          </span>
                        </div>

                        <LinkButton
                          href={`/risk-simulator?contractId=${contract.id}`}
                          size="sm"
                          variant="secondary"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          className="shrink-0 whitespace-nowrap border-[#E2E8F0] hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:hover:border-blue-500 dark:hover:text-blue-400"
                        >
                          Mô phỏng ngay
                        </LinkButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800 flex items-center justify-center">
            <Link
              href="/contracts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline dark:text-blue-400"
            >
              <span>Xem tất cả công việc ({unhedgedOpen.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
