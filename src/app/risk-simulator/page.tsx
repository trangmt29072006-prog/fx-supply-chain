"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import { DataTable, type DataTableColumn } from "@/components/ui/Table";
import { LoadingState } from "@/components/ui/States";
import { ChartCard } from "@/components/charts/ChartCard";
import {
  ScenarioBarChart,
  type ScenarioChartPoint,
} from "@/components/charts/ScenarioBarChart";
import { ActionSplitProposalCard } from "@/components/advisor/ActionSplitProposalCard";
import { SimulationHistoryCard } from "@/components/simulations/SimulationHistoryCard";
import {
  DEFAULT_PRESET_SHOCKS,
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
  roundVnd,
  simulateFxRisk,
  type RiskScenarioOutcome,
} from "@/lib/calculations";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { useContracts } from "@/hooks/useContracts";
import { formatObservationDateVi } from "@/lib/fx/client";
import type { SimulationHistoryRecord } from "@/lib/simulations";
import { cn } from "@/lib/utils";

const SIMULATOR_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
];

const SLIDER_TICKS = [-5, -2, 0, 1, 2, 3, 4, 5] as const;

function parseNumber(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function formatCompactBillions(vnd: number): string {
  if (Math.abs(vnd) >= 1_000_000_000) {
    return `${(vnd / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (Math.abs(vnd) >= 1_000_000) {
    return `${(vnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} tr ₫`;
  }
  return formatVnd(vnd);
}

/**
 * Biểu đồ cột mini 3 kịch bản (Tốt -2% / Hiện tại 0% / Xấu +5%) hiển thị bên trong mỗi thẻ so sánh giống Ảnh 3.
 */
function MiniScenarioBars({
  activeIndex,
  activeColorClass,
  valueLabel,
}: {
  activeIndex: 0 | 1 | 2;
  activeColorClass: string;
  valueLabel: string;
}) {
  const heights = ["h-10", "h-12", "h-15"];
  const labels = ["-2%", "0%", "+5%"];

  return (
    <div className="rounded-xl border border-[#E2E8F0]/80 bg-white/80 p-2.5 dark:border-slate-700/80 dark:bg-slate-950/60 w-28 shrink-0">
      <div className="text-center font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 mb-1.5 whitespace-nowrap">
        {valueLabel}
      </div>
      <div className="flex items-end justify-center gap-1.5 h-16 px-1">
        {heights.map((h, idx) => (
          <div
            key={labels[idx]}
            className="flex-1 flex flex-col items-center justify-end h-full"
          >
            <div
              className={cn(
                "w-full rounded-t-md transition-all",
                h,
                idx === activeIndex
                  ? activeColorClass
                  : "bg-slate-200 dark:bg-slate-700"
              )}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-0.5 text-center font-mono text-[9.5px] text-slate-400">
        {labels.map((lbl, idx) => (
          <span
            key={lbl}
            className={cn(
              "whitespace-nowrap",
              idx === activeIndex &&
                "font-semibold text-slate-700 dark:text-slate-200"
            )}
          >
            {lbl}
          </span>
        ))}
      </div>
    </div>
  );
}

function RiskSimulatorContent() {
  const searchParams = useSearchParams();
  const contractIdParam = searchParams.get("contractId") ?? "";
  const queryCurrency = searchParams.get("currency");
  const queryAmount = searchParams.get("amount");
  const queryRate = searchParams.get("rate");
  const querySource = searchParams.get("source");
  const queryProduct = searchParams.get("product");

  const activeDemoScenario = React.useMemo(
    () => getDemoScenarioById(searchParams.get("demo")),
    [searchParams]
  );

  const liveRatesHook = useFxLatestRates(SIMULATOR_PAIRS);
  const { contracts } = useContracts();
  const linkedContract = React.useMemo(
    () =>
      contractIdParam
        ? contracts.find((c) => c.id === contractIdParam) ?? null
        : null,
    [contracts, contractIdParam]
  );

  const [contractCurrency, setContractCurrency] = React.useState<string>(
    queryCurrency?.toUpperCase() || activeDemoScenario?.currency || "USD"
  );
  const [foreignAmount, setForeignAmount] = React.useState<string>(
    queryAmount ||
      (activeDemoScenario ? String(activeDemoScenario.contractValue) : "100000")
  );
  const [baselineRate, setBaselineRate] = React.useState<string>(
    queryRate ||
      (activeDemoScenario
        ? String(activeDemoScenario.referenceRateFallback)
        : "26016")
  );
  // Thanh trượt tương tác từ -5% đến +5% (bước 0.5%)
  const [sliderShock, setSliderShock] = React.useState<number>(
    activeDemoScenario
      ? Math.max(-5, Math.min(5, activeDemoScenario.customShockPercent))
      : 3
  );
  // Ô tùy chỉnh mở rộng nếu muốn nhập vượt ngoài -5%..+5%
  const [customShockInput, setCustomShockInput] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.customShockPercent) : ""
  );

  React.useEffect(() => {
    if (!activeDemoScenario) return;
    setContractCurrency(activeDemoScenario.currency);
    setForeignAmount(String(activeDemoScenario.contractValue));
    setBaselineRate(String(activeDemoScenario.referenceRateFallback));
    setSliderShock(
      Math.max(-5, Math.min(5, activeDemoScenario.customShockPercent))
    );
    setCustomShockInput(String(activeDemoScenario.customShockPercent));
  }, [activeDemoScenario]);

  const appliedContractRef = React.useRef<string>("");
  React.useEffect(() => {
    if (!linkedContract || appliedContractRef.current === linkedContract.id) {
      return;
    }
    appliedContractRef.current = linkedContract.id;
    setContractCurrency(linkedContract.currency);
    setForeignAmount(String(linkedContract.contractAmount));
    const liveMatch = liveRatesHook.data?.quotes.find(
      (q) =>
        q.pair === `${linkedContract.currency}/VND` &&
        q.status === "available" &&
        q.rate !== null
    );
    setBaselineRate(
      String(liveMatch?.rate ?? linkedContract.budgetExchangeRate)
    );
  }, [linkedContract, liveRatesHook.data]);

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
    setSliderShock(3);
    setCustomShockInput("");
  };

  const parsedCustomShock = React.useMemo(() => {
    if (customShockInput.trim() === "") return null;
    return parseNumber(customShockInput);
  }, [customShockInput]);

  // Nếu người dùng nhập tay % tùy chỉnh, ưu tiên số đó; nếu không, dùng thanh trượt (-5%..+5%)
  const activeShockPercent =
    parsedCustomShock !== null && Number.isFinite(parsedCustomShock)
      ? parsedCustomShock
      : sliderShock;

  const simResult = React.useMemo(() => {
    const extraShock =
      parsedCustomShock !== null
        ? parsedCustomShock
        : DEFAULT_PRESET_SHOCKS.includes(
              sliderShock as (typeof DEFAULT_PRESET_SHOCKS)[number]
            )
          ? null
          : sliderShock;

    return simulateFxRisk({
      contractCurrency,
      foreignAmount: parseNumber(foreignAmount),
      baselineRate: parseNumber(baselineRate),
      presetShocks: DEFAULT_PRESET_SHOCKS,
      customShockPercent: extraShock,
    });
  }, [
    contractCurrency,
    foreignAmount,
    baselineRate,
    sliderShock,
    parsedCustomShock,
  ]);

  const fieldError = (field: string): string | undefined => {
    if (simResult.ok) return undefined;
    return simResult.errors.find((e) => e.field === field)?.message;
  };

  // Kịch bản đang điều chỉnh trên thanh trượt
  const activeSliderOutcome = React.useMemo(() => {
    if (!simResult.ok) return null;
    const match = simResult.scenarios.find(
      (s) => roundTo(s.shockPercent, 2) === roundTo(activeShockPercent, 2)
    );
    if (match) return match;

    const revisedRate = roundTo(
      simResult.baselineRate * (1 + activeShockPercent / 100),
      4
    );
    const revisedVnd = roundVnd(simResult.foreignAmount * revisedRate);
    return {
      shockPercent: activeShockPercent,
      revisedRate,
      revisedVnd,
      differenceVnd: revisedVnd - simResult.baselineVnd,
    };
  }, [simResult, activeShockPercent]);

  // 3 thẻ cố định giữa màn hình theo Ảnh 3: Tốt (-2%), Hiện tại (0%), Xấu (+5%)
  const goodScenario = simResult.ok
    ? simResult.scenarios.find((s) => s.shockPercent === -2) ?? null
    : null;
  const baseScenario = simResult.ok
    ? simResult.scenarios.find((s) => s.isBaseline) ?? null
    : null;
  const badScenario = simResult.ok
    ? simResult.scenarios.find((s) => s.shockPercent === 5) ?? null
    : null;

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

  const sliderProgressPercent = ((Math.max(-5, Math.min(5, sliderShock)) + 5) / 10) * 100;

  const advisorHandoffHref = React.useMemo(() => {
    const params = new URLSearchParams({
      currency: contractCurrency,
      amount: foreignAmount.trim() || "0",
      rate: baselineRate.trim() || "0",
    });
    if (linkedContract) {
      params.set("contractId", linkedContract.id);
    }
    return `/advisor?${params.toString()}`;
  }, [contractCurrency, foreignAmount, baselineRate, linkedContract]);

  const tableColumns: DataTableColumn<RiskScenarioOutcome>[] = [
    {
      key: "label",
      header: "Kịch bản biến động",
      render: (row) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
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
        <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums">
          {formatExchangeRate(row.revisedRate, "VND")} ₫
        </span>
      ),
    },
    {
      key: "revisedVnd",
      header: "Số tiền thanh toán VND",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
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
              ? "text-[#EF4444] dark:text-red-400"
              : row.differenceVnd < 0
                ? "text-[#0D9488] dark:text-teal-400"
                : "text-slate-500 dark:text-slate-400"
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
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {row.formula}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mô phỏng rủi ro tỷ giá"
        description="Kiểm tra tác động biến động tỷ giá lên chi phí."
        breadcrumbs={[{ label: "Mô phỏng rủi ro FX" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Bộ mô phỏng trực tiếp
            </Badge>
            {linkedContract && (
              <Badge variant="navy">
                Hợp đồng: {linkedContract.contractReference}
              </Badge>
            )}
            {querySource === "import-cost" && (
              <Badge variant="navy">
                Từ Tính giá nhập{queryProduct ? ` · ${queryProduct}` : ""}
              </Badge>
            )}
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
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={handleReset}
          >
            Đặt lại thông số
          </Button>
        }
      />

      {/* Thanh nhập thông số gọn gàng (Đồng tiền, Giá trị, Tỷ giá cơ sở, % tùy chỉnh ngoài biên độ) */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <FormField
            label="Đồng tiền thanh toán"
            htmlFor="sim-currency"
            className="lg:col-span-2"
          >
            <Select
              id="sim-currency"
              value={contractCurrency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="CNY">CNY</option>
              <option value="JPY">JPY</option>
              <option value="KRW">KRW</option>
            </Select>
          </FormField>

          <FormField
            label={`Dòng tiền dự kiến (${contractCurrency})`}
            htmlFor="sim-amount"
            required
            error={fieldError("foreignAmount")}
            className="lg:col-span-3"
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

          <FormField
            label={`Tỷ giá cơ sở (VND / 1 ${contractCurrency})`}
            htmlFor="sim-base-rate"
            required
            error={fieldError("baselineRate")}
            className="lg:col-span-4"
          >
            <div className="flex gap-2">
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
                title={
                  activeLiveQuote
                    ? `Lấy tỷ giá tham chiếu Frankfurter v2 (${formatObservationDateVi(activeLiveQuote.observationDate)})`
                    : "Đang tải tỷ giá tham chiếu"
                }
                leftIcon={
                  liveRatesHook.loading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )
                }
              >
                Live API v2
              </Button>
            </div>
          </FormField>

          <FormField
            label="% Tùy chỉnh (VD: 4.5 hoặc -8)"
            htmlFor="sim-custom-shock"
            error={fieldError("customShockPercent")}
            className="lg:col-span-3"
          >
            <Input
              id="sim-custom-shock"
              type="text"
              inputMode="decimal"
              value={customShockInput}
              onChange={(e) => {
                setCustomShockInput(e.target.value);
                const parsed = parseNumber(e.target.value);
                if (Number.isFinite(parsed) && parsed >= -5 && parsed <= 5) {
                  setSliderShock(parsed);
                }
              }}
              placeholder="Hoặc kéo thanh trượt bên dưới"
              className="font-mono tabular-nums"
            />
          </FormField>
        </div>
      </Card>

      {!simResult.ok ? (
        <Card className="p-6">
          <div className="rounded-xl border border-red-200 bg-[#FEF2F2] p-4 flex items-start gap-3 dark:border-red-900/70 dark:bg-red-950/35">
            <AlertCircle className="h-5 w-5 shrink-0 text-[#EF4444] mt-0.5" />
            <div className="space-y-1 text-xs text-red-900 dark:text-red-200">
              <div className="font-semibold">Tham số mô phỏng chưa hợp lệ</div>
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
          {/* KHỐI 1 (TRÊN CÙNG): THANH TRƯỢT ĐIỀU CHỈNH KỊCH BẢN TỶ GIÁ (-5% ĐẾN +5%) */}
          <Card className="p-5 sm:p-6 space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  Điều chỉnh kịch bản tỷ giá
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Kéo thanh trượt để thử nghiệm mức độ biến động{" "}
                  {contractCurrency}/VND từ -5% đến +5%
                </p>
              </div>

              {activeSliderOutcome && (
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tỷ giá mô phỏng
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono">
                      <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatExchangeRate(
                          activeSliderOutcome.revisedRate,
                          "VND"
                        )}{" "}
                        ₫
                      </span>
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums",
                          activeSliderOutcome.shockPercent > 0
                            ? "text-[#EF4444]"
                            : activeSliderOutcome.shockPercent < 0
                              ? "text-[#0D9488]"
                              : "text-slate-500"
                        )}
                      >
                        ({formatPercentVi(activeSliderOutcome.shockPercent)})
                      </span>
                    </div>
                  </div>

                  <div className="border-l border-[#E2E8F0] dark:border-slate-700 pl-5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tỷ giá cơ sở
                    </div>
                    <div className="mt-0.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatExchangeRate(simResult.baselineRate, "VND")} ₫
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Thanh trượt + Badge chi phí tăng/giảm trực quan */}
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
              <div className="flex-1 pt-8 pb-1">
                <div className="relative">
                  {/* Nhãn xanh Cobalt nổi phía trên nút kéo */}
                  {activeSliderOutcome && (
                    <div
                      className="pointer-events-none absolute -top-9 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#2563EB] px-2.5 py-1 font-mono text-[11px] font-semibold text-white shadow-sm transition-all duration-75"
                      style={{
                        left: `${Math.min(90, Math.max(10, sliderProgressPercent))}%`,
                      }}
                    >
                      {formatPercentVi(activeSliderOutcome.shockPercent, {
                        decimals:
                          activeSliderOutcome.shockPercent % 1 === 0 ? 0 : 1,
                      })}{" "}
                      {contractCurrency}/VND (
                      {formatExchangeRate(
                        activeSliderOutcome.revisedRate,
                        "VND"
                      )}{" "}
                      ₫)
                    </div>
                  )}

                  <input
                    id="sim-shock-slider"
                    type="range"
                    min={-5}
                    max={5}
                    step={0.5}
                    value={Math.max(-5, Math.min(5, sliderShock))}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setCustomShockInput("");
                      setSliderShock(next);
                    }}
                    aria-label="Thanh trượt phần trăm biến động tỷ giá từ -5% đến +5%"
                    className="w-full h-2 rounded-full appearance-none cursor-pointer bg-slate-200 dark:bg-slate-700 accent-[#2563EB]"
                  />

                  {/* Mốc nhanh phía dưới thanh trượt */}
                  <div className="mt-2.5 flex items-center justify-between gap-1 text-[11px]">
                    {SLIDER_TICKS.map((tick) => {
                      const isCurrent =
                        customShockInput.trim() === "" && sliderShock === tick;
                      return (
                        <button
                          key={tick}
                          type="button"
                          onClick={() => {
                            setCustomShockInput("");
                            setSliderShock(tick);
                          }}
                          className={cn(
                            "rounded-md px-1.5 py-0.5 font-mono transition-colors cursor-pointer",
                            isCurrent
                              ? "font-bold text-[#2563EB] dark:text-blue-400"
                              : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                          )}
                        >
                          {tick === 0
                            ? "0% (Hiện tại)"
                            : tick > 0
                              ? `+${tick}%`
                              : `${tick}%`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Badge chi phí tăng / giảm cập nhật ngay lập tức */}
              {activeSliderOutcome && (
                <div className="shrink-0">
                  <div
                    className={cn(
                      "inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 font-mono text-xs sm:text-sm font-bold tabular-nums",
                      activeSliderOutcome.differenceVnd > 0
                        ? "border-red-200 bg-[#FEF2F2] text-[#DC2626] dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
                        : activeSliderOutcome.differenceVnd < 0
                          ? "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-300"
                          : "border-[#E2E8F0] bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    )}
                  >
                    {activeSliderOutcome.differenceVnd > 0 && (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                    )}
                    {activeSliderOutcome.differenceVnd < 0 && (
                      <ArrowDownRight className="h-4 w-4 shrink-0 text-[#0D9488]" />
                    )}
                    <span>
                      {activeSliderOutcome.differenceVnd > 0
                        ? `+${formatVnd(activeSliderOutcome.differenceVnd)} chi phí tăng thêm`
                        : activeSliderOutcome.differenceVnd < 0
                          ? `${formatVnd(activeSliderOutcome.differenceVnd)} chi phí tiết kiệm`
                          : "0 ₫ (Theo kế hoạch)"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* KHỐI 2 (GIỮA): 3 THẺ SO SÁNH KỊCH BẢN NGANG NHAU THEO ẢNH 3 */}
          {goodScenario && baseScenario && badScenario && (
            <section
              aria-label="So sánh 3 kịch bản tỷ giá chính"
              className="grid grid-cols-1 gap-5 lg:grid-cols-3"
            >
              {/* Kịch bản Tốt (-2%) — Tông xanh lá / teal nhạt */}
              <Card className="border-[#99F6E4] bg-[#F0FDFA]/70 p-5 dark:border-teal-900/80 dark:bg-teal-950/30">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Kịch bản Tốt (-2%)
                  </h3>
                  <Badge variant="teal">Kịch bản Thuận lợi</Badge>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-1.5 font-mono">
                      <span className="text-xl xl:text-[22px] font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatExchangeRate(goodScenario.revisedRate, "VND")} ₫
                      </span>
                      <span className="text-xs font-semibold text-[#0D9488] dark:text-teal-400 whitespace-nowrap">
                        (-2,0%)
                      </span>
                    </div>

                    <div className="inline-block rounded-lg bg-[#CCFBF1]/80 px-2.5 py-1 font-mono text-xs font-semibold text-[#0F766E] dark:bg-teal-900/60 dark:text-teal-200 tabular-nums whitespace-nowrap">
                      {formatVnd(goodScenario.differenceVnd)} chi phí
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      Tổng chi phí: {formatCompactBillions(goodScenario.revisedVnd)}
                    </div>
                  </div>

                  <MiniScenarioBars
                    activeIndex={0}
                    activeColorClass="bg-[#0D9488]"
                    valueLabel={formatCompactBillions(goodScenario.revisedVnd)}
                  />
                </div>
              </Card>

              {/* Hiện tại (0%) — Nền trắng */}
              <Card className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Hiện tại (0%)
                  </h3>
                  <Badge variant="neutral">Mức cơ sở (Baseline)</Badge>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-1.5 font-mono">
                      <span className="text-xl xl:text-[22px] font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatExchangeRate(baseScenario.revisedRate, "VND")} ₫
                      </span>
                      <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                        (0,0%)
                      </span>
                    </div>

                    <div className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap">
                      0 ₫ (Theo kế hoạch)
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      Tổng chi phí: {formatCompactBillions(baseScenario.revisedVnd)}
                    </div>
                  </div>

                  <MiniScenarioBars
                    activeIndex={1}
                    activeColorClass="bg-[#2563EB]"
                    valueLabel={formatCompactBillions(baseScenario.revisedVnd)}
                  />
                </div>
              </Card>

              {/* Kịch bản Xấu (+5%) — Viền đỏ nhạt */}
              <Card className="border-[#FECACA] bg-[#FEF2F2]/75 p-5 dark:border-red-900/80 dark:bg-red-950/30">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Kịch bản Xấu (+5%)
                  </h3>
                  <Badge variant="danger">Rủi ro Cao</Badge>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-1.5 font-mono">
                      <span className="text-xl xl:text-[22px] font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatExchangeRate(badScenario.revisedRate, "VND")} ₫
                      </span>
                      <span className="text-xs font-semibold text-[#EF4444] dark:text-red-400 whitespace-nowrap">
                        (+5,0%)
                      </span>
                    </div>

                    <div className="inline-block rounded-lg bg-[#FEE2E2] px-2.5 py-1 font-mono text-xs font-semibold text-[#DC2626] dark:bg-red-900/60 dark:text-red-200 tabular-nums whitespace-nowrap">
                      +{formatVnd(badScenario.differenceVnd)} chi phí
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                      Tổng chi phí: {formatCompactBillions(badScenario.revisedVnd)}
                    </div>
                  </div>

                  <MiniScenarioBars
                    activeIndex={2}
                    activeColorClass="bg-[#EF4444]"
                    valueLabel={formatCompactBillions(badScenario.revisedVnd)}
                  />
                </div>
              </Card>
            </section>
          )}

          {/* KHỐI 3: ĐỀ XUẤT HÀNH ĐỘNG DỄ HIỂU (THANH 2 MÀU FORWARD / SPOT) */}
          <ActionSplitProposalCard
            tradeType="import"
            currency={simResult.contractCurrency}
            foreignAmount={simResult.foreignAmount}
            baselineRate={simResult.baselineRate}
            shockPercent={activeShockPercent}
            primaryActionHref={advisorHandoffHref}
            primaryActionLabel="Xem tư vấn phòng vệ"
          />

          {/* BIỂU ĐỒ CỘT SO SÁNH TẤT CẢ CÁC KỊCH BẢN & BẢNG PHÉP TÍNH CHI TIẾT */}
          <ChartCard
            title="Biểu đồ cột so sánh tất cả kịch bản biến động tỷ giá"
            description="Xanh Teal: tỷ giá giảm (tiết kiệm chi phí) · Cobalt Blue: mức cơ sở 0% · Coral Red: tỷ giá tăng (tăng chi phí)."
            badge={
              <Badge variant="teal" dot>
                {simResult.scenarios.length} kịch bản tính trực tiếp
              </Badge>
            }
          >
            <ScenarioBarChart
              data={chartData}
              height={265}
              baselineBillionVnd={simResult.baselineVnd / 1_000_000_000}
            />
          </ChartCard>

          <Card className="overflow-hidden">
            <CardHeader>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>
                    Bảng chi tiết các kịch bản &amp; Công thức tính
                  </CardTitle>
                  <Badge variant="navy">
                    Biên độ: {formatVnd(simResult.bestCase.revisedVnd)} →{" "}
                    {formatVnd(simResult.worstCase.revisedVnd)}
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  Nhấn vào từng dòng để nhảy nhanh thanh trượt tới kịch bản tương ứng.
                </CardDescription>
              </div>
            </CardHeader>

            <DataTable
              columns={tableColumns}
              data={simResult.scenarios}
              rowKey={(row) => row.id}
              onRowClick={(row) => {
                if (row.shockPercent >= -5 && row.shockPercent <= 5) {
                  setCustomShockInput("");
                  setSliderShock(row.shockPercent);
                }
              }}
            />
          </Card>
        </>
      )}

      {/* Lịch sử mô phỏng tỷ giá (Supabase / Chế độ DEMO) */}
      <SimulationHistoryCard
        currentSimulation={simResult.ok ? simResult : null}
        customShockPercent={
          parsedCustomShock !== null && Number.isFinite(parsedCustomShock)
            ? parsedCustomShock
            : sliderShock
        }
        onApplyRecord={(record: SimulationHistoryRecord) => {
          setContractCurrency(record.contractCurrency);
          setForeignAmount(String(record.foreignAmount));
          setBaselineRate(String(record.baselineRate));
          if (record.customShockPercent !== null) {
            if (
              record.customShockPercent >= -5 &&
              record.customShockPercent <= 5
            ) {
              setSliderShock(record.customShockPercent);
              setCustomShockInput("");
            } else {
              setCustomShockInput(String(record.customShockPercent));
            }
          }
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
