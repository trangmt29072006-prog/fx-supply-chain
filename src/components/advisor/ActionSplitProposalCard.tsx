"use client";

import * as React from "react";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button, LinkButton } from "@/components/ui/Button";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
  roundVnd,
} from "@/lib/calculations";
import { cn } from "@/lib/utils";

const RATIO_PRESETS = [40, 50, 60, 70, 80] as const;

export interface ActionSplitProposalCardProps {
  tradeType?: "import" | "export";
  currency: string;
  foreignAmount: number;
  baselineRate: number;
  shockPercent: number;
  primaryActionHref: string;
  primaryActionLabel: string;
}

/**
 * Khung "Đề xuất hành động dễ hiểu" (theo Ảnh 3) dùng chung cho /risk-simulator và /advisor.
 * Hiển thị thanh tỷ lệ 2 màu (Khóa tỷ giá Forward / Thả nổi Spot), 2 gạch đầu dòng tiếng Việt bình dân
 * và cho phép tùy chỉnh tỷ lệ phòng vệ trực tiếp.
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
  // Mức gợi ý mặc định theo quy tắc dựa trên biên độ biến động người dùng đang xem
  const suggestedForwardPct = React.useMemo(() => {
    const absShock = Math.abs(shockPercent);
    if (absShock >= 4) return 70;
    if (absShock >= 1.5) return 60;
    return 50;
  }, [shockPercent]);

  const [customForwardPct, setCustomForwardPct] = React.useState<number | null>(
    null
  );
  const [customizerOpen, setCustomizerOpen] = React.useState(false);

  const forwardPct = customForwardPct ?? suggestedForwardPct;
  const spotPct = 100 - forwardPct;

  const forwardForeign = roundTo((foreignAmount * forwardPct) / 100, 2);
  const spotForeign = roundTo(foreignAmount - forwardForeign, 2);
  const forwardVnd = roundVnd(forwardForeign * baselineRate);
  const spotVnd = roundVnd(spotForeign * baselineRate);
  const thresholdRate = roundTo(
    baselineRate *
      (1 +
        (tradeType === "import"
          ? Math.max(shockPercent, 2)
          : Math.min(shockPercent, -2)) /
          100),
    2
  );

  const isImport = tradeType === "import";

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Cột trái: Tiêu đề, thanh tỷ lệ 2 màu & 2 gạch đầu dòng dễ hiểu */}
        <div className="flex-1 min-w-0 space-y-4">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Đề xuất hành động dễ hiểu
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Gợi ý phân bổ theo kịch bản thử nghiệm{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatPercentVi(shockPercent, {
                  decimals: shockPercent % 1 === 0 ? 0 : 1,
                })}{" "}
                {currency}/VND
              </strong>{" "}
              (chỉ mang tính tham khảo, không phải dự báo tỷ giá).
            </p>
          </div>

          {/* Thanh tỷ lệ 2 màu: Cobalt Blue (Forward) + Teal (Spot) */}
          <div className="space-y-2.5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 gap-0.5">
              <div
                style={{ width: `${forwardPct}%` }}
                className="h-full rounded-l-full bg-[#2563EB] transition-all duration-200"
              />
              <div
                style={{ width: `${spotPct}%` }}
                className="h-full rounded-r-full bg-[#0D9488] transition-all duration-200"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <div className="font-bold text-[#2563EB] dark:text-blue-400">
                  {forwardPct}% Khóa tỷ giá Forward
                </div>
                <div className="mt-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                  {isImport ? "Mua" : "Bán"} kỳ hạn trị giá{" "}
                  <strong className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                    {formatCurrencyAmount(forwardForeign, currency)}
                  </strong>{" "}
                  (≈ {formatVnd(forwardVnd)})
                </div>
              </div>

              <div className="sm:text-right">
                <div className="font-bold text-[#0D9488] dark:text-teal-400">
                  {spotPct}% Thả nổi Spot
                </div>
                <div className="mt-0.5 text-slate-600 dark:text-slate-300 tabular-nums">
                  Thả nổi linh hoạt trị giá{" "}
                  <strong className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                    {formatCurrencyAmount(spotForeign, currency)}
                  </strong>{" "}
                  (≈ {formatVnd(spotVnd)})
                </div>
              </div>
            </div>
          </div>

          {/* Bộ tùy chỉnh tỷ lệ phòng vệ khi người dùng bấm mở */}
          {customizerOpen && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 mr-1">
                Chọn tỷ lệ Forward / Spot:
              </span>
              {RATIO_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setCustomForwardPct(pct)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    forwardPct === pct
                      ? "bg-[#2563EB] text-white"
                      : "bg-white text-slate-700 border border-[#E2E8F0] hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700"
                  )}
                >
                  {pct}% / {100 - pct}%
                </button>
              ))}
              {customForwardPct !== null && (
                <button
                  type="button"
                  onClick={() => setCustomForwardPct(null)}
                  className="text-xs font-medium text-[#2563EB] hover:underline ml-1 cursor-pointer"
                >
                  Theo gợi ý ({suggestedForwardPct}%)
                </button>
              )}
            </div>
          )}

          {/* 2 gạch đầu dòng giải thích ngắn gọn, dễ hiểu */}
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
              <span>
                {isImport
                  ? `Khóa ${forwardPct}% giúp giữ chắc phần lớn chi phí, hạn chế tối đa rủi ro khi tỷ giá vượt ${formatExchangeRate(thresholdRate, "VND")} ₫.`
                  : `Khóa ${forwardPct}% giúp bảo vệ phần lớn doanh thu VND, tránh hụt tiền nếu tỷ giá giảm về ${formatExchangeRate(thresholdRate, "VND")} ₫.`}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0D9488]" />
              <span>
                {isImport
                  ? `Thả nổi ${spotPct}% giúp doanh nghiệp vẫn tận dụng được cơ hội tiết kiệm khi thị trường điều chỉnh giảm.`
                  : `Thả nổi ${spotPct}% giữ sự linh hoạt để hưởng thêm chênh lệch tốt nếu tỷ giá ngoại tệ tăng giá.`}
              </span>
            </li>
          </ul>
        </div>

        {/* Cột phải: Nút hành động rõ ràng */}
        <div className="flex flex-col items-stretch sm:items-center gap-2.5 lg:w-56 shrink-0">
          <LinkButton
            href={primaryActionHref}
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            className="w-full font-semibold"
          >
            {primaryActionLabel}
          </LinkButton>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCustomizerOpen((prev) => !prev)}
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            className="w-full text-slate-700 dark:text-slate-300"
          >
            {customizerOpen ? "Ẩn tùy chỉnh tỷ lệ" : "Tùy chỉnh tỷ lệ phòng vệ"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
