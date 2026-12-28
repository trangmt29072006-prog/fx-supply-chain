import { describe, expect, it } from "vitest";
import {
  convertCurrency,
  type RateRecord,
} from "@/lib/calculations/currencyConverter";

const SAMPLE_RATES: RateRecord[] = [
  {
    base: "USD",
    quote: "VND",
    rate: 26016,
    observationDate: "2026-12-27",
    source: "Frankfurter API v2",
  },
  {
    base: "EUR",
    quote: "VND",
    rate: 27825,
    observationDate: "2026-12-27",
    source: "Frankfurter API v2",
  },
  {
    base: "JPY",
    quote: "VND",
    rate: 160.62,
    observationDate: "2026-12-26",
    source: "Frankfurter API v2",
  },
  {
    base: "KRW",
    quote: "VND",
    rate: 19.4661,
    observationDate: "2026-12-27",
    source: "Frankfurter API v2",
  },
];

describe("Module 1: convertCurrency", () => {
  it("converts a direct pair accurately (USD -> VND)", () => {
    const result = convertCurrency({
      amount: 1000,
      fromCurrency: "USD",
      toCurrency: "VND",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.method).toBe("direct");
    expect(result.effectiveRate).toBe(26016);
    expect(result.convertedAmount).toBe(26016000);
    expect(result.observationDate).toBe("2026-12-27");
    expect(result.source).toBe("Frankfurter API v2");
    expect(result.steps.length).toBeGreaterThanOrEqual(2);
  });

  it("converts an inverse pair without confusing base and quote (VND -> USD)", () => {
    const result = convertCurrency({
      amount: 26016000,
      fromCurrency: "VND",
      toCurrency: "USD",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.method).toBe("inverse");
    expect(result.convertedAmount).toBe(1000);
    expect(result.effectiveRate).toBeCloseTo(1 / 26016, 7);
    expect(result.formula).toContain("÷");
  });

  it("computes cross-rate accurately when both legs exist (EUR -> KRW via VND)", () => {
    const result = convertCurrency({
      amount: 100,
      fromCurrency: "EUR",
      toCurrency: "KRW",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const expectedRate = 27825 / 19.4661;
    const expectedConverted = Math.round(100 * expectedRate);

    expect(result.method).toBe("cross");
    expect(result.pivotCurrency).toBe("VND");
    expect(result.effectiveRate).toBeCloseTo(expectedRate, 4);
    expect(result.convertedAmount).toBe(expectedConverted);
    expect(result.usedRates).toHaveLength(2);
  });

  it("uses the conservative (older) observation date across cross-rate legs", () => {
    const result = convertCurrency({
      amount: 1000,
      fromCurrency: "EUR",
      toCurrency: "JPY",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.method).toBe("cross");
    expect(result.observationDate).toBe("2026-12-26");
  });

  it("handles identical currencies cleanly (identity 1:1)", () => {
    const result = convertCurrency({
      amount: 550.25,
      fromCurrency: "usd",
      toCurrency: "USD",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.method).toBe("identity");
    expect(result.effectiveRate).toBe(1);
    expect(result.convertedAmount).toBe(550.25);
  });

  it("allows zero amount and returns zero", () => {
    const result = convertCurrency({
      amount: 0,
      fromCurrency: "USD",
      toCurrency: "VND",
      availableRates: SAMPLE_RATES,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.convertedAmount).toBe(0);
  });

  it("rejects negative, NaN, and Infinity amounts", () => {
    for (const badAmount of [-1, -0.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = convertCurrency({
        amount: badAmount,
        fromCurrency: "USD",
        toCurrency: "VND",
        availableRates: SAMPLE_RATES,
      });

      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.code).toBe("INVALID_INPUT");
    }
  });

  it("fails with RATE_UNAVAILABLE when cross-rate leg is missing or invalid (<= 0)", () => {
    const missingLeg = convertCurrency({
      amount: 100,
      fromCurrency: "CNY",
      toCurrency: "KRW",
      availableRates: SAMPLE_RATES,
    });
    expect(missingLeg.ok).toBe(false);
    if (!missingLeg.ok) {
      expect(missingLeg.code).toBe("RATE_UNAVAILABLE");
    }

    const poisonedRates: RateRecord[] = [
      ...SAMPLE_RATES,
      {
        base: "CNY",
        quote: "VND",
        rate: 0,
        observationDate: "2026-12-27",
        source: "Invalid",
      },
      {
        base: "GBP",
        quote: "VND",
        rate: -30000,
        observationDate: "2026-12-27",
        source: "Invalid",
      },
    ];

    const zeroRateResult = convertCurrency({
      amount: 100,
      fromCurrency: "CNY",
      toCurrency: "VND",
      availableRates: poisonedRates,
    });
    expect(zeroRateResult.ok).toBe(false);

    const negativeRateResult = convertCurrency({
      amount: 100,
      fromCurrency: "GBP",
      toCurrency: "VND",
      availableRates: poisonedRates,
    });
    expect(negativeRateResult.ok).toBe(false);
  });
});
