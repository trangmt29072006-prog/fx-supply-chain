"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Info,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge } from "@/components/ui/Badge";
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
import { DemoBadge } from "@/components/ui/Badge";

const ADVISOR_PAIRS = ["USD/VND", "EUR/VND", "CNY/VND", "JPY/VND", "KRW/VND"];

function parseNumeric(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

function priorityVariant(priority: AdvisorPriority) {
  if (priority === "Ưu tiên cao") return "danger" as const;
  if (priority === "Khuyến nghị") return "teal" as const;
  return "navy" as const;
}

export function FxAdvisorView() {
  const searchParams = useSearchParams();
  const initialContractId = searchParams.get("contractId") ?? "";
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
    activeDemoScenario?.currency ?? "USD"
  );
  const [contractValue, setContractValue] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.contractValue) : "85000"
  );
  const [paymentDate, setPaymentDate] = React.useState(
    activeDemoScenario?.paymentDate ?? "2027-01-26"
  );
  const [currentReferenceRate, setCurrentReferenceRate] = React.useState(
    activeDemoScenario
      ? String(activeDemoScenario.referenceRateFallback)
      : "26016"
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
    if (!initialContractId || appliedUrlContractRef.current || contracts.length === 0) {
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
      const liveQuote = liveRatesHook.data?.quotes.find(
        (q) => q.pair === `${found.currency}/VND` && q.status === "available" && q.rate !== null
      );
      setCurrentReferenceRate(
        String(liveQuote?.rate ?? found.budgetExchangeRate)
      );
    }
  }, [initialContractId, contracts, liveRatesHook.data]);

  const activeLiveQuote = React.useMemo(() => {
    const pair = `${currency}/VND`;
    return (
      liveRatesHook.data?.quotes.find(
        (q) => q.pair === pair && q.status === "available" && q.rate !== null
      ) ?? null
    );
  }, [liveRatesHook.data, currency]);

  const handleLoadFromContract = (contractId: string) => {
    setSelectedContractId(contractId);
    if (!contractId) return;
    const found = contracts.find((c) => c.id === contractId);
    if (!found) return;

    setTradeType(found.tradeType);
    setCurrency(found.currency);
    setContractValue(String(found.contractAmount));
    setPaymentDate(found.paymentDueDate);
    const liveQuote = liveRatesHook.data?.quotes.find(
      (q) =>
        q.pair === `${found.currency}/VND` &&
        q.status === "available" &&
        q.rate !== null
    );
    setCurrentReferenceRate(
      String(liveQuote?.rate ?? found.budgetExchangeRate)
    );
  };

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrency(nextCurrency);
    const matched = liveRatesHook.data?.quotes.find(
      (q) =>
        q.pair === `${nextCurrency}/VND` &&
        q.status === "available" &&
        q.rate !== null
    );
    if (matched && matched.rate !== null) {
      setCurrentReferenceRate(String(matched.rate));
    }
  };

  const handleUseLiveRate = () => {
    if (activeLiveQuote && activeLiveQuote.rate !== null) {
      setCurrentReferenceRate(String(activeLiveQuote.rate));
    }
  };

  const parsedValue = parseNumeric(contractValue);
  const parsedRate = parseNumeric(currentReferenceRate);

  // Chạy trước mô phỏng kịch bản từ Module 3 rồi truyền vào Trợ lý FX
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trợ lý hỗ trợ quyết định FX"
        description="Hệ thống hỗ trợ ra quyết định theo quy tắc minh bạch: kết hợp loại hình xuất/nhập khẩu, lịch thanh toán, tỷ giá tham chiếu và kết quả mô phỏng kịch bản."
        breadcrumbs={[{ label: "Trợ lý tư vấn FX" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Động cơ quy tắc minh bạch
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
        className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3.5 text-amber-950"
        role="note"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p className="text-xs sm:text-sm leading-relaxed">
          {FX_ADVISOR_COMPLIANCE_NOTICE}
        </p>
      </div>

      {/* Bố cục 2 phần: Biểu mẫu thông số đầu vào + Giải thích chiều tác động & Kịch bản */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Thông số hợp đồng cần phân tích */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Thông số vị thế ngoại tệ</CardTitle>
              <CardDescription className="mt-1">
                Nhập trực tiếp hoặc nạp nhanh từ danh sách hợp đồng đã lưu.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Nạp nhanh từ hợp đồng đã lưu */}
            <FormField
              label="Nạp nhanh từ hợp đồng đã lưu (tùy chọn)"
              htmlFor="adv-contract-select"
            >
              <Select
                id="adv-contract-select"
                value={selectedContractId}
                onChange={(e) => handleLoadFromContract(e.target.value)}
              >
                <option value="">— Nhập thủ công thông số bên dưới —</option>
                {contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.contractReference} · {c.supplier} ({c.currency})
                  </option>
                ))}
              </Select>
            </FormField>

            {/* Phân loại Nhập khẩu / Xuất khẩu */}
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-700">
                Phân loại giao dịch <span className="text-rose-500">*</span>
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
                  className="font-mono tabular-nums"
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
                className="font-mono"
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
                  : "Tỷ giá tham chiếu dùng làm mức cơ sở mô phỏng."
              }
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="adv-rate"
                  type="text"
                  inputMode="decimal"
                  value={currentReferenceRate}
                  onChange={(e) => setCurrentReferenceRate(e.target.value)}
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
          </CardContent>
        </Card>

        {/* Cột phải: Giải thích cơ chế tác động tỷ giá + Tóm tắt kịch bản */}
        <div className="xl:col-span-7 space-y-6">
          {!advisorResult.ok ? (
            <Card className="p-6">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                <div className="space-y-1 text-xs text-rose-900">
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
              {/* Thẻ giải thích chiều rủi ro riêng cho Nhập khẩu hoặc Xuất khẩu */}
              <Card className="overflow-hidden border-navy-200 bg-gradient-to-r from-navy-900 to-navy-800 text-white">
                <CardContent className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-300 border border-teal-400/30">
                      <Scale className="h-3.5 w-3.5" />
                      {advisorResult.tradeType === "import"
                        ? "Góc nhìn Doanh nghiệp Nhập khẩu"
                        : "Góc nhìn Doanh nghiệp Xuất khẩu"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-mono">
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
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">
                      {advisorResult.directionExplanation.explanation}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-white/15 pt-4 text-xs">
                    <div className="rounded-xl bg-white/8 px-3.5 py-2.5 border border-white/10">
                      <div className="text-amber-300 font-semibold">
                        Chiều biến động bất lợi
                      </div>
                      <div className="mt-1 text-slate-200">
                        {advisorResult.directionExplanation.adverseDirectionLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/8 px-3.5 py-2.5 border border-white/10">
                      <div className="text-teal-300 font-semibold">
                        Chiều biến động thuận lợi
                      </div>
                      <div className="mt-1 text-slate-200">
                        {advisorResult.directionExplanation.favorableDirectionLabel}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Tóm tắt số liệu đầu vào từ kết quả mô phỏng kịch bản */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card className="p-4">
                  <div className="text-xs text-slate-500">
                    Quy đổi cơ sở (0%)
                  </div>
                  <div className="mt-1.5 font-mono text-base font-bold text-navy-900 tabular-nums whitespace-nowrap">
                    {formatVnd(advisorResult.baselineVnd)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 font-mono">
                    {formatCurrencyAmount(
                      advisorResult.contractValue,
                      advisorResult.currency
                    )}
                  </div>
                </Card>

                <Card className="p-4 border-amber-200 bg-amber-50/40">
                  <div className="text-xs text-slate-600">
                    Bất lợi vừa (
                    {formatPercentVi(
                      advisorResult.adverseModerateScenario.shockPercent,
                      { decimals: 0 }
                    )}
                    )
                  </div>
                  <div className="mt-1.5 font-mono text-base font-bold text-amber-900 tabular-nums whitespace-nowrap">
                    {advisorResult.adverseModerateScenario.differenceVnd > 0
                      ? "+"
                      : ""}
                    {formatVnd(
                      advisorResult.adverseModerateScenario.differenceVnd
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600 font-mono">
                    Tổng:{" "}
                    {formatVnd(advisorResult.adverseModerateScenario.revisedVnd)}
                  </div>
                </Card>

                <Card className="p-4 border-rose-200 bg-rose-50/40">
                  <div className="text-xs text-slate-600">
                    Bất lợi mạnh (
                    {formatPercentVi(
                      advisorResult.adverseSevereScenario.shockPercent,
                      { decimals: 0 }
                    )}
                    )
                  </div>
                  <div className="mt-1.5 font-mono text-base font-bold text-rose-700 tabular-nums whitespace-nowrap">
                    {advisorResult.adverseSevereScenario.differenceVnd > 0
                      ? "+"
                      : ""}
                    {formatVnd(
                      advisorResult.adverseSevereScenario.differenceVnd
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600 font-mono">
                    Tổng:{" "}
                    {formatVnd(advisorResult.adverseSevereScenario.revisedVnd)}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Danh sách 5 khuyến nghị thực tế minh bạch đầy đủ 4 thành phần */}
      {advisorResult.ok && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Khuyến nghị hành động theo quy tắc minh bạch (
                {advisorResult.recommendations.length} hạng mục)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mỗi khuyến nghị đều trình bày rõ điều kiện kích hoạt, cơ sở tài chính, phép tính hỗ trợ và các giới hạn/giả định đi kèm.
              </p>
            </div>
            <LinkButton
              href="/contracts"
              size="sm"
              variant="secondary"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
            >
              Xem danh sách hợp đồng
            </LinkButton>
          </div>

          <div className="space-y-4">
            {advisorResult.recommendations.map((rec, index) => (
              <Card key={rec.id} className="overflow-hidden">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={priorityVariant(rec.priority)} dot>
                          {rec.priority}
                        </Badge>
                        <Badge variant="neutral">{rec.categoryLabel}</Badge>
                        <span className="font-mono text-[11px] text-slate-400">
                          Quy tắc #{index + 1}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-navy-900">
                        {rec.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {rec.summary}
                      </p>
                    </div>
                  </div>

                  {/* 4 thành phần bắt buộc của từng khuyến nghị */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                        <span>1. Điều kiện kích hoạt</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">
                        {rec.triggerCondition}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                        <ShieldCheck className="h-3.5 w-3.5 text-navy-700" />
                        <span>2. Cơ sở phân tích tài chính</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700">
                        {rec.financialReasoning}
                      </p>
                    </div>

                    <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                        <Calculator className="h-3.5 w-3.5 text-teal-700" />
                        <span>3. Phép tính hỗ trợ</span>
                      </div>
                      <p className="font-mono text-[11px] leading-relaxed text-teal-950">
                        {rec.supportingCalculation}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950">
                        <Info className="h-3.5 w-3.5 text-amber-700" />
                        <span>4. Giới hạn & Giả định</span>
                      </div>
                      <p className="text-xs leading-relaxed text-amber-950/90">
                        {rec.limitationsAndAssumptions}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
