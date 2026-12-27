import {
  formatCurrencyAmount,
  formatExchangeRate,
  formatPercentVi,
  formatVnd,
  roundTo,
  roundVnd,
  validatePercentageRange,
  validatePositive,
  type ValidationFailure,
} from "./validation";

/**
 * MODULE 3: BỘ MÔ PHỎNG RỦI RO TỶ GIÁ (FX RISK SIMULATOR)
 * - Hỗ trợ các kịch bản tăng/giảm tỷ giá chuẩn (±1%, ±2%, ±3%, ±5%) và kịch bản tùy chỉnh.
 * - Tính chính xác số tiền thanh toán VND mới, chênh lệch VND so với mức cơ sở và thuyết minh công thức.
 */

export const DEFAULT_PRESET_SHOCKS = [-5, -3, -2, -1, 0, 1, 2, 3, 5] as const;

export const MIN_SHOCK_PERCENT = -50;
export const MAX_SHOCK_PERCENT = 100;

export interface RiskSimulationInput {
  contractCurrency: string;
  foreignAmount: number;
  baselineRate: number;
  /** Các mức biến động (%) muốn đưa vào bảng/biểu đồ; mặc định gồm ±1%, ±2%, ±3%, ±5% và 0% cơ sở */
  presetShocks?: readonly number[];
  /** Mức biến động tùy chỉnh bổ sung (dương hoặc âm), VD: +4.5 hoặc -2.5 */
  customShockPercent?: number | null;
}

export interface RiskScenarioOutcome {
  id: string;
  label: string;
  shockPercent: number;
  revisedRate: number;
  revisedVnd: number;
  differenceVnd: number;
  differencePercent: number;
  isBaseline: boolean;
  isCustom: boolean;
  /** Đối với doanh nghiệp nhập khẩu thanh toán ngoại tệ: tỷ giá tăng -> chi phí tăng (bất lợi) */
  impact: "favorable" | "neutral" | "unfavorable";
  formula: string;
}

export interface RiskSimulationSuccess {
  ok: true;
  contractCurrency: string;
  foreignAmount: number;
  baselineRate: number;
  baselineVnd: number;
  scenarios: RiskScenarioOutcome[];
  bestCase: RiskScenarioOutcome;
  worstCase: RiskScenarioOutcome;
}

export interface RiskSimulationError {
  ok: false;
  errors: ValidationFailure[];
  message: string;
}

export type RiskSimulationResult = RiskSimulationSuccess | RiskSimulationError;

export function simulateFxRisk(input: RiskSimulationInput): RiskSimulationResult {
  const errors: ValidationFailure[] = [];
  const currency = input.contractCurrency.trim().toUpperCase();

  if (!currency) {
    errors.push({
      field: "contractCurrency",
      message: "Vui lòng chọn đồng tiền thanh toán.",
    });
  }

  const amountErr = validatePositive(
    input.foreignAmount,
    "foreignAmount",
    "Giá trị thanh toán ngoại tệ"
  );
  if (amountErr) errors.push(amountErr);

  const rateErr = validatePositive(
    input.baselineRate,
    "baselineRate",
    "Tỷ giá cơ sở"
  );
  if (rateErr) errors.push(rateErr);

  const presets = input.presetShocks ?? DEFAULT_PRESET_SHOCKS;
  for (const pct of presets) {
    const pctErr = validatePercentageRange(
      pct,
      "presetShocks",
      "Tỷ lệ biến động kịch bản",
      MIN_SHOCK_PERCENT,
      MAX_SHOCK_PERCENT
    );
    if (pctErr) {
      errors.push(pctErr);
      break;
    }
  }

  if (
    input.customShockPercent !== undefined &&
    input.customShockPercent !== null
  ) {
    const customErr = validatePercentageRange(
      input.customShockPercent,
      "customShockPercent",
      "Biến động tùy chỉnh",
      MIN_SHOCK_PERCENT,
      MAX_SHOCK_PERCENT
    );
    if (customErr) errors.push(customErr);
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      message: errors[0].message,
    };
  }

  const baselineVnd = roundVnd(input.foreignAmount * input.baselineRate);

  // Gộp danh sách kịch bản không trùng lặp, luôn giữ 0% cơ sở và đánh dấu kịch bản tùy chỉnh
  const shockMap = new Map<number, { isCustom: boolean }>();
  shockMap.set(0, { isCustom: false });

  for (const pct of presets) {
    const normalized = roundTo(pct, 2);
    if (!shockMap.has(normalized)) {
      shockMap.set(normalized, { isCustom: false });
    }
  }

  if (
    input.customShockPercent !== undefined &&
    input.customShockPercent !== null
  ) {
    const normalizedCustom = roundTo(input.customShockPercent, 2);
    shockMap.set(normalizedCustom, { isCustom: normalizedCustom !== 0 });
  }

  const sortedShocks = Array.from(shockMap.entries()).sort(
    ([a], [b]) => a - b
  );

  const scenarios: RiskScenarioOutcome[] = sortedShocks.map(
    ([shockPercent, meta]) => {
      const isBaseline = shockPercent === 0;
      const multiplier = 1 + shockPercent / 100;
      const revisedRate = roundTo(input.baselineRate * multiplier, 4);
      const revisedVnd = roundVnd(input.foreignAmount * revisedRate);
      const differenceVnd = revisedVnd - baselineVnd;
      const differencePercent =
        baselineVnd > 0
          ? roundTo((differenceVnd / baselineVnd) * 100, 2)
          : 0;

      const impact: RiskScenarioOutcome["impact"] =
        differenceVnd > 0
          ? "unfavorable"
          : differenceVnd < 0
            ? "favorable"
            : "neutral";

      const label = isBaseline
        ? "Cơ sở (0%)"
        : meta.isCustom
          ? `Tùy chỉnh (${formatPercentVi(shockPercent, { decimals: shockPercent % 1 === 0 ? 0 : 2 })})`
          : formatPercentVi(shockPercent, {
              decimals: shockPercent % 1 === 0 ? 0 : 2,
            });

      const formula = isBaseline
        ? `${formatCurrencyAmount(input.foreignAmount, currency)} × ${formatExchangeRate(input.baselineRate, "VND")} ₫ = ${formatVnd(baselineVnd)}`
        : `Tỷ giá mới: ${formatExchangeRate(input.baselineRate, "VND")} × (1 ${shockPercent >= 0 ? "+" : "−"} ${Math.abs(shockPercent).toLocaleString("vi-VN")}%) = ${formatExchangeRate(revisedRate, "VND")} ₫ → Thanh toán: ${formatVnd(revisedVnd)}`;

      return {
        id: isBaseline
          ? "baseline"
          : meta.isCustom
            ? `custom-${shockPercent}`
            : `shock-${shockPercent}`,
        label,
        shockPercent,
        revisedRate,
        revisedVnd,
        differenceVnd,
        differencePercent,
        isBaseline,
        isCustom: meta.isCustom,
        impact,
        formula,
      };
    }
  );

  const bestCase = scenarios.reduce((best, curr) =>
    curr.revisedVnd < best.revisedVnd ? curr : best
  );
  const worstCase = scenarios.reduce((worst, curr) =>
    curr.revisedVnd > worst.revisedVnd ? curr : worst
  );

  return {
    ok: true,
    contractCurrency: currency,
    foreignAmount: input.foreignAmount,
    baselineRate: input.baselineRate,
    baselineVnd,
    scenarios,
    bestCase,
    worstCase,
  };
}
