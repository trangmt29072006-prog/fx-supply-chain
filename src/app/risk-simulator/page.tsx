"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import { DataTable, type DataTableColumn } from "@/components/ui/Table";
import { ChartCard } from "@/components/charts/ChartCard";
import {
  ScenarioBarChart,
  type ScenarioChartPoint,
} from "@/components/charts/ScenarioBarChart";
import {
  DEFAULT_PRESET_SHOCKS,
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  simulateFxRisk,
  type RiskScenarioOutcome,
} from "@/lib/calculations";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { SimulationHistoryCard } from "@/components/simulations/SimulationHistoryCard";
import type { SimulationHistoryRecord } from "@/lib/simulations";
import { cn } from "@/lib/utils";

const SIMULATOR_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
];

const QUICK_SHOCK_BUTTONS = [-5, -3, -2, -1, 1, 2, 3, 5] as const;

function parseNumber(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function RiskSimulatorContent() {
  const searchParams = useSearchParams();
  const activeDemoScenario = React.useMemo(
    () => getDemoScenarioById(searchParams.get("demo")),
    [searchParams]
  );

  const liveRatesHook = useFxLatestRates(SIMULATOR_PAIRS);

  const [contractCurrency, setContractCurrency] = React.useState<string>(
    activeDemoScenario?.currency ?? "USD"
  );
  const [foreignAmount, setForeignAmount] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.contractValue) : "100000"
  );
  const [baselineRate, setBaselineRate] = React.useState(
    activeDemoScenario
      ? String(activeDemoScenario.referenceRateFallback)
      : "26016"
  );
  const [selectedShockPercent, setSelectedShockPercent] =
    React.useState<number>(2);
  const [customShockInput, setCustomShockInput] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.customShockPercent) : ""
  );

  React.useEffect(() => {
    if (!activeDemoScenario) return;
    setContractCurrency(activeDemoScenario.currency);
    setForeignAmount(String(activeDemoScenario.contractValue));
    setBaselineRate(String(activeDemoScenario.referenceRateFallback));
    setCustomShockInput(String(activeDemoScenario.customShockPercent));
  }, [activeDemoScenario]);

  const activeLiveQuote = React.useMemo(() => {
    const pair = `${contractCurrency}/VND`;
    return (
      liveRatesHook.data?.quotes.find(
        (q) => q.pair === pair && q.status === "available" && q.rate !== null
      ) ?? null
    );
  }, [liveRatesHook.data, contractCurrency]);

  const handleCurrencyChange = (nextCurrency: string) => {
    setContractCurrency(nextCurrency);
    const matched = liveRatesHook.data?.quotes.find(
      (q) =>
        q.pair === `${nextCurrency}/VND` &&
        q.status === "available" &&
        q.rate !== null
    );
    if (matched && matched.rate !== null) {
      setBaselineRate(String(matched.rate));
    }
  };

  const handleUseLiveRate = () => {
    if (activeLiveQuote && activeLiveQuote.rate !== null) {
      setBaselineRate(String(activeLiveQuote.rate));
    }
  };

  const handleReset = () => {
    setContractCurrency("USD");
    setForeignAmount("100000");
    const usdLive = liveRatesHook.data?.quotes.find(
      (q) => q.pair === "USD/VND" && q.status === "available" && q.rate !== null
    );
    setBaselineRate(usdLive?.rate ? String(usdLive.rate) : "26016");
    setSelectedShockPercent(2);
    setCustomShockInput("");
  };

  const parsedCustomShock = React.useMemo(() => {
    if (customShockInput.trim() === "") return null;
    return parseNumber(customShockInput);
  }, [customShockInput]);

  const simResult = React.useMemo(() => {
    return simulateFxRisk({
      contractCurrency,
      foreignAmount: parseNumber(foreignAmount),
      baselineRate: parseNumber(baselineRate),
      presetShocks: DEFAULT_PRESET_SHOCKS,
      customShockPercent: parsedCustomShock,
    });
  }, [contractCurrency, foreignAmount, baselineRate, parsedCustomShock]);

  const fieldError = (field: string): string | undefined => {
    if (simResult.ok) return undefined;
    return simResult.errors.find((e) => e.field === field)?.message;
  };

  // Kịch bản nổi bật đang chọn: ưu tiên kịch bản tùy chỉnh nếu người dùng nhập hợp lệ, nếu không theo nút preset đang chọn
  const focusedScenario = React.useMemo(() => {
    if (!simResult.ok) return null;
    if (parsedCustomShock !== null && Number.isFinite(parsedCustomShock)) {
      const customMatch = simResult.scenarios.find(
        (s) => s.shockPercent === Number(parsedCustomShock.toFixed(2))
      );
      if (customMatch) return customMatch;
    }
    return (
      simResult.scenarios.find((s) => s.shockPercent === selectedShockPercent) ??
      simResult.scenarios.find((s) => s.isBaseline) ??
      simResult.scenarios[0]
    );
  }, [simResult, parsedCustomShock, selectedShockPercent]);

  const chartData: ScenarioChartPoint[] = React.useMemo(() => {
    if (!simResult.ok) return [];
    return simResult.scenarios.map((s) => ({
      scenario: s.isBaseline
        ? "0%"
        : s.isCustom
          ? `${formatPercentVi(s.shockPercent, { decimals: s.shockPercent % 1 === 0 ? 0 : 1 })}*`
          : formatPercentVi(s.shockPercent, {
              decimals: s.shockPercent % 1 === 0 ? 0 : 1,
            }),
      costBillionVnd: Number((s.revisedVnd / 1_000_000_000).toFixed(4)),
      revisedVnd: s.revisedVnd,
      differenceVnd: s.differenceVnd,
      highlight: s.isBaseline,
      impact: s.impact,
      isCustom: s.isCustom,
    }));
  }, [simResult]);

  const tableColumns: DataTableColumn<RiskScenarioOutcome>[] = [
    {
      key: "label",
      header: "Kịch bản biến động",
      render: (row) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="font-mono text-xs font-semibold text-navy-900">
            {row.label}
          </span>
          {row.isBaseline && <Badge variant="navy">Cơ sở</Badge>}
          {row.isCustom && <Badge variant="teal">Tùy chỉnh</Badge>}
        </div>
      ),
    },
    {
      key: "revisedRate",
      header: `Tỷ giá mới (VND/${contractCurrency})`,
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
          {formatExchangeRate(row.revisedRate, "VND")} ₫
        </span>
      ),
    },
    {
      key: "revisedVnd",
      header: "Số tiền thanh toán VND",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-navy-900 tabular-nums">
          {formatVnd(row.revisedVnd)}
        </span>
      ),
    },
    {
      key: "differenceVnd",
      header: "Chênh lệch so với cơ sở",
      align: "right",
      render: (row) => (
        <span
          className={cn(
            "font-mono text-xs font-semibold tabular-nums whitespace-nowrap",
            row.differenceVnd > 0
              ? "text-rose-700"
              : row.differenceVnd < 0
                ? "text-teal-700"
                : "text-slate-500"
          )}
        >
          {row.differenceVnd > 0 ? "+" : ""}
          {formatVnd(row.differenceVnd)}
        </span>
      ),
    },
    {
      key: "impact",
      header: "Tác động nhập khẩu",
      render: (row) => {
        if (row.impact === "unfavorable") {
          return (
            <Badge variant="danger" className="gap-1">
              <ArrowUpRight className="h-3 w-3" />
              Tăng chi phí
            </Badge>
          );
        }
        if (row.impact === "favorable") {
          return (
            <Badge variant="success" className="gap-1">
              <ArrowDownRight className="h-3 w-3" />
              Giảm chi phí
            </Badge>
          );
        }
        return <Badge variant="neutral">Mức cơ sở</Badge>;
      },
    },
    {
      key: "formula",
      header: "Diễn giải phép tính",
      render: (row) => (
        <span className="font-mono text-[11px] text-slate-500">
          {row.formula}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mô phỏng rủi ro tỷ giá (FX Risk Simulator)"
        description="Phân tích độ nhạy dòng tiền thanh toán nhập khẩu theo các kịch bản tăng/giảm tỷ giá (±1%, ±2%, ±3%, ±5% và kịch bản tùy chỉnh)."
        breadcrumbs={[{ label: "Mô phỏng rủi ro FX" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Bộ mô phỏng hoạt động
            </Badge>
            {activeDemoScenario && (
              <DemoBadge
                label={`Kịch bản DEMO: ${activeDemoScenario.title}`}
              />
            )}
          </div>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={handleReset}
          >
            Đặt lại thông số
          </Button>
        }
      />

      {/* Hàng 1: Khung tham số mô phỏng + Thẻ tóm tắt kịch bản đang chọn */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Tham số khoản thanh toán ngoại tệ</CardTitle>
              <CardDescription className="mt-1">
                Nhập giá trị hợp đồng, tỷ giá cơ sở và chọn mức biến động dương hoặc âm.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Đồng tiền thanh toán" htmlFor="sim-currency">
                <Select
                  id="sim-currency"
                  value={contractCurrency}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                >
                  <option value="USD">USD — Đô la Mỹ</option>
                  <option value="EUR">EUR — Đồng Euro</option>
                  <option value="CNY">CNY — Nhân dân tệ</option>
                  <option value="JPY">JPY — Yên Nhật</option>
                  <option value="KRW">KRW — Won Hàn Quốc</option>
                </Select>
              </FormField>

              <FormField
                label={`Giá trị thanh toán (${contractCurrency})`}
                htmlFor="sim-amount"
                required
                error={fieldError("foreignAmount")}
              >
                <Input
                  id="sim-amount"
                  type="text"
                  inputMode="decimal"
                  value={foreignAmount}
                  onChange={(e) => setForeignAmount(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FormField>
            </div>

            <FormField
              label={`Tỷ giá cơ sở (VND / 1 ${contractCurrency})`}
              htmlFor="sim-base-rate"
              required
              error={fieldError("baselineRate")}
              helperText={
                activeLiveQuote
                  ? `Tỷ giá tham chiếu Frankfurter v2 (${formatObservationDateVi(activeLiveQuote.observationDate)}): ${formatExchangeRate(activeLiveQuote.rate ?? 0, "VND")} ₫`
                  : "Nhập tỷ giá cơ sở hợp đồng hoặc ngân sách nội bộ."
              }
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="sim-base-rate"
                  type="text"
                  inputMode="decimal"
                  value={baselineRate}
                  onChange={(e) => setBaselineRate(e.target.value)}
                  className="font-mono tabular-nums flex-1"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-10 shrink-0 whitespace-nowrap"
                  disabled={!activeLiveQuote}
                  onClick={handleUseLiveRate}
                  leftIcon={
                    liveRatesHook.loading ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )
                  }
                >
                  Dùng tỷ giá API v2
                </Button>
              </div>
            </FormField>

            {/* Nút chọn nhanh các mức biến động chuẩn ±1%, ±2%, ±3%, ±5% */}
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Chọn nhanh kịch bản nổi bật (tăng / giảm %)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SHOCK_BUTTONS.map((pct) => {
                  const isActive =
                    customShockInput.trim() === "" &&
                    selectedShockPercent === pct;
                  return (
                    <Button
                      key={pct}
                      size="sm"
                      variant={isActive ? "primary" : "secondary"}
                      onClick={() => {
                        setCustomShockInput("");
                        setSelectedShockPercent(pct);
                      }}
                      className="font-mono tabular-nums"
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Ô nhập kịch bản biến động tùy chỉnh */}
            <FormField
              label="Kịch bản tùy chỉnh (% tăng hoặc giảm, VD: 4.5 hoặc -2.5)"
              htmlFor="sim-custom-shock"
              error={fieldError("customShockPercent")}
              helperText="Chấp nhận từ -50% đến +100%. Khi nhập, kịch bản tùy chỉnh sẽ được thêm vào biểu đồ và bảng."
            >
              <Input
                id="sim-custom-shock"
                type="text"
                inputMode="decimal"
                value={customShockInput}
                onChange={(e) => setCustomShockInput(e.target.value)}
                placeholder="VD: +4.5 hoặc -2.5"
                className="font-mono tabular-nums"
              />
            </FormField>
          </CardContent>
        </Card>

        {/* Cột phải: Kết quả kịch bản nổi bật + Biểu đồ so sánh tất cả kịch bản */}
        <div className="xl:col-span-7 space-y-6">
          {!simResult.ok ? (
            <Card className="p-6">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                <div className="space-y-1 text-xs text-rose-900">
                  <div className="font-semibold">
                    Tham số mô phỏng chưa hợp lệ
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {simResult.errors.map((err, idx) => (
                      <li key={`${err.field}-${idx}`}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          ) : (
            <>
              {/* 3 Thẻ kết quả tóm tắt kịch bản đang chọn */}
              {focusedScenario && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Card className="p-4">
                    <div className="text-xs text-slate-500">
                      Thanh toán cơ sở (0%)
                    </div>
                    <div className="mt-1.5 font-mono text-base font-bold text-navy-900 tabular-nums whitespace-nowrap">
                      {formatVnd(simResult.baselineVnd)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 font-mono">
                      {formatCurrencyAmount(
                        simResult.foreignAmount,
                        simResult.contractCurrency
                      )}{" "}
                      × {formatExchangeRate(simResult.baselineRate, "VND")}
                    </div>
                  </Card>

                  <Card className="p-4 border-navy-200 bg-navy-50/40">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs text-slate-600">
                        Kịch bản {focusedScenario.label}
                      </span>
                      <Activity className="h-3.5 w-3.5 text-navy-900" />
                    </div>
                    <div className="mt-1.5 font-mono text-base font-bold text-navy-900 tabular-nums whitespace-nowrap">
                      {formatVnd(focusedScenario.revisedVnd)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600 font-mono">
                      Tỷ giá mới:{" "}
                      {formatExchangeRate(focusedScenario.revisedRate, "VND")} ₫
                    </div>
                  </Card>

                  <Card
                    className={cn(
                      "p-4",
                      focusedScenario.differenceVnd > 0
                        ? "border-rose-200 bg-rose-50/50"
                        : focusedScenario.differenceVnd < 0
                          ? "border-emerald-200 bg-emerald-50/50"
                          : ""
                    )}
                  >
                    <div className="text-xs text-slate-600">
                      Chênh lệch so với cơ sở
                    </div>
                    <div
                      className={cn(
                        "mt-1.5 font-mono text-base font-bold tabular-nums whitespace-nowrap",
                        focusedScenario.differenceVnd > 0
                          ? "text-rose-700"
                          : focusedScenario.differenceVnd < 0
                            ? "text-emerald-700"
                            : "text-navy-900"
                      )}
                    >
                      {focusedScenario.differenceVnd > 0 ? "+" : ""}
                      {formatVnd(focusedScenario.differenceVnd)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {focusedScenario.differenceVnd > 0
                        ? "Chi phí VND tăng thêm (bất lợi cho nhà nhập khẩu)"
                        : focusedScenario.differenceVnd < 0
                          ? "Chi phí VND tiết kiệm được (thuận lợi)"
                          : "Bằng mức cơ sở"}
                    </div>
                  </Card>
                </div>
              )}

              {/* Biểu đồ cột so sánh tất cả kịch bản */}
              <ChartCard
                title="Biểu đồ so sánh thanh toán VND theo tất cả kịch bản"
                description="Màu xanh ngọc: tỷ giá giảm (giảm chi phí) · Xanh navy đậm: mức cơ sở 0% · Vàng cam: tỷ giá tăng (tăng chi phí)."
                badge={
                  <Badge variant="teal" dot>
                    {simResult.scenarios.length} kịch bản tính trực tiếp
                  </Badge>
                }
                footerNote={
                  focusedScenario
                    ? `Công thức kịch bản đang chọn: ${focusedScenario.formula}`
                    : undefined
                }
              >
                <ScenarioBarChart
                  data={chartData}
                  height={280}
                  baselineBillionVnd={simResult.baselineVnd / 1_000_000_000}
                />
              </ChartCard>
            </>
          )}
        </div>
      </div>

      {/* Bảng chi tiết toàn bộ các kịch bản + Công thức minh bạch */}
      {simResult.ok && (
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Bảng chi tiết các kịch bản biến động tỷ giá</CardTitle>
                <Badge variant="navy">
                  Biên độ: {formatVnd(simResult.bestCase.revisedVnd)} →{" "}
                  {formatVnd(simResult.worstCase.revisedVnd)}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Minh bạch tỷ giá sau biến động, tổng thanh toán VND, chênh lệch cơ sở và công thức tính của từng kịch bản.
              </CardDescription>
            </div>
          </CardHeader>

          <DataTable
            columns={tableColumns}
            data={simResult.scenarios}
            rowKey={(row) => row.id}
            onRowClick={(row) => {
              if (!row.isCustom) {
                setCustomShockInput("");
                setSelectedShockPercent(row.shockPercent);
              }
            }}
          />
        </Card>
      )}

      {/* Lịch sử mô phỏng tỷ giá (Supabase / Chế độ DEMO) */}
      <SimulationHistoryCard
        currentSimulation={simResult.ok ? simResult : null}
        customShockPercent={
          parsedCustomShock !== null && Number.isFinite(parsedCustomShock)
            ? parsedCustomShock
            : null
        }
        onApplyRecord={(record: SimulationHistoryRecord) => {
          setContractCurrency(record.contractCurrency);
          setForeignAmount(String(record.foreignAmount));
          setBaselineRate(String(record.baselineRate));
          setCustomShockInput(
            record.customShockPercent !== null
              ? String(record.customShockPercent)
              : ""
          );
        }}
      />
    </div>
  );
}

export default function RiskSimulatorPage() {
  return (
    <React.Suspense fallback={<LoadingState variant="page" />}>
      <RiskSimulatorContent />
    </React.Suspense>
  );
}
