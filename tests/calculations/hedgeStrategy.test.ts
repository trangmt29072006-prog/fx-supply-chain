import { describe, expect, it } from "vitest";
import {
  evaluateHedgeStrategy,
  HEDGE_STRATEGY_PRESETS,
} from "@/lib/calculations/hedgeStrategy";

describe("Hedge Strategy Comparison Engine (Spot vs Forward separation)", () => {
  const balanced = HEDGE_STRATEGY_PRESETS.find((p) => p.id === "balanced")!;
  const safe = HEDGE_STRATEGY_PRESETS.find((p) => p.id === "safe")!;
  const flexible = HEDGE_STRATEGY_PRESETS.find((p) => p.id === "flexible")!;
  const unhedged = HEDGE_STRATEGY_PRESETS.find((p) => p.id === "unhedged")!;

  it("defines all 4 required strategy presets accurately", () => {
    expect(HEDGE_STRATEGY_PRESETS.map((p) => [p.id, p.forwardPercent, p.spotPercent])).toEqual([
      ["safe", 100, 0],
      ["balanced", 60, 40],
      ["flexible", 30, 70],
      ["unhedged", 0, 100],
    ]);
    expect(balanced.recommended).toBe(true);
  });

  it("NEVER substitutes Spot rate for Forward rate when Forward quote is missing", () => {
    const res = evaluateHedgeStrategy({
      preset: balanced,
      currency: "USD",
      foreignAmount: 100000,
      spotRate: 26000,
      forwardRate: null,
      scenarioMovePercent: 3,
    });

    expect(res.hasForwardQuote).toBe(false);
    expect(res.forwardForeignAmount).toBe(60000);
    expect(res.spotForeignAmount).toBe(40000);
    expect(res.currentSpotPartVnd).toBe(1040000000);

    // Không có báo giá Forward => chi phí phần Forward, tổng chi phí và ngưỡng hòa vốn phải là null
    expect(res.lockedForwardCostVnd).toBeNull();
    expect(res.flatTotalCostVnd).toBeNull();
    expect(res.breakEvenRate).toBeNull();

    // Nhưng vẫn tính chính xác biến động chi phí VND của riêng phần Spot thả nổi (40.000 USD)
    const [rise, flat, fall] = res.scenarios;
    expect(rise.spotVarianceVsCurrentSpotVnd).toBe(31200000); // 40.000 * 780
    expect(flat.spotVarianceVsCurrentSpotVnd).toBe(0);
    expect(fall.spotVarianceVsCurrentSpotVnd).toBe(-31200000);
    expect(rise.totalExpectedCostVnd).toBeNull();
  });

  it("computes exact total cost for 100% Spot even without a Forward quote", () => {
    const res = evaluateHedgeStrategy({
      preset: unhedged,
      currency: "USD",
      foreignAmount: 100000,
      spotRate: 26000,
      forwardRate: null,
      scenarioMovePercent: 3,
    });

    expect(res.lockedForwardCostVnd).toBe(0);
    expect(res.flatTotalCostVnd).toBe(2600000000);
    expect(res.breakEvenRate).toBeNull();
    expect(res.scenarios[0].totalExpectedCostVnd).toBe(2678000000);
    expect(res.scenarios[2].totalExpectedCostVnd).toBe(2522000000);
  });

  it("computes exact locked Forward cost, total cost, savings, and proven break-even when bank Forward rate is supplied", () => {
    const res = evaluateHedgeStrategy({
      preset: balanced,
      currency: "USD",
      foreignAmount: 100000,
      spotRate: 26000,
      forwardRate: 26150,
      scenarioMovePercent: 3,
    });

    expect(res.hasForwardQuote).toBe(true);
    expect(res.lockedForwardCostVnd).toBe(1569000000); // 60.000 * 26.150
    expect(res.forwardPointsVnd).toBe(150);
    expect(res.breakEvenRate).toBe(26150);

    const [rise, flat, fall] = res.scenarios;
    // Kịch bản tăng +3% (Spot = 26.780):
    // Spot part = 40.000 * 26.780 = 1.071.200.000; Total = 1.569.000.000 + 1.071.200.000 = 2.640.200.000
    // 100% Spot = 2.678.000.000 => Tiết kiệm = 37.800.000 (= 60.000 * (26.780 - 26.150))
    expect(rise.totalExpectedCostVnd).toBe(2640200000);
    expect(rise.savingsVsUnhedgedVnd).toBe(37800000);

    // Kịch bản đi ngang (Spot = 26.000):
    // Total = 1.569.000.000 + 1.040.000.000 = 2.609.000.000 (chênh +9.000.000 phí điểm kỳ hạn so với Spot)
    expect(flat.totalExpectedCostVnd).toBe(2609000000);
    expect(flat.savingsVsUnhedgedVnd).toBe(-9000000);

    // Kịch bản giảm -3% (Spot = 25.220):
    // Spot part = 40.000 * 25.220 = 1.008.800.000; Total = 2.577.800.000
    expect(fall.totalExpectedCostVnd).toBe(2577800000);
    expect(fall.savingsVsUnhedgedVnd).toBe(-55800000);

    // Kiểm tra An toàn (100% Forward) & Linh hoạt (30/70)
    const safeRes = evaluateHedgeStrategy({
      preset: safe,
      currency: "USD",
      foreignAmount: 100000,
      spotRate: 26000,
      forwardRate: 26150,
      scenarioMovePercent: 3,
    });
    expect(safeRes.scenarios[0].totalExpectedCostVnd).toBe(2615000000);
    expect(safeRes.scenarios[2].totalExpectedCostVnd).toBe(2615000000);

    const flexRes = evaluateHedgeStrategy({
      preset: flexible,
      currency: "USD",
      foreignAmount: 100000,
      spotRate: 26000,
      forwardRate: 26150,
      scenarioMovePercent: 3,
    });
    expect(flexRes.forwardForeignAmount).toBe(30000);
    expect(flexRes.spotForeignAmount).toBe(70000);
  });
});
