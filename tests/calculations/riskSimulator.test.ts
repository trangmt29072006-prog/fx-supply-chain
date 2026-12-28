import { describe, expect, it } from "vitest";
import { simulateFxRisk } from "@/lib/calculations/riskSimulator";
import {
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
} from "@/lib/calculations/validation";

describe("Module 3: simulateFxRisk", () => {
  it("calculates baseline and preset ±1%, ±2%, ±3%, ±5% scenarios accurately", () => {
    const result = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 100000,
      baselineRate: 26000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.baselineVnd).toBe(2600000000);
    expect(result.scenarios).toHaveLength(9);

    const baseline = result.scenarios.find((s) => s.shockPercent === 0);
    expect(baseline?.isBaseline).toBe(true);
    expect(baseline?.revisedVnd).toBe(2600000000);
    expect(baseline?.differenceVnd).toBe(0);
    expect(baseline?.impact).toBe("neutral");

    const plus2 = result.scenarios.find((s) => s.shockPercent === 2);
    expect(plus2?.revisedRate).toBe(26520);
    expect(plus2?.revisedVnd).toBe(2652000000);
    expect(plus2?.differenceVnd).toBe(52000000);
    expect(plus2?.differencePercent).toBe(2);
    expect(plus2?.impact).toBe("unfavorable");

    const minus5 = result.scenarios.find((s) => s.shockPercent === -5);
    expect(minus5?.revisedRate).toBe(24700);
    expect(minus5?.revisedVnd).toBe(2470000000);
    expect(minus5?.differenceVnd).toBe(-130000000);
    expect(minus5?.impact).toBe("favorable");

    expect(result.bestCase.shockPercent).toBe(-5);
    expect(result.worstCase.shockPercent).toBe(5);
  });

  it("adds custom positive or negative percentage scenarios sorted in order", () => {
    const result = simulateFxRisk({
      contractCurrency: "EUR",
      foreignAmount: 50000,
      baselineRate: 27825,
      customShockPercent: 4.5,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.scenarios).toHaveLength(10);
    const custom = result.scenarios.find((s) => s.shockPercent === 4.5);
    expect(custom).toBeDefined();
    expect(custom?.isCustom).toBe(true);
    expect(custom?.revisedRate).toBe(29077.125);
    expect(custom?.revisedVnd).toBe(1453856250);
    expect(custom?.differenceVnd).toBe(62606250);

    // Kiểm tra thứ tự tăng dần theo % biến động
    for (let i = 1; i < result.scenarios.length; i++) {
      expect(result.scenarios[i].shockPercent).toBeGreaterThan(
        result.scenarios[i - 1].shockPercent
      );
    }
  });

  it("deduplicates when custom shock matches an existing preset percentage", () => {
    const result = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 10000,
      baselineRate: 25000,
      customShockPercent: -2,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const matching = result.scenarios.filter((s) => s.shockPercent === -2);
    expect(matching).toHaveLength(1);
    expect(matching[0].isCustom).toBe(true);
  });

  it("handles fractional exchange rates accurately (KRW/VND)", () => {
    const result = simulateFxRisk({
      contractCurrency: "KRW",
      foreignAmount: 10000000,
      baselineRate: 19.4661,
      customShockPercent: -2.5,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.baselineVnd).toBe(194661000);
    const custom = result.scenarios.find((s) => s.shockPercent === -2.5);
    expect(custom?.revisedRate).toBe(18.9794);
    expect(custom?.revisedVnd).toBe(189794000);
    expect(custom?.differenceVnd).toBe(-4867000);
  });

  it("rejects negative/zero amounts, invalid rates, and extreme shocks", () => {
    const badAmount = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: -500,
      baselineRate: 26000,
    });
    expect(badAmount.ok).toBe(false);

    const badRate = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 500,
      baselineRate: 0,
    });
    expect(badRate.ok).toBe(false);

    const badShock = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 500,
      baselineRate: 26000,
      customShockPercent: -100,
    });
    expect(badShock.ok).toBe(false);

    const nanShock = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 500,
      baselineRate: 26000,
      customShockPercent: Number.NaN,
    });
    expect(nanShock.ok).toBe(false);
  });
});

describe("Precision & Vietnamese Formatting Utilities", () => {
  it("avoids -0 and classic floating point drift in roundTo", () => {
    expect(Object.is(roundTo(-0.00001, 2), 0)).toBe(true);
    expect(roundTo(0.1 + 0.2, 2)).toBe(0.3);
    expect(roundTo(1.005, 2)).toBe(1.01);
  });

  it("formats Vietnamese currency and percentages cleanly", () => {
    expect(formatVnd(26016000)).toBe("26.016.000 ₫");
    expect(formatPercentVi(2.5)).toBe("+2,50%");
    expect(formatPercentVi(-3)).toBe("-3,00%");
    expect(formatExchangeRate(26016, "VND")).toBe("26.016");
    expect(formatExchangeRate(19.4661, "VND")).toBe("19,4661");
  });
});
