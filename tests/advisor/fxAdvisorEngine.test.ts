import { describe, expect, it } from "vitest";
import {
  evaluateFxAdvisor,
  FX_ADVISOR_COMPLIANCE_NOTICE,
} from "@/lib/advisor/fxAdvisorEngine";
import { simulateFxRisk } from "@/lib/calculations";

describe("Module 1: FX Advisor Rule-Based Decision Support Engine", () => {
  it("generates accurate directional explanation and all 5 structured recommendations for an importer", () => {
    const result = evaluateFxAdvisor({
      tradeType: "import",
      currency: "USD",
      contractValue: 100000,
      paymentDate: "2027-01-26",
      currentReferenceRate: 26000,
      asOfDate: "2026-12-27",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.baselineVnd).toBe(2600000000);
    expect(result.daysUntilPayment).toBe(30);

    // Kiểm tra giải thích chiều tác động cho doanh nghiệp nhập khẩu
    expect(result.directionExplanation.tradeType).toBe("import");
    expect(result.directionExplanation.explanation).toContain("tăng lên");
    expect(result.directionExplanation.explanation).toContain(
      "các điều kiện khác không đổi"
    );

    // Kịch bản bất lợi đối với nhà nhập khẩu phải là tỷ giá tăng (+2% và +5%)
    expect(result.adverseModerateScenario.shockPercent).toBe(2);
    expect(result.adverseSevereScenario.shockPercent).toBe(5);
    expect(result.adverseModerateScenario.differenceVnd).toBe(52000000);
    expect(result.adverseSevereScenario.differenceVnd).toBe(130000000);

    // Đủ 5 nhóm khuyến nghị thực tế và mỗi khuyến nghị đều đủ 4 thành phần bắt buộc
    const categories = result.recommendations.map((r) => r.category);
    expect(categories).toEqual([
      "monitor_exposure",
      "contingency_budget",
      "evaluate_forward",
      "compare_schedules",
      "review_procurement_budget",
    ]);

    for (const rec of result.recommendations) {
      expect(rec.triggerCondition.trim().length).toBeGreaterThan(10);
      expect(rec.financialReasoning.trim().length).toBeGreaterThan(10);
      expect(rec.supportingCalculation.trim().length).toBeGreaterThan(10);
      expect(rec.limitationsAndAssumptions.trim().length).toBeGreaterThan(10);
    }

    expect(result.complianceNotice).toBe(FX_ADVISOR_COMPLIANCE_NOTICE);
    expect(result.complianceNotice).toContain("KHÔNG dự báo");
    expect(result.complianceNotice).toContain("KHÔNG cam kết");
    expect(result.complianceNotice).toContain("tư vấn đầu tư");
  });

  it("generates accurate downward-rate receivable risk explanation for an exporter", () => {
    const result = evaluateFxAdvisor({
      tradeType: "export",
      currency: "EUR",
      contractValue: 50000,
      paymentDate: "2027-01-05",
      currentReferenceRate: 27800,
      asOfDate: "2026-12-27",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.daysUntilPayment).toBe(9);
    expect(result.directionExplanation.tradeType).toBe("export");
    expect(result.directionExplanation.explanation).toContain("giảm xuống");
    expect(result.directionExplanation.explanation).toContain("giảm đi");

    // Kịch bản bất lợi đối với nhà xuất khẩu phải là tỷ giá giảm (-2% và -5%)
    expect(result.adverseModerateScenario.shockPercent).toBe(-2);
    expect(result.adverseSevereScenario.shockPercent).toBe(-5);
    expect(result.adverseModerateScenario.differenceVnd).toBe(-27800000);
    expect(result.adverseSevereScenario.differenceVnd).toBe(-69500000);

    // Với thời hạn còn 9 ngày (<= 14 ngày), khuyến nghị theo dõi phải nâng lên Ưu tiên cao
    const monitor = result.recommendations.find(
      (r) => r.category === "monitor_exposure"
    );
    expect(monitor?.priority).toBe("Ưu tiên cao");
  });

  it("accepts externally provided scenario simulation results", () => {
    const sim = simulateFxRisk({
      contractCurrency: "USD",
      foreignAmount: 20000,
      baselineRate: 25500,
      customShockPercent: 3.5,
    });
    expect(sim.ok).toBe(true);
    if (!sim.ok) return;

    const result = evaluateFxAdvisor({
      tradeType: "import",
      currency: "USD",
      contractValue: 20000,
      paymentDate: "2027-02-15",
      currentReferenceRate: 25500,
      scenarioResults: sim.scenarios,
      asOfDate: "2026-12-27",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.scenarios).toHaveLength(sim.scenarios.length);
  });

  it("rejects invalid contract values, rates, and dates cleanly", () => {
    const res = evaluateFxAdvisor({
      tradeType: "import",
      currency: "USD",
      contractValue: -100,
      paymentDate: "2027-02-30",
      currentReferenceRate: 0,
      asOfDate: "2026-12-27",
    });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    const fields = res.errors.map((e) => e.field);
    expect(fields).toContain("contractValue");
    expect(fields).toContain("currentReferenceRate");
    expect(fields).toContain("paymentDate");
  });
});
