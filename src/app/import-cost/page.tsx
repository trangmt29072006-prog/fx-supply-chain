"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
import { HsCodeLookupPanel } from "@/components/import-cost/HsCodeLookupPanel";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { FormField, Input, Select } from "@/components/ui/Form";
import {
  calculateImportCost,
  formatExchangeRate,
  formatVnd,
  IMPORT_COST_MVP_DISCLAIMER,
  type CostCurrencyMode,
  type ImportTaxInputMode,
} from "@/lib/calculations";
import { useFxLatestRates } from "@/hooks/useFxRates";
import { formatObservationDateVi } from "@/lib/fx/client";
import { cn } from "@/lib/utils";

const SUPPORTED_IMPORT_PAIRS = [
  "USD/VND",
  "EUR/VND",
  "CNY/VND",
  "JPY/VND",
  "KRW/VND",
];

function parseNumericField(raw: string, allowEmptyAsZero = false): number {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return allowEmptyAsZero ? 0 : Number.NaN;
  return Number(cleaned);
}

function ImportCostContent() {
  const searchParams = useSearchParams();
  const activeDemoScenario = React.useMemo(
    () => getDemoScenarioById(searchParams.get("demo")),
    [searchParams]
  );

  const liveRatesHook = useFxLatestRates(SUPPORTED_IMPORT_PAIRS);

  const [productName, setProductName] = React.useState(
    activeDemoScenario?.productName ?? "Linh kiện bảng mạch công nghiệp"
  );
  const [contractCurrency, setContractCurrency] = React.useState<string>(
    activeDemoScenario?.currency ?? "USD"
  );
  const [contractValue, setContractValue] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.contractValue) : "85000"
  );
  const [exchangeRate, setExchangeRate] = React.useState(
    activeDemoScenario
      ? String(activeDemoScenario.referenceRateFallback)
      : "26016"
  );
  const [shippingCost, setShippingCost] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.shippingCostVnd) : "95000000"
  );
  const [shippingCurrency, setShippingCurrency] =
    React.useState<CostCurrencyMode>("VND");
  const [insuranceCost, setInsuranceCost] = React.useState(
    activeDemoScenario
      ? String(activeDemoScenario.insuranceCostVnd)
      : "18000000"
  );
  const [insuranceCurrency, setInsuranceCurrency] =
    React.useState<CostCurrencyMode>("VND");
  const [importTax, setImportTax] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.importTaxVnd) : "110000000"
  );
  const [importTaxMode, setImportTaxMode] =
    React.useState<ImportTaxInputMode>("VND");
  const [otherCosts, setOtherCosts] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.otherCostsVnd) : "42000000"
  );
  const [quantity, setQuantity] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.quantity) : "500"
  );
  const [budgetVnd, setBudgetVnd] = React.useState(
    activeDemoScenario ? String(activeDemoScenario.budgetVnd) : "2500000000"
  );

  React.useEffect(() => {
    if (!activeDemoScenario) return;
    setProductName(activeDemoScenario.productName);
    setContractCurrency(activeDemoScenario.currency);
    setContractValue(String(activeDemoScenario.contractValue));
    setExchangeRate(String(activeDemoScenario.referenceRateFallback));
    setShippingCost(String(activeDemoScenario.shippingCostVnd));
    setShippingCurrency("VND");
    setInsuranceCost(String(activeDemoScenario.insuranceCostVnd));
    setInsuranceCurrency("VND");
    setImportTax(String(activeDemoScenario.importTaxVnd));
    setImportTaxMode("VND");
    setOtherCosts(String(activeDemoScenario.otherCostsVnd));
    setQuantity(String(activeDemoScenario.quantity));
    setBudgetVnd(String(activeDemoScenario.budgetVnd));
  }, [activeDemoScenario]);

  const activeLiveQuote = React.useMemo(() => {
    const pair = `${contractCurrency}/VND`;
    return (
      liveRatesHook.data?.quotes.find(
        (q) => q.pair === pair && q.status === "available" && q.rate !== null
      ) ?? null
    );
  }, [liveRatesHook.data, contractCurrency]);

  const [appliedHsNote, setAppliedHsNote] = React.useState<string | null>(null);

  const handleApplyHsTariff = (payload: {
    hsCode: string;
    productName: string;
    tariffPercent: number;
    regimeLabel: string;
  }) => {
    setProductName(payload.productName);
    setImportTaxMode("PERCENT");
    setImportTax(String(payload.tariffPercent));
    setAppliedHsNote(
      `Đã áp dụng HS ${payload.hsCode} (${payload.regimeLabel}: ${payload.tariffPercent}% thuế nhập khẩu)`
    );
  };

  const handleApplyLiveReferenceRate = () => {
    if (activeLiveQuote && activeLiveQuote.rate !== null) {
      setExchangeRate(String(activeLiveQuote.rate));
    }
  };

  const handleCurrencyChange = (nextCurrency: string) => {
    setContractCurrency(nextCurrency);
    const matched = liveRatesHook.data?.quotes.find(
      (q) =>
        q.pair === `${nextCurrency}/VND` &&
        q.status === "available" &&
        q.rate !== null
    );
    if (matched && matched.rate !== null) {
      setExchangeRate(String(matched.rate));
    }
  };

  const handleReset = () => {
    setProductName("Linh kiện bảng mạch công nghiệp");
    setContractCurrency("USD");
    setContractValue("85000");
    setExchangeRate(
      activeLiveQuote && activeLiveQuote.pair === "USD/VND" && activeLiveQuote.rate
        ? String(activeLiveQuote.rate)
        : "26016"
    );
    setShippingCost("95000000");
    setShippingCurrency("VND");
    setInsuranceCost("18000000");
    setInsuranceCurrency("VND");
    setImportTax("110000000");
    setImportTaxMode("VND");
    setOtherCosts("42000000");
    setQuantity("500");
    setBudgetVnd("2500000000");
  };

  const calcResult = React.useMemo(() => {
    const parsedBudget =
      budgetVnd.trim() === "" ? null : parseNumericField(budgetVnd, false);

    return calculateImportCost({
      productName,
      contractCurrency,
      contractValue: parseNumericField(contractValue, false),
      exchangeRate: parseNumericField(exchangeRate, false),
      shippingCost: parseNumericField(shippingCost, true),
      shippingCurrency,
      insuranceCost: parseNumericField(insuranceCost, true),
      insuranceCurrency,
      importTax: parseNumericField(importTax, true),
      importTaxMode,
      otherCosts: parseNumericField(otherCosts, true),
      quantity: parseNumericField(quantity, false),
      budgetVnd: parsedBudget,
    });
  }, [
    productName,
    contractCurrency,
    contractValue,
    exchangeRate,
    shippingCost,
    shippingCurrency,
    insuranceCost,
    insuranceCurrency,
    importTax,
    importTaxMode,
    otherCosts,
    quantity,
    budgetVnd,
  ]);

  const fieldError = (field: string): string | undefined => {
    if (calcResult.ok) return undefined;
    return calcResult.errors.find((e) => e.field === field)?.message;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tính chi phí nhập khẩu (Landed Cost)"
        description="Ước tính tổng giá vốn lô hàng nhập khẩu bằng VND, đơn giá trên từng đơn vị sản phẩm, cơ cấu chi phí và so sánh với ngân sách dự kiến."
        breadcrumbs={[{ label: "Chi phí nhập khẩu" }]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Bộ tính toán hoạt động
            </Badge>
            {activeDemoScenario && (
              <DemoBadge
                label={`Kịch bản DEMO: ${activeDemoScenario.title}`}
              />
            )}
          </div>
        }
      />

      {/* Thông báo bắt buộc MVP: thuế & vận chuyển do người dùng nhập, không phải tính thuế hải quan chính thức */}
      <div
        className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-amber-950"
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="text-xs sm:text-sm leading-relaxed">
          <strong className="font-semibold">Tuyên bố phạm vi MVP: </strong>
          <span>{IMPORT_COST_MVP_DISCLAIMER}</span>
        </div>
      </div>

      {/* Tra cứu nhanh mã HS & Thuế suất nhập khẩu (tham khảo) */}
      <HsCodeLookupPanel onApplyTariff={handleApplyHsTariff} />
      {appliedHsNote && (
        <div className="rounded-lg border border-teal-200 bg-teal-50/80 px-4 py-2 text-xs font-medium text-teal-900">
          {appliedHsNote}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Cột trái: Biểu mẫu thông số lô hàng */}
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Thông số lô hàng nhập khẩu</CardTitle>
              <CardDescription className="mt-1">
                Kết quả bên phải tự động tính toán theo thời gian thực khi bạn thay đổi thông số.
              </CardDescription>
            </div>
            <Badge variant="navy">Đầu vào kiểm chứng chặt</Badge>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Tên sản phẩm / Lô hàng"
                htmlFor="ic-product-name"
                required
                error={fieldError("productName")}
                className="sm:col-span-2"
              >
                <Input
                  id="ic-product-name"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="VD: Linh kiện bảng mạch công nghiệp"
                />
              </FormField>

              <FormField
                label="Đồng tiền hợp đồng"
                htmlFor="ic-currency"
                required
              >
                <Select
                  id="ic-currency"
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
                label={`Giá trị hợp đồng (${contractCurrency})`}
                htmlFor="ic-contract-value"
                required
                error={fieldError("contractValue")}
              >
                <Input
                  id="ic-contract-value"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={contractValue}
                  onChange={(e) => setContractValue(e.target.value)}
                />
              </FormField>

              <FormField
                label={`Tỷ giá quy đổi (VND / 1 ${contractCurrency})`}
                htmlFor="ic-fx-rate"
                required
                error={fieldError("exchangeRate")}
                helperText={
                  activeLiveQuote
                    ? `Tham chiếu Frankfurter v2 (${formatObservationDateVi(activeLiveQuote.observationDate)}): ${formatExchangeRate(activeLiveQuote.rate ?? 0, "VND")} ₫`
                    : "Nhập tỷ giá hợp đồng hoặc tỷ giá tham chiếu bạn muốn dùng."
                }
                className="sm:col-span-2"
              >
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="ic-fx-rate"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums flex-1"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-10 shrink-0 whitespace-nowrap"
                    disabled={!activeLiveQuote}
                    onClick={handleApplyLiveReferenceRate}
                    leftIcon={
                      liveRatesHook.loading ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    Dùng tỷ giá tham chiếu API v2
                  </Button>
                </div>
              </FormField>

              {/* Cước vận chuyển */}
              <FormField
                label={`Chi phí vận chuyển (${shippingCurrency === "VND" ? "VND" : contractCurrency})`}
                htmlFor="ic-shipping"
                error={fieldError("shippingCost")}
                helperText="Giá trị do người dùng tự nhập."
              >
                <div className="flex gap-2">
                  <Input
                    id="ic-shipping"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums flex-1"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                  />
                  <Select
                    value={shippingCurrency}
                    onChange={(e) =>
                      setShippingCurrency(e.target.value as CostCurrencyMode)
                    }
                    className="w-24 shrink-0"
                    aria-label="Đơn vị chi phí vận chuyển"
                  >
                    <option value="VND">VND</option>
                    <option value="CONTRACT">{contractCurrency}</option>
                  </Select>
                </div>
              </FormField>

              {/* Bảo hiểm */}
              <FormField
                label={`Chi phí bảo hiểm (${insuranceCurrency === "VND" ? "VND" : contractCurrency})`}
                htmlFor="ic-insurance"
                error={fieldError("insuranceCost")}
                helperText="Giá trị do người dùng tự nhập."
              >
                <div className="flex gap-2">
                  <Input
                    id="ic-insurance"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums flex-1"
                    value={insuranceCost}
                    onChange={(e) => setInsuranceCost(e.target.value)}
                  />
                  <Select
                    value={insuranceCurrency}
                    onChange={(e) =>
                      setInsuranceCurrency(e.target.value as CostCurrencyMode)
                    }
                    className="w-24 shrink-0"
                    aria-label="Đơn vị bảo hiểm"
                  >
                    <option value="VND">VND</option>
                    <option value="CONTRACT">{contractCurrency}</option>
                  </Select>
                </div>
              </FormField>

              {/* Thuế nhập khẩu (người dùng nhập) */}
              <FormField
                label={`Thuế nhập khẩu ước tính (${importTaxMode === "VND" ? "VND" : "% tiền hàng"})`}
                htmlFor="ic-tax"
                error={fieldError("importTax")}
                helperText="Ước tính nội bộ do người dùng nhập — không phải tờ khai hải quan."
              >
                <div className="flex gap-2">
                  <Input
                    id="ic-tax"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums flex-1"
                    value={importTax}
                    onChange={(e) => setImportTax(e.target.value)}
                  />
                  <Select
                    value={importTaxMode}
                    onChange={(e) =>
                      setImportTaxMode(e.target.value as ImportTaxInputMode)
                    }
                    className="w-24 shrink-0"
                    aria-label="Cách nhập thuế nhập khẩu"
                  >
                    <option value="VND">VND</option>
                    <option value="PERCENT">%</option>
                  </Select>
                </div>
              </FormField>

              {/* Chi phí khác */}
              <FormField
                label="Chi phí khác (VND)"
                htmlFor="ic-other"
                error={fieldError("otherCosts")}
                helperText="Phí cảng, nâng hạ, hải quan, vận chuyển nội địa."
              >
                <Input
                  id="ic-other"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={otherCosts}
                  onChange={(e) => setOtherCosts(e.target.value)}
                />
              </FormField>

              {/* Số lượng */}
              <FormField
                label="Số lượng sản phẩm (đơn vị)"
                htmlFor="ic-quantity"
                required
                error={fieldError("quantity")}
              >
                <Input
                  id="ic-quantity"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </FormField>

              {/* Ngân sách dự kiến */}
              <FormField
                label="Ngân sách dự kiến (VND — tùy chọn)"
                htmlFor="ic-budget"
                error={fieldError("budgetVnd")}
                helperText="Để trống nếu không cần so sánh ngân sách."
              >
                <Input
                  id="ic-budget"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={budgetVnd}
                  onChange={(e) => setBudgetVnd(e.target.value)}
                  placeholder="VD: 2500000000"
                />
              </FormField>
            </div>
          </CardContent>

          <CardFooter className="flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={handleReset}
            >
              Khôi phục thông số mẫu
            </Button>
            <span className="text-xs text-slate-500">
              {calcResult.ok
                ? "Tất cả thông số hợp lệ — đã cập nhật bảng phân rã."
                : "Vui lòng kiểm tra các ô nhập báo lỗi màu đỏ."}
            </span>
          </CardFooter>
        </Card>

        {/* Cột phải: Kết quả tính toán, phân rã chi phí và so sánh ngân sách */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Kết quả ước tính giá vốn</CardTitle>
                <Badge variant="teal">Tính toán trực tiếp</Badge>
              </div>
              <CardDescription className="mt-1">
                Hiển thị đầy đủ tổng chi phí, giá vốn đơn vị, so sánh ngân sách và công thức từng khoản mục.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {!calcResult.ok ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                <div className="space-y-1 text-xs text-rose-900">
                  <div className="font-semibold">
                    Chưa thể tính chi phí nhập khẩu
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {calcResult.errors.map((err, idx) => (
                      <li key={`${err.field}-${idx}`}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <>
                {/* Thẻ tổng chi phí nhập khẩu & đơn giá */}
                <div className="rounded-2xl bg-navy-900 p-5 text-white space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-300">
                        Tổng chi phí nhập khẩu ước tính
                      </span>
                      <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300 border border-teal-400/30">
                        {calcResult.contractCurrency} → VND
                      </span>
                    </div>
                    <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                      {formatVnd(calcResult.totalLandedCostVnd)}
                    </div>
                    <div className="mt-1 text-xs text-slate-400 truncate">
                      Lô hàng: {calcResult.productName}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-3.5">
                    <div>
                      <div className="text-[11px] text-slate-400">
                        Giá trị hàng (VND)
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                        {formatVnd(calcResult.productValueVnd)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">
                        Chi phí / 1 đơn vị ({calcResult.quantity.toLocaleString("vi-VN")} ĐV)
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-teal-300 tabular-nums">
                        {formatVnd(calcResult.costPerUnitVnd, {
                          decimals: calcResult.costPerUnitVnd % 1 === 0 ? 0 : 2,
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Thanh phân bổ cơ cấu giá vốn trực quan */}
                {calcResult.totalLandedCostVnd > 0 && (() => {
                  const total = calcResult.totalLandedCostVnd;
                  const segments = [
                    {
                      label: "Giá trị hàng",
                      value: calcResult.productValueVnd,
                      pct: (calcResult.productValueVnd / total) * 100,
                      color: "bg-navy-900",
                      dot: "bg-navy-900",
                    },
                    {
                      label: "Vận chuyển & BH",
                      value: calcResult.shippingCostVnd + calcResult.insuranceCostVnd,
                      pct: ((calcResult.shippingCostVnd + calcResult.insuranceCostVnd) / total) * 100,
                      color: "bg-teal-600",
                      dot: "bg-teal-600",
                    },
                    {
                      label: "Thuế NK",
                      value: calcResult.importTaxVnd,
                      pct: (calcResult.importTaxVnd / total) * 100,
                      color: "bg-amber-500",
                      dot: "bg-amber-500",
                    },
                    {
                      label: "Chi phí khác",
                      value: calcResult.otherCostsVnd,
                      pct: (calcResult.otherCostsVnd / total) * 100,
                      color: "bg-slate-400",
                      dot: "bg-slate-400",
                    },
                  ];
                  return (
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Cơ cấu tỷ trọng giá vốn
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          100% Landed Cost
                        </span>
                      </div>
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                        {segments.map((seg) => (
                          <div
                            key={seg.label}
                            className={cn(seg.color, "h-full transition-all duration-300")}
                            style={{ width: `${Math.max(seg.pct, 0)}%` }}
                            title={`${seg.label}: ${seg.pct.toFixed(1)}%`}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-0.5">
                        {segments.map((seg) => (
                          <div key={seg.label} className="flex items-center justify-between text-[11px]">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <span className={cn("h-2 w-2 rounded-full shrink-0", seg.dot)} />
                              {seg.label}
                            </span>
                            <span className="font-mono font-semibold text-navy-900 tabular-nums">
                              {seg.pct.toFixed(1)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Khối so sánh ngân sách */}
                {calcResult.budgetComparison && (
                  <div
                    className={cn(
                      "rounded-xl border p-4 space-y-2",
                      calcResult.budgetComparison.status === "over"
                        ? "border-rose-200 bg-rose-50/70 text-rose-950"
                        : calcResult.budgetComparison.status === "under"
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                          : "border-teal-200 bg-teal-50/70 text-teal-950"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        {calcResult.budgetComparison.status === "over" ? (
                          <AlertCircle className="h-4 w-4 text-rose-600" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        So sánh ngân sách dự kiến
                      </span>
                      <Badge
                        variant={
                          calcResult.budgetComparison.status === "over"
                            ? "danger"
                            : calcResult.budgetComparison.status === "under"
                              ? "success"
                              : "teal"
                        }
                      >
                        {calcResult.budgetComparison.status === "over"
                          ? "Vượt ngân sách"
                          : calcResult.budgetComparison.status === "under"
                            ? "Trong ngân sách"
                            : "Khớp ngân sách"}
                      </Badge>
                    </div>
                    <div className="text-xs leading-relaxed">
                      Ngân sách:{" "}
                      <strong className="font-mono tabular-nums">
                        {formatVnd(calcResult.budgetComparison.budgetVnd)}
                      </strong>{" "}
                      · {calcResult.budgetComparison.summary}
                    </div>
                  </div>
                )}

                {/* Phân rã chi phí chi tiết + công thức */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-navy-900">
                    <span>Bảng phân rã chi phí & Công thức</span>
                    <span className="text-slate-400 font-normal">
                      Tổng = 100%
                    </span>
                  </div>

                  {calcResult.breakdown.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800">
                            {item.label}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500 break-words">
                            {item.formula}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-semibold text-navy-900 tabular-nums">
                            {formatVnd(item.amountVnd)}
                          </div>
                          <div className="font-mono text-[11px] text-teal-700 tabular-nums">
                            {item.sharePercent.toLocaleString("vi-VN")}%
                          </div>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all duration-200"
                          style={{
                            width: `${Math.min(100, Math.max(0, item.sharePercent))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Công thức đơn giá */}
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] text-slate-600">
                  <strong className="text-navy-900">Công thức đơn giá: </strong>
                  <span className="font-mono">
                    {formatVnd(calcResult.totalLandedCostVnd)} ÷{" "}
                    {calcResult.quantity.toLocaleString("vi-VN")} ={" "}
                    {formatVnd(calcResult.costPerUnitVnd, {
                      decimals: calcResult.costPerUnitVnd % 1 === 0 ? 0 : 2,
                    })}
                    /đơn vị
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-amber-800 bg-amber-50/70 border border-amber-200/80 rounded-xl px-3.5 py-2.5">
                  {calcResult.disclaimer}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ImportCostPage() {
  return (
    <React.Suspense fallback={<LoadingState variant="page" />}>
      <ImportCostContent />
    </React.Suspense>
  );
}
