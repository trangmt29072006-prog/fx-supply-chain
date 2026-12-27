"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useTheme } from "@/context/ThemeContext";
import { formatVnd } from "@/lib/calculations";

export interface CurrencySlice {
  currency: string;
  amountVnd: number;
  percent: number;
  color: string;
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CurrencySlice }>;
}

function DonutTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-navy-900">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.currency}</span>
        <span className="font-mono text-blue-600">{item.percent.toFixed(1)}%</span>
      </div>
      <div className="mt-1 font-mono text-[11px] text-slate-600 tabular-nums">
        {formatVnd(item.amountVnd)}
      </div>
    </div>
  );
}

const SLICE_COLORS: Record<string, string> = {
  USD: "#2563EB",
  EUR: "#14B8A6",
  JPY: "#F59E0B",
  CNY: "#8B5CF6",
  KRW: "#64748B",
};

export function buildCurrencySlices(
  byCurrencyVnd: Record<string, number>
): CurrencySlice[] {
  const entries = Object.entries(byCurrencyVnd).filter(([, v]) => v > 0);
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  if (total <= 0) return [];

  return entries
    .sort((a, b) => b[1] - a[1])
    .map(([currency, amountVnd]) => ({
      currency,
      amountVnd,
      percent: Number(((amountVnd / total) * 100).toFixed(1)),
      color: SLICE_COLORS[currency] ?? "#94A3B8",
    }));
}

export function CurrencyDonutChart({
  slices,
  centerLabel,
  centerSublabel = "VND quy đổi",
}: {
  slices: CurrencySlice[];
  centerLabel: string;
  centerSublabel?: string;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  if (slices.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-slate-500">
        Chưa có hợp đồng mở để thống kê cơ cấu tiền tệ.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="amountVnd"
              nameKey="currency"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={74}
              paddingAngle={2.5}
              stroke={isDark ? "#111A2E" : "#FFFFFF"}
              strokeWidth={2}
            >
              {slices.map((slice) => (
                <Cell key={slice.currency} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="font-mono text-sm font-bold text-navy-900 tabular-nums leading-tight">
            {centerLabel}
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-slate-500">
            {centerSublabel}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {slices.map((slice) => (
          <div
            key={slice.currency}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="font-semibold text-navy-900">
                {slice.currency}
              </span>
            </div>
            <span className="font-mono font-bold text-navy-900 tabular-nums">
              {slice.percent.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
