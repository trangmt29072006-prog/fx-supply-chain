import { describe, expect, it } from "vitest";
import {
  calculateImportCost,
  IMPORT_COST_MVP_DISCLAIMER,
} from "@/lib/calculations/importCost";

describe("Module 2: calculateImportCost", () => {
  it("calculates VND product value, total landed cost, unit cost, breakdown, and over-budget comparison", () => {
    const result = calculateImportCost({
      productName: "Linh kiện bảng mạch công nghiệp",
      contractCurrency: "USD",
      contractValue: 10000,
      exchangeRate: 26000,
      shippingCost: 15000000,
      shippingCurrency: "VND",
      insuranceCost: 3000000,
      insuranceCurrency: "VND",
      importTax: 26000000,
      importTaxMode: "VND",
      otherCosts: 6000000,
      quantity: 500,
      budgetVnd: 300000000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.productValueVnd).toBe(260000000);
    expect(result.shippingCostVnd).toBe(15000000);
    expect(result.insuranceCostVnd).toBe(3000000);
    expect(result.importTaxVnd).toBe(26000000);
    expect(result.otherCostsVnd).toBe(6000000);
    expect(result.totalLandedCostVnd).toBe(310000000);
    expect(result.costPerUnitVnd).toBe(620000);

    const breakdownSum = result.breakdown.reduce(
      (sum, item) => sum + item.amountVnd,
      0
    );
    expect(breakdownSum).toBe(result.totalLandedCostVnd);
    expect(result.disclaimer).toBe(IMPORT_COST_MVP_DISCLAIMER);

    expect(result.budgetComparison).not.toBeNull();
    expect(result.budgetComparison?.status).toBe("over");
    expect(result.budgetComparison?.differenceVnd).toBe(10000000);
    expect(result.budgetComparison?.differencePercent).toBe(3.33);
  });

  it("supports shipping & insurance in contract currency and percentage-based user tax", () => {
    const result = calculateImportCost({
      productName: "Hạt nhựa HDPE",
      contractCurrency: "USD",
      contractValue: 5000,
      exchangeRate: 25000,
      shippingCost: 400,
      shippingCurrency: "CONTRACT",
      insuranceCost: 100,
      insuranceCurrency: "CONTRACT",
      importTax: 10,
      importTaxMode: "PERCENT",
      otherCosts: 2500000,
      quantity: 1000,
      budgetVnd: 160000000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.productValueVnd).toBe(125000000);
    expect(result.shippingCostVnd).toBe(10000000);
    expect(result.insuranceCostVnd).toBe(2500000);
    expect(result.importTaxVnd).toBe(12500000);
    expect(result.totalLandedCostVnd).toBe(152500000);
    expect(result.costPerUnitVnd).toBe(152500);

    expect(result.budgetComparison?.status).toBe("under");
    expect(result.budgetComparison?.differenceVnd).toBe(-7500000);
  });

  it("handles exact on-budget comparison and zero optional costs", () => {
    const result = calculateImportCost({
      productName: "Mẫu kiểm thử",
      contractCurrency: "EUR",
      contractValue: 1000,
      exchangeRate: 27000,
      shippingCost: 0,
      insuranceCost: 0,
      importTax: 0,
      otherCosts: 0,
      quantity: 3,
      budgetVnd: 27000000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.totalLandedCostVnd).toBe(27000000);
    expect(result.costPerUnitVnd).toBe(9000000);
    expect(result.budgetComparison?.status).toBe("on_budget");
    expect(result.budgetComparison?.differenceVnd).toBe(0);
  });

  it("rounds fractional cost per unit cleanly to 2 decimals", () => {
    const result = calculateImportCost({
      productName: "Vật tư đóng gói",
      contractCurrency: "USD",
      contractValue: 100,
      exchangeRate: 25000,
      shippingCost: 0,
      insuranceCost: 0,
      importTax: 0,
      otherCosts: 0,
      quantity: 3,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.totalLandedCostVnd).toBe(2500000);
    expect(result.costPerUnitVnd).toBe(833333.33);
    expect(result.budgetComparison).toBeNull();
  });

  it("rejects empty product name, negative costs, invalid exchange rates, and invalid quantity", () => {
    const badInputs = calculateImportCost({
      productName: "   ",
      contractCurrency: "USD",
      contractValue: -100,
      exchangeRate: 0,
      shippingCost: -5,
      insuranceCost: -1,
      importTax: -10,
      otherCosts: -2,
      quantity: 0,
      budgetVnd: -5000,
    });

    expect(badInputs.ok).toBe(false);
    if (badInputs.ok) return;

    const fields = badInputs.errors.map((e) => e.field);
    expect(fields).toContain("productName");
    expect(fields).toContain("contractValue");
    expect(fields).toContain("exchangeRate");
    expect(fields).toContain("shippingCost");
    expect(fields).toContain("insuranceCost");
    expect(fields).toContain("importTax");
    expect(fields).toContain("otherCosts");
    expect(fields).toContain("quantity");
    expect(fields).toContain("budgetVnd");
  });

  it("rejects out-of-range percentage tax (> 200%) and NaN values", () => {
    const res = calculateImportCost({
      productName: "Thép cuộn",
      contractCurrency: "JPY",
      contractValue: Number.NaN,
      exchangeRate: 160.62,
      shippingCost: 0,
      insuranceCost: 0,
      importTax: 250,
      importTaxMode: "PERCENT",
      otherCosts: 0,
      quantity: 10,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors.some((e) => e.field === "contractValue")).toBe(true);
    expect(res.errors.some((e) => e.field === "importTax")).toBe(true);
  });
});
