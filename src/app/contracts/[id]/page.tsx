"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  FileText,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { ContractFormModal } from "@/components/contracts/ContractFormModal";
import {
  computeContractMetrics,
  CONTRACT_STATUS_LABELS,
  TRADE_TYPE_LABELS,
  type ContractInput,
  type ContractStatus,
} from "@/lib/contracts";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { cn } from "@/lib/utils";

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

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

export default function ContractDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const contractId = params?.id ?? "";

  const { contracts, loading, updateContract, deleteContract } = useContracts();
  const contract = React.useMemo(
    () => contracts.find((c) => c.id === contractId) ?? null,
    [contracts, contractId]
  );

  const pairList = React.useMemo(
    () => (contract ? [`${contract.currency}/VND`] : []),
    [contract]
  );
  const liveRateHook = useFxLatestRates(
    pairList.length > 0 ? pairList : ["USD/VND"]
  );

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  if (loading) {
    return <LoadingState variant="page" />;
  }

  if (!contract) {
    return (
      <div className="py-10 max-w-xl mx-auto">
        <EmptyState
          icon={<FileText className="h-6 w-6 text-slate-700 dark:text-slate-200" />}
          title="Không tìm thấy hợp đồng yêu cầu"
          description="Hợp đồng có thể đã bị xóa hoặc đường dẫn không tồn tại trong kho lưu trữ hiện tại."
          action={
            <LinkButton href="/contracts" variant="primary" size="sm">
              Quay lại danh sách hợp đồng
            </LinkButton>
          }
        />
      </div>
    );
  }

  const metrics = computeContractMetrics(contract);
  const liveQuote = liveRateHook.data?.quotes.find(
    (q) =>
      q.pair === `${contract.currency}/VND` &&
      q.status === "available" &&
      q.rate !== null
  );

  const handleUpdate = async (input: ContractInput) => {
    await updateContract(contract.id, input);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteContract(contract.id);
      router.push("/contracts");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hợp đồng ${contract.contractReference}`}
        description={`${TRADE_TYPE_LABELS[contract.tradeType]} · Đối tác: ${contract.supplier}`}
        breadcrumbs={[
          { label: "Hợp đồng & Thanh toán", href: "/contracts" },
          { label: contract.contractReference },
        ]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant(contract.status)} dot>
              {CONTRACT_STATUS_LABELS[contract.status]}
            </Badge>
            <Badge
              variant={contract.tradeType === "import" ? "navy" : "teal"}
            >
              {TRADE_TYPE_LABELS[contract.tradeType]}
            </Badge>
          </div>
        }
        actions={
          <>
            <LinkButton
              href="/contracts"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Danh sách
            </LinkButton>
            <LinkButton
              href={`/advisor?contractId=${contract.id}`}
              variant="teal"
              size="sm"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Phân tích Trợ lý FX
            </LinkButton>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => setEditOpen(true)}
            >
              Chỉnh sửa
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => setDeleteOpen(true)}
            >
              Xóa
            </Button>
          </>
        }
      />

      {/* Banner cảnh báo hạn thanh toán nếu quá hạn hoặc khẩn cấp */}
      {(metrics.deadlineAlert === "overdue" ||
        metrics.deadlineAlert === "urgent") && (
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm",
            metrics.deadlineAlert === "overdue"
              ? "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          )}
        >
          <AlertTriangle
            className={cn(
              "mt-0.5 h-4 w-4 shrink-0",
              metrics.deadlineAlert === "overdue"
                ? "text-rose-600"
                : "text-amber-600"
            )}
          />
          <div>
            <strong>
              {metrics.deadlineAlert === "overdue"
                ? `Hợp đồng đã quá hạn thanh toán ${Math.abs(metrics.daysUntilDue)} ngày`
                : `Sắp đến hạn thanh toán trong ${metrics.daysUntilDue} ngày`}
              :{" "}
            </strong>
            Ngày đáo hạn là{" "}
            <strong className="tabular-nums">{formatDateVi(contract.paymentDueDate)}</strong>. Vui
            lòng kiểm tra chứng từ, kế hoạch mua ngoại tệ hoặc cập nhật tỷ giá
            thanh toán thực tế sau khi tất toán.
          </div>
        </div>
      )}

      {/* Bố cục 2 cột: Thông tin chi tiết + So sánh ngân sách & tỷ giá */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Hồ sơ chi tiết hợp đồng</CardTitle>
              <CardDescription className="mt-1">
                Toàn bộ thông số thương mại và mốc thời gian thanh toán.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Mã tham chiếu</div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {contract.contractReference}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Nhà cung cấp / Đối tác
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {contract.supplier}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Giá trị hợp đồng ngoại tệ
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrencyAmount(
                    contract.contractAmount,
                    contract.currency
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Loại hình & Ngoại tệ</div>
                <div className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {TRADE_TYPE_LABELS[contract.tradeType]} · {contract.currency}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Ngày ký hợp đồng</div>
                <div className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatDateVi(contract.signingDate)}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Ngày đến hạn thanh toán
                </div>
                <div className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  <CalendarClock className="h-4 w-4 text-[#0D9488]" />
                  <span>{formatDateVi(contract.paymentDueDate)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-1 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Ghi chú chứng từ & điều khoản
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {contract.notes?.trim()
                  ? contract.notes
                  : "Chưa có ghi chú bổ sung cho hợp đồng này."}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Cột phải: Đối chiếu tỷ giá ngân sách, tỷ giá thực tế và tỷ giá tham chiếu API v2 */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Đối chiếu tỷ giá & Giá trị VND</CardTitle>
              <CardDescription className="mt-1">
                So sánh mức ngân sách ban đầu với tỷ giá thanh toán thực tế hoặc tỷ giá tham chiếu thị trường.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] p-5 text-white space-y-3">
              <div className="text-xs text-blue-100">
                Giá trị quy đổi theo tỷ giá ngân sách
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums">
                {formatVnd(metrics.budgetVnd)}
              </div>
              <div className="text-xs text-blue-100/85 font-mono">
                Tỷ giá ngân sách:{" "}
                {formatExchangeRate(contract.budgetExchangeRate, "VND")} ₫ /{" "}
                {contract.currency}
              </div>
            </div>

            {contract.actualPaymentRate !== null &&
            metrics.actualVnd !== null &&
            metrics.rateVarianceVnd !== null ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Thanh toán thực tế
                  </span>
                  <Badge variant="success">Đã ghi nhận tỷ giá</Badge>
                </div>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatVnd(metrics.actualVnd)}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                  Tỷ giá thực tế:{" "}
                  {formatExchangeRate(contract.actualPaymentRate, "VND")} ₫ (
                  {formatPercentVi(metrics.rateVariancePercent ?? 0)})
                </div>
                <div
                  className={cn(
                    "text-xs font-mono font-semibold pt-2 border-t border-slate-200 dark:border-slate-700",
                    metrics.rateVarianceVnd > 0
                      ? "text-[#EF4444] dark:text-red-400"
                      : metrics.rateVarianceVnd < 0
                        ? "text-[#0D9488] dark:text-teal-400"
                        : "text-slate-600 dark:text-slate-300"
                  )}
                >
                  Chênh lệch so với ngân sách:{" "}
                  {metrics.rateVarianceVnd > 0 ? "+" : ""}
                  {formatVnd(metrics.rateVarianceVnd)}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300 space-y-2">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Chưa ghi nhận tỷ giá thanh toán thực tế
                </div>
                <p className="leading-relaxed">
                  Nhấn <strong>Chỉnh sửa</strong> để cập nhật tỷ giá thanh toán
                  thực tế sau khi hoàn tất chuyển tiền hoặc nhận thanh toán từ
                  ngân hàng.
                </p>
              </div>
            )}

            {liveQuote && liveQuote.rate !== null && (
              <div className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/60 p-4 text-xs space-y-1.5 dark:border-teal-900/70 dark:bg-teal-950/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">
                    Tham chiếu hiện tại ({contract.currency}/VND)
                  </span>
                  <Badge variant="teal">Frankfurter API v2</Badge>
                </div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatExchangeRate(liveQuote.rate, "VND")} ₫
                </div>
                <div className="text-[11px] text-[#134E4A] dark:text-teal-200/80">
                  Ngày quan sát:{" "}
                  {formatObservationDateVi(liveQuote.observationDate)} · Tỷ giá
                  tham chiếu thị trường (không phải tỷ giá bán ngân hàng).
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ContractFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialContract={contract}
        onSubmit={handleUpdate}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        size="sm"
        title="Xác nhận xóa hợp đồng"
        description="Hợp đồng sẽ bị xóa khỏi danh mục và quay về trang danh sách."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700 dark:text-slate-300">
          Bạn có chắc chắn muốn xóa hợp đồng{" "}
          <strong className="font-mono text-slate-900 dark:text-white">
            {contract.contractReference}
          </strong>
          ?
        </p>
      </Modal>
    </div>
  );
}
