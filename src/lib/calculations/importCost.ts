import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatVnd,
  roundTo,
  roundVnd,
  validateNonNegative,
  validatePercentageRange,
  validatePositive,
  type ValidationFailure,
} from "./validation";

/**
 * MODULE 2: BỘ TÍNH CHI PHÍ NHẬP KHẨU (IMPORT COST CALCULATOR)
 * Lưu ý MVP:
 * - Các khoản thuế nhập khẩu, cước vận chuyển, bảo hiểm và chi phí khác là dữ liệu do người dùng nhập.
 * - Kết quả chỉ phục vụ ước tính giá vốn nội bộ, KHÔNG phải kết quả tính thuế hải quan chính thức.
 */

export const IMPORT_COST_MVP_DISCLAIMER =
  "Lưu ý (MVP): Thuế nhập khẩu, cước vận chuyển, bảo hiểm và chi phí khác là số liệu do người dùng tự nhập để ước tính nội bộ, không phải kết quả tính thuế hải quan chính thức.";

export type CostCurrencyMode = "VND" | "CONTRACT";
export type ImportTaxInputMode = "VND" | "PERCENT";

export interface ImportCostInput {
  productName: string;
  contractCurrency: string;
  contractValue: number;
  exchangeRate: number;
  shippingCost: number;
  shippingCurrency?: CostCurrencyMode;
  insuranceCost: number;
  insuranceCurrency?: CostCurrencyMode;
  importTax: number;
  importTaxMode?: ImportTaxInputMode;
  otherCosts: number;
  quantity: number;
  budgetVnd?: number | null;
}

export interface ImportCostBreakdownItem {
  key: "product" | "shipping" | "insurance" | "importTax" | "otherCosts";
  label: string;
  amountVnd: number;
  sharePercent: number;
  formula: string;
}

export interface BudgetComparison {
  budgetVnd: number;
  differenceVnd: number;
  differencePercent: number;
  status: "under" | "on_budget" | "over";
  summary: string;
}

export interface ImportCostSuccess {
  ok: true;
  productName: string;
  contractCurrency: string;
  quantity: number;
  exchangeRate: number;
  productValueVnd: number;
  shippingCostVnd: number;
  insuranceCostVnd: number;
  importTaxVnd: number;
  otherCostsVnd: number;
  totalLandedCostVnd: number;
  costPerUnitVnd: number;
  breakdown: ImportCostBreakdownItem[];
  budgetComparison: BudgetComparison | null;
  disclaimer: string;
}

export interface ImportCostError {
  ok: false;
  errors: ValidationFailure[];
  message: string;
}

export type ImportCostResult = ImportCostSuccess | ImportCostError;

export function calculateImportCost(input: ImportCostInput): ImportCostResult {
  const errors: ValidationFailure[] = [];
  const productName = input.productName.trim();
  const currency = input.contractCurrency.trim().toUpperCase();
  const shippingCurrency: CostCurrencyMode = input.shippingCurrency ?? "VND";
  const insuranceCurrency: CostCurrencyMode = input.insuranceCurrency ?? "VND";
  const importTaxMode: ImportTaxInputMode = input.importTaxMode ?? "VND";

  if (!productName) {
    errors.push({
      field: "productName",
      message: "Vui lòng nhập tên sản phẩm hoặc lô hàng.",
    });
  }

  if (!currency) {
    errors.push({
      field: "contractCurrency",
      message: "Vui lòng chọn đồng tiền hợp đồng.",
    });
  }

  const contractValErr = validatePositive(
    input.contractValue,
    "contractValue",
    "Giá trị hợp đồng"
  );
  if (contractValErr) errors.push(contractValErr);

  const fxErr = validatePositive(
    input.exchangeRate,
    "exchangeRate",
    "Tỷ giá quy đổi"
  );
  if (fxErr) errors.push(fxErr);

  const shippingErr = validateNonNegative(
    input.shippingCost,
    "shippingCost",
    "Chi phí vận chuyển"
  );
  if (shippingErr) errors.push(shippingErr);

  const insuranceErr = validateNonNegative(
    input.insuranceCost,
    "insuranceCost",
    "Chi phí bảo hiểm"
  );
  if (insuranceErr) errors.push(insuranceErr);

  const taxErr =
    importTaxMode === "PERCENT"
      ? validatePercentageRange(
          input.importTax,
          "importTax",
          "Thuế suất nhập khẩu ước tính",
          0,
          200
        )
      : validateNonNegative(
          input.importTax,
          "importTax",
          "Thuế nhập khẩu ước tính"
        );
  if (taxErr) errors.push(taxErr);

  const otherErr = validateNonNegative(
    input.otherCosts,
    "otherCosts",
    "Chi phí khác"
  );
  if (otherErr) errors.push(otherErr);

  const qtyErr = validatePositive(input.quantity, "quantity", "Số lượng hàng hóa");
  if (qtyErr) errors.push(qtyErr);

  if (input.budgetVnd !== undefined && input.budgetVnd !== null) {
    const budgetErr = validatePositive(
      input.budgetVnd,
      "budgetVnd",
      "Ngân sách dự kiến (VND)"
    );
    if (budgetErr) errors.push(budgetErr);
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      message: errors[0].message,
    };
  }

  // 1. Giá trị tiền hàng quy đổi sang VND
  const productValueVnd = roundVnd(input.contractValue * input.exchangeRate);

  // 2. Cước vận chuyển (hỗ trợ nhập bằng VND hoặc theo đồng tiền hợp đồng)
  const shippingCostVnd =
    shippingCurrency === "CONTRACT"
      ? roundVnd(input.shippingCost * input.exchangeRate)
      : roundVnd(input.shippingCost);

  const shippingFormula =
    shippingCurrency === "CONTRACT"
      ? `${formatCurrencyAmount(input.shippingCost, currency)} × ${formatExchangeRate(input.exchangeRate, "VND")} ₫`
      : `Người dùng nhập trực tiếp: ${formatVnd(shippingCostVnd)}`;

  // 3. Chi phí bảo hiểm
  const insuranceCostVnd =
    insuranceCurrency === "CONTRACT"
      ? roundVnd(input.insuranceCost * input.exchangeRate)
      : roundVnd(input.insuranceCost);

  const insuranceFormula =
    insuranceCurrency === "CONTRACT"
      ? `${formatCurrencyAmount(input.insuranceCost, currency)} × ${formatExchangeRate(input.exchangeRate, "VND")} ₫`
      : `Người dùng nhập trực tiếp: ${formatVnd(insuranceCostVnd)}`;

  // 4. Thuế nhập khẩu ước tính (do người dùng cung cấp bằng VND hoặc % trên giá trị tiền hàng VND)
  const importTaxVnd =
    importTaxMode === "PERCENT"
      ? roundVnd(productValueVnd * (input.importTax / 100))
      : roundVnd(input.importTax);

  const taxFormula =
    importTaxMode === "PERCENT"
      ? `${formatVnd(productValueVnd)} × ${input.importTax.toLocaleString("vi-VN")}% (tỷ lệ do người dùng nhập)`
      : `Người dùng nhập trực tiếp: ${formatVnd(importTaxVnd)}`;

  // 5. Các chi phí khác (VND)
  const otherCostsVnd = roundVnd(input.otherCosts);

  // Tổng chi phí nhập khẩu về kho ước tính
  const totalLandedCostVnd =
    productValueVnd +
    shippingCostVnd +
    insuranceCostVnd +
    importTaxVnd +
    otherCostsVnd;

  // Chi phí ước tính trên mỗi đơn vị sản phẩm
  const costPerUnitVnd = roundTo(totalLandedCostVnd / input.quantity, 2);

  const shareOf = (part: number): number =>
    totalLandedCostVnd > 0 ? roundTo((part / totalLandedCostVnd) * 100, 2) : 0;

  const breakdown: ImportCostBreakdownItem[] = [
    {
      key: "product",
      label: "Giá trị tiền hàng (quy đổi VND)",
      amountVnd: productValueVnd,
      sharePercent: shareOf(productValueVnd),
      formula: `${formatCurrencyAmount(input.contractValue, currency)} × ${formatExchangeRate(input.exchangeRate, "VND")} ₫`,
    },
    {
      key: "shipping",
      label: "Cước vận chuyển (người dùng nhập)",
      amountVnd: shippingCostVnd,
      sharePercent: shareOf(shippingCostVnd),
      formula: shippingFormula,
    },
    {
      key: "insurance",
      label: "Bảo hiểm hàng hóa (người dùng nhập)",
      amountVnd: insuranceCostVnd,
      sharePercent: shareOf(insuranceCostVnd),
      formula: insuranceFormula,
    },
    {
      key: "importTax",
      label: "Thuế nhập khẩu ước tính (người dùng nhập)",
      amountVnd: importTaxVnd,
      sharePercent: shareOf(importTaxVnd),
      formula: taxFormula,
    },
    {
      key: "otherCosts",
      label: "Chi phí khác (cảng, hải quan, nội địa)",
      amountVnd: otherCostsVnd,
      sharePercent: shareOf(otherCostsVnd),
      formula: `Người dùng nhập trực tiếp: ${formatVnd(otherCostsVnd)}`,
    },
  ];

  // So sánh với ngân sách dự kiến (nếu người dùng nhập)
  let budgetComparison: BudgetComparison | null = null;
  if (input.budgetVnd !== undefined && input.budgetVnd !== null) {
    const budgetVnd = roundVnd(input.budgetVnd);
    const differenceVnd = totalLandedCostVnd - budgetVnd;
    const differencePercent = roundTo((differenceVnd / budgetVnd) * 100, 2);
    const status: BudgetComparison["status"] =
      differenceVnd > 0 ? "over" : differenceVnd < 0 ? "under" : "on_budget";

    const summary =
      status === "over"
        ? `Vượt ngân sách ${formatVnd(Math.abs(differenceVnd))} (+${Math.abs(differencePercent).toLocaleString("vi-VN")}%)`
        : status === "under"
          ? `Tiết kiệm ${formatVnd(Math.abs(differenceVnd))} (-${Math.abs(differencePercent).toLocaleString("vi-VN")}%) so với ngân sách`
          : "Khớp chính xác với ngân sách dự kiến";

    budgetComparison = {
      budgetVnd,
      differenceVnd,
      differencePercent,
      status,
      summary,
    };
  }

  return {
    ok: true,
    productName,
    contractCurrency: currency,
    quantity: input.quantity,
    exchangeRate: input.exchangeRate,
    productValueVnd,
    shippingCostVnd,
    insuranceCostVnd,
    importTaxVnd,
    otherCostsVnd,
    totalLandedCostVnd,
    costPerUnitVnd,
    breakdown,
    budgetComparison,
    disclaimer: IMPORT_COST_MVP_DISCLAIMER,
  };
}
