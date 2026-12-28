import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
  roundVnd,
  simulateFxRisk,
  validatePositive,
  type RiskScenarioOutcome,
  type ValidationFailure,
} from "@/lib/calculations";

/**
 * MODULE 1: TRỢ LÝ TƯ VẤN QUYẾT ĐỊNH PHÒNG VỆ FX (TRANSPARENT RULE-BASED DECISION SUPPORT ENGINE)
 *
 * Nguyên tắc cốt lõi:
 * - Thuần túy dựa trên quy tắc minh bạch (rule-based), không dự báo tỷ giá tương lai.
 * - Không cam kết kết quả tài chính và không phải lời khuyên đầu tư / giao dịch cá nhân hóa.
 * - Mọi khuyến nghị đều bắt buộc có 4 thành phần:
 *   1. Lý do đề xuất / Điều kiện kích hoạt (triggerCondition)
 *   2. Ảnh hưởng tài chính (financialReasoning)
 *   3. Phép tính minh họa đi kèm (supportingCalculation + calculationRows)
 *   4. Lưu ý & giả định (limitationsAndAssumptions)
 */

export const FX_ADVISOR_COMPLIANCE_NOTICE =
  "Tuyên bố miễn trừ trách nhiệm: Công cụ Tư vấn phòng vệ FX chỉ hỗ trợ ra quyết định dựa trên quy tắc minh bạch và kịch bản thử nghiệm. Hệ thống KHÔNG dự báo biến động tỷ giá, KHÔNG cam kết kết quả tài chính và KHÔNG cấu thành tư vấn đầu tư hay khuyến nghị giao dịch ngoại hối cá nhân hóa. Doanh nghiệp cần trao đổi trực tiếp với ngân hàng thương mại và bộ phận tài chính nội bộ trước khi giao dịch.";

export type TradeClassification = "import" | "export";

export interface FxAdvisorInput {
  tradeType: TradeClassification;
  currency: string;
  contractValue: number;
  paymentDate: string; // YYYY-MM-DD
  currentReferenceRate: number;
  /** Có thể truyền sẵn kết quả mô phỏng kịch bản từ Module 3; nếu bỏ trống, engine sẽ tự gọi simulateFxRisk */
  scenarioResults?: RiskScenarioOutcome[];
  /** Tỷ lệ biến động tùy chỉnh (%) nếu để engine tự chạy simulateFxRisk */
  customShockPercent?: number | null;
  /** Ngày hiện tại chuẩn hóa (YYYY-MM-DD) để kiểm thử xác định (deterministic) */
  asOfDate?: string;
}

export type AdvisorPriority = "Ưu tiên cao" | "Khuyến nghị" | "Theo dõi";

export type AdvisorCategory =
  | "monitor_exposure"
  | "contingency_budget"
  | "evaluate_forward"
  | "compare_schedules"
  | "review_procurement_budget";

export interface AdvisorCalculationRow {
  label: string;
  rateText?: string;
  amountText: string;
  diffText?: string;
  tone?: "neutral" | "warn" | "danger";
}

export interface FxAdvisorRecommendation {
  id: string;
  category: AdvisorCategory;
  categoryLabel: string;
  priority: AdvisorPriority;
  title: string;
  summary: string;
  impactBadgeText: string;
  impactTone: "danger" | "warning" | "teal" | "neutral";
  triggerCondition: string;
  financialReasoning: string;
  supportingCalculation: string;
  calculationRows?: AdvisorCalculationRow[];
  limitationsAndAssumptions: string;
}

export interface FxAdvisorDirectionExplanation {
  tradeType: TradeClassification;
  headline: string;
  explanation: string;
  adverseDirectionLabel: string;
  favorableDirectionLabel: string;
}

export interface FxAdvisorSuccess {
  ok: true;
  tradeType: TradeClassification;
  currency: string;
  contractValue: number;
  paymentDate: string;
  daysUntilPayment: number;
  currentReferenceRate: number;
  baselineVnd: number;
  directionExplanation: FxAdvisorDirectionExplanation;
  scenarios: RiskScenarioOutcome[];
  adverseModerateScenario: RiskScenarioOutcome;
  adverseSevereScenario: RiskScenarioOutcome;
  recommendations: FxAdvisorRecommendation[];
  complianceNotice: string;
}

export interface FxAdvisorError {
  ok: false;
  errors: ValidationFailure[];
  message: string;
}

export type FxAdvisorResult = FxAdvisorSuccess | FxAdvisorError;

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

function calculateDaysBetween(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((toMs - fromMs) / (24 * 60 * 60 * 1000));
}

function getTodayIsoUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatDateVi(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function findScenarioByShock(
  scenarios: RiskScenarioOutcome[],
  targetShock: number
): RiskScenarioOutcome | undefined {
  return scenarios.find((s) => roundTo(s.shockPercent, 2) === targetShock);
}

function formatCompactMoneyVi(vnd: number): string {
  const abs = Math.abs(vnd);
  if (abs >= 1_000_000_000) {
    return `${(vnd / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${(vnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} triệu ₫`;
  }
  return formatVnd(vnd);
}

function formatShortBadgeMoneyVi(vnd: number): string {
  const abs = Math.abs(vnd);
  if (abs >= 1_000_000_000) {
    return `${(abs / 1_000_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}tr ₫`;
  }
  return formatVnd(abs);
}

function formatCompactRangeVi(minVnd: number, maxVnd: number): string {
  if (Math.abs(minVnd) >= 1_000_000 && Math.abs(maxVnd) < 1_000_000_000) {
    const a = (minVnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const b = (maxVnd / 1_000_000).toLocaleString("vi-VN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `${a} – ${b} triệu ₫`;
  }
  return `${formatCompactMoneyVi(minVnd)} – ${formatCompactMoneyVi(maxVnd)}`;
}

export function evaluateFxAdvisor(input: FxAdvisorInput): FxAdvisorResult {
  const errors: ValidationFailure[] = [];
  const currency = input.currency.trim().toUpperCase();

  if (input.tradeType !== "import" && input.tradeType !== "export") {
    errors.push({
      field: "tradeType",
      message: "Phân loại giao dịch phải là Nhập khẩu (import) hoặc Xuất khẩu (export).",
    });
  }

  if (!currency) {
    errors.push({
      field: "currency",
      message: "Vui lòng chọn đồng tiền giao dịch.",
    });
  }

  const valueErr = validatePositive(
    input.contractValue,
    "contractValue",
    "Giá trị hợp đồng ngoại tệ"
  );
  if (valueErr) errors.push(valueErr);

  const rateErr = validatePositive(
    input.currentReferenceRate,
    "currentReferenceRate",
    "Tỷ giá tham chiếu hiện tại"
  );
  if (rateErr) errors.push(rateErr);

  if (!isValidIsoDate(input.paymentDate)) {
    errors.push({
      field: "paymentDate",
      message: "Ngày thanh toán phải đúng định dạng YYYY-MM-DD hợp lệ.",
    });
  }

  const asOfDate = input.asOfDate ?? getTodayIsoUtc();
  if (!isValidIsoDate(asOfDate)) {
    errors.push({
      field: "asOfDate",
      message: "Ngày tham chiếu đánh giá không hợp lệ.",
    });
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      message: errors[0].message,
    };
  }

  // Sử dụng kết quả mô phỏng kịch bản được truyền vào hoặc tự chạy Module 3 (simulateFxRisk)
  let scenarios: RiskScenarioOutcome[];
  if (input.scenarioResults && input.scenarioResults.length > 0) {
    scenarios = input.scenarioResults;
  } else {
    const sim = simulateFxRisk({
      contractCurrency: currency,
      foreignAmount: input.contractValue,
      baselineRate: input.currentReferenceRate,
      customShockPercent: input.customShockPercent ?? null,
    });
    if (!sim.ok) {
      return {
        ok: false,
        errors: sim.errors,
        message: sim.message,
      };
    }
    scenarios = sim.scenarios;
  }

  const baselineVnd = roundVnd(input.contractValue * input.currentReferenceRate);
  const daysUntilPayment = calculateDaysBetween(asOfDate, input.paymentDate);

  // Giải thích chiều tác động tỷ giá riêng biệt cho Nhập khẩu và Xuất khẩu
  const directionExplanation: FxAdvisorDirectionExplanation =
    input.tradeType === "import"
      ? {
          tradeType: "import",
          headline: `Nếu ${currency}/VND tăng, chi phí trả nhà cung cấp sẽ tăng`,
          explanation: `Với doanh nghiệp nhập khẩu cần trả bằng ${currency}, khi tỷ giá ${currency}/VND tăng lên, số tiền VND cần chi cho cùng một hợp đồng sẽ tăng tương ứng (giả định các điều kiện khác không đổi).`,
          adverseDirectionLabel: `${currency} tăng giá làm tăng số tiền VND phải trả`,
          favorableDirectionLabel: `${currency} giảm giá giúp giảm số tiền VND phải trả`,
        }
      : {
          tradeType: "export",
          headline: `Nếu ${currency}/VND giảm, tiền VND thực thu sẽ ít đi`,
          explanation: `Với doanh nghiệp xuất khẩu nhận thanh toán bằng ${currency}, khi tỷ giá ${currency}/VND giảm xuống, số tiền VND quy đổi từ khoản phải thu có thể giảm đi (giả định các điều kiện khác không đổi).`,
          adverseDirectionLabel: `${currency} giảm giá làm giảm số tiền VND thực thu`,
          favorableDirectionLabel: `${currency} tăng giá giúp tăng số tiền VND thực thu`,
        };

  // Xác định kịch bản bất lợi vừa (±2%) và bất lợi mạnh (±5%) theo chiều giao dịch
  const moderateShock = input.tradeType === "import" ? 2 : -2;
  const severeShock = input.tradeType === "import" ? 5 : -5;

  const fallbackScenario = (shock: number): RiskScenarioOutcome => {
    const revisedRate = roundTo(input.currentReferenceRate * (1 + shock / 100), 4);
    const revisedVnd = roundVnd(input.contractValue * revisedRate);
    const diff = revisedVnd - baselineVnd;
    return {
      id: `fallback-${shock}`,
      label: formatPercentVi(shock, { decimals: 0 }),
      shockPercent: shock,
      revisedRate,
      revisedVnd,
      differenceVnd: diff,
      differencePercent: baselineVnd > 0 ? roundTo((diff / baselineVnd) * 100, 2) : 0,
      isBaseline: false,
      isCustom: false,
      impact:
        input.tradeType === "import"
          ? diff > 0
            ? "unfavorable"
            : "favorable"
          : diff < 0
            ? "unfavorable"
            : "favorable",
      formula: `${formatCurrencyAmount(input.contractValue, currency)} × ${formatExchangeRate(revisedRate, "VND")} ₫ = ${formatVnd(revisedVnd)}`,
    };
  };

  const adverseModerate =
    findScenarioByShock(scenarios, moderateShock) ?? fallbackScenario(moderateShock);
  const adverseSevere =
    findScenarioByShock(scenarios, severeShock) ?? fallbackScenario(severeShock);

  const moderateDeltaAbs = Math.abs(adverseModerate.differenceVnd);
  const severeDeltaAbs = Math.abs(adverseSevere.differenceVnd);
  const isLargeExposure = baselineVnd >= 1_000_000_000; // >= 1 tỷ VND
  const isUrgentWindow = daysUntilPayment <= 14;
  const isMediumOrLongWindow = daysUntilPayment >= 15;

  const formattedForeign = formatCurrencyAmount(input.contractValue, currency);
  const formattedRate = formatExchangeRate(input.currentReferenceRate, "VND");
  const formattedPaymentDate = formatDateVi(input.paymentDate);
  const formattedAsOfDate = formatDateVi(asOfDate);
  const onePercentDelta = roundVnd(baselineVnd * 0.01);
  const compactRange = formatCompactRangeVi(moderateDeltaAbs, severeDeltaAbs);
  const shortSevere = formatShortBadgeMoneyVi(severeDeltaAbs);
  const shortOnePct = formatShortBadgeMoneyVi(onePercentDelta);
  const isImport = input.tradeType === "import";

  const scenarioComparisonRows: AdvisorCalculationRow[] = [
    {
      label: "Mức hiện tại (0%)",
      rateText: `${formattedRate} ₫`,
      amountText: formatVnd(baselineVnd),
      diffText: "0 ₫",
      tone: "neutral",
    },
    {
      label: `Kịch bản ${formatPercentVi(moderateShock, { decimals: 0 })}`,
      rateText: `${formatExchangeRate(adverseModerate.revisedRate, "VND")} ₫`,
      amountText: formatVnd(adverseModerate.revisedVnd),
      diffText: `${adverseModerate.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseModerate.differenceVnd)}`,
      tone: "warn",
    },
    {
      label: `Kịch bản ${formatPercentVi(severeShock, { decimals: 0 })}`,
      rateText: `${formatExchangeRate(adverseSevere.revisedRate, "VND")} ₫`,
      amountText: formatVnd(adverseSevere.revisedVnd),
      diffText: `${adverseSevere.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseSevere.differenceVnd)}`,
      tone: "danger",
    },
  ];

  const recommendations: FxAdvisorRecommendation[] = [];

  // 1. Theo dõi tỷ giá
  recommendations.push({
    id: "rec-monitor-exposure",
    category: "monitor_exposure",
    categoryLabel: "Theo dõi tỷ giá",
    priority: isUrgentWindow ? "Ưu tiên cao" : "Theo dõi",
    title: isUrgentWindow
      ? `Theo dõi tỷ giá ${currency}/VND hằng ngày (${daysUntilPayment < 0 ? `quá hạn ${Math.abs(daysUntilPayment)} ngày` : `còn ${daysUntilPayment} ngày`})`
      : `Cài mốc theo dõi cho khoản ${formattedForeign} (mỗi 1% ≈ ${formatCompactMoneyVi(onePercentDelta)})`,
    summary: isUrgentWindow
      ? `Khoản ${isImport ? "thanh toán" : "phải thu"} đã cận ngày đến hạn, cần kiểm tra giá ngân hàng mỗi ngày để tránh bất ngờ.`
      : `Giúp phát hiện sớm nếu ${currency}/VND ${isImport ? "tăng" : "giảm"} vượt kế hoạch trong ${daysUntilPayment} ngày chờ ${isImport ? "thanh toán" : "thu tiền"}.`,
    impactBadgeText: isUrgentWindow
      ? `Cận hạn · ±${shortOnePct}/1%`
      : `Mỗi 1% ≈ ${shortOnePct}`,
    impactTone: isUrgentWindow ? "danger" : "warning",
    triggerCondition: isUrgentWindow
      ? `Còn ${daysUntilPayment} ngày đến hạn thanh toán (${formattedPaymentDate}) cho khoản thanh toán ngoại tệ chưa khóa tỷ giá trị giá ${formatVnd(baselineVnd)}.`
      : `Khoản ${isImport ? "thanh toán" : "phải thu"} ngoại tệ chưa khóa tỷ giá bằng ${currency} có quy mô ${formatVnd(baselineVnd)}, thời hạn còn ${daysUntilPayment} ngày (tính từ ${formattedAsOfDate}).`,
    financialReasoning: isImport
      ? `Mỗi khi ${currency}/VND tăng 1%, doanh nghiệp phải trả thêm khoảng ${formatVnd(onePercentDelta)} để mua đủ ${formattedForeign}.`
      : `Mỗi khi ${currency}/VND giảm 1%, khoản thu quy đổi về VND sẽ giảm khoảng ${formatVnd(onePercentDelta)}.`,
    supportingCalculation: `Giá trị hiện tại: ${formattedForeign} × ${formattedRate} ₫ = ${formatVnd(baselineVnd)}. Mỗi 1% biến động tương đương ${formatVnd(onePercentDelta)}.`,
    calculationRows: [
      {
        label: "Giá trị quy đổi hiện tại",
        rateText: `${formattedRate} ₫`,
        amountText: formatVnd(baselineVnd),
        diffText: "Cơ sở",
        tone: "neutral",
      },
      {
        label: "Ảnh hưởng mỗi 1% biến động",
        rateText: `±${formatExchangeRate(roundTo(input.currentReferenceRate * 0.01, 2), "VND")} ₫`,
        amountText: formatVnd(onePercentDelta),
        diffText: "±1,0%",
        tone: "warn",
      },
    ],
    limitationsAndAssumptions: `Dựa trên tỷ giá tham chiếu hiện tại (${formattedRate} ₫) và giả định các yếu tố khác không đổi. Tỷ giá giao dịch thực tế phụ thuộc vào báo giá của ngân hàng thương mại tại thời điểm mua bán.`,
  });

  // 2. Dự phòng tiền mặt
  recommendations.push({
    id: "rec-contingency-budget",
    category: "contingency_budget",
    categoryLabel: "Dự phòng tiền mặt",
    priority: isLargeExposure || severeDeltaAbs >= 50_000_000 ? "Ưu tiên cao" : "Khuyến nghị",
    title: isImport
      ? `Chuẩn bị quỹ dự phòng ${compactRange}`
      : `Dự trù biên độ hụt thu ${compactRange}`,
    summary: isImport
      ? `Để không bị thiếu hụt tiền mặt nếu ${currency}/VND tăng thêm 2%–5% vào đúng ngày thanh toán.`
      : `Để đảm bảo vẫn đủ tiền VND chi trả chi phí nội địa nếu ${currency}/VND giảm 2%–5% khi nhận tiền.`,
    impactBadgeText: isImport
      ? `Rủi ro +${shortSevere}`
      : `Hụt thu -${shortSevere}`,
    impactTone: "danger",
    triggerCondition: `Kịch bản thử nghiệm ${formatPercentVi(moderateShock, { decimals: 0 })} làm chênh lệch ${formatVnd(moderateDeltaAbs)}, còn kịch bản ${formatPercentVi(severeShock, { decimals: 0 })} làm chênh lệch ${formatVnd(severeDeltaAbs)}.`,
    financialReasoning: isImport
      ? `Nếu tỷ giá tăng vào ngày trả nợ mà chưa chuẩn bị sẵn tiền dự phòng, doanh nghiệp dễ bị căng thẳng dòng tiền hoặc phải vay bổ sung ngắn hạn.`
      : `Nếu tỷ giá giảm khi khách hàng thanh toán, số tiền VND nhận về thấp hơn kế hoạch có thể ảnh hưởng lịch chi lương, thuế và nguyên vật liệu.`,
    supportingCalculation: `Mức hiện tại (0%): ${formatVnd(baselineVnd)} · Kịch bản ${formatPercentVi(moderateShock, { decimals: 0 })}: ${formatVnd(adverseModerate.revisedVnd)} · Kịch bản ${formatPercentVi(severeShock, { decimals: 0 })}: ${formatVnd(adverseSevere.revisedVnd)}.`,
    calculationRows: scenarioComparisonRows,
    limitationsAndAssumptions: `Các mức ±2% và ±5% là kịch bản thử nghiệm để kiểm tra sức chịu đựng dòng tiền, không phải dự đoán tỷ giá. Chưa gồm phí chuyển tiền và chênh lệch mua–bán của ngân hàng.`,
  });

  // 3. Khóa tỷ giá Forward
  recommendations.push({
    id: "rec-evaluate-forward",
    category: "evaluate_forward",
    categoryLabel: "Khóa tỷ giá Forward",
    priority: isMediumOrLongWindow && isLargeExposure ? "Ưu tiên cao" : "Khuyến nghị",
    title: isMediumOrLongWindow
      ? `Hỏi ngân hàng báo giá khóa tỷ giá kỳ hạn (Forward) cho kỳ hạn ${daysUntilPayment} ngày`
      : `So sánh mua giao ngay (Spot) và chốt tỷ giá sớm với ngân hàng`,
    summary: isMediumOrLongWindow
      ? `Giúp chốt trước số tiền VND cần ${isImport ? "trả" : "thu"} cho khoản ${formatCompactMoneyVi(baselineVnd)}, tránh rủi ro biến động tới ${formatCompactMoneyVi(severeDeltaAbs)}.`
      : `Kỳ hạn còn ngắn (${daysUntilPayment} ngày); nên kiểm tra sớm báo giá giao ngay và phí giao dịch từ ngân hàng.`,
    impactBadgeText: `Bảo vệ tới ${shortSevere}`,
    impactTone: "teal",
    triggerCondition: isMediumOrLongWindow
      ? `Kỳ hạn thanh toán còn ${daysUntilPayment} ngày (từ 15 ngày trở lên) cho khoản ngoại tệ chưa khóa tỷ giá trị giá ${formatVnd(baselineVnd)}.`
      : `Kỳ hạn thanh toán dưới 15 ngày (còn ${daysUntilPayment} ngày), cần sớm chốt phương án mua bán với ngân hàng.`,
    financialReasoning: isImport
      ? `Hợp đồng kỳ hạn (Forward) giúp cố định trước giá mua ${currency} cho ngày thanh toán, giữ ổn định chi phí đầu vào thay vì phụ thuộc diễn biến thị trường.`
      : `Hợp đồng kỳ hạn (Forward) giúp cố định trước giá bán ${currency} cho khoản thu tương lai, bảo vệ chắc chắn doanh thu bằng VND.`,
    supportingCalculation: `So sánh mức ổn định ${formatVnd(baselineVnd)} với rủi ro kịch bản ${formatPercentVi(severeShock, { decimals: 0 })} chênh lệch ${formatVnd(severeDeltaAbs)} (chưa tính điểm kỳ hạn ngân hàng).`,
    calculationRows: scenarioComparisonRows,
    limitationsAndAssumptions: `Chưa tính điểm kỳ hạn (chênh lệch lãi suất VND–${currency}), ký quỹ và bộ chứng từ theo quy định ngân hàng. Nếu sau khi khóa Forward tỷ giá diễn biến có lợi hơn, doanh nghiệp sẽ không hưởng phần lợi đó.`,
  });

  // 4. Chia đợt thanh toán
  recommendations.push({
    id: "rec-compare-schedules",
    category: "compare_schedules",
    categoryLabel: "Chia đợt thanh toán",
    priority: isUrgentWindow ? "Ưu tiên cao" : "Theo dõi",
    title: isImport
      ? `Cân nhắc chia 2 đợt thanh toán (${formatCurrencyAmount(input.contractValue / 2, currency)}/đợt)`
      : `Khớp lịch thu ${currency} với các khoản chi cùng ngoại tệ (nếu có)`,
    summary: isImport
      ? `Giảm một nửa rủi ro phải mua toàn bộ ${formattedForeign} đúng vào ngày tỷ giá biến động mạnh.`
      : `Tận dụng nguồn ${currency} thu về để trả thẳng các khoản chi cùng đồng tiền, giảm chi phí đổi qua lại VND.`,
    impactBadgeText: isImport ? "Giảm 50% mỗi đợt" : "Giảm phí quy đổi",
    impactTone: "neutral",
    triggerCondition: `Toàn bộ ${formattedForeign} đang dồn vào một ngày thanh toán duy nhất (${formattedPaymentDate}).`,
    financialReasoning: `Dồn toàn bộ khoản tiền vào một ngày duy nhất khiến chi phí phụ thuộc hoàn toàn vào tỷ giá phiên hôm đó. Chia nhỏ thành nhiều đợt hoặc đối trừ cùng đồng tiền giúp dàn đều rủi ro.`,
    supportingCalculation: `Chia 2 đợt bằng nhau: mỗi đợt ${formatCurrencyAmount(input.contractValue / 2, currency)} ≈ ${formatVnd(roundVnd(baselineVnd / 2))} ở tỷ giá hiện tại.`,
    calculationRows: [
      {
        label: "Thanh toán 1 lần (100%)",
        rateText: formattedForeign,
        amountText: formatVnd(baselineVnd),
        diffText: "Tập trung rủi ro",
        tone: "warn",
      },
      {
        label: "Chia 2 đợt (50% / đợt)",
        rateText: formatCurrencyAmount(input.contractValue / 2, currency),
        amountText: formatVnd(roundVnd(baselineVnd / 2)),
        diffText: "Giảm 50% mỗi lần",
        tone: "neutral",
      },
    ],
    limitationsAndAssumptions: `Việc chia đợt phụ thuộc vào thỏa thuận hợp đồng (L/C, T/T), sự đồng ý của đối tác và phí chuyển tiền quốc tế cho từng lần giao dịch.`,
  });

  // 5. Rà soát ngân sách / Biên lợi nhuận
  recommendations.push({
    id: "rec-review-procurement-budget",
    category: "review_procurement_budget",
    categoryLabel: isImport ? "Rà soát ngân sách" : "Bảo vệ biên lợi nhuận",
    priority: severeDeltaAbs >= 100_000_000 ? "Ưu tiên cao" : "Khuyến nghị",
    title: isImport
      ? `Kiểm tra biên lợi nhuận nếu chi phí nhập tăng ${compactRange}`
      : `Kiểm tra biên lợi nhuận nếu doanh thu quy đổi giảm ${compactRange}`,
    summary: isImport
      ? `Đảm bảo giá bán nội địa vẫn còn đủ biên lãi nếu tỷ giá ${currency}/VND tăng 2%–5% trước khi thanh toán.`
      : `Đảm bảo đơn hàng xuất khẩu vẫn có lãi sau khi trừ chi phí sản xuất nội địa nếu tỷ giá giảm 2%–5%.`,
    impactBadgeText: isImport
      ? `Tác động +${shortSevere}`
      : `Tác động -${shortSevere}`,
    impactTone: severeDeltaAbs >= 100_000_000 ? "danger" : "warning",
    triggerCondition: `Áp dụng cho hợp đồng ${isImport ? "nhập khẩu" : "xuất khẩu"} quy mô ${formatVnd(baselineVnd)} để rà soát ngưỡng chịu đựng của kế hoạch tài chính.`,
    financialReasoning: isImport
      ? `Giá vốn hàng nhập chiếm tỷ trọng lớn trong tổng chi phí. Nếu tỷ giá tăng vượt phần dự phòng mà chưa kịp điều chỉnh giá bán, biên lãi gộp sẽ bị co lại trực tiếp.`
      : `Chi phí sản xuất trả bằng VND cố định trong khi doanh thu thu bằng ${currency}, nên tỷ giá giảm sẽ làm thu hẹp trực tiếp phần lợi nhuận ròng.`,
    supportingCalculation: `Kịch bản ${formatPercentVi(moderateShock, { decimals: 0 })}: chênh ${formatVnd(moderateDeltaAbs)} (2%). Kịch bản ${formatPercentVi(severeShock, { decimals: 0 })}: chênh ${formatVnd(severeDeltaAbs)} (5%).`,
    calculationRows: scenarioComparisonRows,
    limitationsAndAssumptions: `Chỉ tính phần ảnh hưởng trực tiếp từ tỷ giá của giá trị hợp đồng; chưa bao gồm biến động giá nguyên liệu thế giới, thuế nhập khẩu hoặc cước vận tải.`,
  });

  return {
    ok: true,
    tradeType: input.tradeType,
    currency,
    contractValue: input.contractValue,
    paymentDate: input.paymentDate,
    daysUntilPayment,
    currentReferenceRate: input.currentReferenceRate,
    baselineVnd,
    directionExplanation,
    scenarios,
    adverseModerateScenario: adverseModerate,
    adverseSevereScenario: adverseSevere,
    recommendations,
    complianceNotice: FX_ADVISOR_COMPLIANCE_NOTICE,
  };
}
