"use client";

import * as React from "react";
import {
  AlertTriangle,
  Building2,
  Clock,
  RefreshCw,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Form";
import type { VcbExrateRow, VcbRatesResponse } from "@/lib/fx/vcbService";
import { cn } from "@/lib/utils";

function formatVcbRate(value: number | null, code: string): string {
  if (value === null) return "—";
  const decimals = code === "JPY" || code === "KRW" ? 2 : 0;
  return `${value.toLocaleString("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  })} ₫`;
}

export function VcbCommercialRatesCard() {
  const [data, setData] = React.useState<VcbRatesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [onlyCore, setOnlyCore] = React.useState(true);

  const fetchVcb = React.useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/fx/vcb${forceRefresh ? "?refresh=1" : ""}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as VcbRatesResponse & { error?: string };
      if (!res.ok) {
        throw new Error(
          json.error ?? "Không thể tải tỷ giá trực tiếp từ Vietcombank."
        );
      }
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới bảng tỷ giá công khai của Vietcombank."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchVcb(false);
  }, [fetchVcb]);

  const coreRates = React.useMemo(
    () => (data?.rates ?? []).filter((r) => r.isCoreXnk),
    [data]
  );

  const visibleRows = React.useMemo(() => {
    const base = data?.rates ?? [];
    const q = search.trim().toLowerCase();
    return base.filter((row) => {
      if (onlyCore && !q && !row.isCoreXnk) return false;
      if (!q) return true;
      return (
        row.currencyCode.toLowerCase().includes(q) ||
        row.currencyName.toLowerCase().includes(q)
      );
    });
  }, [data, search, onlyCore]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Building2 className="h-4 w-4 text-teal-700" />
            <CardTitle>Tỷ giá mua/bán thực tế — Vietcombank</CardTitle>
            <Badge variant="teal" dot>
              Trực tiếp · XML Công khai
            </Badge>
          </div>
          <CardDescription>
            Tỷ giá giao dịch thương mại (Mua tiền mặt, Mua chuyển khoản, Bán ra)
            lấy trực tiếp từ cổng công bố tỷ giá chính thức của Vietcombank.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.updatedAtText && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono text-slate-600">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {data.updatedAtText}
            </span>
          )}
          <Button
            size="sm"
            variant="secondary"
            leftIcon={
              <RefreshCw
                className={cn("h-3.5 w-3.5", loading && "animate-spin")}
              />
            }
            onClick={() => void fetchVcb(true)}
            disabled={loading}
          >
            Làm mới
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {error ? (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Tạm thời chưa tải được tỷ giá Vietcombank trực tiếp
                </p>
                <p className="mt-0.5 text-amber-900/80">{error}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void fetchVcb(true)}
            >
              Thử lại
            </Button>
          </div>
        ) : (
          <>
            {/* Dải 5 đồng tiền XNK trọng điểm trực quan */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {loading && coreRates.length === 0
                ? Array.from({ length: 5 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-28 animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    />
                  ))
                : coreRates.map((item: VcbExrateRow) => (
                    <div
                      key={item.currencyCode}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 transition-colors hover:border-slate-300 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold tracking-wide text-navy-900">
                          {item.currencyCode}/VND
                        </span>
                        {item.spreadPercent !== null && (
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 tabular-nums">
                            Spread {item.spreadPercent.toFixed(2)}%
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 space-y-1">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-slate-500">Bán ra</span>
                          <span className="font-mono text-sm font-bold text-navy-900 tabular-nums">
                            {formatVcbRate(item.sell, item.currencyCode)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-slate-500">Mua CK</span>
                          <span className="font-mono font-medium text-teal-700 tabular-nums">
                            {formatVcbRate(item.buyTransfer, item.currencyCode)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
            </div>

            {/* Thanh lọc & chuyển đổi xem tất cả ngoại tệ VCB */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã ngoại tệ (USD, EUR, GBP...)"
                  className="h-9 pl-9 text-xs"
                />
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyCore(true)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer",
                    onlyCore
                      ? "bg-white text-navy-900 shadow-2xs"
                      : "text-slate-600 hover:text-navy-900"
                  )}
                >
                  5 ngoại tệ XNK chính
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyCore(false)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer",
                    !onlyCore
                      ? "bg-white text-navy-900 shadow-2xs"
                      : "text-slate-600 hover:text-navy-900"
                  )}
                >
                  Tất cả ({data?.rates.length ?? 0})
                </button>
              </div>
            </div>

            {/* Bảng chi tiết chuẩn tài chính */}
            <div className="overflow-x-auto rounded-xl border border-slate-200/90">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Ngoại tệ</th>
                    <th className="px-4 py-3 text-right">Mua tiền mặt</th>
                    <th className="px-4 py-3 text-right">Mua chuyển khoản</th>
                    <th className="px-4 py-3 text-right">Bán ra</th>
                    <th className="px-4 py-3 text-right">Chênh lệch (Bán − Mua CK)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {visibleRows.map((row) => (
                    <tr
                      key={row.currencyCode}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-navy-900">
                            {row.currencyCode}
                          </span>
                          <span className="text-slate-500 truncate max-w-[160px]">
                            {row.currencyName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatVcbRate(row.buyCash, row.currencyCode)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-teal-700 tabular-nums">
                        {formatVcbRate(row.buyTransfer, row.currencyCode)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-navy-900 tabular-nums">
                        {formatVcbRate(row.sell, row.currencyCode)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {row.spreadVnd !== null && row.spreadPercent !== null
                          ? `${formatVcbRate(row.spreadVnd, row.currencyCode)} (${row.spreadPercent.toFixed(2)}%)`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                  {!loading && visibleRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        Không tìm thấy mã ngoại tệ khớp với từ khóa &ldquo;{search}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
