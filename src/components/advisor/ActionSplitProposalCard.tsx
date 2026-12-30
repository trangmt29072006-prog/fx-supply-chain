"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Minus,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import { LinkButton } from "@/components/ui/Button";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
} from "@/lib/calculations";
import {
  evaluateHedgeStrategy,
  HEDGE_STRATEGY_PRESETS,
  type HedgeStrategyId,
} from "@/lib/calculations/hedgeStrategy";
import { cn } from "@/lib/utils";

export interface ActionSplitProposalCardProps {
  tradeType?: "import" | "export";
  currency: string;
  foreignAmount: number;
  baselineRate: number;
  shockPercent: number;
  primaryActionHref: string;
  primaryActionLabel: string;
}

function parseForwardRateInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(/,/g, ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Khu vực "Phương án phòng vệ tỷ giá đề xuất" trên /risk-simulator.
 * - Mặc định đề xuất phương án Cân bằng (60% Forward – 40% Spot).
 * - Cho phép so sánh 4 phương án (An toàn 100/0, Cân bằng 60/40, Linh hoạt 30/70, Không phòng vệ 0/100).
 * - Phân biệt nghiêm ngặt tỷ giá Spot và báo giá Forward ngân hàng; tuyệt đối không lấy tỷ giá Spot thay cho Forward.
 */
export function ActionSplitProposalCard({
  tradeType = "import",
  currency,
  foreignAmount,
  baselineRate,
  shockPercent,
  primaryActionHref,
  primaryActionLabel,
}: ActionSplitProposalCardProps) {
  const [selectedStrategyId, setSelectedStrategyId] =
    React.useState<HedgeStrategyId>("balanced");
  const [forwardRateInput, setForwardRateInput] = React.useState<string>("");

  const parsedForwardRate = React.useMemo(
    () => parseForwardRateInput(forwardRateInput),
    [forwardRateInput]
  );

  const forwardInputInvalid =
    forwardRateInput.trim() !== "" && parsedForwardRate === null;

  // Dùng biên độ thử nghiệm từ thanh trượt hiện tại (nếu đang ở 0% thì minh họa chuẩn ±3%)
  const scenarioMovePct = React.useMemo(() => {
    const abs = Math.abs(shockPercent);
    return abs >= 0.5 ? Number(abs.toFixed(1)) : 3;
  }, [shockPercent]);

  // Tính toán đầy đủ cho cả 4 phương án để so sánh tức thời
  const allEvaluations = React.useMemo(() => {
    return HEDGE_STRATEGY_PRESETS.map((preset) =>
      evaluateHedgeStrategy({
        preset,
        currency,
        foreignAmount,
        spotRate: baselineRate,
        forwardRate: parsedForwardRate,
        scenarioMovePercent: scenarioMovePct,
      })
    );
  }, [currency, foreignAmount, baselineRate, parsedForwardRate, scenarioMovePct]);

  const activeEval =
    allEvaluations.find((ev) => ev.preset.id === selectedStrategyId) ??
    allEvaluations[1];

  const isImport = tradeType === "import";
  const actionVerb = isImport ? "mua" : "bán";
  const { preset } = activeEval;

  return (
    <Card className="p-5 sm:p-6 space-y-6">
      {/* 1. TIÊU ĐỀ + GIẢI THÍCH FORWARD / SPOT DỄ HIỂU + NÚT ĐIỀU HƯỚNG */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between border-b border-slate-100 pb-5 dark:border-slate-800">
        <div className="space-y-2.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Phương án phòng vệ tỷ giá đề xuất
            </h2>
            <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB] dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300">
              Đề xuất: 60% Forward – 40% Spot
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
              <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
                Forward (Khóa tỷ giá kỳ hạn):{" "}
              </strong>
              Khóa trước tỷ giá {actionVerb} ngoại tệ với ngân hàng cho ngày
              thanh toán trong tương lai.
            </p>
            <p className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
              <strong className="font-semibold text-[#0D9488] dark:text-teal-400">
                Spot (Giao dịch giao ngay):{" "}
              </strong>
              {isImport ? "Mua" : "Bán"} ngoại tệ theo tỷ giá thị trường thực tế
              tại đúng thời điểm giao dịch.
            </p>
          </div>
        </div>

        <div className="shrink-0">
          <LinkButton
            href={primaryActionHref}
            variant="primary"
            size="md"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="w-full sm:w-auto font-semibold whitespace-nowrap"
          >
            {primaryActionLabel}
          </LinkButton>
        </div>
      </div>

      {/* BỘ CHỌN SO SÁNH 4 PHƯƠNG ÁN PHÒNG VỆ */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            So sánh 4 phương án phân bổ (nhấn để xem chi tiết)
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Giá trị đơn hàng:{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {formatCurrencyAmount(foreignAmount, currency)}
            </strong>
          </span>
        </div>

        <div
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4"
          role="radiogroup"
          aria-label="Chọn phương án phòng vệ để so sánh"
        >
          {allEvaluations.map((ev) => {
            const selected = ev.preset.id === selectedStrategyId;
            return (
              <button
                key={ev.preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setSelectedStrategyId(ev.preset.id)}
                className={cn(
                  "text-left rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2",
                  selected
                    ? "border-[#2563EB] bg-blue-50/50 ring-2 ring-[#2563EB]/20 dark:border-blue-500 dark:bg-blue-950/35"
                    : "border-[#E2E8F0] bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {ev.preset.name}
                    </span>
                    {ev.preset.recommended && (
                      <span className="rounded-md bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Đề xuất
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums">
                    {ev.preset.shortRatioLabel}
                  </div>
                </div>

                {/* Thanh tỷ lệ thu nhỏ cho từng phương án */}
                <div className="space-y-1.5">
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    {ev.preset.forwardPercent > 0 && (
                      <div
                        style={{ width: `${ev.preset.forwardPercent}%` }}
                        className="h-full bg-[#2563EB]"
                      />
                    )}
                    {ev.preset.spotPercent > 0 && (
                      <div
                        style={{ width: `${ev.preset.spotPercent}%` }}
                        className="h-full bg-[#0D9488]"
                      />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {ev.flatTotalCostVnd !== null
                      ? `Dự kiến (0%): ${formatVnd(ev.flatTotalCostVnd)}`
                      : `Thả nổi Spot: ${formatCurrencyAmount(ev.spotForeignAmount, currency)}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* PHÂN TÁCH RÕ RÀNG TỶ GIÁ SPOT HIỆN TẠI VS BÁO GIÁ FORWARD NGÂN HÀNG */}
      <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tỷ giá Spot tham chiếu đang dùng (không phải tỷ giá Forward)
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {formatExchangeRate(baselineRate, "VND")} ₫ / 1 {currency}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Chỉ dùng để quy đổi phần thả nổi Spot và làm mốc so sánh kịch bản.
            </p>
          </div>

          <div>
            <label
              htmlFor="proposal-forward-rate"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Báo giá tỷ giá Forward của ngân hàng (VND / 1 {currency} — tùy chọn)
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="proposal-forward-rate"
                type="text"
                inputMode="decimal"
                value={forwardRateInput}
                onChange={(e) => setForwardRateInput(e.target.value)}
                placeholder="Nhập báo giá Forward ngân hàng..."
                className="h-9.5 bg-white dark:bg-slate-900 tabular-nums flex-1"
              />
              {forwardRateInput.trim() !== "" && (
                <button
                  type="button"
                  onClick={() => setForwardRateInput("")}
                  className="inline-flex h-9.5 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Xóa báo giá Forward"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </button>
              )}
            </div>
            {forwardInputInvalid && (
              <p className="mt-1 text-xs text-[#EF4444]">
                Vui lòng nhập một số dương hợp lệ (ví dụ: 26150).
              </p>
            )}
          </div>
        </div>

        {/* Trạng thái minh bạch về báo giá Forward hoặc ngưỡng hòa vốn đã chứng minh */}
        {!activeEval.hasForwardQuote && preset.forwardPercent > 0 ? (
          <div
            className="flex items-start gap-2.5 rounded-lg border border-amber-200/90 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
            role="note"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">
              <strong className="font-semibold">
                Chưa có báo giá Forward thực tế (đang hiển thị giả định minh họa):{" "}
              </strong>
              Hệ thống <strong>không dùng tỷ giá Spot thay cho tỷ giá Forward</strong>{" "}
              để tính chi phí đã khóa. Vui lòng nhập báo giá Forward thực tế từ
              ngân hàng ở ô trên để tính tổng chi phí chính xác và ngưỡng hòa vốn.
            </p>
          </div>
        ) : activeEval.breakEvenRate !== null ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#134E4A] dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400" />
            <div className="leading-relaxed tabular-nums">
              <strong className="font-semibold">
                Ngưỡng hòa vốn chứng minh theo báo giá bạn nhập:{" "}
                {formatExchangeRate(activeEval.breakEvenRate, "VND")} ₫/{currency}
              </strong>
              {activeEval.forwardPointsVnd !== null && (
                <span>
                  {" "}
                  (chênh{" "}
                  {activeEval.forwardPointsVnd > 0 ? "+" : ""}
                  {formatExchangeRate(activeEval.forwardPointsVnd, "VND")} ₫ so
                  với Spot hiện tại).
                </span>
              )}{" "}
              <span>
                Công thức: Tổng chi phí phương án bằng chi phí 100% Spot khi Spot
                tương lai = Tỷ giá Forward (
                {formatExchangeRate(activeEval.breakEvenRate, "VND")} ₫). Nếu
                Spot thực tế {isImport ? "cao hơn" : "thấp hơn"} mức này, phần
                Forward ({formatCurrencyAmount(activeEval.forwardForeignAmount, currency)})
                sẽ giúp doanh nghiệp tiết kiệm chênh lệch.
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* MỤC 1 & 2 THEO THỨ TỰ YÊU CẦU: TỶ LỆ PHÂN BỔ FORWARD/SPOT + SỐ TIỀN NGOẠI TỆ & VND TƯƠNG ỨNG */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            1. Phân bổ Forward – Spot &amp; Giá trị tương ứng ({preset.name}:{" "}
            {preset.shortRatioLabel})
          </h3>
        </div>

        {/* Thanh ngang 2 màu trực quan */}
        <div className="space-y-2">
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 gap-0.5">
            {preset.forwardPercent > 0 && (
              <div
                style={{ width: `${preset.forwardPercent}%` }}
                className={cn(
                  "h-full bg-[#2563EB] transition-all duration-200",
                  preset.spotPercent === 0 ? "rounded-full" : "rounded-l-full"
                )}
              />
            )}
            {preset.spotPercent > 0 && (
              <div
                style={{ width: `${preset.spotPercent}%` }}
                className={cn(
                  "h-full bg-[#0D9488] transition-all duration-200",
                  preset.forwardPercent === 0 ? "rounded-full" : "rounded-r-full"
                )}
              />
            )}
          </div>
          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="text-[#2563EB] dark:text-blue-400">
              {preset.forwardPercent}% Khóa tỷ giá Forward
            </span>
            <span className="text-[#0D9488] dark:text-teal-400">
              {preset.spotPercent}% Thả nổi theo Spot
            </span>
          </div>
        </div>

        {/* 2 thẻ trực quan: Phần Forward & Phần Spot */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Thẻ Forward */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-2 dark:border-blue-900/70 dark:bg-blue-950/25">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2563EB] dark:text-blue-400">
                Phần khóa tỷ giá Forward ({preset.forwardPercent}%)
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-blue-100 dark:bg-slate-900 dark:text-slate-200 dark:border-blue-900">
                {preset.forwardPercent > 0 ? "Cố định tỷ giá" : "Không sử dụng"}
              </span>
            </div>

            <div className="text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {formatCurrencyAmount(activeEval.forwardForeignAmount, currency)}
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              {preset.forwardPercent === 0 ? (
                <span>
                  Chi phí đã khóa:{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    0 ₫
                  </strong>
                </span>
              ) : activeEval.lockedForwardCostVnd !== null &&
                activeEval.forwardRate !== null ? (
                <span>
                  Chi phí VND đã khóa (theo báo giá Forward{" "}
                  {formatExchangeRate(activeEval.forwardRate, "VND")} ₫):{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {formatVnd(activeEval.lockedForwardCostVnd)}
                  </strong>
                </span>
              ) : (
                <span className="text-amber-800 dark:text-amber-300">
                  Chi phí VND đã khóa:{" "}
                  <strong className="font-semibold">
                    Chưa xác định (chờ báo giá Forward ngân hàng)
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Thẻ Spot */}
          <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA]/50 p-4 space-y-2 dark:border-teal-900/70 dark:bg-teal-950/25">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0D9488] dark:text-teal-400">
                Phần thả nổi Spot ({preset.spotPercent}%)
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-teal-100 dark:bg-slate-900 dark:text-slate-200 dark:border-teal-900">
                {preset.spotPercent > 0 ? "Theo giá thị trường" : "Không sử dụng"}
              </span>
            </div>

            <div className="text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {formatCurrencyAmount(activeEval.spotForeignAmount, currency)}
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              {preset.spotPercent === 0 ? (
                <span>
                  Phần thả nổi:{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    0 ₫
                  </strong>
                </span>
              ) : (
                <span>
                  Giá trị tham chiếu theo Spot hiện tại (
                  {formatExchangeRate(baselineRate, "VND")} ₫):{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {formatVnd(activeEval.currentSpotPartVnd)}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MỤC 3: LÝ DO LỰA CHỌN PHƯƠNG ÁN 60% – 40% */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Scale className="h-4 w-4 text-[#2563EB] shrink-0" />
          <h3>2. Vì sao hệ thống đề xuất phương án Cân bằng (60% Forward – 40% Spot)?</h3>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Mức <strong>60% Forward – 40% Spot</strong> giúp doanh nghiệp giữ ổn
          định phần lớn nghĩa vụ thanh toán (giảm ngay 60% tác động biến động từ
          thị trường Spot), đồng thời vẫn giữ lại 40% linh hoạt để hưởng lợi nếu
          tỷ giá diễn biến thuận lợi. Cách chia này tránh hai cực đoan: vừa không
          bỏ ngỏ toàn bộ 100% rủi ro cho thị trường, vừa không khóa cứng 100%
          khiến mất toàn bộ cơ hội tiết kiệm khi tỷ giá giảm.
        </p>
        {preset.id !== "balanced" && (
          <p className="text-xs leading-relaxed text-[#2563EB] dark:text-blue-400 pt-1">
            <strong>Bạn đang xem phương án {preset.name} ({preset.shortRatioLabel}):</strong>{" "}
            {preset.tagline}.
          </p>
        )}
      </div>

      {/* MỤC 4: ƯU ĐIỂM VÀ RỦI RO CỦA TỪNG PHẦN */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          3. Ưu điểm và rủi ro của từng phần
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Cột Forward */}
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/35">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2563EB] dark:text-blue-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Phần khóa tỷ giá Forward ({preset.forwardPercent}%)</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                <strong className="text-[#047857] dark:text-emerald-400">
                  Ưu điểm:{" "}
                </strong>
                Biết trước chính xác tỷ giá thanh toán sau khi chốt với ngân
                hàng, bảo vệ biên lợi nhuận nếu tỷ giá thị trường tăng mạnh.
              </li>
              <li>
                <strong className="text-[#DC2626] dark:text-red-400">
                  Rủi ro:{" "}
                </strong>
                Nếu tỷ giá thị trường giảm thấp hơn mức đã khóa, doanh nghiệp
                vẫn phải thực hiện theo tỷ giá đã chốt; có thể phát sinh chênh
                lệch điểm kỳ hạn và yêu cầu ký quỹ, chứng từ từ ngân hàng.
              </li>
            </ul>
          </div>

          {/* Cột Spot */}
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/35">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0D9488] dark:text-teal-400">
              <Info className="h-4 w-4 shrink-0" />
              <span>Phần thả nổi Spot ({preset.spotPercent}%)</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <li>
                <strong className="text-[#047857] dark:text-emerald-400">
                  Ưu điểm:{" "}
                </strong>
                Tận dụng ngay chi phí thấp hơn nếu tỷ giá giảm vào ngày thanh
                toán; thao tác đơn giản, không cần khóa hạn mức hay ký quỹ trước.
              </li>
              <li>
                <strong className="text-[#DC2626] dark:text-red-400">
                  Rủi ro:{" "}
                </strong>
                Chịu trực tiếp toàn bộ phần chi phí phát sinh nếu tỷ giá tăng
                đột biến vào ngày đến hạn, gây khó khăn cho dự toán dòng tiền.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* MỤC 5: BA KỊCH BẢN (TỶ GIÁ TĂNG / ĐI NGANG / GIẢM) + BẢNG SO SÁNH 4 PHƯƠNG ÁN */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            4. Ba kịch bản thị trường cho phương án {preset.name} (
            {preset.shortRatioLabel})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {activeEval.hasForwardQuote || preset.forwardPercent === 0
              ? `Biên độ thử nghiệm ±${scenarioMovePct}% so với Spot hiện tại`
              : `Giả định minh họa ±${scenarioMovePct}% (chưa có báo giá Forward)`}
          </span>
        </div>

        {/* 3 thẻ kịch bản: Tăng / Đi ngang / Giảm */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeEval.scenarios.map((sc) => {
            const isRise = sc.key === "rise";
            const isFall = sc.key === "fall";

            return (
              <div
                key={sc.key}
                className={cn(
                  "rounded-xl border p-4 flex flex-col justify-between gap-3",
                  isRise
                    ? "border-[#FECACA] bg-[#FEF2F2]/60 dark:border-red-900/70 dark:bg-red-950/25"
                    : isFall
                      ? "border-[#99F6E4] bg-[#F0FDFA]/60 dark:border-teal-900/70 dark:bg-teal-950/25"
                      : "border-[#E2E8F0] bg-white dark:border-slate-800 dark:bg-slate-900"
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {sc.label}
                    </span>
                    {isRise ? (
                      <ArrowUpRight className="h-4 w-4 text-[#EF4444]" />
                    ) : isFall ? (
                      <ArrowDownRight className="h-4 w-4 text-[#0D9488]" />
                    ) : (
                      <Minus className="h-4 w-4 text-slate-400" />
                    )}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    Spot kịch bản:{" "}
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {formatExchangeRate(sc.futureSpotRate, "VND")} ₫
                    </strong>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-slate-200/70 pt-2.5 text-xs dark:border-slate-800 tabular-nums">
                  {preset.spotPercent > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        Phần Spot ({preset.spotPercent}%)
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatVnd(sc.spotCostVnd)}
                      </span>
                    </div>
                  )}

                  {preset.forwardPercent > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        Phần Forward ({preset.forwardPercent}%)
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {sc.lockedForwardCostVnd !== null
                          ? formatVnd(sc.lockedForwardCostVnd)
                          : "Chờ báo giá"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5 dark:border-slate-800">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {sc.totalExpectedCostVnd !== null
                        ? "Tổng dự kiến"
                        : "Biến động phần Spot"}
                    </span>
                    <span
                      className={cn(
                        "font-bold whitespace-nowrap",
                        sc.totalExpectedCostVnd !== null
                          ? "text-slate-900 dark:text-white"
                          : sc.spotVarianceVsCurrentSpotVnd > 0
                            ? "text-[#DC2626] dark:text-red-400"
                            : sc.spotVarianceVsCurrentSpotVnd < 0
                              ? "text-[#0F766E] dark:text-teal-400"
                              : "text-slate-600 dark:text-slate-300"
                      )}
                    >
                      {sc.totalExpectedCostVnd !== null
                        ? formatVnd(sc.totalExpectedCostVnd)
                        : sc.spotVarianceVsCurrentSpotVnd === 0
                          ? "0 ₫"
                          : `${sc.spotVarianceVsCurrentSpotVnd > 0 ? "+" : ""}${formatVnd(sc.spotVarianceVsCurrentSpotVnd)}`}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
                  {sc.savingsVsUnhedgedVnd !== null && preset.forwardPercent > 0 ? (
                    sc.savingsVsUnhedgedVnd > 0 ? (
                      <>
                        Tiết kiệm{" "}
                        <strong className="text-[#047857] dark:text-emerald-400">
                          {formatVnd(sc.savingsVsUnhedgedVnd)}
                        </strong>{" "}
                        so với mua 100% Spot.
                      </>
                    ) : sc.savingsVsUnhedgedVnd < 0 ? (
                      <>
                        Cao hơn{" "}
                        <strong className="text-[#DC2626] dark:text-red-400">
                          {formatVnd(Math.abs(sc.savingsVsUnhedgedVnd))}
                        </strong>{" "}
                        so với mua 100% Spot.
                      </>
                    ) : (
                      "Bằng chi phí mua 100% Spot (điểm hòa vốn)."
                    )
                  ) : isRise ? (
                    preset.forwardPercent > 0
                      ? `Phần Forward (${preset.forwardPercent}%) giữ cố định theo báo giá ngân hàng; chỉ ${preset.spotPercent}% thả nổi chịu tăng giá.`
                      : "Toàn bộ 100% đơn hàng chịu mức tăng chi phí theo thị trường."
                  ) : isFall ? (
                    preset.spotPercent > 0
                      ? `Phần Spot (${preset.spotPercent}%) tận dụng được giá giảm; phần Forward (${preset.forwardPercent}%) giữ nguyên mức đã chốt.`
                      : "Khóa 100% Forward nên không giảm thêm chi phí khi thị trường đi xuống."
                  ) : (
                    "Tỷ giá giao ngay không đổi so với mức hiện tại."
                  )}
                </p>
              </div>
            );
          })}
        </div>

        {/* Bảng so sánh nhanh 4 phương án đặt cạnh nhau */}
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-slate-50/80 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <th className="px-3.5 py-2.5">Phương án</th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  Khóa Forward
                </th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  Thả nổi Spot
                </th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  Biến động Spot (+{scenarioMovePct}%)
                </th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  {parsedForwardRate !== null
                    ? `Tổng chi phí (+${scenarioMovePct}%)`
                    : "Tổng chi phí đã khóa + Spot"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {allEvaluations.map((ev) => {
                const isSelected = ev.preset.id === selectedStrategyId;
                const rise = ev.scenarios[0];
                return (
                  <tr
                    key={ev.preset.id}
                    onClick={() => setSelectedStrategyId(ev.preset.id)}
                    className={cn(
                      "cursor-pointer transition-colors",
                      isSelected
                        ? "bg-blue-50/60 dark:bg-blue-950/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    )}
                  >
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {ev.preset.name}
                      </span>{" "}
                      <span className="text-slate-500 dark:text-slate-400">
                        ({ev.preset.forwardPercent}/{ev.preset.spotPercent})
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {formatCurrencyAmount(ev.forwardForeignAmount, currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {formatCurrencyAmount(ev.spotForeignAmount, currency)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-medium text-[#DC2626] dark:text-red-400 tabular-nums whitespace-nowrap">
                      {rise.spotVarianceVsCurrentSpotVnd > 0
                        ? `+${formatVnd(rise.spotVarianceVsCurrentSpotVnd)}`
                        : "0 ₫"}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {rise.totalExpectedCostVnd !== null ? (
                        formatVnd(rise.totalExpectedCostVnd)
                      ) : (
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          Cần báo giá Forward
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
