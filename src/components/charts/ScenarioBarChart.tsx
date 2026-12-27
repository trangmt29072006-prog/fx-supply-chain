"use client";

import * as React from "react";
import { useTheme } from "@/context/ThemeContext";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatVnd } from "@/lib/calculations/validation";

export interface ScenarioChartPoint {
  scenario: string;
  costBillionVnd: number;
  revisedVnd?: number;
  differenceVnd?: number;
  highlight?: boolean;
  impact?: "favorable" | "neutral" | "unfavorable";
  isCustom?: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: ScenarioChartPoint;
  }>;
  label?: string;
}

function ScenarioTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  const val = payload[0]?.value;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs space-y-1">
      <div className="font-semibold text-navy-900">{label}</div>
      <div className="font-mono text-slate-700 tabular-nums">
        Thanh toán VND:{" "}
        <strong className="text-navy-900">
          {typeof item?.revisedVnd === "number"
            ? formatVnd(item.revisedVnd)
            : typeof val === "number"
              ? `${val.toFixed(2).replace(".", ",")} tỷ ₫`
              : val}
        </strong>
      </div>
      {typeof item?.differenceVnd === "number" && (
        <div
          className={
            item.differenceVnd > 0
              ? "font-mono text-rose-700 tabular-nums"
              : item.differenceVnd < 0
                ? "font-mono text-teal-700 tabular-nums"
                : "font-mono text-slate-500 tabular-nums"
          }
        >
          Chênh lệch cơ sở:{" "}
          <strong>
            {item.differenceVnd > 0 ? "+" : ""}
            {formatVnd(item.differenceVnd)}
          </strong>
        </div>
      )}
    </div>
  );
}

function getBarColor(entry: ScenarioChartPoint): string {
  if (entry.highlight) return "#10243A";
  if (entry.isCustom) return "#0F766E";
  if (entry.impact === "favorable") return "#14B8A6";
  if (entry.impact === "unfavorable") return "#D97706";
  return "#10243A";
}

export function ScenarioBarChart({
  data,
  height = 290,
  baselineBillionVnd,
}: {
  data: ScenarioChartPoint[];
  height?: number;
  baselineBillionVnd?: number;
}) {
  const values = data.map((d) => d.costBillionVnd);
  const minVal = values.length > 0 ? Math.min(...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 1;
  const domainMin = Math.max(0, Number((minVal * 0.92).toFixed(3)));
  const domainMax = Number((maxVal * 1.04).toFixed(3));

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gridColor = isDark ? "#1E314A" : "#E2E8F0";
  const tickColor = isDark ? "#94A3B8" : "#475569";
  const refLineColor = isDark ? "#38BDF8" : "#0D1F33";

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          margin={{ top: 12, right: 16, left: 6, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={gridColor}
          />
          <XAxis
            dataKey="scenario"
            interval={0}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: tickColor }}
            dy={6}
          />
          <YAxis
            domain={[domainMin, domainMax]}
            axisLine={false}
            tickLine={false}
            width={64}
            tick={{ fontSize: 11, fill: tickColor }}
            tickFormatter={(v: number) =>
              v >= 1
                ? `${v.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`
                : `${Math.round(v * 1000).toLocaleString("vi-VN")} tr`
            }
          />
          <Tooltip content={<ScenarioTooltip />} />
          {typeof baselineBillionVnd === "number" && (
            <ReferenceLine
              y={baselineBillionVnd}
              stroke={refLineColor}
              strokeDasharray="4 4"
              strokeWidth={1.25}
            />
          )}
          <Bar dataKey="costBillionVnd" radius={[7, 7, 0, 0]} maxBarSize={40}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={getBarColor(entry)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
