"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { ContractFormModal } from "@/components/contracts/ContractFormModal";
import {
  computeContractMetrics,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUSES,
  exportContractsToCsv,
  TRADE_TYPE_LABELS,
  type Contract,
  type ContractInput,
  type ContractStatus,
} from "@/lib/contracts";
import { formatCurrencyAmount, formatVnd } from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { cn } from "@/lib/utils";

const CURRENCY_PILLS = ["ALL", "USD", "EUR", "JPY", "CNY", "KRW"] as const;

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatCompactVnd(vnd: number): string {
  if (Math.abs(vnd) >= 1_000_000_000) {
    return `${(vnd / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (Math.abs(vnd) >= 1_000_000) {
    return `${(vnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })} triệu ₫`;
  }
  return formatVnd(vnd);
}

function hedgeStatusPresentation(status: ContractStatus): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  switch (status) {
    case "hedged":
      return {
        label: "Đã khóa FX",
        dotClass: "bg-[#10B981]",
        pillClass:
          "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
      };
    case "settled":
      return {
        label: "Đã thanh toán",
        dotClass: "bg-[#0D9488]",
        pillClass:
          "bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/70",
      };
    case "overdue":
      return {
        label: "Quá hạn · Chưa khóa",
        dotClass: "bg-[#EF4444]",
        pillClass:
          "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/70",
      };
    case "active":
      return {
        label: "Chưa phòng vệ",
        dotClass: "bg-[#EF4444]",
        pillClass:
          "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/70",
      };
    case "draft":
      return {
        label: "Bản nháp",
        dotClass: "bg-slate-400",
        pillClass:
          "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      };
    default:
      return {
        label: "Đã hủy",
        dotClass: "bg-slate-400",
        pillClass:
          "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
      };
  }
}

export default function ContractsPage() {
  const router = useRouter();
  const {
    contracts,
    loading,
    error,
    successMessage,
    clearSuccess,
    backendName,
    storageMode,
    refresh,
    createContract,
    updateContract,
    deleteContract,
    resetDemoData,
  } = useContracts();

  const [search, setSearch] = React.useState("");
  const [currencyFilter, setCurrencyFilter] = React.useState<string>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [alertFilter, setAlertFilter] = React.useState<string>("ALL");

  const [formModalOpen, setFormModalOpen] = React.useState(false);
  const [editingContract, setEditingContract] =
    React.useState<Contract | null>(null);
  const [deletingContract, setDeletingContract] =
    React.useState<Contract | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const enrichedContracts = React.useMemo(() => {
    return contracts.map((contract) => ({
      contract,
      metrics: computeContractMetrics(contract),
    }));
  }, [contracts]);

  const openContracts = React.useMemo(() => {
    return enrichedContracts.filter(
      ({ contract }) =>
        contract.status !== "cancelled" && contract.status !== "settled"
    );
  }, [enrichedContracts]);

  const urgentContracts = React.useMemo(() => {
    return enrichedContracts.filter(
      ({ metrics }) =>
        metrics.deadlineAlert === "overdue" || metrics.deadlineAlert === "urgent"
    );
  }, [enrichedContracts]);

  const totalOpenValueVnd = React.useMemo(() => {
    return enrichedContracts
      .filter(({ contract }) => contract.status !== "cancelled")
      .reduce((sum, { metrics }) => sum + metrics.budgetVnd, 0);
  }, [enrichedContracts]);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedContracts.filter(({ contract, metrics }) => {
      const matchCurrency =
        currencyFilter === "ALL" || contract.currency === currencyFilter;
      const matchStatus =
        statusFilter === "ALL" || contract.status === statusFilter;
      const matchAlert =
        alertFilter === "ALL" ||
        (alertFilter === "URGENT" &&
          (metrics.deadlineAlert === "overdue" ||
            metrics.deadlineAlert === "urgent")) ||
        (alertFilter === "UPCOMING" &&
          (metrics.deadlineAlert === "overdue" ||
            metrics.deadlineAlert === "urgent" ||
            metrics.deadlineAlert === "upcoming"));

      const matchQuery =
        !q ||
        contract.contractReference.toLowerCase().includes(q) ||
        contract.supplier.toLowerCase().includes(q) ||
        (contract.notes ?? "").toLowerCase().includes(q);

      return matchCurrency && matchStatus && matchAlert && matchQuery;
    });
  }, [enrichedContracts, search, currencyFilter, statusFilter, alertFilter]);

  const handleOpenCreate = () => {
    setEditingContract(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (contract: Contract) => {
    setEditingContract(contract);
    setFormModalOpen(true);
  };

  const handleSubmitForm = async (input: ContractInput) => {
    if (editingContract) {
      await updateContract(editingContract.id, input);
    } else {
      await createContract(input);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingContract) return;
    setIsDeleting(true);
    try {
      await deleteContract(deletingContract.id);
      setDeletingContract(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const csvContent = exportContractsToCsv(
      filteredRows.map((r) => r.contract)
    );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `fx-supply-chain-contracts-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setCurrencyFilter("ALL");
    setStatusFilter("ALL");
    setAlertFilter("ALL");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    currencyFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    alertFilter !== "ALL";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý hợp đồng ngoại tệ"
        description="Theo dõi hạn thanh toán và trạng thái phòng vệ."
        breadcrumbs={[
          { label: "Hợp đồng", href: "/contracts" },
          { label: "Quản lý hợp đồng ngoại tệ" },
        ]}
        badge={
          storageMode === "supabase" ? (
            <Badge variant="teal" dot>
              Supabase Cloud · Đã đăng nhập (RLS)
            </Badge>
          ) : (
            <DemoBadge label="Dữ liệu mẫu DEMO" />
          )
        }
        actions={
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={handleOpenCreate}
          >
            Thêm hợp đồng mới
          </Button>
        }
      />

      {/* Thông báo thao tác thành công */}
      {successMessage && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200"
          role="status"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearSuccess}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3 THẺ KPI CHUẨN FINTECH (STRIPE / LINEAR — NHÃN NHỎ, SỐ LỚN SẮC NÉT, KHÔNG KHUNG ICON RƯỜM RÀ) */}
      <section
        aria-label="Tóm tắt danh mục hợp đồng"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {/* Thẻ 1: Hợp đồng đang mở */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hợp đồng đang mở
          </div>
          <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {openContracts.length} / {contracts.length}
          </div>
          <div className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            Tổng {contracts.length} hợp đồng · Đang theo dõi FX
          </div>
        </Card>

        {/* Thẻ 2: Tổng giá trị quy đổi */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between gap-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tổng giá trị quy đổi
          </div>
          <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatCompactVnd(totalOpenValueVnd)}
          </div>
          <div className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            Quy đổi theo tỷ giá ngân sách
          </div>
        </Card>

        {/* Thẻ 3: Sắp đến hạn */}
        <Card
          className={cn(
            "p-4 sm:p-5 flex flex-col justify-between gap-1.5 transition-colors",
            urgentContracts.length > 0 &&
              "cursor-pointer hover:border-amber-300 dark:hover:border-amber-700"
          )}
          onClick={() => {
            if (urgentContracts.length > 0) {
              setAlertFilter((prev) => (prev === "URGENT" ? "ALL" : "URGENT"));
            }
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sắp đến hạn
            </span>
            {urgentContracts.length > 0 && (
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  alertFilter === "URGENT" ? "bg-[#2563EB]" : "bg-[#EF4444]"
                )}
              />
            )}
          </div>
          <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {urgentContracts.length} hợp đồng
          </div>
          <div className="text-xs leading-snug text-slate-500 dark:text-slate-400">
            Đến hạn trong 7 ngày hoặc quá hạn
          </div>
        </Card>
      </section>

      {/* THANH LỌC ĐẶT TRỰC TIẾP TRÊN NỀN TRANG (KHÔNG ĐÓNG KHUNG CARD LỒNG NHAU) */}
      <div className="space-y-2.5">
        {/* Hàng 1: Ô tìm kiếm + Nhóm nút lọc tiền tệ */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã HĐ, nhà cung cấp..."
              className="h-9 pl-9 bg-white dark:bg-slate-900"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Lọc nhanh theo ngoại tệ"
          >
            {CURRENCY_PILLS.map((curr) => {
              const active = currencyFilter === curr;
              return (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrencyFilter(curr)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border",
                    active
                      ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950"
                      : "border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  )}
                >
                  {curr === "ALL" ? "Tất cả" : curr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hàng 2: 2 Dropdown lọc + Xuất CSV / Khôi phục mẫu */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-auto min-w-[165px] text-xs bg-white dark:bg-slate-900"
              aria-label="Lọc theo trạng thái hợp đồng"
            >
              <option value="ALL">Trạng thái: Tất cả</option>
              {CONTRACT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {CONTRACT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>

            <Select
              value={alertFilter}
              onChange={(e) => setAlertFilter(e.target.value)}
              className="h-9 w-auto min-w-[155px] text-xs bg-white dark:bg-slate-900"
              aria-label="Lọc theo thời gian đáo hạn"
            >
              <option value="ALL">Thời hạn: Tất cả</option>
              <option value="URGENT">Quá hạn / ≤ 7 ngày</option>
              <option value="UPCOMING">Sắp đến hạn ≤ 14 ngày</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="h-9"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
            >
              Xuất CSV
            </Button>

            {backendName === "local" && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => void resetDemoData()}
                title="Khôi phục lại 7 hợp đồng mẫu ban đầu"
              >
                Khôi phục mẫu
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* BẢNG HỢP ĐỒNG THOÁNG MẮT THEO ẢNH 5 */}
      {loading ? (
        <LoadingState variant="table" />
      ) : error ? (
        <ErrorState
          title="Không thể tải danh sách hợp đồng"
          description={error}
          onRetry={refresh}
        />
      ) : filteredRows.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="Không tìm thấy hợp đồng phù hợp"
            description="Hãy thay đổi từ khóa tìm kiếm, đặt lại bộ lọc hoặc nhấn Thêm hợp đồng mới."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {hasActiveFilters && (
                  <Button size="sm" variant="secondary" onClick={resetFilters}>
                    Đặt lại bộ lọc
                  </Button>
                )}
                <Button size="sm" variant="primary" onClick={handleOpenCreate}>
                  Thêm hợp đồng mới
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <th className="px-3 py-3 pl-4">
                    Mã hợp đồng &amp; Nhà cung cấp
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Giá trị ngoại tệ</th>
                  <th className="px-3 py-3 whitespace-nowrap">Ngày thanh toán</th>
                  <th className="px-3 py-3 whitespace-nowrap">Phòng vệ</th>
                  <th className="px-3 py-3 pr-4 text-right whitespace-nowrap">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map(({ contract, metrics }) => {
                  const hedgePill = hedgeStatusPresentation(contract.status);

                  return (
                    <tr
                      key={contract.id}
                      onClick={() => router.push(`/contracts/${contract.id}`)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                    >
                      {/* Cột 1: Mã hợp đồng & Nhà cung cấp */}
                      <td className="px-3 py-3 pl-4 align-middle max-w-[240px]">
                        <div className="min-w-0 max-w-[230px]">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/contracts/${contract.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono text-xs sm:text-sm font-bold text-slate-900 hover:text-[#2563EB] dark:text-white dark:hover:text-blue-400 underline-offset-2 hover:underline truncate"
                            >
                              {contract.contractReference}
                            </Link>
                            <span className="inline-flex shrink-0 items-center rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {TRADE_TYPE_LABELS[contract.tradeType]}
                            </span>
                          </div>
                          <div
                            className="mt-0.5 text-xs text-slate-600 dark:text-slate-200 truncate"
                            title={contract.supplier}
                          >
                            {contract.supplier}
                          </div>
                        </div>
                      </td>

                      {/* Cột 2: Giá trị ngoại tệ + quy đổi VND */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <div className="font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrencyAmount(
                            contract.contractAmount,
                            contract.currency
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-300 tabular-nums">
                          ~{formatCompactVnd(metrics.budgetVnd)}
                        </div>
                      </td>

                      {/* Cột 3: Ngày thanh toán + Nhãn "Còn X ngày" */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatDateVi(contract.paymentDueDate)}
                        </div>
                        <div className="mt-0.5">
                          {metrics.deadlineAlert === "overdue" ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[11px] font-semibold text-[#DC2626] tabular-nums dark:border-red-800/80 dark:bg-red-950/70 dark:text-red-200">
                              <Clock className="h-3 w-3" />
                              Quá hạn {Math.abs(metrics.daysUntilDue)}N
                            </span>
                          ) : metrics.deadlineAlert === "urgent" ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-200">
                              <Clock className="h-3 w-3" />
                              Còn {metrics.daysUntilDue} ngày
                            </span>
                          ) : metrics.deadlineAlert === "completed" ? (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              Đã kết thúc
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              Còn {metrics.daysUntilDue} ngày
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Cột 4: Trạng thái phòng vệ */}
                      <td className="px-3 py-3 align-middle whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            hedgePill.pillClass
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              hedgePill.dotClass
                            )}
                          />
                          {hedgePill.label}
                        </span>
                      </td>

                      {/* Cột 5: Thao tác — Nút "Mô phỏng →" nổi bật + Xem/Sửa/Xóa gọn trong 1280px */}
                      <td
                        className="px-3 py-3 pr-4 align-middle text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <LinkButton
                            href={`/risk-simulator?contractId=${contract.id}`}
                            variant="secondary"
                            size="sm"
                            rightIcon={<ArrowRight className="h-3 w-3" />}
                            className="h-8 px-2.5 text-xs font-medium text-slate-700 border-[#E2E8F0] hover:bg-slate-50 hover:text-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Mô phỏng
                          </LinkButton>

                          <LinkButton
                            href={`/contracts/${contract.id}`}
                            size="sm"
                            variant="ghost"
                            aria-label={`Xem chi tiết ${contract.contractReference}`}
                            title="Xem chi tiết hợp đồng"
                            className="h-8 w-7 px-0"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </LinkButton>

                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Chỉnh sửa ${contract.contractReference}`}
                            title="Chỉnh sửa hợp đồng"
                            className="h-8 w-7 px-0"
                            onClick={() => handleOpenEdit(contract)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Xóa ${contract.contractReference}`}
                            title="Xóa hợp đồng"
                            className="h-8 w-7 px-0 text-[#EF4444] hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            onClick={() => setDeletingContract(contract)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Chân bảng hiển thị số lượng kết quả */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-slate-50/60 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
            <span>
              Hiển thị{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {filteredRows.length}
              </strong>{" "}
              trong tổng số{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {contracts.length}
              </strong>{" "}
              hợp đồng
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-[#2563EB] hover:underline dark:text-blue-400 cursor-pointer"
              >
                Xóa bộ lọc hiện tại
              </button>
            )}
          </div>
        </Card>
      )}

      {/* Ghi chú kỹ thuật Supabase & Bảo mật RLS */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Database className="h-4 w-4 shrink-0 text-[#0D9488] mt-0.5" />
        <span>
          <strong className="text-slate-900 dark:text-white">
            Lưu trữ &amp; Bảo mật dữ liệu:{" "}
          </strong>
          {storageMode === "supabase" ? (
            <>
              Đang đồng bộ trực tiếp với cơ sở dữ liệu đám mây{" "}
              <strong>Supabase</strong> (bảng{" "}
              <code className="font-mono text-slate-900 dark:text-slate-100">
                public.contracts
              </code>{" "}
              bảo vệ bởi Row Level Security).
            </>
          ) : (
            <>
              Đang hoạt động ở chế độ dữ liệu mẫu cục bộ (không cần tài khoản
              Supabase). Mọi thao tác thêm, sửa, xóa vẫn được lưu bền vững trên
              trình duyệt; nhấn biểu tượng tài khoản góc trên bên phải để đăng
              nhập và đồng bộ lên Supabase Cloud.
            </>
          )}
        </span>
      </div>

      {/* Modal tạo mới / chỉnh sửa hợp đồng */}
      <ContractFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingContract(null);
        }}
        initialContract={editingContract}
        onSubmit={handleSubmitForm}
      />

      {/* Modal xác nhận xóa hợp đồng */}
      <Modal
        open={deletingContract !== null}
        onClose={() => setDeletingContract(null)}
        size="sm"
        title="Xác nhận xóa hợp đồng"
        description="Hành động này sẽ xóa hợp đồng khỏi danh mục lưu trữ hiện tại."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeletingContract(null)}
              disabled={isDeleting}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </>
        }
      >
        {deletingContract && (
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Bạn có chắc chắn muốn xóa hợp đồng{" "}
            <strong className="font-mono text-slate-900 dark:text-white">
              {deletingContract.contractReference}
            </strong>{" "}
            với đối tác{" "}
            <strong className="text-slate-900 dark:text-white">
              {deletingContract.supplier}
            </strong>
            ?
          </p>
        )}
      </Modal>
    </div>
  );
}
