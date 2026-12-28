"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Search,
  Shield,
  Ship,
} from "lucide-react";
import { PageHeader } from "@/components/navigation/PageHeader";
import { Badge, DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Form";
import { LoadingState } from "@/components/ui/States";
import {
  calculateImportCost,
  formatExchangeRate,
  formatVnd,
  IMPORT_COST_MVP_DISCLAIMER,
  roundVnd,
  type CostCurrencyMode,
  type ImportTaxInputMode,
} from "@/lib/calculations";
import { HS_CODE_PRESETS } from "@/data/hsCodes";
import { getDemoScenarioById } from "@/lib/demo/presentationMode";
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

const UNIT_OPTIONS = [
  "Tấn (Tons)",
  "Bộ (Sets)",
  "Chiếc (Pcs)",
  "Cuộn (Rolls)",
  "Thùng (Cartons)",
  "Phuy (Drums)",
] as const;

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

  // Thẻ 1: Chọn mã HS & Thuế
  const [selectedHsCode, setSelectedHsCode] = React.useState<string>("3901.20");
  const [hsSearch, setHsSearch] = React.useState<string>("");
  const [productName, setProductName] = React.useState<string>(
    activeDemoScenario?.productName ?? HS_CODE_PRESETS[0].productName
  );
  const [importTax, setImportTax] = React.useState<string>(
    activeDemoScenario
      ? String(activeDemoScenario.importTaxVnd)
      : String(HS_CODE_PRESETS[0].mfnDutyPercent)
  );
  const [importTaxMode, setImportTaxMode] = React.useState<ImportTaxInputMode>(
    activeDemoScenario ? "VND" : "PERCENT"
  );

  // Thẻ 2: Giá trị đơn hàng + công tắc Live FX
  const [contractCurrency, setContractCurrency] = React.useState<string>(
    activeDemoScenario?.currency ?? "USD"
  );
  const [contractValue, setContractValue] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.contractValue) : "95200"
  );
  const [quantity, setQuantity] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.quantity) : "500"
  );
  const [unitLabel, setUnitLabel] = React.useState<string>(
    HS_CODE_PRESETS[0].defaultUnit
  );
  const [useLiveFx, setUseLiveFx] = React.useState<boolean>(true);
  const [manualExchangeRate, setManualExchangeRate] = React.useState<string>(
    activeDemoScenario
      ? String(activeDemoScenario.referenceRateFallback)
      : "26016"
  );

  // Thẻ 3: Vận chuyển & Bảo hiểm + Phí khác + Ngân sách tùy chọn
  const [shippingCost, setShippingCost] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.shippingCostVnd) : "3800"
  );
  const [shippingCurrency, setShippingCurrency] =
    React.useState<CostCurrencyMode>(activeDemoScenario ? "VND" : "CONTRACT");
  const [insuranceCost, setInsuranceCost] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.insuranceCostVnd) : "250"
  );
  const [insuranceCurrency, setInsuranceCurrency] =
    React.useState<CostCurrencyMode>(activeDemoScenario ? "VND" : "CONTRACT");
  const [localLogisticsVnd, setLocalLogisticsVnd] = React.useState<string>(
    activeDemoScenario
      ? String(Math.round(activeDemoScenario.otherCostsVnd * 0.6))
      : "18500000"
  );
  const [customsFeeVnd, setCustomsFeeVnd] = React.useState<string>(
    activeDemoScenario
      ? String(Math.round(activeDemoScenario.otherCostsVnd * 0.4))
      : "12000000"
  );
  const [budgetVnd, setBudgetVnd] = React.useState<string>(
    activeDemoScenario ? String(activeDemoScenario.budgetVnd) : "2700000000"
  );

  React.useEffect(() => {
    if (!activeDemoScenario) return;
    setSelectedHsCode("custom");
    setProductName(activeDemoScenario.productName);
    setContractCurrency(activeDemoScenario.currency);
    setContractValue(String(activeDemoScenario.contractValue));
    setManualExchangeRate(String(activeDemoScenario.referenceRateFallback));
    setUseLiveFx(false);
    setShippingCost(String(activeDemoScenario.shippingCostVnd));
    setShippingCurrency("VND");
    setInsuranceCost(String(activeDemoScenario.insuranceCostVnd));
    setInsuranceCurrency("VND");
    setImportTax(String(activeDemoScenario.importTaxVnd));
    setImportTaxMode("VND");
    const localPart = Math.round(activeDemoScenario.otherCostsVnd * 0.6);
    setLocalLogisticsVnd(String(localPart));
    setCustomsFeeVnd(String(activeDemoScenario.otherCostsVnd - localPart));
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

  const effectiveExchangeRateStr =
    useLiveFx && activeLiveQuote?.rate
      ? String(activeLiveQuote.rate)
      : manualExchangeRate;

  const activeHsPreset = React.useMemo(
    () => HS_CODE_PRESETS.find((h) => h.code === selectedHsCode) ?? null,
    [selectedHsCode]
  );

  const filteredHsPresets = React.useMemo(() => {
    const q = hsSearch.trim().toLowerCase();
    if (!q) return HS_CODE_PRESETS;
    return HS_CODE_PRESETS.filter(
      (h) =>
        h.code.toLowerCase().includes(q) ||
        h.label.toLowerCase().includes(q) ||
        h.description.toLowerCase().includes(q)
    );
  }, [hsSearch]);

  const handleSelectHsCode = (code: string) => {
    setSelectedHsCode(code);
    const preset = HS_CODE_PRESETS.find((h) => h.code === code);
    if (preset) {
      setProductName(preset.productName);
      setImportTaxMode("PERCENT");
      setImportTax(String(preset.mfnDutyPercent));
      setUnitLabel(preset.defaultUnit);
    }
  };

  const handleToggleLiveFx = () => {
    setUseLiveFx((prev) => {
      const next = !prev;
      if (!next && activeLiveQuote?.rate) {
        setManualExchangeRate(String(activeLiveQuote.rate));
      }
      return next;
    });
  };

  const handleReset = () => {
    const first = HS_CODE_PRESETS[0];
    setSelectedHsCode(first.code);
    setHsSearch("");
    setProductName(first.productName);
    setContractCurrency("USD");
    setContractValue("95200");
    setQuantity("500");
    setUnitLabel(first.defaultUnit);
    setUseLiveFx(true);
    setManualExchangeRate(
      activeLiveQuote?.rate ? String(activeLiveQuote.rate) : "26016"
    );
    setShippingCost("3800");
    setShippingCurrency("CONTRACT");
    setInsuranceCost("250");
    setInsuranceCurrency("CONTRACT");
    setImportTax(String(first.mfnDutyPercent));
    setImportTaxMode("PERCENT");
    setLocalLogisticsVnd("18500000");
    setCustomsFeeVnd("12000000");
    setBudgetVnd("2700000000");
  };

  const parsedLocalFee = parseNumericField(localLogisticsVnd, true);
  const parsedCustomsFee = parseNumericField(customsFeeVnd, true);
  const combinedOtherCosts =
    parsedLocalFee < 0 || parsedCustomsFee < 0
      ? Math.min(parsedLocalFee, parsedCustomsFee)
      : parsedLocalFee + parsedCustomsFee;

  const calcResult = React.useMemo(() => {
    const parsedBudget =
      budgetVnd.trim() === "" ? null : parseNumericField(budgetVnd, false);

    return calculateImportCost({
      productName,
      contractCurrency,
      contractValue: parseNumericField(contractValue, false),
      exchangeRate: parseNumericField(effectiveExchangeRateStr, false),
      shippingCost: parseNumericField(shippingCost, true),
      shippingCurrency,
      insuranceCost: parseNumericField(insuranceCost, true),
      insuranceCurrency,
      importTax: parseNumericField(importTax, true),
      importTaxMode,
      otherCosts: combinedOtherCosts,
      quantity: parseNumericField(quantity, false),
      budgetVnd: parsedBudget,
    });
  }, [
    productName,
    contractCurrency,
    contractValue,
    effectiveExchangeRateStr,
    shippingCost,
    shippingCurrency,
    insuranceCost,
    insuranceCurrency,
    importTax,
    importTaxMode,
    combinedOtherCosts,
    quantity,
    budgetVnd,
  ]);

  const fieldError = (field: string): string | undefined => {
    if (calcResult.ok) return undefined;
    return calcResult.errors.find((e) => e.field === field)?.message;
  };

  // Quy đổi nhanh cước vận chuyển & bảo hiểm để hiển thị song song bên trong ô giống ảnh mockup
  const numericRate = parseNumericField(effectiveExchangeRateStr, false);
  const shippingPreviewVnd =
    Number.isFinite(numericRate) &&
    numericRate > 0 &&
    Number.isFinite(parseNumericField(shippingCost, true)) &&
    parseNumericField(shippingCost, true) >= 0
      ? shippingCurrency === "CONTRACT"
        ? roundVnd(parseNumericField(shippingCost, true) * numericRate)
        : roundVnd(parseNumericField(shippingCost, true))
      : null;

  const insurancePreviewVnd =
    Number.isFinite(numericRate) &&
    numericRate > 0 &&
    Number.isFinite(parseNumericField(insuranceCost, true)) &&
    parseNumericField(insuranceCost, true) >= 0
      ? insuranceCurrency === "CONTRACT"
        ? roundVnd(parseNumericField(insuranceCost, true) * numericRate)
        : roundVnd(parseNumericField(insuranceCost, true))
      : null;

  // Thanh tỷ trọng 4 màu: làm tròn theo phương pháp phần dư lớn nhất để tổng luôn đúng 100,0%
  const fourPartSummary = React.useMemo(() => {
    if (!calcResult.ok || calcResult.totalLandedCostVnd <= 0) return null;
    const total = calcResult.totalLandedCostVnd;
    const insuranceAndOther =
      calcResult.insuranceCostVnd + calcResult.otherCostsVnd;

    const rawAmounts = [
      calcResult.productValueVnd,
      calcResult.shippingCostVnd,
      calcResult.importTaxVnd,
      insuranceAndOther,
    ];

    const exactTenths = rawAmounts.map((part) => (part / total) * 1000);
    const floored = exactTenths.map((v) => Math.floor(v));
    let remainder = 1000 - floored.reduce((acc, v) => acc + v, 0);
    const order = exactTenths
      .map((v, idx) => ({ idx, frac: v - floored[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < order.length && remainder > 0; i++) {
      floored[order[i].idx] += 1;
      remainder -= 1;
    }
    const shares = floored.map((v) => Number((v / 10).toFixed(1)));

    return [
      {
        key: "product",
        label: "Giá hàng (FOB)",
        shortLabel: "Giá hàng",
        amountVnd: calcResult.productValueVnd,
        share: shares[0],
        color: "#2563EB",
        dotClass: "bg-[#2563EB]",
      },
      {
        key: "shipping",
        label: "Cước vận chuyển",
        shortLabel: "Vận chuyển",
        amountVnd: calcResult.shippingCostVnd,
        share: shares[1],
        color: "#0D9488",
        dotClass: "bg-[#0D9488]",
      },
      {
        key: "tax",
        label:
          importTaxMode === "PERCENT"
            ? `Thuế nhập khẩu (${importTax}%)`
            : "Thuế nhập khẩu",
        shortLabel: "Thuế NK",
        amountVnd: calcResult.importTaxVnd,
        share: shares[2],
        color: "#4F46E5",
        dotClass: "bg-indigo-600",
      },
      {
        key: "other",
        label: "Bảo hiểm & Phí khác",
        shortLabel: "Khác",
        amountVnd: insuranceAndOther,
        share: shares[3],
        color: "#F59E0B",
        dotClass: "bg-amber-500",
      },
    ];
  }, [calcResult, importTax, importTaxMode]);

  // Đường dẫn chuyển sang /risk-simulator mang theo đơn hàng vừa tính
  const simulatorHandoffHref = React.useMemo(() => {
    const params = new URLSearchParams({
      currency: contractCurrency,
      amount: contractValue.trim() || "0",
      rate: effectiveExchangeRateStr.trim() || "0",
      source: "import-cost",
    });
    if (productName.trim()) {
      params.set("product", productName.trim());
    }
    return `/risk-simulator?${params.toString()}`;
  }, [contractCurrency, contractValue, effectiveExchangeRateStr, productName]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tính giá vốn hàng nhập khẩu"
        description="Ước tính giá vốn về kho, thuế và logistics."
        breadcrumbs={[
          { label: "Tính giá vốn hàng nhập khẩu (Landed Cost)" },
        ]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal" dot>
              Công cụ tính trực tiếp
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
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={handleReset}
          >
            Đặt lại thông số mẫu
          </Button>
        }
      />

      {/* Thông báo minh bạch phạm vi MVP */}
      <div
        className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="text-xs leading-relaxed">
          <strong className="font-semibold">Tuyên bố phạm vi MVP: </strong>
          {IMPORT_COST_MVP_DISCLAIMER}
        </p>
      </div>

      {/* BỐ CỤC 2 CỘT RÕ RÀNG: Trái 3 thẻ đánh số · Phải thẻ Tổng hợp Sticky */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* CỘT TRÁI: 3 Thẻ nhập liệu đánh số */}
        <div className="xl:col-span-7 space-y-5">
          {/* THẺ 1: Chọn mã HS & Thuế */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white">
                  1
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Chọn mã HS &amp; Thuế
                </h2>
              </div>

              {activeHsPreset && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="teal">
                    Thuế NK tham khảo {activeHsPreset.mfnDutyPercent}%
                  </Badge>
                  <Badge variant="neutral">
                    VAT {activeHsPreset.vatPercent}% (Tham khảo)
                  </Badge>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={hsSearch}
                  onChange={(e) => setHsSearch(e.target.value)}
                  placeholder="Tìm mã HS..."
                  className="pl-9"
                  aria-label="Tra cứu mã HS"
                />
              </div>

              <div className="sm:col-span-7">
                <Select
                  id="ic-hs-select"
                  value={selectedHsCode}
                  onChange={(e) => handleSelectHsCode(e.target.value)}
                  aria-label="Chọn mã HS tham khảo"
                >
                  {filteredHsPresets.map((preset) => (
                    <option key={preset.code} value={preset.code}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="custom">Tự nhập tên sản phẩm &amp; thuế thủ công</option>
                </Select>
              </div>
            </div>

            {activeHsPreset && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mô tả tham khảo: {activeHsPreset.description}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <Label htmlFor="ic-product-name" required>
                  Tên sản phẩm / Lô hàng
                </Label>
                <Input
                  id="ic-product-name"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="VD: Hạt nhựa nguyên sinh HDPE"
                />
                {fieldError("productName") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("productName")}
                  </p>
                )}
              </div>

              <div className="sm:col-span-5">
                <Label htmlFor="ic-tax">
                  Thuế nhập khẩu ước tính ({importTaxMode === "PERCENT" ? "%" : "VND"})
                </Label>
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
                    aria-label="Đơn vị thuế nhập khẩu"
                  >
                    <option value="PERCENT">%</option>
                    <option value="VND">VND</option>
                  </Select>
                </div>
                {fieldError("importTax") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("importTax")}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* THẺ 2: Giá trị đơn hàng + công tắc Live FX */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white">
                2
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                2. Giá trị đơn hàng
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="ic-contract-value" required>
                  Trị giá hóa đơn (FOB)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="ic-contract-value"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums flex-1 min-w-0"
                    value={contractValue}
                    onChange={(e) => setContractValue(e.target.value)}
                  />
                  <Select
                    id="ic-currency"
                    value={contractCurrency}
                    onChange={(e) => setContractCurrency(e.target.value)}
                    className="w-24 shrink-0"
                    aria-label="Đồng tiền hợp đồng"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="CNY">CNY</option>
                    <option value="JPY">JPY</option>
                    <option value="KRW">KRW</option>
                  </Select>
                </div>
                {fieldError("contractValue") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("contractValue")}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="ic-quantity" required>
                  Số lượng &amp; Đơn vị
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="ic-quantity"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums w-28 shrink-0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                  <Select
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    className="flex-1 min-w-0 whitespace-nowrap"
                    aria-label="Đơn vị tính"
                  >
                    {UNIT_OPTIONS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </Select>
                </div>
                {fieldError("quantity") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("quantity")}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="ic-fx-rate" required>
                  Tỷ giá quy đổi ({contractCurrency} → VND)
                </Label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    id="ic-fx-rate"
                    type="text"
                    inputMode="decimal"
                    className="font-mono tabular-nums sm:max-w-[220px]"
                    value={effectiveExchangeRateStr}
                    disabled={useLiveFx && Boolean(activeLiveQuote?.rate)}
                    onChange={(e) => {
                      setUseLiveFx(false);
                      setManualExchangeRate(e.target.value);
                    }}
                  />

                  {/* Công tắc bật/tắt lấy tỷ giá Live Frankfurter API v2 */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={useLiveFx}
                      onClick={handleToggleLiveFx}
                      className={cn(
                        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                        useLiveFx
                          ? "bg-[#2563EB]"
                          : "bg-slate-300 dark:bg-slate-700"
                      )}
                      aria-label="Bật hoặc tắt tỷ giá tham chiếu trực tiếp"
                    >
                      <span
                        className={cn(
                          "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-2xs transition-transform",
                          useLiveFx ? "translate-x-4.5" : "translate-x-1"
                        )}
                      />
                    </button>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {useLiveFx
                        ? activeLiveQuote
                          ? `Live FX · Frankfurter v2 (${formatObservationDateVi(activeLiveQuote.observationDate)})`
                          : liveRatesHook.loading
                            ? "Đang tải tỷ giá Live..."
                            : "Live FX (dùng tỷ giá tay)"
                        : "Tỷ giá tự nhập thủ công"}
                    </span>
                  </div>
                </div>
                {fieldError("exchangeRate") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("exchangeRate")}
                  </p>
                )}
              </div>
            </div>

            {calcResult.ok && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-slate-50/90 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <span>Thành tiền FOB quy đổi:</span>
                <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatVnd(calcResult.productValueVnd)}
                </strong>
              </div>
            )}
          </Card>

          {/* THẺ 3: Vận chuyển & Bảo hiểm */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-[#2563EB] text-xs font-bold text-white">
                3
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                3. Vận chuyển &amp; Bảo hiểm
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-start">
              <div>
                <Label htmlFor="ic-shipping" className="whitespace-nowrap">
                  Cước vận chuyển quốc tế
                </Label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Ship className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="ic-shipping"
                      type="text"
                      inputMode="decimal"
                      className="pl-9 font-mono tabular-nums"
                      value={shippingCost}
                      onChange={(e) => setShippingCost(e.target.value)}
                    />
                  </div>
                  <Select
                    value={shippingCurrency}
                    onChange={(e) =>
                      setShippingCurrency(e.target.value as CostCurrencyMode)
                    }
                    className="w-20 shrink-0 px-2 text-xs"
                    aria-label="Đơn vị cước vận chuyển"
                  >
                    <option value="CONTRACT">{contractCurrency}</option>
                    <option value="VND">VND</option>
                  </Select>
                </div>
                {shippingPreviewVnd !== null && shippingCurrency === "CONTRACT" && (
                  <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Quy đổi tự động: {formatVnd(shippingPreviewVnd)}
                  </p>
                )}
                {fieldError("shippingCost") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("shippingCost")}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="ic-insurance" className="whitespace-nowrap">
                  Bảo hiểm hàng hải
                </Label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Shield className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="ic-insurance"
                      type="text"
                      inputMode="decimal"
                      className="pl-9 font-mono tabular-nums"
                      value={insuranceCost}
                      onChange={(e) => setInsuranceCost(e.target.value)}
                    />
                  </div>
                  <Select
                    value={insuranceCurrency}
                    onChange={(e) =>
                      setInsuranceCurrency(e.target.value as CostCurrencyMode)
                    }
                    className="w-20 shrink-0 px-2 text-xs"
                    aria-label="Đơn vị bảo hiểm"
                  >
                    <option value="CONTRACT">{contractCurrency}</option>
                    <option value="VND">VND</option>
                  </Select>
                </div>
                {insurancePreviewVnd !== null &&
                  insuranceCurrency === "CONTRACT" && (
                    <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Quy đổi tự động: {formatVnd(insurancePreviewVnd)}
                    </p>
                  )}
                {fieldError("insuranceCost") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("insuranceCost")}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="ic-local-charges">
                  Phí logistics &amp; Phí nội địa (VND)
                </Label>
                <Input
                  id="ic-local-charges"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={localLogisticsVnd}
                  onChange={(e) => setLocalLogisticsVnd(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="ic-customs-fee">
                  Phí thủ tục hải quan &amp; Phí khác (VND)
                </Label>
                <Input
                  id="ic-customs-fee"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={customsFeeVnd}
                  onChange={(e) => setCustomsFeeVnd(e.target.value)}
                />
                {fieldError("otherCosts") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("otherCosts")}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Label htmlFor="ic-budget">
                  Ngân sách dự kiến cho lô hàng (VND — tùy chọn để so sánh)
                </Label>
                <Input
                  id="ic-budget"
                  type="text"
                  inputMode="decimal"
                  className="font-mono tabular-nums"
                  value={budgetVnd}
                  onChange={(e) => setBudgetVnd(e.target.value)}
                  placeholder="Để trống nếu không cần so sánh ngân sách"
                />
                {fieldError("budgetVnd") && (
                  <p className="mt-1 text-xs text-[#EF4444]">
                    {fieldError("budgetVnd")}
                  </p>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Các chi phí bằng ngoại tệ được quy đổi tự động theo tỷ giá{" "}
              <strong className="font-mono text-slate-700 dark:text-slate-200">
                {Number.isFinite(numericRate)
                  ? `${formatExchangeRate(numericRate, "VND")} ₫`
                  : "—"}
              </strong>
              .
            </p>
          </Card>
        </div>

        {/* CỘT PHẢI: Thẻ Tổng hợp chi phí về kho STICKY khi cuộn */}
        <div className="xl:col-span-5 xl:sticky xl:top-24">
          <Card className="overflow-hidden border-t-[3px] border-t-[#2563EB] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                TỔNG HỢP CHI PHÍ VỀ KHO (LANDED COST)
              </span>
              {calcResult.ok ? (
                <Badge variant="neutral">Tính toán hoàn tất</Badge>
              ) : (
                <Badge variant="danger">Cần kiểm tra đầu vào</Badge>
              )}
            </div>

            {!calcResult.ok ? (
              <div className="rounded-xl border border-red-200 bg-[#FEF2F2] p-4 flex items-start gap-3 dark:border-red-900/70 dark:bg-red-950/35">
                <AlertCircle className="h-5 w-5 shrink-0 text-[#EF4444] mt-0.5" />
                <div className="space-y-1 text-xs text-red-900 dark:text-red-200">
                  <div className="font-semibold">
                    Chưa thể tổng hợp giá vốn về kho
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
                {/* Tổng giá vốn về kho nổi bật */}
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng giá vốn về kho
                  </div>
                  <div className="mt-1 font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {formatVnd(calcResult.totalLandedCostVnd)}
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-[#0D9488] dark:text-teal-400 tabular-nums">
                    {formatVnd(calcResult.costPerUnitVnd, {
                      decimals: calcResult.costPerUnitVnd % 1 === 0 ? 0 : 2,
                    })}{" "}
                    / đơn vị
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Dựa trên lô hàng{" "}
                    {calcResult.quantity.toLocaleString("vi-VN")}{" "}
                    {unitLabel.toLowerCase()} · {calcResult.productName}
                  </p>
                </div>

                {/* Thanh tỷ trọng 100% 4 màu */}
                {fourPartSummary && (
                  <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 gap-0.5">
                      {fourPartSummary.map((part) => (
                        <div
                          key={part.key}
                          style={{
                            width: `${Math.max(part.share, part.amountVnd > 0 ? 1.5 : 0)}%`,
                            backgroundColor: part.color,
                          }}
                          title={`${part.label}: ${part.share}%`}
                          className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-200"
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[11px]">
                      {fourPartSummary.map((part) => (
                        <div key={part.key} className="min-w-0">
                          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                part.dotClass
                              )}
                            />
                            <span className="truncate">{part.shortLabel}</span>
                          </div>
                          <div className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {part.share.toLocaleString("vi-VN")}%
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Bảng kê từng khoản mục chi tiết */}
                    <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
                      {fourPartSummary.map((part) => (
                        <div
                          key={part.key}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full shrink-0",
                                part.dotClass
                              )}
                            />
                            <span>{part.label}:</span>
                          </span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                            {formatVnd(part.amountVnd)}{" "}
                            <span className="font-normal text-slate-400">
                              ({part.share.toLocaleString("vi-VN")}%)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* So sánh ngân sách dự kiến */}
                {calcResult.budgetComparison && (
                  <div
                    className={cn(
                      "rounded-xl border px-3.5 py-3 text-xs space-y-1",
                      calcResult.budgetComparison.status === "over"
                        ? "border-red-200 bg-[#FEF2F2] text-red-900 dark:border-red-900/70 dark:bg-red-950/35 dark:text-red-200"
                        : "border-[#CCFBF1] bg-[#F0FDFA] text-[#134E4A] dark:border-teal-900/70 dark:bg-teal-950/35 dark:text-teal-200"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {calcResult.budgetComparison.status === "over" ? (
                          <AlertCircle className="h-3.5 w-3.5 text-[#EF4444]" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                        )}
                        So sánh ngân sách
                      </span>
                      <Badge
                        variant={
                          calcResult.budgetComparison.status === "over"
                            ? "danger"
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
                    <p className="leading-relaxed">
                      Ngân sách:{" "}
                      <strong className="font-mono tabular-nums">
                        {formatVnd(calcResult.budgetComparison.budgetVnd)}
                      </strong>{" "}
                      · {calcResult.budgetComparison.summary}
                    </p>
                  </div>
                )}

                {/* Nút xanh Cobalt lớn dẫn sang Mô phỏng rủi ro tỷ giá */}
                <LinkButton
                  href={simulatorHandoffHref}
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  className="w-full font-semibold"
                >
                  Tiếp theo: Mô phỏng rủi ro tỷ giá
                </LinkButton>
              </>
            )}
          </Card>
        </div>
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
