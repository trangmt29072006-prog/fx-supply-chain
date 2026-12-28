"use client";

import * as React from "react";
import { useTheme } from "@/context/ThemeContext";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ExposureBarPoint {
  month: string;
  hedged: number;
  unhedged: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
}

function ExposureTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-semibold text-navy-900 mb-1.5">{label} (DEMO)</div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-navy-900 tabular-nums">
              {typeof entry.value === "number"
                ? `${entry.value.toLocaleString("vi-VN")} nghìn USD`
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExposureBarChart({
  data,
  height = 280,
}: {
  data: ExposureBarPoint[];
  height?: number;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "#1E314A" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#64748B";
  const hedgedFill = isDark ? "#38BDF8" : "#0D1F33";
  const unhedgedFill = isDark ? "#2DD4BF" : "#14B8A6";

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          barGap={4}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={gridColor}
          />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: tickColor }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={44}
            tick={{ fontSize: 11, fill: tickColor }}
            tickFormatter={(v: number) => `${v}k`}
          />
          <Tooltip content={<ExposureTooltip />} />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, paddingTop: 10 }}
          />
          <Bar
            dataKey="hedged"
            name="Đã phòng vệ (DEMO)"
            fill={hedgedFill}
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="unhedged"
            name="Chưa phòng vệ (DEMO)"
            fill={unhedgedFill}
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
