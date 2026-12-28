"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Flame,
  PieChart,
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
  type FxAdvisorRecommendation,
  type TradeClassification,
} from "@/lib/advisor/fxAdvisorEngine";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
  roundTo,
  simulateFxRisk,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import { cn } from "@/lib/utils";

const ADVISOR_PAIRS = ["USD/VND", "EUR/VND", "CNY/VND", "JPY/VND", "KRW/VND"];
const RATIO_PRESETS = [40, 50, 60, 70, 80] as const;

type PriorityFilter = "ALL" | "HIGH" | "FOLLOW_UP";

function parseNumeric(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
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

function impactBadgeClasses(
  tone: FxAdvisorRecommendation["impactTone"]
): string {
  switch (tone) {
    case "danger":
      return "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800/80 dark:bg-red-950/70 dark:text-red-200";
    case "teal":
      return "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-200";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-200";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
  }
}

function cardAccentBorderClass(priority: FxAdvisorRecommendation["priority"]): string {
  if (priority === "Ưu tiên cao") {
    return "border-l-4 border-l-[#EF4444]";
  }
  if (priority === "Khuyến nghị") {
    return "border-l-4 border-l-[#F59E0B]";
  }
  return "border-l-4 border-l-[#0D9488]";
}

function RecommendationPriorityCard({
  rec,
  tradeType,
  expanded,
  onToggle,
  simulatorHref,
}: {
  rec: FxAdvisorRecommendation;
  tradeType: TradeClassification;
  expanded: boolean;
  onToggle: () => void;
  simulatorHref: string;
}) {
  return (
    <Card
      className={cn(
        "overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700",
        cardAccentBorderClass(rec.priority)
      )}
    >
      <div className="p-4 sm:p-5">
        {/* Hàng trên: Tiêu đề hành động + Nhãn nhóm ngắn (trái) · Badge tác động tài chính nổi bật (phải) */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {rec.title}
              </h3>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap">
                {rec.categoryLabel}
              </span>
            </div>

            {/* 1 dòng giải thích tiếng Việt bình dân */}
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
              {rec.summary}
            </p>
          </div>

          {/* Badge tác động tài chính góc phải — quét mắt 1 giây hiểu ngay */}
          <span
            className={cn(
              "inline-flex shrink-0 items-center self-start rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums whitespace-nowrap",
              impactBadgeClasses(rec.impactTone)
            )}
          >
            {rec.impactBadgeText}
          </span>
        </div>

        {/* Hàng đáy: Nút thu gọn/mở rộng phép tính (trái) · Liên kết thao tác gọn (phải) */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <span>
              {expanded ? "Thu gọn phép tính & giả định" : "Xem phép tính & giả định"}
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="flex items-center gap-2">
            {rec.category === "evaluate_forward" ||
            rec.category === "contingency_budget" ? (
              <LinkButton
                href={simulatorHref}
                size="sm"
                variant="secondary"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                className="h-8 text-xs"
              >
                Mô phỏng kịch bản
              </LinkButton>
            ) : (
              <LinkButton
                href="/contracts"
                size="sm"
                variant="ghost"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                className="h-8 text-xs"
              >
                Xem hợp đồng
              </LinkButton>
            )}
          </div>
        </div>

        {/* Phần chi tiết mở ra khi bấm — sạch sẽ, font sans-serif + tabular-nums */}
        {expanded && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800 space-y-4 text-sm">
            <ul className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" />
                <div className="tabular-nums">
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    Lý do đề xuất:{" "}
                  </strong>
                  {rec.triggerCondition}
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" />
                <div className="tabular-nums">
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {tradeType === "import"
                      ? "Ảnh hưởng nếu tỷ giá tăng: "
                      : "Ảnh hưởng nếu tỷ giá giảm: "}
                  </strong>
                  {rec.financialReasoning}
                </div>
              </li>
            </ul>

            {/* Bảng phép tính 3 dòng gọn gàng */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Phép tính minh họa
              </div>

              {rec.calculationRows && rec.calculationRows.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                        <th className="px-3.5 py-2">Kịch bản thử nghiệm</th>
                        <th className="px-3.5 py-2 text-right">Mức quy đổi</th>
                        <th className="px-3.5 py-2 text-right">Thành tiền VND</th>
                        <th className="px-3.5 py-2 text-right">Chênh lệch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rec.calculationRows.map((row) => (
                        <tr key={row.label}>
                          <td className="px-3.5 py-2.5 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {row.label}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {row.rateText ?? "—"}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {row.amountText}
                          </td>
                          <td
                            className={cn(
                              "px-3.5 py-2.5 text-right font-medium tabular-nums whitespace-nowrap",
                              row.tone === "danger"
                                ? "text-[#DC2626] dark:text-red-400"
                                : row.tone === "warn"
                                  ? "text-amber-700 dark:text-amber-300"
                                  : "text-slate-500 dark:text-slate-400"
                            )}
                          >
                            {row.diffText ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-700 dark:text-slate-300 tabular-nums">
                  {rec.supportingCalculation}
                </p>
              )}
            </div>

            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 tabular-nums">
              <strong className="font-semibold text-slate-700 dark:text-slate-300">
                Lưu ý &amp; giả định:{" "}
              </strong>
              {rec.limitationsAndAssumptions}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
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

  const [priorityFilter, setPriorityFilter] =
    React.useState<PriorityFilter>("ALL");
  const [paramsOpen, setParamsOpen] = React.useState<boolean>(false);
  const [customForwardPct, setCustomForwardPct] = React.useState<number | null>(
    null
  );
  const [ratioEditorOpen, setRatioEditorOpen] = React.useState<boolean>(false);
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {}
  );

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
    });
  }, [
    tradeType,
    currency,
    parsedValue,
    paymentDate,
    parsedRate,
    scenarioSimulation,
  ]);

  // Tách cứng 2 nhóm ưu tiên, tuyệt đối không xếp lẫn lộn
  const { highPriorityRecs, followUpRecs } = React.useMemo(() => {
    if (!advisorResult.ok) {
      return { highPriorityRecs: [], followUpRecs: [] };
    }
    const high = advisorResult.recommendations.filter(
      (r) => r.priority === "Ưu tiên cao"
    );
    // Trong nhóm Theo dõi: xếp "Khuyến nghị" (trung bình) trước "Theo dõi"
    const followUp = advisorResult.recommendations
      .filter((r) => r.priority !== "Ưu tiên cao")
      .sort((a, b) => {
        const rank = (p: FxAdvisorRecommendation["priority"]) =>
          p === "Khuyến nghị" ? 0 : 1;
        return rank(a.priority) - rank(b.priority);
      });
    return { highPriorityRecs: high, followUpRecs: followUp };
  }, [advisorResult]);

  // Gợi ý tỷ lệ phòng vệ Forward / Spot nhất quán với dữ liệu tính toán hiện tại
  const suggestedForwardPct = React.useMemo(() => {
    if (!advisorResult.ok) return 60;
    if (highPriorityRecs.length >= 3) return 70;
    if (highPriorityRecs.length >= 1) return 60;
    return 50;
  }, [advisorResult.ok, highPriorityRecs.length]);

  const forwardPct = customForwardPct ?? suggestedForwardPct;
  const spotPct = 100 - forwardPct;

  const forwardForeign = advisorResult.ok
    ? roundTo((advisorResult.contractValue * forwardPct) / 100, 2)
    : 0;
  const spotForeign = advisorResult.ok
    ? roundTo(advisorResult.contractValue - forwardForeign, 2)
    : 0;

  const fieldError = (field: string): string | undefined => {
    if (advisorResult.ok) return undefined;
    return advisorResult.errors.find((e) => e.field === field)?.message;
  };

  const toggleCard = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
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

  const showHighGroup =
    (priorityFilter === "ALL" || priorityFilter === "HIGH") &&
    highPriorityRecs.length > 0;
  const showFollowUpGroup =
    (priorityFilter === "ALL" || priorityFilter === "FOLLOW_UP") &&
    followUpRecs.length > 0;

  const maxRiskAbs = advisorResult.ok
    ? Math.abs(advisorResult.adverseSevereScenario.differenceVnd)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tư vấn phòng vệ tỷ giá"
        description="Phân tích rủi ro tỷ giá và đề xuất hành động theo mức độ ưu tiên."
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

      {/* Dải thông tin khoản ngoại tệ đang phân tích + chuyển nhanh Nhập khẩu / Xuất khẩu */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-slate-300 tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-white">
            {tradeType === "import"
              ? "Nhập khẩu (Trả ngoại tệ)"
              : "Xuất khẩu (Thu ngoại tệ)"}
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            Khoản thanh toán:{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {Number.isFinite(parsedValue) && parsedValue > 0
                ? formatCurrencyAmount(parsedValue, currency)
                : `— ${currency}`}
            </strong>
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            Tỷ giá:{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {Number.isFinite(parsedRate) && parsedRate > 0
                ? `${formatExchangeRate(parsedRate, "VND")} ₫`
                : "—"}
            </strong>
          </span>
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span>
            Hạn:{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {formatDateVi(paymentDate)}
            </strong>
          </span>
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
        </div>
      </div>

      {/* Bảng chỉnh thông số hợp đồng (mở khi bấm "Thông số hợp đồng" hoặc có lỗi nhập liệu) */}
      {(paramsOpen || !advisorResult.ok) && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Điều chỉnh thông số khoản thanh toán ngoại tệ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn hợp đồng có sẵn hoặc thay đổi trực tiếp số tiền, ngày thanh toán và tỷ giá.
              </p>
            </div>
            {advisorResult.ok && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setParamsOpen(false)}
              >
                Đóng bảng nhập
              </Button>
            )}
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

      {!advisorResult.ok ? (
        <Card className="p-5">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3 dark:border-rose-900/70 dark:bg-rose-950/40">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            <div className="space-y-1 text-xs text-rose-900 dark:text-rose-200">
              <div className="font-semibold">
                Thông số đầu vào chưa hợp lệ — vui lòng kiểm tra lại
              </div>
              <ul className="list-disc pl-4 space-y-1">
                {advisorResult.errors.map((err, idx) => (
                  <li key={`${err.field}-${idx}`}>{err.message}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* 1. HÀNG 3 THẺ TÓM TẮT TRỰC QUAN NGAY ĐẦU TRANG (THEO ẢNH MOCKUP) */}
          <section
            aria-label="Tóm tắt mức độ ưu tiên phòng vệ"
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            {/* Thẻ 1: Nền hồng/đỏ nhạt, viền trên đỏ — Ưu tiên cao + Mức rủi ro tối đa */}
            <div className="rounded-2xl border border-[#FECACA] border-t-4 border-t-[#EF4444] bg-[#FEF2F2]/80 p-5 flex flex-col justify-between gap-3 dark:border-red-900/70 dark:border-t-[#EF4444] dark:bg-red-950/30">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-red-300">
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    {highPriorityRecs.length} Ưu tiên cao · Cần xử lý ngay
                  </span>
                </div>

                <div className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  Rủi ro tối đa: {formatCompactMoneyVi(maxRiskAbs)}
                </div>

                <p className="text-xs leading-snug text-slate-600 dark:text-slate-300">
                  {advisorResult.tradeType === "import"
                    ? "Cần hành động sớm nếu tỷ giá tăng 5% để bảo vệ biên lợi nhuận"
                    : "Cần bảo vệ khoản thu nếu tỷ giá giảm 5% vào ngày nhận tiền"}
                </p>
              </div>

              <div>
                <span className="inline-flex items-center rounded-md bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] dark:bg-red-900/60 dark:text-red-200">
                  {highPriorityRecs.length > 0
                    ? "Mức độ khẩn cấp: Cao"
                    : "Mức độ khẩn cấp: Thấp"}
                </span>
              </div>
            </div>

            {/* Thẻ 2: Nền vàng nhạt, viền trên vàng hổ phách — Trung bình · Nên theo dõi */}
            <div className="rounded-2xl border border-amber-200 border-t-4 border-t-[#F59E0B] bg-[#FFFBEB]/85 p-5 flex flex-col justify-between gap-3 dark:border-amber-900/70 dark:border-t-[#F59E0B] dark:bg-amber-950/30">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    {followUpRecs.length} Trung bình · Nên theo dõi
                  </span>
                </div>

                <div className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {followUpRecs.length} khuyến nghị theo dõi
                </div>

                <p className="text-xs leading-snug text-slate-600 dark:text-slate-300 tabular-nums">
                  Theo dõi diễn biến {advisorResult.currency}/VND (
                  {advisorResult.daysUntilPayment < 0
                    ? `quá hạn ${Math.abs(advisorResult.daysUntilPayment)} ngày`
                    : `còn ${advisorResult.daysUntilPayment} ngày đến hạn`}
                  )
                </p>
              </div>

              <div>
                <span className="inline-flex items-center rounded-md bg-amber-100/90 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                  Mức độ: Trung bình
                </span>
              </div>
            </div>

            {/* Thẻ 3: Nền xanh teal nhạt, viền trên teal — Gợi ý tỷ lệ phòng vệ + Thanh 2 màu Forward / Spot */}
            <div className="rounded-2xl border border-[#99F6E4] border-t-4 border-t-[#0D9488] bg-[#F0FDFA]/85 p-5 flex flex-col justify-between gap-3 dark:border-teal-900/70 dark:border-t-[#0D9488] dark:bg-teal-950/30">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                    <PieChart className="h-3.5 w-3.5 shrink-0" />
                    <span>Gợi ý tỷ lệ phòng vệ</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRatioEditorOpen((prev) => !prev)}
                    className="text-[11px] font-medium text-[#0F766E] hover:underline dark:text-teal-300 cursor-pointer"
                  >
                    {ratioEditorOpen ? "Xong" : "Tùy chỉnh"}
                  </button>
                </div>

                {/* Thanh tỷ lệ 2 màu Forward (Cobalt Blue) / Spot (Teal) */}
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/90 dark:bg-slate-800 gap-0.5">
                  <div
                    style={{ width: `${forwardPct}%` }}
                    className="h-full rounded-l-full bg-[#2563EB] transition-all duration-200"
                  />
                  <div
                    style={{ width: `${spotPct}%` }}
                    className="h-full rounded-r-full bg-[#0D9488] transition-all duration-200"
                  />
                </div>

                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {forwardPct}% Forward / {spotPct}% Spot · Gợi ý tỷ lệ phòng vệ
                </div>

                <p className="text-xs leading-snug text-slate-600 dark:text-slate-300 tabular-nums">
                  {advisorResult.tradeType === "import" ? "Mua" : "Bán"} kỳ hạn{" "}
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    {formatCurrencyAmount(forwardForeign, advisorResult.currency)}
                  </strong>{" "}
                  · Thả nổi{" "}
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    {formatCurrencyAmount(spotForeign, advisorResult.currency)}
                  </strong>
                </p>
              </div>

              {ratioEditorOpen && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {RATIO_PRESETS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setCustomForwardPct(pct)}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer tabular-nums",
                        forwardPct === pct
                          ? "bg-[#2563EB] text-white"
                          : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700"
                      )}
                    >
                      {pct}/{100 - pct}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 2. THANH LỌC DẠNG PILL + SẮP XẾP CỐ ĐỊNH TỪ CAO XUỐNG THẤP */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Lọc khuyến nghị theo mức ưu tiên"
            >
              <button
                type="button"
                role="tab"
                aria-selected={priorityFilter === "ALL"}
                onClick={() => setPriorityFilter("ALL")}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                  priorityFilter === "ALL"
                    ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950"
                    : "border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                )}
              >
                Tất cả ({advisorResult.recommendations.length})
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={priorityFilter === "HIGH"}
                onClick={() => setPriorityFilter("HIGH")}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                  priorityFilter === "HIGH"
                    ? "border-[#EF4444] bg-[#EF4444] text-white"
                    : "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                )}
              >
                Ưu tiên cao ({highPriorityRecs.length})
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={priorityFilter === "FOLLOW_UP"}
                onClick={() => setPriorityFilter("FOLLOW_UP")}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                  priorityFilter === "FOLLOW_UP"
                    ? "border-[#F59E0B] bg-[#F59E0B] text-white"
                    : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/80 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                )}
              >
                Theo dõi ({followUpRecs.length})
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Thứ tự: Ưu tiên cao nhất</span>
            </div>
          </div>

          {/* 3. DANH SÁCH KHUYẾN NGHỊ TÁCH BẠCH 2 NHÓM THEO MỨC ƯU TIÊN */}
          <div className="space-y-6">
            {/* NHÓM 1: CẦN XỬ LÝ NGAY · ƯU TIÊN CAO */}
            {showHighGroup && (
              <section
                aria-label="Cần xử lý ngay · Ưu tiên cao"
                className="space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Cần xử lý ngay · Ưu tiên cao ({highPriorityRecs.length})
                  </h2>
                </div>

                <div className="space-y-3">
                  {highPriorityRecs.map((rec) => (
                    <RecommendationPriorityCard
                      key={rec.id}
                      rec={rec}
                      tradeType={advisorResult.tradeType}
                      expanded={Boolean(expandedIds[rec.id])}
                      onToggle={() => toggleCard(rec.id)}
                      simulatorHref={simulatorHref}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* NHÓM 2: NÊN THEO DÕI */}
            {showFollowUpGroup && (
              <section aria-label="Nên theo dõi" className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Nên theo dõi ({followUpRecs.length})
                  </h2>
                </div>

                <div className="space-y-3">
                  {followUpRecs.map((rec) => (
                    <RecommendationPriorityCard
                      key={rec.id}
                      rec={rec}
                      tradeType={advisorResult.tradeType}
                      expanded={Boolean(expandedIds[rec.id])}
                      onToggle={() => toggleCard(rec.id)}
                      simulatorHref={simulatorHref}
                    />
                  ))}
                </div>
              </section>
            )}

            {!showHighGroup && !showFollowUpGroup && (
              <Card className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Không có khuyến nghị nào trong nhóm đang lọc.
              </Card>
            )}
          </div>

          {/* Tuyên bố tuân thủ gọn gàng ở chân trang */}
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
