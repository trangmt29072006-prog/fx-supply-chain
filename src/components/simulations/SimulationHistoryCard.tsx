"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  History,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Form";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  type RiskSimulationSuccess,
} from "@/lib/calculations";
import type { ContractCurrency } from "@/lib/contracts/types";
import type { SimulationHistoryRecord } from "@/lib/simulations";
import { useSimulationHistory } from "@/hooks/useSimulationHistory";

interface SimulationHistoryCardProps {
  currentSimulation: RiskSimulationSuccess | null;
  customShockPercent: number | null;
  onApplyRecord: (record: SimulationHistoryRecord) => void;
}

export function SimulationHistoryCard({
  currentSimulation,
  customShockPercent,
  onApplyRecord,
}: SimulationHistoryCardProps) {
  const {
    records,
    loading,
    saving,
    error,
    successMessage,
    storageMode,
    refresh,
    saveSimulation,
    deleteSimulation,
  } = useSimulationHistory();

  const [titleInput, setTitleInput] = React.useState("");

  const handleSaveCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSimulation) return;

    const autoTitle =
      titleInput.trim() ||
      `Mô phỏng ${currentSimulation.contractCurrency} (${formatCurrencyAmount(currentSimulation.foreignAmount, currentSimulation.contractCurrency)})`;

    const saved = await saveSimulation({
      title: autoTitle,
      contractCurrency: currentSimulation.contractCurrency as ContractCurrency,
      foreignAmount: currentSimulation.foreignAmount,
      baselineRate: currentSimulation.baselineRate,
      baselineVnd: currentSimulation.baselineVnd,
      customShockPercent,
      bestCaseVnd: currentSimulation.bestCase.revisedVnd,
      worstCaseVnd: currentSimulation.worstCase.revisedVnd,
      scenarios: currentSimulation.scenarios,
    });

    if (saved) {
      setTitleInput("");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <History className="h-4 w-4 text-teal-600" />
            <CardTitle>Lịch sử mô phỏng rủi ro tỷ giá</CardTitle>
            {storageMode === "supabase" ? (
              <Badge variant="teal" dot>
                Supabase · Riêng tư (RLS)
              </Badge>
            ) : (
              <DemoBadge
                label={
                  storageMode === "demo_presentation"
                    ? "Chế độ Trình diễn DEMO"
                    : "Lưu cục bộ (DEMO) · Đăng nhập để lưu Supabase"
                }
              />
            )}
          </div>
          <CardDescription className="mt-1">
            Lưu lại các kịch bản mô phỏng để đối chiếu theo thời gian hoặc nạp lại nhanh vào bảng tính.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Thanh lưu kịch bản hiện tại */}
        <form
          onSubmit={handleSaveCurrent}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
        >
          <Input
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Đặt tên kịch bản để lưu (VD: Dự toán L/C Tháng 1)..."
            className="h-9 flex-1 bg-white dark:bg-slate-900"
            disabled={!currentSimulation || saving}
          />
          <Button
            type="submit"
            size="sm"
            variant="primary"
            className="h-9 shrink-0 whitespace-nowrap"
            disabled={!currentSimulation || saving}
            leftIcon={<Save className="h-3.5 w-3.5" />}
          >
            {saving ? "Đang lưu..." : "Lưu kịch bản hiện tại"}
          </Button>
        </form>

        {/* Trạng thái thành công / lỗi */}
        {successMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Danh sách lịch sử */}
        {loading ? (
          <LoadingState variant="table" />
        ) : error && records.length === 0 ? (
          <ErrorState
            title="Không thể tải lịch sử mô phỏng"
            description={error}
            onRetry={refresh}
          />
        ) : records.length === 0 ? (
          <EmptyState
            title="Chưa có kịch bản mô phỏng nào được lưu"
            description="Nhấn Lưu kịch bản hiện tại ở phía trên để lưu bản ghi đầu tiên vào tài khoản của bạn."
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-[#E2E8F0] dark:border-slate-800 overflow-hidden">
            {records.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 bg-white dark:bg-slate-900 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </span>
                    <Badge variant="navy">{item.contractCurrency}</Badge>
                    {item.customShockPercent !== null && (
                      <Badge variant="teal">
                        Tùy chỉnh {formatPercentVi(item.customShockPercent)}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate-500">
                    <span>
                      Giá trị:{" "}
                      <strong className="text-slate-700">
                        {formatCurrencyAmount(
                          item.foreignAmount,
                          item.contractCurrency
                        )}
                      </strong>
                    </span>
                    <span>
                      Cơ sở:{" "}
                      <strong className="text-slate-700">
                        {formatExchangeRate(item.baselineRate, "VND")} ₫
                      </strong>{" "}
                      ({formatVnd(item.baselineVnd)})
                    </span>
                    <span>
                      Biên độ: {formatVnd(item.bestCaseVnd)} →{" "}
                      {formatVnd(item.worstCaseVnd)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={() => onApplyRecord(item)}
                  >
                    Nạp lại
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    aria-label={`Xóa kịch bản ${item.title}`}
                    onClick={() => void deleteSimulation(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
