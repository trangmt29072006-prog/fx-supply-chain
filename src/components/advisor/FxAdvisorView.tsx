"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Download,
  Flag,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import {
  evaluateFxAdvisor,
  FX_ADVISOR_COMPLIANCE_NOTICE,
  type TradeClassification,
} from "@/lib/advisor/fxAdvisorEngine";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
  roundVnd,
  simulateFxRisk,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import { cn } from "@/lib/utils";

const ADVISOR_PAIRS = ["USD/VND", "EUR/VND", "CNY/VND", "JPY/VND", "KRW/VND"];
const RATIO_PRESETS = [40, 50, 60, 70, 80] as const;

function parseNumeric(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function getTodayIsoUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const parsed = Date.parse(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(parsed)) return baseIso;
  const next = new Date(parsed + deltaDays * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatShortMoneyVi(vnd: number): string {
  const abs = Math.abs(vnd);
  if (abs >= 1_000_000_000) {
    return `${(abs / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}tr ₫`;
  }
  return formatVnd(abs);
}

function formatCompactMoneyVi(vnd: number): string {
  const abs = Math.abs(vnd);
  if (abs >= 1_000_000_000) {
    return `${(abs / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} triệu ₫`;
  }
  return formatVnd(abs);
}

function formatCompactRangeVi(minVnd: number, maxVnd: number): string {
  if (Math.abs(minVnd) >= 1_000_000 && Math.abs(maxVnd) < 1_000_000_000) {
    const a = (Math.abs(minVnd) / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const b = (Math.abs(maxVnd) / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `${a} – ${b} triệu ₫`;
  }
  return `${formatCompactMoneyVi(minVnd)} – ${formatCompactMoneyVi(maxVnd)}`;
}

export function FxAdvisorView() {
  const searchParams = useSearchParams();
  const initialContractId = searchParams.get("contractId") ?? "";
  const queryCurrency = searchParams.get("currency");
  const queryAmount = searchParams.get("amount");
  const queryRate = searchParams.get("rate");
  const demoScenarioId = searchParams.get("demo");
  const activeDemoScenario = React.useMemo(
    () => getDemoScenarioById(demoScenarioId),
    [demoScenarioId]
  );

  const liveRatesHook = useFxLatestRates(ADVISOR_PAIRS);
  const { contracts } = useContracts();

  const [todayIso] = React.useState<string>(() => getTodayIsoUtc());

  const [selectedContractId, setSelectedContractId] =
    React.useState(initialContractId);
  const [tradeType, setTradeType] = React.useState<TradeClassification>(
    activeDemoScenario?.tradeType ?? "import"
  );
  const [currency, setCurrency] = React.useState<string>(
    queryCurrency?.toUpperCase() || activeDemoScenario?.currency || "USD"
  );
  const [contractValue, setContractValue] = React.useState(
    queryAmount ||
      (activeDemoScenario ? String(activeDemoScenario.contractValue) : "85000")
  );
  const [paymentDate, setPaymentDate] = React.useState(
    activeDemoScenario?.paymentDate ?? "2027-01-26"
  );
  const [currentReferenceRate, setCurrentReferenceRate] = React.useState(
    queryRate ||
      (activeDemoScenario
        ? String(activeDemoScenario.referenceRateFallback)
        : "25972")
  );
  const userEditedRateRef = React.useRef<boolean>(
    Boolean(queryRate || activeDemoScenario || initialContractId)
  );

  const [paramsOpen, setParamsOpen] = React.useState<boolean>(false);
  const [customForwardPct, setCustomForwardPct] = React.useState<number | null>(
    null
  );
  const [ratioEditorOpen, setRatioEditorOpen] = React.useState<boolean>(false);
  const [step1CalcOpen, setStep1CalcOpen] = React.useState<boolean>(false);
  const [step2CalcOpen, setStep2CalcOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (!activeDemoScenario) return;
    setSelectedContractId("");
    setTradeType(activeDemoScenario.tradeType);
    setCurrency(activeDemoScenario.currency);
    setContractValue(String(activeDemoScenario.contractValue));
    setPaymentDate(activeDemoScenario.paymentDate);
    setCurrentReferenceRate(String(activeDemoScenario.referenceRateFallback));
  }, [activeDemoScenario]);

  const appliedUrlContractRef = React.useRef(false);
  React.useEffect(() => {
    if (
      !initialContractId ||
      appliedUrlContractRef.current ||
      contracts.length === 0
    ) {
      return;
    }
    const found = contracts.find((c) => c.id === initialContractId);
    if (found) {
      appliedUrlContractRef.current = true;
      setSelectedContractId(found.id);
      setTradeType(found.tradeType);
      setCurrency(found.currency);
      setContractValue(String(found.contractAmount));
      setPaymentDate(found.paymentDueDate);
      setCurrentReferenceRate(String(found.budgetExchangeRate));
    }
  }, [initialContractId, contracts]);

  const activeLiveQuote = React.useMemo(() => {
    const pair = `${currency}/VND`;
    const quote = liveRatesHook.data?.quotes.find((q) => q.pair === pair);
    return quote && quote.status === "available" && quote.rate !== null
      ? quote
      : null;
  }, [liveRatesHook.data, currency]);

  // Đồng bộ tự động tỷ giá mặc định với tỷ giá Live Frankfurter
  React.useEffect(() => {
    if (
      !userEditedRateRef.current &&
      activeLiveQuote &&
      activeLiveQuote.rate !== null
    ) {
      setCurrentReferenceRate(String(activeLiveQuote.rate));
    }
  }, [activeLiveQuote]);

  const handleLoadFromContract = (contractId: string) => {
    setSelectedContractId(contractId);
    if (!contractId) return;
    const found = contracts.find((c) => c.id === contractId);
    if (!found) return;
    userEditedRateRef.current = true;
    setTradeType(found.tradeType);
    setCurrency(found.currency);
    setContractValue(String(found.contractAmount));
    setPaymentDate(found.paymentDueDate);
    setCurrentReferenceRate(String(found.budgetExchangeRate));
  };

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrency(nextCurrency);
    const quote = liveRatesHook.data?.quotes.find(
      (q) => q.pair === `${nextCurrency}/VND`
    );
    if (quote && quote.status === "available" && quote.rate !== null) {
      setCurrentReferenceRate(String(quote.rate));
    }
  };

  const handleUseLiveRate = () => {
    if (activeLiveQuote && activeLiveQuote.rate !== null) {
      userEditedRateRef.current = false;
      setCurrentReferenceRate(String(activeLiveQuote.rate));
    }
  };

  const parsedValue = parseNumeric(contractValue);
  const parsedRate = parseNumeric(currentReferenceRate);

  const scenarioSimulation = React.useMemo(() => {
    return simulateFxRisk({
      contractCurrency: currency,
      foreignAmount: parsedValue,
      baselineRate: parsedRate,
    });
  }, [currency, parsedValue, parsedRate]);

  const advisorResult = React.useMemo(() => {
    return evaluateFxAdvisor({
      tradeType,
      currency,
      contractValue: parsedValue,
      paymentDate,
      currentReferenceRate: parsedRate,
      scenarioResults: scenarioSimulation.ok
        ? scenarioSimulation.scenarios
        : undefined,
      asOfDate: todayIso,
    });
  }, [
    tradeType,
    currency,
    parsedValue,
    paymentDate,
    parsedRate,
    scenarioSimulation,
    todayIso,
  ]);

  // Tỷ lệ đề xuất mặc định: 60% Forward / 40% Spot (khớp đồng bộ với đề xuất Cân bằng của hệ thống)
  const suggestedForwardPct = 60;
  const forwardPct = customForwardPct ?? suggestedForwardPct;
  const spotPct = 100 - forwardPct;

  const fieldError = (field: string): string | undefined => {
    if (advisorResult.ok) return undefined;
    return advisorResult.errors.find((e) => e.field === field)?.message;
  };

  const simulatorHref = React.useMemo(() => {
    const params = new URLSearchParams({
      currency,
      amount: contractValue.trim() || "0",
      rate: currentReferenceRate.trim() || "0",
    });
    if (selectedContractId) {
      params.set("contractId", selectedContractId);
    }
    return `/risk-simulator?${params.toString()}`;
  }, [currency, contractValue, currentReferenceRate, selectedContractId]);

  const isImport = tradeType === "import";

  // Tính toán động 100% các mốc thời gian và số liệu cho 4 bước lộ trình
  const timelineData = React.useMemo(() => {
    if (!advisorResult.ok) return null;

    const {
      contractValue: amount,
      currency: curr,
      currentReferenceRate: rate,
      baselineVnd,
      daysUntilPayment,
      adverseModerateScenario,
      adverseSevereScenario,
    } = advisorResult;

    const forwardForeign = roundTo((amount * forwardPct) / 100, 2);
    const spotForeign = roundTo(amount - forwardForeign, 2);
    const spotEstimatedVnd = roundVnd(spotForeign * rate);

    const moderateDeltaAbs = Math.abs(adverseModerateScenario.differenceVnd);
    const severeDeltaAbs = Math.abs(adverseSevereScenario.differenceVnd);
    const onePercentDelta = roundVnd(baselineVnd * 0.01);

    const watchLowerRate = roundTo(rate * 0.98, 2);
    const watchUpperRate = roundTo(rate * 1.02, 2);

    // Tự động tính mốc ngày theo ngày đáo hạn, luôn đảm bảo thứ tự thời gian tăng dần
    const step2IsStandard = daysUntilPayment >= 14;
    const step3IsStandard = daysUntilPayment >= 7;

    const step2Label =
      daysUntilPayment < 0
        ? "QUÁ HẠN · THEO DÕI NGAY"
        : step2IsStandard
          ? "CÒN 14 NGÀY · THEO DÕI"
          : "GIỮA KỲ · THEO DÕI";
    const step3Label =
      daysUntilPayment < 0
        ? "QUÁ HẠN · CHUẨN BỊ TIỀN"
        : step3IsStandard
          ? "CÒN 7 NGÀY · CHUẨN BỊ TIỀN"
          : "TRƯỚC HẠN · CHUẨN BỊ TIỀN";

    let step2DateIso = todayIso;
    let step3DateIso = todayIso;
    if (daysUntilPayment >= 14) {
      step2DateIso = addDaysIso(paymentDate, -14);
      step3DateIso = addDaysIso(paymentDate, -7);
    } else if (daysUntilPayment >= 7) {
      const daysUntilStep3 = daysUntilPayment - 7;
      step2DateIso = addDaysIso(todayIso, Math.floor(daysUntilStep3 / 2));
      step3DateIso = addDaysIso(paymentDate, -7);
    } else if (daysUntilPayment > 0) {
      step2DateIso = addDaysIso(todayIso, Math.floor(daysUntilPayment / 3));
      step3DateIso = addDaysIso(todayIso, Math.floor((daysUntilPayment * 2) / 3));
    }

    const paymentDateVi = formatDateVi(paymentDate);
    const todayDateVi = formatDateVi(todayIso);

    const calcRows = [
      {
        label: "Mức tham chiếu hiện tại (0%)",
        rateText: `${formatExchangeRate(rate, "VND")} ₫`,
        amountText: formatVnd(baselineVnd),
        diffText: "0 ₫",
        tone: "neutral" as const,
      },
      {
        label: `Kịch bản ${formatPercentVi(adverseModerateScenario.shockPercent, { decimals: 0 })}`,
        rateText: `${formatExchangeRate(adverseModerateScenario.revisedRate, "VND")} ₫`,
        amountText: formatVnd(adverseModerateScenario.revisedVnd),
        diffText: `${adverseModerateScenario.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseModerateScenario.differenceVnd)}`,
        tone: "warn" as const,
      },
      {
        label: `Kịch bản ${formatPercentVi(adverseSevereScenario.shockPercent, { decimals: 0 })}`,
        rateText: `${formatExchangeRate(adverseSevereScenario.revisedRate, "VND")} ₫`,
        amountText: formatVnd(adverseSevereScenario.revisedVnd),
        diffText: `${adverseSevereScenario.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseSevereScenario.differenceVnd)}`,
        tone: "danger" as const,
      },
    ];

    return {
      amount,
      curr,
      rate,
      baselineVnd,
      daysUntilPayment,
      forwardForeign,
      spotForeign,
      spotEstimatedVnd,
      moderateDeltaAbs,
      severeDeltaAbs,
      onePercentDelta,
      watchLowerRate,
      watchUpperRate,
      todayDateVi,
      paymentDateVi,
      step2Label,
      step2DateVi: formatDateVi(step2DateIso),
      step3Label,
      step3DateVi: formatDateVi(step3DateIso),
      compactRange: formatCompactRangeVi(moderateDeltaAbs, severeDeltaAbs),
      shortSevere: formatShortMoneyVi(severeDeltaAbs),
      shortOnePct: formatShortMoneyVi(onePercentDelta),
      compactSpotVnd: formatCompactMoneyVi(spotEstimatedVnd),
      calcRows,
    };
  }, [advisorResult, forwardPct, spotPct, paymentDate, todayIso]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lộ trình phòng vệ tỷ giá"
        description="Kế hoạch phòng vệ và chuẩn bị thanh toán theo từng mốc thời gian."
        breadcrumbs={[{ label: "Tư vấn phòng vệ" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Quy tắc minh bạch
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
            onClick={() => setParamsOpen((prev) => !prev)}
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          >
            {paramsOpen ? "Ẩn thông số" : "Thông số hợp đồng"}
          </Button>
        }
      />

      {/* Bảng chỉnh thông số khoản thanh toán (giữ nguyên đầy đủ ở phía trên, mở khi bấm nút hoặc có lỗi nhập liệu) */}
      {(paramsOpen || !advisorResult.ok) && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Điều chỉnh thông số khoản thanh toán ngoại tệ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn hợp đồng đã lưu hoặc nhập trực tiếp số tiền, ngày đáo hạn và tỷ giá.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTradeType("import")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  tradeType === "import"
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                Nhập khẩu
              </button>
              <button
                type="button"
                onClick={() => setTradeType("export")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  tradeType === "export"
                    ? "bg-[#0D9488] text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                Xuất khẩu
              </button>
              {advisorResult.ok && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setParamsOpen(false)}
                >
                  Đóng
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            <FormField
              label="Chọn từ hợp đồng đã lưu"
              htmlFor="adv-contract-select"
              className="lg:col-span-4"
            >
              <Select
                id="adv-contract-select"
                value={selectedContractId}
                onChange={(e) => handleLoadFromContract(e.target.value)}
              >
                <option value="">— Nhập thủ công —</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contractReference} · {c.supplier} ({c.currency})
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Ngoại tệ"
              htmlFor="adv-currency"
              className="lg:col-span-2"
            >
              <Select
                id="adv-currency"
                value={currency}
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
              label={`Giá trị (${currency})`}
              htmlFor="adv-amount"
              required
              error={fieldError("contractValue")}
              className="lg:col-span-2"
            >
              <Input
                id="adv-amount"
                type="text"
                inputMode="decimal"
                value={contractValue}
                onChange={(e) => setContractValue(e.target.value)}
                className="tabular-nums"
              />
            </FormField>

            <FormField
              label="Ngày thanh toán"
              htmlFor="adv-payment-date"
              required
              error={fieldError("paymentDate")}
              className="lg:col-span-2"
            >
              <Input
                id="adv-payment-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="tabular-nums"
              />
            </FormField>

            <FormField
              label="Tỷ giá (VND)"
              htmlFor="adv-rate"
              required
              error={fieldError("currentReferenceRate")}
              className="lg:col-span-2"
            >
              <div className="flex gap-1.5">
                <Input
                  id="adv-rate"
                  type="text"
                  inputMode="decimal"
                  value={currentReferenceRate}
                  onChange={(e) => {
                    userEditedRateRef.current = true;
                    setCurrentReferenceRate(e.target.value);
                  }}
                  className="tabular-nums flex-1 min-w-0"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-10 px-2.5 shrink-0"
                  disabled={!activeLiveQuote}
                  onClick={handleUseLiveRate}
                  title={
                    activeLiveQuote
                      ? `Lấy tỷ giá Frankfurter (${formatObservationDateVi(activeLiveQuote.observationDate)})`
                      : "Đang tải tỷ giá Live"
                  }
                  aria-label="Lấy tỷ giá Live"
                >
                  {liveRatesHook.loading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </FormField>
          </div>
        </Card>
      )}

      {!advisorResult.ok || !timelineData ? (
        <Card className="p-5">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3 dark:border-rose-900/70 dark:bg-rose-950/40">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            <div className="space-y-1 text-xs text-rose-900 dark:text-rose-200">
              <div className="font-semibold">
                Thông số đầu vào chưa hợp lệ — vui lòng kiểm tra lại
              </div>
              <ul className="list-disc pl-4 space-y-1">
                {!advisorResult.ok &&
                  advisorResult.errors.map((err, idx) => (
                    <li key={`${err.field}-${idx}`}>{err.message}</li>
                  ))}
              </ul>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* 1. KHỐI TÓM TẮT LỘ TRÌNH NGAY TRÊN TRỤC THỜI GIAN */}
          <section aria-label="Tóm tắt lộ trình thanh toán và phòng vệ" className="space-y-3">
            {/* Dòng ngữ cảnh gọn: Số tiền, số ngày còn lại, ngày đáo hạn DD/MM/YYYY */}
            <Card className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 tabular-nums">
                <CircleDollarSign className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>
                  {isImport ? "Khoản thanh toán:" : "Khoản phải thu:"}{" "}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {formatCurrencyAmount(timelineData.amount, timelineData.curr)}
                  </strong>
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span
                  className={cn(
                    "font-semibold",
                    timelineData.daysUntilPayment < 0
                      ? "text-[#DC2626] dark:text-red-400"
                      : "text-slate-900 dark:text-white"
                  )}
                >
                  {timelineData.daysUntilPayment < 0
                    ? `Quá hạn ${Math.abs(timelineData.daysUntilPayment)} ngày`
                    : `Còn ${timelineData.daysUntilPayment} ngày`}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  (Đáo hạn {timelineData.paymentDateVi})
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                  Tỷ giá tham chiếu:{" "}
                  <strong className="font-medium text-slate-700 dark:text-slate-200">
                    {formatExchangeRate(timelineData.rate, "VND")} ₫
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Calendar className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  <span>{timelineData.paymentDateVi}</span>
                </div>
                <div className="hidden sm:inline-flex items-center rounded-lg border border-[#E2E8F0] bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setTradeType("import")}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                      isImport
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                  >
                    Nhập khẩu
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradeType("export")}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                      !isImport
                        ? "bg-[#0D9488] text-white shadow-2xs"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                  >
                    Xuất khẩu
                  </button>
                </div>
              </div>
            </Card>

            {/* Thanh phân bổ 2 màu Forward / Spot + Badge đỏ rủi ro tối đa (+5%) */}
            <Card className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      Đề xuất: {forwardPct}% Forward / {spotPct}% Spot · Rủi ro tối đa{" "}
                      {isImport ? "+" : "-"}
                      {timelineData.shortSevere}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRatioEditorOpen((prev) => !prev)}
                      className="text-xs font-medium text-[#2563EB] hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      {ratioEditorOpen ? "Xong" : "Tùy chỉnh tỷ lệ"}
                    </button>
                  </div>

                  {/* Thanh ngang 2 màu Cobalt Blue (Forward) + Teal (Spot) */}
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 gap-0.5">
                    <div
                      style={{ width: `${forwardPct}%` }}
                      className="h-full rounded-l-full bg-[#2563EB] transition-all duration-200"
                    />
                    <div
                      style={{ width: `${spotPct}%` }}
                      className="h-full rounded-r-full bg-[#0D9488] transition-all duration-200"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>
                      <strong className="font-semibold text-[#2563EB] dark:text-blue-400">
                        Forward {forwardPct}%
                      </strong>{" "}
                      ({formatCurrencyAmount(timelineData.forwardForeign, timelineData.curr)})
                    </span>
                    <span>
                      <strong className="font-semibold text-[#0D9488] dark:text-teal-400">
                        Spot {spotPct}%
                      </strong>{" "}
                      ({formatCurrencyAmount(timelineData.spotForeign, timelineData.curr)})
                    </span>
                  </div>

                  {ratioEditorOpen && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                        Chọn tỷ lệ Forward/Spot:
                      </span>
                      {RATIO_PRESETS.map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setCustomForwardPct(pct)}
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                            forwardPct === pct
                              ? "bg-[#2563EB] text-white"
                              : "border border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                          )}
                        >
                          {pct}% / {100 - pct}%
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Badge đỏ bên phải thể hiện mức rủi ro tối đa (+5% / -5%) nếu không phòng vệ */}
                <div className="shrink-0">
                  <div className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#DC2626] tabular-nums dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300">
                    Rủi ro tối đa {isImport ? "+" : "-"}
                    {timelineData.shortSevere} nếu không phòng vệ (
                    {isImport ? "+5%" : "-5%"})
                  </div>
                </div>
              </div>
            </Card>
          </section>

          {/* 2. TRỤC THỜI GIAN DỌC (VERTICAL TIMELINE — 4 MỐC ĐẾM NGƯỢC ĐẾN NGÀY ĐÁO HẠN) */}
          <section
            aria-label="Lộ trình thanh toán và phòng vệ 4 mốc"
            className="space-y-4 pt-1"
          >
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Lộ trình thanh toán &amp; phòng vệ
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                4 bước theo mốc thời gian đếm ngược đến ngày {timelineData.paymentDateVi}
              </p>
            </div>

            <div className="relative space-y-4">
              {/* Đường trục dọc kết nối 4 mốc */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[13px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-[#EF4444]/60 via-[#F59E0B]/55 via-[#0D9488]/55 to-[#2563EB]/60"
              />

              {/* ================= MỐC 1: HÔM NAY · ƯU TIÊN CAO ================= */}
              <div className="relative flex items-start gap-3 sm:gap-4">
                {/* Node chấm đỏ */}
                <div className="relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#EF4444] bg-white shadow-2xs dark:bg-slate-900">
                  <span className="h-3 w-3 rounded-full bg-[#EF4444]" />
                </div>

                {/* Cột mốc ngày (bên trái trên desktop, xếp gọn trên thẻ ở mobile) + Thẻ hành động */}
                <div className="flex-1 min-w-0 flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-5">
                  <div className="lg:w-52 shrink-0 pt-0.5 space-y-1">
                    <span className="inline-flex items-center rounded-full bg-[#EF4444] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-2xs">
                      Hôm nay · Ưu tiên cao
                    </span>
                    <div className="pl-1 text-xs font-medium text-slate-500 dark:text-slate-300 tabular-nums">
                      {timelineData.todayDateVi}
                    </div>
                  </div>

                  <Card className="flex-1 min-w-0 border-l-4 border-l-[#EF4444] p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                        Khóa tỷ giá Forward ({forwardPct}%) &amp;{" "}
                        {isImport ? "Dự phòng" : "Dự trù hụt thu"}{" "}
                        {timelineData.compactRange}
                      </h3>

                      <span className="inline-flex shrink-0 items-center self-start rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#DC2626] tabular-nums whitespace-nowrap dark:border-red-800/80 dark:bg-red-950/70 dark:text-red-200">
                        {isImport
                          ? `Rủi ro +${timelineData.shortSevere}`
                          : `Hụt thu -${timelineData.shortSevere}`}
                      </span>
                    </div>

                    {/* 2 gạch đầu dòng hành động có dấu tích xanh gọn gàng (không bịa báo giá Forward hay % ký quỹ) */}
                    <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 tabular-nums">
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400" />
                        <span>
                          Liên hệ ngân hàng hỏi báo giá khóa Forward cho{" "}
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrencyAmount(
                              timelineData.forwardForeign,
                              timelineData.curr
                            )}
                          </strong>{" "}
                          ({forwardPct}% hợp đồng) và điều kiện ký quỹ theo quy định ngân hàng.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488] dark:text-teal-400" />
                        <span>
                          Chuẩn bị quỹ dự phòng{" "}
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {timelineData.compactRange}
                          </strong>{" "}
                          cho kịch bản {timelineData.curr}/VND{" "}
                          {isImport ? "tăng +2% đến +5%" : "giảm -2% đến -5%"} vào ngày đáo hạn.
                        </span>
                      </li>
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setStep1CalcOpen((prev) => !prev)}
                        aria-expanded={step1CalcOpen}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-medium text-[#2563EB] hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                      >
                        <span>
                          {step1CalcOpen
                            ? "Thu gọn phép tính & giả định"
                            : "Xem phép tính & giả định"}
                        </span>
                        {step1CalcOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <LinkButton
                        href={simulatorHref}
                        size="sm"
                        variant="primary"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                        className="h-8 text-xs font-semibold"
                      >
                        Mô phỏng phương án
                      </LinkButton>
                    </div>

                    {/* Bảng phép tính minh họa & lưu ý giả định khi bấm mở */}
                    {step1CalcOpen && (
                      <div className="mt-2 border-t border-slate-100 pt-3.5 dark:border-slate-800 space-y-3 text-xs sm:text-sm">
                        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                                <th className="px-3 py-2">Kịch bản thử nghiệm</th>
                                <th className="px-3 py-2 text-right whitespace-nowrap">
                                  Tỷ giá tham chiếu
                                </th>
                                <th className="px-3 py-2 text-right whitespace-nowrap">
                                  Tổng quy đổi VND
                                </th>
                                <th className="px-3 py-2 text-right whitespace-nowrap">
                                  Chênh lệch
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {timelineData.calcRows.map((row) => (
                                <tr key={row.label}>
                                  <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                    {row.label}
                                  </td>
                                  <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                    {row.rateText}
                                  </td>
                                  <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                    {row.amountText}
                                  </td>
                                  <td
                                    className={cn(
                                      "px-3 py-2 text-right font-medium tabular-nums whitespace-nowrap",
                                      row.tone === "danger"
                                        ? "text-[#DC2626] dark:text-red-400"
                                        : row.tone === "warn"
                                          ? "text-amber-700 dark:text-amber-300"
                                          : "text-slate-500 dark:text-slate-400"
                                    )}
                                  >
                                    {row.diffText}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 tabular-nums">
                          <strong className="font-semibold text-slate-700 dark:text-slate-300">
                            Lưu ý &amp; giả định minh họa:{" "}
                          </strong>
                          Hệ thống chưa có báo giá Forward thực tế từ ngân hàng —
                          các con số quy đổi trên đang là ước tính minh họa dựa
                          trên tỷ giá tham chiếu hiện tại (
                          {formatExchangeRate(timelineData.rate, "VND")} ₫/
                          {timelineData.curr}), chưa bao gồm điểm kỳ hạn Forward,
                          tỷ lệ ký quỹ và phí ngân hàng thương mại. Bạn có thể
                          nhập báo giá Forward thật tại trang{" "}
                          <strong>Mô phỏng rủi ro</strong> để tính tổng chi phí chính xác.
                        </p>
                      </div>
                    )}
                  </Card>
                </div>
              </div>

              {/* ================= MỐC 2: CÒN 14 NGÀY · THEO DÕI ================= */}
              <div className="relative flex items-start gap-3 sm:gap-4">
                {/* Node chấm vàng hổ phách */}
                <div className="relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#F59E0B] bg-white shadow-2xs dark:bg-slate-900">
                  <span className="h-3 w-3 rounded-full bg-[#F59E0B]" />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-5">
                  <div className="lg:w-52 shrink-0 pt-0.5 space-y-1">
                    <span className="inline-flex items-center rounded-full bg-[#F59E0B] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-2xs">
                      {timelineData.step2Label}
                    </span>
                    <div className="pl-1 text-xs font-medium text-slate-500 dark:text-slate-300 tabular-nums">
                      {timelineData.step2DateVi}
                    </div>
                  </div>

                  <Card className="flex-1 min-w-0 border-l-4 border-l-[#F59E0B] p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                        Theo dõi ngưỡng biến động tỷ giá {timelineData.curr}/VND
                      </h3>

                      <span className="inline-flex shrink-0 items-center self-start rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 tabular-nums whitespace-nowrap dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-200">
                        Mỗi 1% ≈ {timelineData.shortOnePct}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
                      Vùng theo dõi tham khảo ±2%:{" "}
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {formatExchangeRate(timelineData.watchLowerRate, "VND")} –{" "}
                        {formatExchangeRate(timelineData.watchUpperRate, "VND")} ₫/
                        {timelineData.curr}
                      </strong>{" "}
                      · Kiểm tra chênh lệch giữa tỷ giá thị trường và mức kế hoạch
                      trước khi vào giai đoạn chuẩn bị tiền.
                    </p>

                    <div>
                      <button
                        type="button"
                        onClick={() => setStep2CalcOpen((prev) => !prev)}
                        aria-expanded={step2CalcOpen}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        <span>
                          {step2CalcOpen
                            ? "Thu gọn chi tiết theo dõi"
                            : "Xem phép tính độ nhạy 1%"}
                        </span>
                        {step2CalcOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {step2CalcOpen && (
                      <div className="border-t border-slate-100 pt-3 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1 tabular-nums">
                        <p>
                          <strong className="text-slate-900 dark:text-white">
                            Phép tính:{" "}
                          </strong>
                          {formatCurrencyAmount(timelineData.amount, timelineData.curr)} ×{" "}
                          {formatExchangeRate(timelineData.rate, "VND")} ₫ × 1% ={" "}
                          <strong className="text-slate-900 dark:text-white">
                            {formatVnd(timelineData.onePercentDelta)}
                          </strong>{" "}
                          cho mỗi 1% biến động tỷ giá (trước khi khấu trừ phần đã khóa Forward).
                        </p>
                      </div>
                    )}
                  </Card>
                </div>
              </div>

              {/* ================= MỐC 3: CÒN 7 NGÀY · CHUẨN BỊ TIỀN ================= */}
              <div className="relative flex items-start gap-3 sm:gap-4">
                {/* Node chấm xanh teal */}
                <div className="relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#0D9488] bg-white shadow-2xs dark:bg-slate-900">
                  <span className="h-3 w-3 rounded-full bg-[#0D9488]" />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-5">
                  <div className="lg:w-52 shrink-0 pt-0.5 space-y-1">
                    <span className="inline-flex items-center rounded-full bg-[#0D9488] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-2xs">
                      {timelineData.step3Label}
                    </span>
                    <div className="pl-1 text-xs font-medium text-slate-500 dark:text-slate-300 tabular-nums">
                      {timelineData.step3DateVi}
                    </div>
                  </div>

                  <Card className="flex-1 min-w-0 border-l-4 border-l-[#0D9488] p-4 sm:p-5 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                        {isImport
                          ? `Chuẩn bị nguồn VND cho phần mua giao ngay (Spot ${spotPct}%)`
                          : `Chuẩn bị kế hoạch quy đổi phần nhận giao ngay (Spot ${spotPct}%)`}
                      </h3>

                      <span className="inline-flex shrink-0 items-center self-start rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E] tabular-nums whitespace-nowrap dark:border-teal-800/80 dark:bg-teal-950/70 dark:text-teal-200">
                        Ước tính tham chiếu ~{timelineData.compactSpotVnd}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
                      {isImport ? (
                        <>
                          Chuyển sẵn nguồn VND vào tài khoản thanh toán cho{" "}
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrencyAmount(
                              timelineData.spotForeign,
                              timelineData.curr
                            )}
                          </strong>{" "}
                          mua giao ngay (ước tính theo tỷ giá tham chiếu{" "}
                          {formatExchangeRate(timelineData.rate, "VND")} ₫; số tiền thực
                          trả phụ thuộc tỷ giá bán ngân hàng tại ngày mua).
                        </>
                      ) : (
                        <>
                          Rà soát tài khoản nhận{" "}
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrencyAmount(
                              timelineData.spotForeign,
                              timelineData.curr
                            )}
                          </strong>{" "}
                          phần giao ngay và so sánh tỷ giá mua chuyển khoản giữa các ngân hàng.
                        </>
                      )}
                    </p>
                  </Card>
                </div>
              </div>

              {/* ================= MỐC 4: DD/MM/YYYY · NGÀY THANH TOÁN ================= */}
              <div className="relative flex items-start gap-3 sm:gap-4">
                {/* Node chấm xanh Cobalt icon cờ */}
                <div className="relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#2563EB] bg-white text-[#2563EB] shadow-2xs dark:bg-slate-900 dark:text-blue-400">
                  <Flag className="h-3.5 w-3.5" />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-2 lg:flex-row lg:items-start lg:gap-5">
                  <div className="lg:w-52 shrink-0 pt-0.5 space-y-1">
                    <span className="inline-flex items-center rounded-full bg-[#2563EB] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-2xs tabular-nums">
                      {timelineData.paymentDateVi} ·{" "}
                      {isImport ? "Ngày thanh toán" : "Ngày nhận tiền"}
                    </span>
                    <div className="pl-1 text-xs font-medium text-slate-500 dark:text-slate-300 tabular-nums">
                      {timelineData.paymentDateVi}
                    </div>
                  </div>

                  <Card className="flex-1 min-w-0 border-l-4 border-l-[#2563EB] p-4 sm:p-5 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                        Hoàn tất {isImport ? "thanh toán" : "nhận thanh toán"}{" "}
                        {formatCurrencyAmount(
                          timelineData.amount,
                          timelineData.curr
                        )}{" "}
                        {isImport ? "cho nhà cung cấp" : "từ đối tác"}
                      </h3>

                      <span className="inline-flex shrink-0 items-center self-start rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB] whitespace-nowrap dark:border-blue-800/80 dark:bg-blue-950/70 dark:text-blue-200">
                        Đáo hạn &amp; Giao dịch
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
                      Tất toán hợp đồng Forward{" "}
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrencyAmount(
                          timelineData.forwardForeign,
                          timelineData.curr
                        )}
                      </strong>{" "}
                      ({forwardPct}%) &amp; {isImport ? "mua" : "bán"} Spot{" "}
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrencyAmount(
                          timelineData.spotForeign,
                          timelineData.curr
                        )}
                      </strong>{" "}
                      ({spotPct}%) · Thực hiện chuyển khoản quốc tế và đối chiếu chứng từ.
                    </p>
                  </Card>
                </div>
              </div>
            </div>
          </section>

          {/* Tuyên bố tuân thủ minh bạch gọn gàng ở chân trang */}
          <div
            className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            role="note"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">{FX_ADVISOR_COMPLIANCE_NOTICE}</p>
          </div>
        </>
      )}
    </div>
  );
}
