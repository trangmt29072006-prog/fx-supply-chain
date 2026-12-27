"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  DollarSign,
  Eye,
  ShieldCheck,
  TrendingUp,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Button, LinkButton } from "@/components/ui/Button";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  KpiCard,
} from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/States";
import { ChartCard } from "@/components/charts/ChartCard";
import { FxTrendChart } from "@/components/charts/FxTrendChart";
import { ExposureBarChart } from "@/components/charts/ExposureBarChart";
import { FxSourceMetaBar } from "@/components/fx/FxSourceMetaBar";
import {
  DEMO_MONTHLY_EXPOSURE,
  DEMO_RECENT_ACTIVITIES,
  DEMO_USD_TREND,
} from "@/data/demoData";
import {
  computeContractMetrics,
  CONTRACT_STATUS_LABELS,
  TRADE_TYPE_LABELS,
  type Contract,
  type ContractStatus,
} from "@/lib/contracts";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
} from "@/lib/calculations";
import { cn } from "@/lib/utils";
import { useContracts } from "@/hooks/useContracts";
import { useFxHistory, useFxLatestRates } from "@/hooks/useFxRates";
import {
  formatObservationDateVi,
  formatReferenceRate,
} from "@/lib/fx/client";

type PreviewStateMode = "loading" | "empty" | "error";

const DASHBOARD_PAIRS = ["USD/VND", "EUR/VND", "CNY/VND", "JPY/VND", "KRW/VND"];

function statusVariant(status: ContractStatus) {
  switch (status) {
    case "hedged":
      return "teal" as const;
    case "settled":
      return "success" as const;
    case "overdue":
      return "danger" as const;
    case "active":
      return "warning" as const;
    case "draft":
      return "navy" as const;
    default:
      return "neutral" as const;
  }
}

export function DashboardView() {
  const router = useRouter();
  const [stateModalOpen, setStateModalOpen] = React.useState(false);
  const [previewMode, setPreviewMode] =
    React.useState<PreviewStateMode>("loading");
  const [useDemoChartFallback, setUseDemoChartFallback] = React.useState(false);

  const latestUsd = useFxLatestRates(DASHBOARD_PAIRS);
  const usdHistory = useFxHistory("USD", "VND", 30);
  const { contracts, loading: contractsLoading, backendName } = useContracts();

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

  const upcomingRows = React.useMemo(
    () => activeContracts.slice(0, 5),
    [activeContracts]
  );

  const totalOpenBudgetVnd = React.useMemo(
    () =>
      activeContracts.reduce((sum, { metrics }) => sum + metrics.budgetVnd, 0),
    [activeContracts]
  );

  const urgentCount = React.useMemo(
    () =>
      activeContracts.filter(
        ({ metrics }) =>
          metrics.deadlineAlert === "overdue" ||
          metrics.deadlineAlert === "urgent"
      ).length,
    [activeContracts]
  );

  const hedgedSharePercent = React.useMemo(() => {
    if (activeContracts.length === 0) return 0;
    const hedged = activeContracts.filter(
      ({ contract }) => contract.status === "hedged"
    ).length;
    return Math.round((hedged / activeContracts.length) * 100);
  }, [activeContracts]);

  const usdQuote = latestUsd.data?.quotes[0] ?? null;

  const usdKpiValue = latestUsd.loading
    ? "Đang tải..."
    : latestUsd.error || !usdQuote || usdQuote.status !== "available"
      ? "Không khả dụng"
      : `${formatReferenceRate(usdQuote.rate, "VND")} ₫`;

  const usdKpiSubtitle = latestUsd.loading
    ? "Đang truy vấn Frankfurter API v2..."
    : latestUsd.error
      ? "Lỗi kết nối Frankfurter API v2"
      : usdQuote && usdQuote.status === "available"
        ? `Tham chiếu · Quan sát ${formatObservationDateVi(usdQuote.observationDate)}`
        : "Tỷ giá tham chiếu chưa khả dụng";

  const usdChange = usdQuote?.change7dPercent ?? null;
  const usdKpiDelta = latestUsd.loading
    ? undefined
    : latestUsd.error
      ? "Lỗi API"
      : usdChange !== null
        ? `${usdChange > 0 ? "+" : ""}${usdChange.toFixed(2).replace(".", ",")}% (7N)`
        : "Tham chiếu";

  const usdTrendPoints = React.useMemo(() => {
    if (useDemoChartFallback) return DEMO_USD_TREND;
    if (!usdHistory.data || usdHistory.data.status !== "available") return [];
    return usdHistory.data.points.map((pt) => ({
      date: pt.displayDate,
      rate: pt.rate,
      average: pt.average,
    }));
  }, [usdHistory.data, useDemoChartFallback]);

  type UpcomingRow = {
    contract: Contract;
    metrics: ReturnType<typeof computeContractMetrics>;
  };

  const columns: DataTableColumn<UpcomingRow>[] = [
    {
      key: "code",
      header: "Mã HĐ",
      className: "px-3",
      render: ({ contract }) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-semibold text-navy-900">
            {contract.contractReference}
          </div>
          <div className="text-[11px] text-slate-500">
            {TRADE_TYPE_LABELS[contract.tradeType]}
          </div>
        </div>
      ),
    },
    {
      key: "supplier",
      header: "Đối tác",
      className: "px-3",
      render: ({ contract }) => (
        <div className="max-w-[145px]">
          <div className="truncate text-xs font-medium text-slate-800">
            {contract.supplier}
          </div>
          <div className="truncate text-[11px] text-slate-500">
            {contract.currency}
          </div>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Giá trị",
      align: "right",
      className: "px-3 whitespace-nowrap",
      render: ({ contract, metrics }) => (
        <div>
          <div className="font-mono text-xs font-semibold text-navy-900 tabular-nums">
            {formatCurrencyAmount(contract.contractAmount, contract.currency)}
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            {formatVnd(metrics.budgetVnd)}
          </div>
        </div>
      ),
    },
    {
      key: "dueDate",
      header: "Đáo hạn",
      className: "px-3 whitespace-nowrap",
      render: ({ contract, metrics }) => (
        <div>
          <div className="font-mono text-xs font-medium text-slate-800 tabular-nums">
            {contract.paymentDueDate}
          </div>
          <div
            className={
              metrics.deadlineAlert === "overdue"
                ? "text-[11px] font-semibold text-rose-700"
                : metrics.deadlineAlert === "urgent"
                  ? "text-[11px] font-semibold text-amber-700"
                  : "text-[11px] text-slate-500"
            }
          >
            {metrics.daysUntilDue < 0
              ? `Quá hạn ${Math.abs(metrics.daysUntilDue)}N`
              : `Còn ${metrics.daysUntilDue}N`}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      className: "px-3 whitespace-nowrap",
      render: ({ contract }) => (
        <Badge
          variant={statusVariant(contract.status)}
          dot
          className="px-2 py-0.5 text-[11px]"
        >
          {CONTRACT_STATUS_LABELS[contract.status]}
        </Badge>
      ),
    },
  ];

  const categoryVariant = (
    category: (typeof DEMO_RECENT_ACTIVITIES)[number]["category"]
  ) => {
    switch (category) {
      case "Thanh toán":
        return "warning" as const;
      case "Phòng vệ":
        return "teal" as const;
      case "Tỷ giá":
        return "navy" as const;
      default:
        return "neutral" as const;
    }
  };

  const handleRefreshFx = () => {
    setUseDemoChartFallback(false);
    latestUsd.refresh();
    usdHistory.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan điều hành ngoại hối"
        description="Theo dõi tỷ giá tham chiếu trực tiếp từ Frankfurter API v2 cùng danh mục hợp đồng đang quản lý và lịch đáo hạn thanh toán."
        breadcrumbs={[{ label: "Tổng quan" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Tỷ giá tham chiếu: Frankfurter v2
            </Badge>
            <DemoBadge label="Biểu đồ 6T & Nhật ký: DEMO" />
          </div>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Eye className="h-4 w-4" />}
              onClick={() => setStateModalOpen(true)}
            >
              Xem mẫu trạng thái UI
            </Button>
            <LinkButton
              href="/contracts"
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Quản lý hợp đồng
            </LinkButton>
          </>
        }
      />

      <DemoBanner
        title="Minh bạch nguồn dữ liệu trên bảng điều khiển"
        message="Tỷ giá tham chiếu USD/VND và biểu đồ 30 ngày lấy trực tiếp từ Frankfurter API v2 (không phải tỷ giá bán ngân hàng thương mại). Danh sách hợp đồng đồng bộ với kho lưu trữ cục bộ (có thể thay đổi ở trang Hợp đồng). Biểu đồ cơ cấu 6 tháng và nhật ký hoạt động là dữ liệu minh họa (DEMO)."
      />

      {/* Dải tỷ giá trực tiếp 5 ngoại tệ XNK */}
      <section
        aria-label="Tỷ giá tham chiếu nhanh 5 ngoại tệ"
        className="rounded-xl border border-slate-200/85 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(13,31,51,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            <span className="text-xs font-semibold text-navy-900">
              Thị trường ngoại tệ XNK (Tham chiếu trực tiếp)
            </span>
          </div>
          <LinkButton href="/exchange-rates" variant="ghost" size="sm">
            Xem tỷ giá Vietcombank & Biểu đồ
          </LinkButton>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {DASHBOARD_PAIRS.map((pair) => {
            const q = latestUsd.data?.quotes.find((item) => item.pair === pair);
            const change = q?.change7dPercent ?? null;
            return (
              <div
                key={pair}
                className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-slate-600">
                    {pair}
                  </span>
                  {change !== null && (
                    <span
                      className={cn(
                        "font-mono text-[10px] font-semibold tabular-nums",
                        change > 0
                          ? "text-rose-600"
                          : change < 0
                            ? "text-teal-700"
                            : "text-slate-500"
                      )}
                    >
                      {change > 0 ? "+" : ""}
                      {change.toFixed(2)}%
                    </span>
                  )}
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-navy-900 tabular-nums">
                  {latestUsd.loading && !q
                    ? "..."
                    : q && q.status === "available" && q.rate !== null
                      ? `${formatExchangeRate(q.rate, "VND")} ₫`
                      : "—"}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4 Thẻ KPI chính */}
      <section
        aria-label="Chỉ số tổng quan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          title="Tổng vị thế hợp đồng mở"
          value={contractsLoading ? "Đang tải..." : formatVnd(totalOpenBudgetVnd)}
          subtitle={`${activeContracts.length} hợp đồng chưa tất toán`}
          demoTag={backendName === "supabase" ? "Supabase" : "Local"}
          tagVariant="live"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <KpiCard
          title="Tỷ giá tham chiếu USD/VND"
          value={usdKpiValue}
          subtitle={usdKpiSubtitle}
          delta={usdKpiDelta}
          trend={
            usdChange !== null
              ? usdChange > 0
                ? "up"
                : usdChange < 0
                  ? "down"
                  : "neutral"
              : "neutral"
          }
          trendTone={
            latestUsd.error
              ? "negative"
              : usdChange !== null && usdChange > 0
                ? "negative"
                : usdChange !== null && usdChange < 0
                  ? "positive"
                  : "neutral"
          }
          demoTag="API v2"
          tagVariant="live"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <KpiCard
          title="Khoản quá hạn / ≤ 7 ngày"
          value={contractsLoading ? "..." : `${urgentCount} hợp đồng`}
          subtitle="Đồng bộ trực tiếp từ Hợp đồng"
          delta={urgentCount > 0 ? "Cần chú ý" : "Ổn định"}
          trend="neutral"
          trendTone={urgentCount > 0 ? "negative" : "positive"}
          demoTag="Cảnh báo"
          tagVariant="live"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <KpiCard
          title="Tỷ lệ hợp đồng đã phòng vệ"
          value={contractsLoading ? "..." : `${hedgedSharePercent}%`}
          subtitle="Trên tổng hợp đồng đang mở"
          demoTag="Hợp đồng"
          tagVariant="live"
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </section>

      {/* Hàng biểu đồ phân tích */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-7"
          title="Xu hướng tỷ giá tham chiếu USD/VND (30 ngày)"
          description="Tỷ giá tham chiếu tổng hợp ngân hàng trung ương (xanh ngọc) và trung bình kỳ quan sát (nét đứt)."
          badge={
            useDemoChartFallback ? (
              <DemoBadge label="Dự phòng DEMO" />
            ) : (
              <Badge variant="teal" dot>
                Frankfurter API v2
              </Badge>
            )
          }
          rightSlot={
            <LinkButton href="/exchange-rates" variant="ghost" size="sm">
              Xem chi tiết
            </LinkButton>
          }
          footerNote={
            useDemoChartFallback
              ? "* Đang hiển thị chuỗi dữ liệu minh họa (DEMO dự phòng) do không tải được API."
              : "* Nguồn: Frankfurter API v2 — Tỷ giá tham chiếu thị trường, không phải tỷ giá mua/bán của ngân hàng thương mại."
          }
        >
          <div className="space-y-4">
            {!useDemoChartFallback && (
              <FxSourceMetaBar
                metadata={
                  usdHistory.data?.metadata ?? latestUsd.data?.metadata ?? null
                }
                loading={usdHistory.loading || latestUsd.loading}
                onRefresh={handleRefreshFx}
                compact
              />
            )}

            {usdHistory.loading && !useDemoChartFallback ? (
              <div className="h-[260px] rounded-xl border border-slate-100 bg-slate-50/70 animate-pulse flex items-center justify-center text-xs text-slate-400">
                Đang tải chuỗi tỷ giá tham chiếu USD/VND từ Frankfurter API v2...
              </div>
            ) : usdHistory.error && !useDemoChartFallback ? (
              <div className="space-y-3">
                <ErrorState
                  title="Không thể tải biểu đồ tỷ giá tham chiếu"
                  description={usdHistory.error}
                  onRetry={handleRefreshFx}
                />
                <div className="flex justify-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setUseDemoChartFallback(true)}
                  >
                    Hiển thị chuỗi minh họa (DEMO dự phòng)
                  </Button>
                </div>
              </div>
            ) : usdTrendPoints.length === 0 ? (
              <EmptyState
                title="Chưa có dữ liệu lịch sử cho USD/VND"
                description="Nguồn Frankfurter API v2 hiện không trả về bản ghi lịch sử nào trong kỳ quan sát."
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
              <FxTrendChart
                data={usdTrendPoints}
                unit="VND"
                height={260}
                seriesLabel={
                  useDemoChartFallback
                    ? "Tỷ giá minh họa (DEMO)"
                    : "Tỷ giá tham chiếu"
                }
                averageLabel="Trung bình kỳ"
              />
            )}
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-5"
          title="Cơ cấu thanh toán ngoại tệ 6 tháng"
          description="So sánh quy mô đã phòng vệ và chưa phòng vệ (đơn vị: nghìn USD quy đổi)."
          footerNote="* Số liệu kế hoạch thanh toán mẫu (DEMO) phục vụ hiển thị biểu đồ cột."
        >
          <ExposureBarChart data={DEMO_MONTHLY_EXPOSURE} height={310} />
        </ChartCard>
      </section>

      {/* Hàng bảng lịch thanh toán sắp đến hạn (đồng bộ hợp đồng) & Hoạt động gần đây (DEMO) */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8 overflow-hidden">
          <CardHeader>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Lịch thanh toán sắp đến hạn</CardTitle>
                <Badge variant="navy">
                  Đồng bộ Hợp đồng ({activeContracts.length} đang mở)
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Nhấn vào từng hợp đồng để mở trang chi tiết và phân tích rủi ro tỷ giá.
              </CardDescription>
            </div>
            <LinkButton href="/contracts" variant="secondary" size="sm">
              Xem tất cả ({contracts.length})
            </LinkButton>
          </CardHeader>

          {contractsLoading ? (
            <div className="p-4">
              <LoadingState variant="table" />
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={upcomingRows}
              rowKey={({ contract }) => contract.id}
              onRowClick={({ contract }) =>
                router.push(`/contracts/${contract.id}`)
              }
              emptyTitle="Không còn hợp đồng nào đang mở"
              emptyDescription="Tất cả hợp đồng đã được thanh toán hoặc chưa có hợp đồng mới. Bạn có thể tạo mới tại phân hệ Hợp đồng."
              emptyAction={
                <LinkButton href="/contracts" size="sm" variant="primary">
                  Đi tới Hợp đồng
                </LinkButton>
              }
            />
          )}
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Hoạt động gần đây</CardTitle>
                <DemoBadge label="DEMO" />
              </div>
              <CardDescription className="mt-1">
                Nhật ký hoạt động mẫu minh họa lịch sử thao tác nhóm.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {DEMO_RECENT_ACTIVITIES.map((item, idx) => (
              <div
                key={item.id}
                className={
                  idx !== DEMO_RECENT_ACTIVITIES.length - 1
                    ? "border-b border-slate-100 pb-4"
                    : ""
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={categoryVariant(item.category)}>
                      {item.category}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {item.time}
                    </span>
                  </div>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-navy-900">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {item.detail}
                </p>
                <div className="mt-1.5 text-[11px] text-slate-400">
                  Thực hiện bởi:{" "}
                  <span className="text-slate-600">{item.actor}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Modal xem trước các trạng thái Loading / Empty / Error cho đội ngũ phát triển */}
      <Modal
        open={stateModalOpen}
        onClose={() => setStateModalOpen(false)}
        size="lg"
        title="Thư viện trạng thái giao diện (Loading / Empty / Error)"
        description="Nhóm phát triển có thể tái sử dụng trực tiếp các component này từ src/components/ui/States.tsx."
        footer={
          <Button onClick={() => setStateModalOpen(false)}>
            Đóng xem trước
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "loading", label: "Trạng thái đang tải (Loading)" },
                { key: "empty", label: "Trạng thái trống (Empty)" },
                { key: "error", label: "Trạng thái lỗi (Error)" },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                size="sm"
                variant={previewMode === tab.key ? "primary" : "secondary"}
                onClick={() => setPreviewMode(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
            {previewMode === "loading" && <LoadingState variant="table" />}
            {previewMode === "empty" && (
              <EmptyState
                title="Chưa có dữ liệu hợp đồng khớp bộ lọc"
                description="Đây là mẫu hiển thị khi danh sách rỗng hoặc tìm kiếm không trả về kết quả."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setPreviewMode("loading")}
                  >
                    Đặt lại bộ lọc mẫu
                  </Button>
                }
              />
            )}
            {previewMode === "error" && (
              <ErrorState
                title="Không thể kết nối nguồn tỷ giá mẫu"
                description="Đây là mẫu hiển thị lỗi chuẩn khi API hoặc tác vụ tải dữ liệu gặp sự cố."
                onRetry={() => setPreviewMode("loading")}
              />
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
