"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  RefreshCw,
  Scale,
  ShieldAlert,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import {
  evaluateFxAdvisor,
  FX_ADVISOR_COMPLIANCE_NOTICE,
  type AdvisorPriority,
  type FxAdvisorRecommendation,
  type TradeClassification,
} from "@/lib/advisor/fxAdvisorEngine";
import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  simulateFxRisk,
} from "@/lib/calculations";
import { useContracts } from "@/hooks/useContracts";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import { ActionSplitProposalCard } from "@/components/advisor/ActionSplitProposalCard";
import { cn } from "@/lib/utils";

const ADVISOR_PAIRS = ["USD/VND", "EUR/VND", "CNY/VND", "JPY/VND", "KRW/VND"];

function parseNumeric(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function priorityBadgeStyle(priority: AdvisorPriority): {
  variant: "danger" | "neutral" | "navy";
} {
  if (priority === "Ưu tiên cao") return { variant: "danger" };
  if (priority === "Khuyến nghị") return { variant: "navy" };
  return { variant: "neutral" };
}

function RecommendationAccordionCard({
  rec,
  tradeType,
  expanded,
  onToggle,
}: {
  rec: FxAdvisorRecommendation;
  tradeType: TradeClassification;
  expanded: boolean;
  onToggle: () => void;
}) {
  const badgeStyle = priorityBadgeStyle(rec.priority);

  return (
    <Card className="overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="p-5">
        {/* Phần tóm tắt hiển thị ngay — đọc hiểu trong 5 giây */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 min-w-0 flex-1">
            {/* Dòng 1: Badge mức ưu tiên + Loại hành động ngắn gọn */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={badgeStyle.variant} dot>
                {rec.priority}
              </Badge>
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {rec.categoryLabel}
              </span>
            </div>

            {/* Dòng 2: Tiêu đề hành động rõ ràng, nói thẳng con số */}
            <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {rec.title}
            </h3>

            {/* Dòng 3: Đúng 1 câu giải thích dễ hiểu bằng tiếng Việt bình dân */}
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Vì sao cần làm:{" "}
              </span>
              {rec.summary}
            </p>
          </div>

          {/* Nút thu gọn / mở rộng chi tiết (mặc định đóng gọn) */}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#E2E8F0] bg-slate-50/80 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <span>
              {expanded ? "Thu gọn chi tiết" : "Xem phép tính & giả định"}
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            )}
          </button>
        </div>

        {/* Phần chi tiết mở ra khi bấm — sạch sẽ, dùng font sans-serif + tabular-nums, không lồng 4 hộp màu */}
        {expanded && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800 space-y-4 text-sm">
            <ul className="space-y-2.5 text-slate-700 dark:text-slate-300 leading-relaxed">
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

            {/* Phép tính minh họa tách thành bảng gọn gàng (không nối bằng dấu | trên 1 dòng dài) */}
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

            {/* Lưu ý & giả định dạng dòng gọn nhẹ */}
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

  // Mặc định toàn bộ chi tiết 5 khuyến nghị đều đóng gọn để đọc nhanh trong 5 giây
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

  // Nếu mở từ trang Chi tiết hợp đồng (/advisor?contractId=...), tự nạp thông số hợp đồng đó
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

  // Tự động đồng bộ tỷ giá mặc định với tỷ giá Live Frankfurter ngay khi tải xong (nếu chưa nhập tay / không có query param)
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

  const fieldError = (field: string): string | undefined => {
    if (advisorResult.ok) return undefined;
    return advisorResult.errors.find((e) => e.field === field)?.message;
  };

  const toggleCard = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded =
    advisorResult.ok &&
    advisorResult.recommendations.length > 0 &&
    advisorResult.recommendations.every((rec) => Boolean(expandedIds[rec.id]));

  const handleToggleAll = () => {
    if (!advisorResult.ok) return;
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const rec of advisorResult.recommendations) {
        next[rec.id] = true;
      }
      setExpandedIds(next);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tư vấn phòng vệ tỷ giá"
        description="Khuyến nghị phòng vệ theo quy tắc minh bạch."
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
          <LinkButton
            href="/risk-simulator"
            variant="secondary"
            size="sm"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Mở Mô phỏng rủi ro
          </LinkButton>
        }
      />

      {/* Biểu ngữ tuân thủ bắt buộc: không dự báo, không cam kết, không phải tư vấn đầu tư */}
      <div
        className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        role="note"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <p className="text-xs leading-relaxed">{FX_ADVISOR_COMPLIANCE_NOTICE}</p>
      </div>

      {/* Bố cục 2 phần: Thông tin khoản thanh toán + Giải thích chiều rủi ro & Kịch bản */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Thông tin khoản thanh toán ngoại tệ */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Thông tin khoản ngoại tệ</CardTitle>
              <CardDescription className="mt-1">
                Nhập trực tiếp hoặc chọn nhanh từ hợp đồng đã lưu.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <FormField
              label="Chọn từ hợp đồng đã lưu (tùy chọn)"
              htmlFor="adv-contract-select"
            >
              <Select
                id="adv-contract-select"
                value={selectedContractId}
                onChange={(e) => handleLoadFromContract(e.target.value)}
              >
                <option value="">— Nhập thủ công bên dưới —</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contractReference} · {c.supplier} ({c.currency})
                  </option>
                ))}
              </Select>
            </FormField>

            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                Loại giao dịch <span className="text-rose-500">*</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant={tradeType === "import" ? "primary" : "secondary"}
                  onClick={() => setTradeType("import")}
                  className="h-10"
                >
                  Nhập khẩu (Trả ngoại tệ)
                </Button>
                <Button
                  size="sm"
                  variant={tradeType === "export" ? "teal" : "secondary"}
                  onClick={() => setTradeType("export")}
                  className="h-10"
                >
                  Xuất khẩu (Thu ngoại tệ)
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Ngoại tệ hợp đồng" htmlFor="adv-currency">
                <Select
                  id="adv-currency"
                  value={currency}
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
                label={`Giá trị hợp đồng (${currency})`}
                htmlFor="adv-amount"
                required
                error={fieldError("contractValue")}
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
            </div>

            <FormField
              label="Ngày thanh toán / thu tiền dự kiến"
              htmlFor="adv-payment-date"
              required
              error={fieldError("paymentDate")}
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
              label={`Tỷ giá tham chiếu hiện tại (VND / 1 ${currency})`}
              htmlFor="adv-rate"
              required
              error={fieldError("currentReferenceRate")}
              helperText={
                activeLiveQuote
                  ? `Frankfurter API v2 (${formatObservationDateVi(activeLiveQuote.observationDate)}): ${formatExchangeRate(activeLiveQuote.rate ?? 0, "VND")} ₫`
                  : "Tỷ giá tham chiếu làm mức cơ sở."
              }
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="adv-rate"
                  type="text"
                  inputMode="decimal"
                  value={currentReferenceRate}
                  onChange={(e) => {
                    userEditedRateRef.current = true;
                    setCurrentReferenceRate(e.target.value);
                  }}
                  className="tabular-nums flex-1"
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
                  Lấy tỷ giá Live
                </Button>
              </div>
            </FormField>
          </CardContent>
        </Card>

        {/* Cột phải: Giải thích chiều rủi ro + 3 thẻ kịch bản thử nghiệm */}
        <div className="xl:col-span-7 space-y-5">
          {!advisorResult.ok ? (
            <Card className="p-6">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3 dark:border-rose-900/70 dark:bg-rose-950/40">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div className="space-y-1 text-xs text-rose-900 dark:text-rose-200">
                  <div className="font-semibold">
                    Chưa thể tạo khuyến nghị hỗ trợ quyết định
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
              {/* Thẻ giải thích chiều rủi ro */}
              <Card className="overflow-hidden border-[#2563EB]/20 bg-gradient-to-br from-[#1D4ED8] to-[#2563EB] text-white dark:border-blue-800">
                <CardContent className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-blue-100 border border-white/20">
                      <Scale className="h-3.5 w-3.5 text-teal-300" />
                      {advisorResult.tradeType === "import"
                        ? "Góc nhìn Doanh nghiệp Nhập khẩu"
                        : "Góc nhìn Doanh nghiệp Xuất khẩu"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-blue-100 tabular-nums">
                      <CalendarClock className="h-3.5 w-3.5 text-teal-300" />
                      {advisorResult.daysUntilPayment < 0
                        ? `Quá hạn ${Math.abs(advisorResult.daysUntilPayment)} ngày`
                        : `Còn ${advisorResult.daysUntilPayment} ngày đến hạn`}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold tracking-tight">
                      {advisorResult.directionExplanation.headline}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-blue-100/90">
                      {advisorResult.directionExplanation.explanation}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-white/15 pt-4 text-xs">
                    <div className="rounded-xl bg-white/10 px-3.5 py-2.5 border border-white/15">
                      <div className="text-amber-300 font-semibold">
                        Chiều biến động bất lợi
                      </div>
                      <div className="mt-1 text-blue-50">
                        {advisorResult.directionExplanation.adverseDirectionLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/10 px-3.5 py-2.5 border border-white/15">
                      <div className="text-teal-300 font-semibold">
                        Chiều biến động thuận lợi
                      </div>
                      <div className="mt-1 text-blue-50">
                        {advisorResult.directionExplanation.favorableDirectionLabel}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 3 thẻ tóm tắt kịch bản thử nghiệm */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card className="p-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Mức hiện tại (0%)
                  </div>
                  <div className="mt-1.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {formatVnd(advisorResult.baselineVnd)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatCurrencyAmount(
                      advisorResult.contractValue,
                      advisorResult.currency
                    )}
                  </div>
                </Card>

                <Card className="p-4 border-amber-200 bg-amber-50/40 dark:border-amber-800/70 dark:bg-amber-950/35">
                  <div className="text-xs font-medium text-slate-600 dark:text-amber-200">
                    Kịch bản thử nghiệm (
                    {formatPercentVi(
                      advisorResult.adverseModerateScenario.shockPercent,
                      { decimals: 0 }
                    )}
                    )
                  </div>
                  <div className="mt-1.5 text-lg font-semibold tracking-tight text-amber-900 dark:text-amber-300 tabular-nums whitespace-nowrap">
                    {advisorResult.adverseModerateScenario.differenceVnd > 0
                      ? "+"
                      : ""}
                    {formatVnd(
                      advisorResult.adverseModerateScenario.differenceVnd
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    Tổng:{" "}
                    {formatVnd(advisorResult.adverseModerateScenario.revisedVnd)}
                  </div>
                </Card>

                <Card className="p-4 border-red-200 bg-[#FEF2F2]/60 dark:border-red-900/70 dark:bg-red-950/35">
                  <div className="text-xs font-medium text-slate-600 dark:text-red-200">
                    Kịch bản thử nghiệm (
                    {formatPercentVi(
                      advisorResult.adverseSevereScenario.shockPercent,
                      { decimals: 0 }
                    )}
                    )
                  </div>
                  <div className="mt-1.5 text-lg font-semibold tracking-tight text-[#EF4444] dark:text-red-300 tabular-nums whitespace-nowrap">
                    {advisorResult.adverseSevereScenario.differenceVnd > 0
                      ? "+"
                      : ""}
                    {formatVnd(
                      advisorResult.adverseSevereScenario.differenceVnd
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    Tổng:{" "}
                    {formatVnd(advisorResult.adverseSevereScenario.revisedVnd)}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Đề xuất phân bổ Forward / Spot */}
      {advisorResult.ok && (
        <ActionSplitProposalCard
          tradeType={advisorResult.tradeType}
          currency={advisorResult.currency}
          foreignAmount={advisorResult.contractValue}
          baselineRate={advisorResult.currentReferenceRate}
          shockPercent={advisorResult.adverseModerateScenario.shockPercent}
          primaryActionHref="/contracts"
          primaryActionLabel="Quản lý hợp đồng phòng vệ"
        />
      )}

      {/* Danh sách 5 khuyến nghị dạng Tóm tắt trước – Chi tiết mở sau (Accordion) */}
      {advisorResult.ok && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Việc cần làm được đề xuất ({advisorResult.recommendations.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đọc nhanh tóm tắt từng hành động, bấm mở để xem phép tính và giả định chi tiết.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleToggleAll}
              >
                {allExpanded ? "Thu gọn tất cả" : "Mở tất cả chi tiết"}
              </Button>
              <LinkButton
                href="/contracts"
                size="sm"
                variant="secondary"
                leftIcon={<FileText className="h-3.5 w-3.5" />}
              >
                Danh sách hợp đồng
              </LinkButton>
            </div>
          </div>

          <div className="space-y-3">
            {advisorResult.recommendations.map((rec) => (
              <RecommendationAccordionCard
                key={rec.id}
                rec={rec}
                tradeType={advisorResult.tradeType}
                expanded={Boolean(expandedIds[rec.id])}
                onToggle={() => toggleCard(rec.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
