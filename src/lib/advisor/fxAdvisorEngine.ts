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
 *   1. Điều kiện kích hoạt (triggerCondition)
 *   2. Cơ sở tài chính (financialReasoning)
 *   3. Phép tính minh họa đi kèm (supportingCalculation)
 *   4. Giới hạn & giả định (limitationsAndAssumptions)
 */

export const FX_ADVISOR_COMPLIANCE_NOTICE =
  "Tuyên bố miễn trừ trách nhiệm: Công cụ Trợ lý FX chỉ cung cấp hỗ trợ ra quyết định dựa trên bộ quy tắc minh bạch và số liệu mô phỏng giả định. Hệ thống KHÔNG dự báo biến động tỷ giá, KHÔNG cam kết kết quả tài chính và KHÔNG cấu thành tư vấn đầu tư hay khuyến nghị giao dịch ngoại hối cá nhân hóa. Doanh nghiệp cần trao đổi trực tiếp với ngân hàng thương mại và bộ phận tài chính nội bộ trước khi thực hiện giao dịch.";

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

export interface FxAdvisorRecommendation {
  id: string;
  category: AdvisorCategory;
  categoryLabel: string;
  priority: AdvisorPriority;
  title: string;
  summary: string;
  triggerCondition: string;
  financialReasoning: string;
  supportingCalculation: string;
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

function findScenarioByShock(
  scenarios: RiskScenarioOutcome[],
  targetShock: number
): RiskScenarioOutcome | undefined {
  return scenarios.find((s) => roundTo(s.shockPercent, 2) === targetShock);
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
          headline: `Rủi ro tăng chi phí VND đối với nghĩa vụ thanh toán ${currency} (Nhập khẩu)`,
          explanation: `Với doanh nghiệp nhập khẩu phải thanh toán bằng ${currency}, khi tỷ giá ${currency}/VND tăng lên, số tiền VND cần chi trả cho cùng một giá trị hợp đồng ngoại tệ sẽ tăng tương ứng (giả định các điều kiện khác không đổi).`,
          adverseDirectionLabel: `${currency} tăng giá so với VND (làm tăng nghĩa vụ thanh toán VND)`,
          favorableDirectionLabel: `${currency} giảm giá so với VND (làm giảm nghĩa vụ thanh toán VND)`,
        }
      : {
          tradeType: "export",
          headline: `Rủi ro giảm giá trị khoản thu VND đối với doanh thu ${currency} (Xuất khẩu)`,
          explanation: `Với doanh nghiệp xuất khẩu sẽ nhận thanh toán bằng ${currency}, khi tỷ giá ${currency}/VND giảm xuống, giá trị quy đổi sang VND của khoản phải thu ngoại tệ có thể giảm đi (giả định các điều kiện khác không đổi).`,
          adverseDirectionLabel: `${currency} giảm giá so với VND (làm giảm giá trị quy đổi VND của khoản thu)`,
          favorableDirectionLabel: `${currency} tăng giá so với VND (làm tăng giá trị quy đổi VND của khoản thu)`,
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
  const isImport = input.tradeType === "import";

  const recommendations: FxAdvisorRecommendation[] = [];

  // 1. Theo dõi vị thế rủi ro tỷ giá (Monitor exposure)
  recommendations.push({
    id: "rec-monitor-exposure",
    category: "monitor_exposure",
    categoryLabel: "Theo dõi vị thế FX",
    priority: isUrgentWindow ? "Ưu tiên cao" : "Theo dõi",
    title: isUrgentWindow
      ? `Theo dõi sát tỷ giá ${currency}/VND hàng ngày cho đến mốc thanh toán (${daysUntilPayment < 0 ? `quá hạn ${Math.abs(daysUntilPayment)} ngày` : `còn ${daysUntilPayment} ngày`})`
      : `Thiết lập ngưỡng cảnh báo biến động cho vị thế ${formattedForeign}`,
    summary: isUrgentWindow
      ? `Khoản ${isImport ? "thanh toán" : "phải thu"} đang ở vùng cận hạn; cần theo dõi sát biến động tỷ giá thị trường và biểu tỷ giá ngân hàng giao dịch.`
      : `Duy trì theo dõi định kỳ tỷ giá tham chiếu ${currency}/VND so với tỷ giá kế hoạch nội bộ trong suốt thời gian chờ thanh toán (${daysUntilPayment} ngày).`,
    triggerCondition: isUrgentWindow
      ? `Thời hạn còn lại đến ngày thanh toán (${input.paymentDate}) ≤ 14 ngày (hiện tại: ${daysUntilPayment} ngày) và quy mô quy đổi cơ sở đạt ${formatVnd(baselineVnd)}.`
      : `Vị thế ngoại tệ mở bằng ${currency} có quy mô ${formatVnd(baselineVnd)} với thời hạn thanh toán còn ${daysUntilPayment} ngày (tính từ ${asOfDate}).`,
    financialReasoning: isImport
      ? `Mỗi 1% biến động tăng của tỷ giá ${currency}/VND sẽ trực tiếp làm tăng số tiền VND cần chi ra để thanh toán cho nhà cung cấp. Việc theo dõi tập trung giúp bộ phận tài chính chủ động chuẩn bị nguồn VND kịp thời.`
      : `Mỗi 1% biến động giảm của tỷ giá ${currency}/VND sẽ trực tiếp làm giảm giá trị VND thực thu khi chuyển đổi ngoại tệ về tài khoản nội địa. Theo dõi chủ động giúp nhận diện sớm rủi ro suy giảm doanh thu quy đổi.`,
    supportingCalculation: `Giá trị cơ sở: ${formattedForeign} × ${formattedRate} ₫ = ${formatVnd(baselineVnd)}. Mỗi 1% biến động tỷ giá tương đương khoảng ${formatVnd(roundVnd(baselineVnd * 0.01))} chênh lệch VND.`,
    limitationsAndAssumptions: `Dựa trên tỷ giá tham chiếu hiện tại (${formattedRate} ₫) và giả định các yếu tố khác không đổi. Không phải dự báo chiều hướng tỷ giá; tỷ giá giao dịch thực tế phụ thuộc vào biểu tỷ giá mua/bán của ngân hàng thương mại tại thời điểm giao dịch.`,
  });

  // 2. Lập ngân sách dự phòng (Prepare contingency budgets)
  recommendations.push({
    id: "rec-contingency-budget",
    category: "contingency_budget",
    categoryLabel: "Ngân sách dự phòng",
    priority: isLargeExposure || severeDeltaAbs >= 50_000_000 ? "Ưu tiên cao" : "Khuyến nghị",
    title: isImport
      ? `Chuẩn bị quỹ dự phòng thanh toán từ ${formatVnd(moderateDeltaAbs)} đến ${formatVnd(severeDeltaAbs)}`
      : `Dự phòng biến động dòng tiền thu về ở mức ${formatVnd(moderateDeltaAbs)} – ${formatVnd(severeDeltaAbs)}`,
    summary: isImport
      ? `Bố trí phần đệm dòng tiền VND tương ứng kịch bản bất lợi +2% đến +5% để tránh thiếu hụt thanh khoản khi đến ngày thanh toán.`
      : `Đưa biên độ giảm doanh thu VND tương ứng kịch bản -2% đến -5% vào kế hoạch dòng tiền để đảm bảo khả năng chi trả chi phí nội địa.`,
    triggerCondition: `Kịch bản mô phỏng bất lợi ${formatPercentVi(moderateShock, { decimals: 0 })} tạo chênh lệch ${formatVnd(moderateDeltaAbs)}, và kịch bản ${formatPercentVi(severeShock, { decimals: 0 })} tạo chênh lệch ${formatVnd(severeDeltaAbs)}.`,
    financialReasoning: isImport
      ? `Nếu tỷ giá ${currency}/VND tăng đúng vào kỳ đáo hạn thanh toán mà doanh nghiệp chưa dự phòng nguồn VND, chi phí mua ngoại tệ tăng thêm có thể gây áp lực thanh khoản hoặc buộc phải sử dụng hạn mức tín dụng ngắn hạn.`
      : `Nếu tỷ giá ${currency}/VND giảm tại thời điểm thu ngoại tệ, lượng VND quy đổi thấp hơn kế hoạch có thể ảnh hưởng đến dòng tiền chi trả nguyên vật liệu, lương và nghĩa vụ thuế bằng VND.`,
    supportingCalculation: `Cơ sở (0%): ${formatVnd(baselineVnd)} | Kịch bản ${formatPercentVi(moderateShock, { decimals: 0 })} (tỷ giá ${formatExchangeRate(adverseModerate.revisedRate, "VND")} ₫): ${formatVnd(adverseModerate.revisedVnd)} (chênh lệch ${adverseModerate.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseModerate.differenceVnd)}) | Kịch bản ${formatPercentVi(severeShock, { decimals: 0 })} (tỷ giá ${formatExchangeRate(adverseSevere.revisedRate, "VND")} ₫): ${formatVnd(adverseSevere.revisedVnd)} (chênh lệch ${adverseSevere.differenceVnd > 0 ? "+" : ""}${formatVnd(adverseSevere.differenceVnd)}).`,
    limitationsAndAssumptions: `Các mức biến động ±2% và ±5% là kịch bản kiểm tra độ nhạy giả định, không phải dự đoán tỷ giá sẽ đạt mức đó. Không bao gồm phí chuyển tiền quốc tế, phí ngân hàng trung gian hay chênh lệch mua–bán (spread).`,
  });

  // 3. Đánh giá hợp đồng kỳ hạn (FX Forward) với ngân hàng
  recommendations.push({
    id: "rec-evaluate-forward",
    category: "evaluate_forward",
    categoryLabel: "Đánh giá FX Forward",
    priority: isMediumOrLongWindow && isLargeExposure ? "Ưu tiên cao" : "Khuyến nghị",
    title: isMediumOrLongWindow
      ? `Trao đổi với ngân hàng thương mại để đánh giá báo giá hợp đồng kỳ hạn (FX Forward) cho kỳ hạn ${daysUntilPayment} ngày`
      : `Kiểm tra phương án giao ngay (Spot) so với chốt tỷ giá kỳ hạn ngắn với ngân hàng`,
    summary: isMediumOrLongWindow
      ? `Với kỳ hạn còn ${daysUntilPayment} ngày và giá trị ${formatVnd(baselineVnd)}, doanh nghiệp có thể cân nhắc lấy báo giá FX Forward từng phần hoặc toàn phần để khóa mức tỷ giá biết trước.`
      : `Thời gian đến hạn khá ngắn (${daysUntilPayment} ngày); cần hỏi trực tiếp ngân hàng thương mại về tỷ giá giao ngay, phí và điều kiện chứng từ.`,
    triggerCondition: isMediumOrLongWindow
      ? `Thời gian đến ngày thanh toán ≥ 15 ngày (${daysUntilPayment} ngày) và giá trị quy đổi cơ sở là ${formatVnd(baselineVnd)}.`
      : `Thời gian đến ngày thanh toán < 15 ngày (${daysUntilPayment} ngày); vẫn cần đánh giá phương án chốt tỷ giá sớm với ngân hàng phục vụ.`,
    financialReasoning: isImport
      ? `Hợp đồng mua ngoại tệ kỳ hạn (FX Forward) giúp doanh nghiệp nhập khẩu cố định trước tỷ giá mua ${currency} cho ngày thanh toán tương lai, qua đó ổn định chi phí VND và giảm sự phụ thuộc vào biến động thị trường.`
      : `Hợp đồng bán ngoại tệ kỳ hạn (FX Forward) giúp doanh nghiệp xuất khẩu cố định trước tỷ giá bán ${currency} cho khoản phải thu tương lai, bảo vệ mức doanh thu VND dự kiến.`,
    supportingCalculation: `So sánh chi phí ổn định theo cơ sở ${formatVnd(baselineVnd)} với rủi ro bất lợi ${formatPercentVi(severeShock, { decimals: 0 })} tương đương ${formatVnd(severeDeltaAbs)} chênh lệch VND (trước khi tính điểm kỳ hạn Forward và phí ngân hàng).`,
    limitationsAndAssumptions: `Phép tính chưa bao gồm điểm kỳ hạn (forward points / chênh lệch lãi suất VND–${currency}), yêu cầu ký quỹ và hồ sơ chứng từ xuất nhập khẩu hợp lệ theo quy định quản lý ngoại hối. Nếu tỷ giá diễn biến thuận lợi sau khi chốt Forward, doanh nghiệp sẽ không hưởng phần lợi ích đó. Đây không phải khuyến nghị giao dịch cá nhân hóa.`,
  });

  // 4. So sánh lịch trình thanh toán (Compare payment schedules)
  recommendations.push({
    id: "rec-compare-schedules",
    category: "compare_schedules",
    categoryLabel: "Lịch trình thanh toán",
    priority: isUrgentWindow ? "Ưu tiên cao" : "Theo dõi",
    title: isImport
      ? "So sánh phương án chia đợt thanh toán hoặc khớp dòng tiền thu–chi ngoại tệ"
      : "Đối chiếu lịch thu tiền xuất khẩu với các nghĩa vụ chi trả bằng ngoại tệ (nếu có)",
    summary: isImport
      ? "Đánh giá khả năng tách lịch mua ngoại tệ theo nhiều mốc hoặc đối trừ tự nhiên (natural hedging) nếu doanh nghiệp đồng thời có nguồn thu cùng đồng tiền."
      : "Rà soát thời điểm khách hàng nước ngoài chuyển tiền và so sánh với lịch chi trả nhập khẩu bằng cùng ngoại tệ để giảm chi phí quy đổi hai chiều.",
    triggerCondition: `Ngày thanh toán dự kiến là ${input.paymentDate} (${daysUntilPayment < 0 ? `đã quá hạn ${Math.abs(daysUntilPayment)} ngày` : `còn ${daysUntilPayment} ngày`}) với giá trị tập trung ${formattedForeign}.`,
    financialReasoning: `Tập trung toàn bộ nghĩa vụ hoặc khoản thu ngoại tệ vào một ngày duy nhất khiến kết quả tài chính nhạy cảm hoàn toàn với tỷ giá của phiên đó. So sánh lịch thanh toán theo đợt hoặc khớp dòng tiền cùng đồng tiền giúp phân tán rủi ro thời điểm.`,
    supportingCalculation: `Nếu chia nghĩa vụ ${formattedForeign} thành 2 đợt bằng nhau (${formatCurrencyAmount(input.contractValue / 2, currency)}/đợt), mỗi đợt tương ứng ${formatVnd(roundVnd(baselineVnd / 2))} ở tỷ giá cơ sở, giảm một nửa mức phơi nhiễm tại cùng một thời điểm giao dịch.`,
    limitationsAndAssumptions: `Khả năng điều chỉnh hoặc chia đợt thanh toán phụ thuộc hoàn toàn vào điều khoản hợp đồng thương mại (L/C, T/T, D/A), sự đồng thuận của đối tác và phí chuyển tiền quốc tế cho từng lần giao dịch.`,
  });

  // 5. Rà soát tác động lên ngân sách thu mua / biên lợi nhuận (Review impact on procurement budgets)
  recommendations.push({
    id: "rec-review-procurement-budget",
    category: "review_procurement_budget",
    categoryLabel: isImport ? "Ngân sách thu mua" : "Biên lợi nhuận xuất khẩu",
    priority: severeDeltaAbs >= 100_000_000 ? "Ưu tiên cao" : "Khuyến nghị",
    title: isImport
      ? "Rà soát tác động biến động tỷ giá lên ngân sách thu mua và giá bán đầu ra"
      : "Rà soát tác động biến động tỷ giá lên biên lợi nhuận hợp đồng xuất khẩu",
    summary: isImport
      ? `Đối chiếu mức chênh lệch kịch bản +2% (${formatVnd(moderateDeltaAbs)}) và +5% (${formatVnd(severeDeltaAbs)}) với biên lợi nhuận dự kiến của lô hàng nhập khẩu.`
      : `Đánh giá mức suy giảm doanh thu quy đổi kịch bản -2% (${formatVnd(moderateDeltaAbs)}) và -5% (${formatVnd(severeDeltaAbs)}) so với định mức chi phí sản xuất bằng VND.`,
    triggerCondition: `Áp dụng cho mọi hợp đồng ${isImport ? "nhập khẩu" : "xuất khẩu"} có giá trị quy đổi cơ sở ${formatVnd(baselineVnd)} nhằm kiểm tra ngưỡng chịu đựng ngân sách.`,
    financialReasoning: isImport
      ? `Trong thương mại nhập khẩu, giá vốn hàng bán thường chiếm tỷ trọng lớn trong cơ cấu chi phí. Nếu tỷ giá tăng vượt biên dự phòng của ngân sách thu mua mà giá bán nội địa không thể điều chỉnh kịp, biên lợi nhuận gộp sẽ bị thu hẹp trực tiếp.`
      : `Đối với doanh nghiệp xuất khẩu có chi phí sản xuất chủ yếu bằng VND nhưng doanh thu bằng ${currency}, tỷ giá giảm sẽ làm giảm doanh thu VND trong khi chi phí nội địa giữ nguyên, trực tiếp thu hẹp biên lợi nhuận ròng.`,
    supportingCalculation: `Ở kịch bản bất lợi ${formatPercentVi(moderateShock, { decimals: 0 })}, tác động ngân sách là ${formatVnd(moderateDeltaAbs)} (2,00% giá trị cơ sở); ở kịch bản ${formatPercentVi(severeShock, { decimals: 0 })}, tác động đạt ${formatVnd(severeDeltaAbs)} (5,00% giá trị cơ sở).`,
    limitationsAndAssumptions: `Chỉ phản ánh tác động trực tiếp từ giá trị hợp đồng ngoại tệ; chưa bao gồm biến động giá hàng hóa quốc tế, thuế suất, cước vận tải biển/hàng không hoặc điều khoản điều chỉnh giá với khách hàng.`,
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
