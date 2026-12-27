"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  Eye,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  KpiCard,
} from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Form";
import { DataTable, type DataTableColumn } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { ContractFormModal } from "@/components/contracts/ContractFormModal";
import {
  computeContractMetrics,
  CONTRACT_CURRENCIES,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUSES,
  exportContractsToCsv,
  TRADE_TYPE_LABELS,
  type Contract,
  type ContractInput,
  type ContractStatus,
} from "@/lib/contracts";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";

function statusBadgeVariant(status: ContractStatus) {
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
  const [tradeFilter, setTradeFilter] = React.useState("ALL");
  const [currencyFilter, setCurrencyFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [alertFilter, setAlertFilter] = React.useState("ALL");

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

  const urgentAlerts = React.useMemo(() => {
    return enrichedContracts.filter(
      ({ metrics }) =>
        metrics.deadlineAlert === "overdue" || metrics.deadlineAlert === "urgent"
    );
  }, [enrichedContracts]);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedContracts.filter(({ contract, metrics }) => {
      const matchTrade =
        tradeFilter === "ALL" || contract.tradeType === tradeFilter;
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

      return (
        matchTrade &&
        matchCurrency &&
        matchStatus &&
        matchAlert &&
        matchQuery
      );
    });
  }, [
    enrichedContracts,
    search,
    tradeFilter,
    currencyFilter,
    statusFilter,
    alertFilter,
  ]);

  const totalBudgetVnd = React.useMemo(
    () =>
      enrichedContracts
        .filter(({ contract }) => contract.status !== "cancelled")
        .reduce((sum, { metrics }) => sum + metrics.budgetVnd, 0),
    [enrichedContracts]
  );

  const protectedOrSettledCount = React.useMemo(
    () =>
      contracts.filter(
        (c) => c.status === "hedged" || c.status === "settled"
      ).length,
    [contracts]
  );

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
    setTradeFilter("ALL");
    setCurrencyFilter("ALL");
    setStatusFilter("ALL");
    setAlertFilter("ALL");
  };

  type ContractTableRow = (typeof enrichedContracts)[number];

  const columns: DataTableColumn<ContractTableRow>[] = [
    {
      key: "ref",
      header: "Mã HĐ",
      className: "px-3",
      render: ({ contract }) => (
        <div className="whitespace-nowrap">
          <Link
            href={`/contracts/${contract.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-navy-900 hover:text-teal-700 underline-offset-2 hover:underline"
          >
            {contract.contractReference}
          </Link>
          <div className="mt-1">
            <Badge
              variant={contract.tradeType === "import" ? "navy" : "teal"}
              className="px-2 py-0 text-[10px]"
            >
              {TRADE_TYPE_LABELS[contract.tradeType]}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: "supplier",
      header: "Đối tác / NCC",
      className: "px-3",
      render: ({ contract }) => (
        <div className="max-w-[165px]">
          <div className="truncate text-xs font-semibold text-slate-900">
            {contract.supplier}
          </div>
          <div className="truncate text-[11px] text-slate-500">
            Ký: {contract.signingDate}
          </div>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Giá trị & NS VND",
      align: "right",
      className: "px-3",
      render: ({ contract, metrics }) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-bold text-navy-900 tabular-nums">
            {formatCurrencyAmount(contract.contractAmount, contract.currency)}
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            NS: {formatVnd(metrics.budgetVnd)}
          </div>
        </div>
      ),
    },
    {
      key: "rates",
      header: "Tỷ giá NS / TT",
      align: "right",
      className: "px-3",
      render: ({ contract }) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs text-slate-800 tabular-nums">
            NS: {formatExchangeRate(contract.budgetExchangeRate, "VND")} ₫
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            TT:{" "}
            {contract.actualPaymentRate !== null
              ? `${formatExchangeRate(contract.actualPaymentRate, "VND")} ₫`
              : "Chưa TT"}
          </div>
        </div>
      ),
    },
    {
      key: "dueDate",
      header: "Đáo hạn",
      className: "px-3",
      render: ({ contract, metrics }) => (
        <div className="whitespace-nowrap">
          <div className="font-mono text-xs font-medium text-slate-800 tabular-nums">
            {contract.paymentDueDate}
          </div>
          {metrics.deadlineAlert === "overdue" ? (
            <div className="text-[11px] font-semibold text-rose-700">
              Quá hạn {Math.abs(metrics.daysUntilDue)}N
            </div>
          ) : metrics.deadlineAlert === "urgent" ? (
            <div className="text-[11px] font-semibold text-amber-700">
              Còn {metrics.daysUntilDue}N
            </div>
          ) : metrics.deadlineAlert === "upcoming" ? (
            <div className="text-[11px] font-medium text-teal-700">
              Còn {metrics.daysUntilDue}N
            </div>
          ) : metrics.deadlineAlert === "completed" ? (
            <div className="text-[11px] text-slate-400">Kết thúc</div>
          ) : (
            <div className="text-[11px] text-slate-500">
              Còn {metrics.daysUntilDue}N
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      className: "px-3",
      render: ({ contract }) => (
        <Badge
          variant={statusBadgeVariant(contract.status)}
          dot
          className="px-2 py-0.5 text-[11px]"
        >
          {CONTRACT_STATUS_LABELS[contract.status]}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      className: "px-3",
      render: ({ contract }) => (
        <div
          className="flex items-center justify-end gap-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <LinkButton
            href={`/contracts/${contract.id}`}
            size="sm"
            variant="ghost"
            aria-label={`Xem chi tiết ${contract.contractReference}`}
            title="Xem trang chi tiết"
            className="px-2"
          >
            <Eye className="h-3.5 w-3.5" />
          </LinkButton>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Chỉnh sửa ${contract.contractReference}`}
            title="Chỉnh sửa hợp đồng"
            className="px-2"
            onClick={() => handleOpenEdit(contract)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Xóa ${contract.contractReference}`}
            title="Xóa hợp đồng"
            className="px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            onClick={() => setDeletingContract(contract)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Hợp đồng & Lịch thanh toán"
        description="Tạo mới, chỉnh sửa, theo dõi cảnh báo hạn thanh toán, đối chiếu tỷ giá ngân sách/thực tế và xuất báo cáo CSV."
        breadcrumbs={[{ label: "Hợp đồng & Thanh toán" }]}
        badge={
          <Badge
            variant={storageMode === "supabase" ? "teal" : "demo"}
            dot
          >
            {storageMode === "supabase"
              ? "Supabase Cloud · Đã đăng nhập (RLS)"
              : storageMode === "demo_presentation"
                ? "Chế độ Trình diễn (DEMO)"
                : "Chế độ DEMO cục bộ · Đăng nhập để đồng bộ Supabase"}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
            >
              Xuất CSV ({filteredRows.length})
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={handleOpenCreate}
            >
              Thêm hợp đồng
            </Button>
          </>
        }
      />

      {/* Thông báo thao tác thành công */}
      {successMessage && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900"
          role="status"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearSuccess}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Cảnh báo hạn thanh toán nổi bật */}
      {!loading && urgentAlerts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                Cảnh báo hạn thanh toán: {urgentAlerts.length} hợp đồng quá hạn
                hoặc đến hạn trong ≤ 7 ngày
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setAlertFilter("URGENT")}
            >
              Lọc danh sách cảnh báo
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {urgentAlerts.map(({ contract, metrics }) => (
              <Link
                key={contract.id}
                href={`/contracts/${contract.id}`}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs hover:border-navy-900 transition-colors"
              >
                <span className="font-mono font-bold text-navy-900">
                  {contract.contractReference}
                </span>
                <span className="text-slate-600 truncate max-w-[140px]">
                  {contract.supplier}
                </span>
                <Badge
                  variant={
                    metrics.deadlineAlert === "overdue" ? "danger" : "warning"
                  }
                >
                  {metrics.deadlineAlert === "overdue"
                    ? `Quá hạn ${Math.abs(metrics.daysUntilDue)}N`
                    : `Còn ${metrics.daysUntilDue}N`}
                </Badge>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 4 Thẻ KPI tổng hợp động từ danh sách hợp đồng thực tế */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Tổng số hợp đồng"
          value={`${contracts.length} hợp đồng`}
          subtitle="Lưu bền vững trên trình duyệt"
          demoTag={backendName === "supabase" ? "Supabase" : "Local"}
          tagVariant="live"
          icon={<FileText className="h-5 w-5" />}
        />
        <KpiCard
          title="Quá hạn / Sắp đến hạn (≤ 7N)"
          value={`${urgentAlerts.length} hợp đồng`}
          subtitle="Ưu tiên kiểm tra chứng từ & tỷ giá"
          delta={urgentAlerts.length > 0 ? "Cần chú ý" : "An toàn"}
          trendTone={urgentAlerts.length > 0 ? "negative" : "positive"}
          demoTag="Cảnh báo"
          tagVariant="live"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <KpiCard
          title="Tổng giá trị ngân sách VND"
          value={formatVnd(totalBudgetVnd)}
          subtitle="Tính trên các hợp đồng chưa hủy"
          demoTag="Tự động"
          tagVariant="live"
          icon={<Wallet className="h-5 w-5" />}
        />
        <KpiCard
          title="Đã phòng vệ / Đã thanh toán"
          value={`${protectedOrSettledCount} / ${contracts.length} HĐ`}
          subtitle="Kiểm soát tỷ giá hoặc đã tất toán"
          demoTag="Trạng thái"
          tagVariant="live"
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </section>

      {/* Bảng quản lý hợp đồng + Tìm kiếm & Bộ lọc */}
      {loading ? (
        <LoadingState variant="table" />
      ) : error ? (
        <ErrorState
          title="Không thể tải danh sách hợp đồng"
          description={error}
          onRetry={refresh}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="sm:flex-col sm:items-stretch gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>Danh mục hợp đồng xuất nhập khẩu</CardTitle>
                  <Badge variant="navy">
                    Hiển thị {filteredRows.length} / {contracts.length} hợp đồng
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  Nhấn vào từng dòng hoặc mã hợp đồng để mở trang chi tiết. Bạn có thể tạo, sửa, xóa và xuất báo cáo CSV trực tiếp.
                </CardDescription>
              </div>

              {backendName === "local" && (
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => void resetDemoData()}
                  title="Khôi phục lại 7 hợp đồng mẫu ban đầu"
                >
                  Khôi phục mẫu
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative sm:col-span-2 lg:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã HĐ, đối tác, ghi chú..."
                  className="h-9 pl-9"
                />
              </div>

              <Select
                value={tradeFilter}
                onChange={(e) => setTradeFilter(e.target.value)}
                className="h-9 lg:col-span-2"
                aria-label="Lọc loại hình"
              >
                <option value="ALL">Mọi loại hình</option>
                <option value="import">Nhập khẩu</option>
                <option value="export">Xuất khẩu</option>
              </Select>

              <Select
                value={currencyFilter}
                onChange={(e) => setCurrencyFilter(e.target.value)}
                className="h-9 lg:col-span-2"
                aria-label="Lọc ngoại tệ"
              >
                <option value="ALL">Mọi ngoại tệ</option>
                {CONTRACT_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 lg:col-span-2"
                aria-label="Lọc trạng thái"
              >
                <option value="ALL">Mọi trạng thái</option>
                {CONTRACT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {CONTRACT_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>

              <Select
                value={alertFilter}
                onChange={(e) => setAlertFilter(e.target.value)}
                className="h-9 lg:col-span-2"
                aria-label="Lọc cảnh báo hạn"
              >
                <option value="ALL">Mọi thời hạn</option>
                <option value="URGENT">Quá hạn / ≤ 7N</option>
                <option value="UPCOMING">Trong ≤ 14N</option>
              </Select>
            </div>
          </CardHeader>

          <DataTable
            columns={columns}
            data={filteredRows}
            rowKey={({ contract }) => contract.id}
            onRowClick={({ contract }) =>
              router.push(`/contracts/${contract.id}`)
            }
            emptyTitle="Không tìm thấy hợp đồng phù hợp"
            emptyDescription="Hãy thay đổi từ khóa, đặt lại bộ lọc hoặc nhấn Thêm hợp đồng để tạo mới."
            emptyAction={
              <div className="flex flex-wrap justify-center gap-2">
                <Button size="sm" variant="secondary" onClick={resetFilters}>
                  Đặt lại bộ lọc
                </Button>
                <Button size="sm" variant="primary" onClick={handleOpenCreate}>
                  Thêm hợp đồng mới
                </Button>
              </div>
            }
          />
        </Card>
      )}

      {/* Ghi chú kỹ thuật sẵn sàng chuyển sang Supabase */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <Database className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
        <span>
          <strong className="text-navy-900">
            Tích hợp Supabase & Bảo mật RLS:{" "}
          </strong>
          {storageMode === "supabase" ? (
            <>
              Bạn đang sử dụng cơ sở dữ liệu đám mây <strong>Supabase</strong>{" "}
              (bảng <code className="font-mono text-navy-900">public.contracts</code>{" "}
              với chính sách Row Level Security chỉ cho phép xem và sửa dữ liệu của
              chính tài khoản đăng nhập).
            </>
          ) : (
            <>
              Hiện đang hoạt động ở chế độ lưu cục bộ (không cần tài khoản Supabase).
              Nhấn vào biểu tượng tài khoản góc trên bên phải để đăng nhập Supabase,
              hoặc xem hướng dẫn thiết lập tại{" "}
              <code className="font-mono text-navy-900">
                docs/supabase-setup-guide.md
              </code>{" "}
              (chạy{" "}
              <code className="font-mono text-navy-900">
                supabase/migrations/001_fx_supply_chain_schema.sql
              </code>
              ).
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
          <p className="text-sm leading-relaxed text-slate-700">
            Bạn có chắc chắn muốn xóa hợp đồng{" "}
            <strong className="font-mono text-navy-900">
              {deletingContract.contractReference}
            </strong>{" "}
            với đối tác{" "}
            <strong className="text-navy-900">
              {deletingContract.supplier}
            </strong>
            ?
          </p>
        )}
      </Modal>
    </div>
  );
}
