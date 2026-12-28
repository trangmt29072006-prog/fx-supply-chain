"use client";

import * as React from "react";
import { useTheme } from "@/context/ThemeContext";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface FxTrendPoint {
  date: string;
  rate: number;
  average?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
  }>;
  label?: string;
  unit: string;
  seriesLabel: string;
  averageLabel: string;
}

function formatAxisRate(value: number): string {
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  }
  if (Math.abs(value) >= 10) {
    return value.toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });
  }
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

function formatTooltipRate(value: number): string {
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  }
  if (Math.abs(value) >= 10) {
    return value.toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

function FxTooltip({
  active,
  payload,
  label,
  unit,
  seriesLabel,
  averageLabel,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-semibold text-navy-900 mb-1.5">Ngày {label}</div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.dataKey === "average" ? averageLabel : seriesLabel}
            </span>
            <span className="font-mono font-semibold text-navy-900 tabular-nums">
              {typeof entry.value === "number"
                ? formatTooltipRate(entry.value)
                : entry.value}{" "}
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FxTrendChart({
  data,
  unit = "VND",
  height = 280,
  seriesLabel = "Tỷ giá tham chiếu",
  averageLabel = "Trung bình kỳ",
}: {
  data: FxTrendPoint[];
  unit?: string;
  height?: number;
  seriesLabel?: string;
  averageLabel?: string;
}) {
  const values = data.map((d) => d.rate);
  const minVal = values.length > 0 ? Math.min(...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 1;
  const span = maxVal - minVal;
  const padding =
    span > 0 ? span * 0.25 : Math.max(Math.abs(minVal) * 0.01, 0.01);

  const domainMin = Math.max(0, Number((minVal - padding).toFixed(4)));
  const domainMax = Number((maxVal + padding).toFixed(4));

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "#1E314A" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#64748B";
  const avgColor = isDark ? "#38BDF8" : "#10243A";
  const lineColor = isDark ? "#2DD4BF" : "#0D9488";

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
        >
          <defs>
            <linearGradient id="fxTealGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0D9488" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#0D9488" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={gridColor}
          />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            minTickGap={22}
            tick={{ fontSize: 11, fill: tickColor }}
            dy={6}
          />
          <YAxis
            domain={[domainMin, domainMax]}
            axisLine={false}
            tickLine={false}
            width={66}
            tick={{ fontSize: 11, fill: tickColor }}
            tickFormatter={(v: number) => formatAxisRate(v)}
          />
          <Tooltip
            content={
              <FxTooltip
                unit={unit}
                seriesLabel={seriesLabel}
                averageLabel={averageLabel}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke={lineColor}
            strokeWidth={2.25}
            fill="url(#fxTealGradient)"
            activeDot={{
              r: 5,
              fill: avgColor,
              stroke: "#ffffff",
              strokeWidth: 2,
            }}
          />
          {data.some((d) => typeof d.average === "number") && (
            <Area
              type="monotone"
              dataKey="average"
              stroke={avgColor}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
              dot={false}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
