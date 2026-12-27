import {
  MAX_SHOCK_PERCENT,
  MIN_SHOCK_PERCENT,
} from "@/lib/calculations/riskSimulator";
import {
  roundTo,
  roundVnd,
  validatePercentageRange,
  validatePositive,
  type ValidationFailure,
} from "@/lib/calculations/validation";
import { CONTRACT_CURRENCIES } from "@/lib/contracts/types";
import type { SimulationHistoryInput } from "./types";

export function validateSimulationHistoryInput(
  input: SimulationHistoryInput
): {
  valid: boolean;
  errors: ValidationFailure[];
  normalized?: SimulationHistoryInput;
} {
  const errors: ValidationFailure[] = [];
  const title = input.title.trim();

  if (!title) {
    errors.push({
      field: "title",
      message: "Vui lòng nhập tên kịch bản mô phỏng để lưu lịch sử.",
    });
  } else if (title.length > 120) {
    errors.push({
      field: "title",
      message: "Tên kịch bản không được vượt quá 120 ký tự.",
    });
  }

  if (!CONTRACT_CURRENCIES.includes(input.contractCurrency)) {
    errors.push({
      field: "contractCurrency",
      message: "Đồng tiền mô phỏng không hợp lệ.",
    });
  }

  const amountErr = validatePositive(
    input.foreignAmount,
    "foreignAmount",
    "Giá trị ngoại tệ"
  );
  if (amountErr) errors.push(amountErr);

  const rateErr = validatePositive(
    input.baselineRate,
    "baselineRate",
    "Tỷ giá cơ sở"
  );
  if (rateErr) errors.push(rateErr);

  const baseVndErr = validatePositive(
    input.baselineVnd,
    "baselineVnd",
    "Giá trị VND cơ sở"
  );
  if (baseVndErr) errors.push(baseVndErr);

  if (input.customShockPercent !== null) {
    const shockErr = validatePercentageRange(
      input.customShockPercent,
      "customShockPercent",
      "Biến động tùy chỉnh",
      MIN_SHOCK_PERCENT,
      MAX_SHOCK_PERCENT
    );
    if (shockErr) errors.push(shockErr);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      ...input,
      title,
      foreignAmount: roundTo(input.foreignAmount, 4),
      baselineRate: roundTo(input.baselineRate, 4),
      baselineVnd: roundVnd(input.baselineVnd),
      customShockPercent:
        input.customShockPercent !== null
          ? roundTo(input.customShockPercent, 2)
          : null,
      bestCaseVnd: roundVnd(input.bestCaseVnd),
      worstCaseVnd: roundVnd(input.worstCaseVnd),
      notes: input.notes?.trim() ?? "",
    },
  };
}
