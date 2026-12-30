import { describe, expect, it } from "vitest";
import {
  BID_ASK_ASK_LT_BID_ERROR,
  calculateBidAskCrossRate,
  convertBusinessCrossAmount,
} from "@/lib/calculations/bidAskCrossRate";

describe("Bid-Ask Cross Rate Engine (3 standard formulas)", () => {
  it("Formula 1 (Direct-Direct: A/C & B/C) matches Example 1 GBP/USD via VND", () => {
    const res = calculateBidAskCrossRate({
      quotingType: "direct_direct",
      currencyA: "GBP",
      currencyB: "USD",
      currencyC: "VND",
      pair1Bid: 34120,
      pair1Ask: 34165,
      pair2Bid: 21210,
      pair2Ask: 21240,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Bid(GBP/USD) = 34120 / 21240 = 1.606403... -> 1.6064
    // Ask(GBP/USD) = 34165 / 21210 = 1.610796... -> 1.6108
    expect(res.targetPairLabel).toBe("GBP/USD");
    expect(res.displayDecimals).toBe(4);
    expect(res.bid).toBe(1.6064);
    expect(res.ask).toBe(1.6108);
    expect(res.spreadAbs).toBe(0.0044);
    expect(res.spreadPercent).toBe(0.27);
  });

  it("Formula 2 (Indirect-Indirect: C/A & C/B) matches Example 2 AUD/USD via GBP", () => {
    const res = calculateBidAskCrossRate({
      quotingType: "indirect_indirect",
      currencyA: "AUD",
      currencyB: "USD",
      currencyC: "GBP",
      pair1Bid: 1.515,
      pair1Ask: 1.5187,
      pair2Bid: 1.6195,
      pair2Ask: 1.621,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Bid(AUD/USD) = 1.6195 / 1.5187 = 1.066372... -> 1.0664
    // Ask(AUD/USD) = 1.6210 / 1.5150 = 1.069966... -> 1.0700
    expect(res.targetPairLabel).toBe("AUD/USD");
    expect(res.pair1Label).toBe("GBP/AUD");
    expect(res.pair2Label).toBe("GBP/USD");
    expect(res.displayDecimals).toBe(4);
    expect(res.bid).toBe(1.0664);
    expect(res.ask).toBe(1.07);
    expect(res.spreadAbs).toBe(0.0036);
  });

  it("Formula 3 (Mixed: A/C & C/B) matches Example 3 GBP/JPY via USD", () => {
    const res = calculateBidAskCrossRate({
      quotingType: "mixed_direct_indirect",
      currencyA: "GBP",
      currencyB: "JPY",
      currencyC: "USD",
      pair1Bid: 1.5245,
      pair1Ask: 1.5275,
      pair2Bid: 91.65,
      pair2Ask: 92.95,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Bid(GBP/JPY) = 1.5245 * 91.65 = 139.720425 -> 139.72
    // Ask(GBP/JPY) = 1.5275 * 92.95 = 141.981125 -> 141.98
    expect(res.targetPairLabel).toBe("GBP/JPY");
    expect(res.displayDecimals).toBe(2);
    expect(res.bid).toBe(139.72);
    expect(res.ask).toBe(141.98);
    expect(res.spreadAbs).toBe(2.26);
  });

  it("rejects reversed Ask < Bid with the exact Vietnamese error message", () => {
    const res = calculateBidAskCrossRate({
      quotingType: "direct_direct",
      currencyA: "EUR",
      currencyB: "USD",
      currencyC: "VND",
      pair1Bid: 28000,
      pair1Ask: 27500, // Ask < Bid -> invalid
      pair2Bid: 25800,
      pair2Ask: 26100,
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.message).toContain(BID_ASK_ASK_LT_BID_ERROR);
    expect(res.errors.some((e) => e.field === "pair1Ask")).toBe(true);
  });

  it("converts business trade amounts accurately for both sell A -> B (× Bid) and sell B -> buy A (÷ Ask)", () => {
    const cross = calculateBidAskCrossRate({
      quotingType: "direct_direct",
      currencyA: "GBP",
      currencyB: "USD",
      currencyC: "VND",
      pair1Bid: 34120,
      pair1Ask: 34165,
      pair2Bid: 21210,
      pair2Ask: 21240,
    });
    expect(cross.ok).toBe(true);
    if (!cross.ok) return;

    const sellGbp = convertBusinessCrossAmount({
      amount: 10000,
      direction: "sell_A_for_B",
      cross,
    });
    expect(sellGbp.valid).toBe(true);
    expect(sellGbp.outputCurrency).toBe("USD");
    expect(sellGbp.outputAmount).toBe(16064.03); // 10000 * (34120/21240)

    const buyGbp = convertBusinessCrossAmount({
      amount: 16107.97,
      direction: "sell_B_for_A",
      cross,
    });
    expect(buyGbp.valid).toBe(true);
    expect(buyGbp.outputCurrency).toBe("GBP");
    expect(buyGbp.outputAmount).toBe(10000); // 16107.97 / (34165/21210)
  });
});
