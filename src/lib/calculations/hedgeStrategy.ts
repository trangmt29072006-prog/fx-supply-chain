import { roundTo, roundVnd } from "./validation";

export type HedgeStrategyId =
  | "safe"
  | "balanced"
  | "flexible"
  | "unhedged";

export interface HedgeStrategyPreset {
  id: HedgeStrategyId;
  name: string;
  shortRatioLabel: string;
  forwardPercent: number;
  spotPercent: number;
  recommended: boolean;
  tagline: string;
}

export const HEDGE_STRATEGY_PRESETS: readonly HedgeStrategyPreset[] = [
  {
    id: "safe",
    name: "An toàn",
    shortRatioLabel: "100% Forward",
    forwardPercent: 100,
    spotPercent: 0,
    recommended: false,
    tagline: "Khóa toàn bộ tỷ giá, ưu tiên ổn định tuyệt đối chi phí",
  },
  {
    id: "balanced",
    name: "Cân bằng",
    shortRatioLabel: "60% Forward – 40% Spot",
    forwardPercent: 60,
    spotPercent: 40,
    recommended: true,
    tagline: "Khóa phần lớn nghĩa vụ thanh toán, giữ dư địa linh hoạt",
  },
  {
    id: "flexible",
    name: "Linh hoạt",
    shortRatioLabel: "30% Forward – 70% Spot",
    forwardPercent: 30,
    spotPercent: 70,
    recommended: false,
    tagline: "Khóa một phần nhỏ, phần lớn theo diễn biến thị trường",
  },
  {
    id: "unhedged",
    name: "Không phòng vệ",
    shortRatioLabel: "100% Spot",
    forwardPercent: 0,
    spotPercent: 100,
    recommended: false,
    tagline: "Mua toàn bộ theo tỷ giá giao ngay khi đến hạn thanh toán",
  },
] as const;

export interface HedgeScenarioEvaluation {
  key: "rise" | "flat" | "fall";
  label: string;
  shockPercent: number;
  futureSpotRate: number;
  /** Giá trị VND phần Spot tại tỷ giá Spot kịch bản */
  spotCostVnd: number;
  /** Biến động chi phí VND của phần Spot so với tỷ giá Spot hiện tại (không phụ thuộc tỷ giá Forward) */
  spotVarianceVsCurrentSpotVnd: number;
  /** Chi phí VND phần Forward đã khóa — CHỈ tính khi có báo giá Forward thực tế; tuyệt đối không thay bằng tỷ giá Spot */
  lockedForwardCostVnd: number | null;
  /** Tổng chi phí dự kiến (Forward + Spot) — CHỈ tính khi đã xác định được cả 2 phần (hoặc khi 100% Spot) */
  totalExpectedCostVnd: number | null;
  /** So sánh tổng chi phí phương án này so với Không phòng vệ (100% Spot tại kịch bản) — chỉ có khi totalExpectedCostVnd !== null */
  savingsVsUnhedgedVnd: number | null;
}

export interface HedgeStrategyEvaluation {
  preset: HedgeStrategyPreset;
  currency: string;
  foreignAmount: number;
  spotRate: number;
  /** Báo giá Forward do người dùng/ngân hàng cung cấp; null nếu chưa có dữ liệu báo giá Forward */
  forwardRate: number | null;
  hasForwardQuote: boolean;
  forwardForeignAmount: number;
  spotForeignAmount: number;
  /** Chi phí VND phần Forward đã khóa (null nếu forwardPercent > 0 và chưa có forwardRate) */
  lockedForwardCostVnd: number | null;
  /** Giá trị VND phần Spot quy đổi theo tỷ giá Spot hiện tại */
  currentSpotPartVnd: number;
  /** Tổng chi phí dự kiến ở kịch bản đi ngang (chỉ tính khi 100% Spot hoặc có forwardRate) */
  flatTotalCostVnd: number | null;
  /** Điểm kỳ hạn Forward = forwardRate - spotRate (chỉ có khi có forwardRate) */
  forwardPointsVnd: number | null;
  /** Ngưỡng hòa vốn Spot = forwardRate (chỉ chứng minh và hiển thị khi forwardPercent > 0 và có forwardRate) */
  breakEvenRate: number | null;
  scenarios: readonly [
    HedgeScenarioEvaluation,
    HedgeScenarioEvaluation,
    HedgeScenarioEvaluation,
  ];
}

export interface EvaluateHedgeStrategyInput {
  preset: HedgeStrategyPreset;
  currency: string;
  foreignAmount: number;
  spotRate: number;
  /** Báo giá Forward từ ngân hàng (tùy chọn); phải > 0 mới được dùng */
  forwardRate?: number | null;
  /** Biên độ thử nghiệm dương (%) dùng cho 2 kịch bản Tăng (+x%) và Giảm (-x%) */
  scenarioMovePercent?: number;
}

/**
 * Tính toán phân bổ và 3 kịch bản (Tăng / Đi ngang / Giảm) cho 1 phương án phòng vệ.
 *
 * Nguyên tắc tài chính bắt buộc:
 * - Phân biệt tuyệt đối tỷ giá Spot và tỷ giá Forward.
 * - KHÔNG dùng tỷ giá Spot để thay cho tỷ giá Forward khi tính chi phí đã khóa.
 * - Nếu forwardPercent > 0 và forwardRate chưa được cung cấp, lockedForwardCostVnd & totalExpectedCostVnd trả về null.
 * - Chỉ trả về ngưỡng hòa vốn (breakEvenRate = forwardRate) khi có báo giá Forward hợp lệ và forwardPercent > 0.
 */
export function evaluateHedgeStrategy(
  input: EvaluateHedgeStrategyInput
): HedgeStrategyEvaluation {
  const safeAmount =
    Number.isFinite(input.foreignAmount) && input.foreignAmount > 0
      ? input.foreignAmount
      : 0;
  const safeSpot =
    Number.isFinite(input.spotRate) && input.spotRate > 0 ? input.spotRate : 0;
  const validForwardRate =
    typeof input.forwardRate === "number" &&
    Number.isFinite(input.forwardRate) &&
    input.forwardRate > 0
      ? input.forwardRate
      : null;

  const movePct =
    typeof input.scenarioMovePercent === "number" &&
    Number.isFinite(input.scenarioMovePercent) &&
    Math.abs(input.scenarioMovePercent) >= 0.5
      ? roundTo(Math.abs(input.scenarioMovePercent), 1)
      : 3;

  const forwardForeignAmount = roundTo(
    (safeAmount * input.preset.forwardPercent) / 100,
    2
  );
  const spotForeignAmount = roundTo(safeAmount - forwardForeignAmount, 2);

  const needsForwardQuote = input.preset.forwardPercent > 0;
  const lockedForwardCostVnd = !needsForwardQuote
    ? 0
    : validForwardRate !== null
      ? roundVnd(forwardForeignAmount * validForwardRate)
      : null;

  const currentSpotPartVnd = roundVnd(spotForeignAmount * safeSpot);

  const buildScenario = (
    key: "rise" | "flat" | "fall",
    label: string,
    shockPercent: number
  ): HedgeScenarioEvaluation => {
    const futureSpotRate = roundTo(safeSpot * (1 + shockPercent / 100), 2);
    const spotCostVnd = roundVnd(spotForeignAmount * futureSpotRate);
    const spotVarianceVsCurrentSpotVnd = spotCostVnd - currentSpotPartVnd;

    const totalExpectedCostVnd =
      lockedForwardCostVnd !== null
        ? lockedForwardCostVnd + spotCostVnd
        : null;

    const unhedgedCostVnd = roundVnd(safeAmount * futureSpotRate);
    // Số tiền tiết kiệm được so với 100% Spot (dương = rẻ hơn 100% Spot, âm = đắt hơn 100% Spot)
    const savingsVsUnhedgedVnd =
      totalExpectedCostVnd !== null
        ? unhedgedCostVnd - totalExpectedCostVnd
        : null;

    return {
      key,
      label,
      shockPercent,
      futureSpotRate,
      spotCostVnd,
      spotVarianceVsCurrentSpotVnd,
      lockedForwardCostVnd,
      totalExpectedCostVnd,
      savingsVsUnhedgedVnd,
    };
  };

  const riseScenario = buildScenario("rise", `Tỷ giá tăng (+${movePct}%)`, movePct);
  const flatScenario = buildScenario("flat", "Tỷ giá đi ngang (0%)", 0);
  const fallScenario = buildScenario("fall", `Tỷ giá giảm (-${movePct}%)`, -movePct);

  const forwardPointsVnd =
    validForwardRate !== null && safeSpot > 0
      ? roundTo(validForwardRate - safeSpot, 2)
      : null;

  // Chứng minh ngưỡng hòa vốn:
  // Tổng chi phí phương án = forwardAmount * F + spotAmount * S_future
  // Tổng chi phí 100% Spot = (forwardAmount + spotAmount) * S_future
  // Hiệu = forwardAmount * (F - S_future) = 0  <=>  S_future = F (với forwardAmount > 0)
  const breakEvenRate =
    needsForwardQuote && validForwardRate !== null ? validForwardRate : null;

  return {
    preset: input.preset,
    currency: input.currency.trim().toUpperCase() || "USD",
    foreignAmount: safeAmount,
    spotRate: safeSpot,
    forwardRate: validForwardRate,
    hasForwardQuote: validForwardRate !== null,
    forwardForeignAmount,
    spotForeignAmount,
    lockedForwardCostVnd,
    currentSpotPartVnd,
    flatTotalCostVnd: flatScenario.totalExpectedCostVnd,
    forwardPointsVnd,
    breakEvenRate,
    scenarios: [riseScenario, flatScenario, fallScenario],
  };
}
