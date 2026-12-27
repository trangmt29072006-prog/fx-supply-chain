import {
  roundTo,
  roundVnd,
  validatePositive,
  type ValidationFailure,
} from "@/lib/calculations/validation";
import {
  CONTRACT_CURRENCIES,
  CONTRACT_STATUSES,
  CONTRACT_TRADE_TYPES,
  type Contract,
  type ContractCurrency,
  type ContractInput,
  type ContractMetrics,
  type ContractStatus,
  type ContractTradeType,
  type DeadlineAlertLevel,
} from "./types";

export interface ContractValidationResult {
  valid: boolean;
  errors: ValidationFailure[];
  normalized?: ContractInput;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Xác thực toàn bộ dữ liệu đầu vào khi tạo mới hoặc cập nhật hợp đồng.
 */
export function validateContractInput(
  input: ContractInput
): ContractValidationResult {
  const errors: ValidationFailure[] = [];

  const contractReference = input.contractReference.trim();
  const supplier = input.supplier.trim();
  const notes = input.notes?.trim() ?? "";

  if (!contractReference) {
    errors.push({
      field: "contractReference",
      message: "Vui lòng nhập mã tham chiếu hợp đồng (VD: HD-2026-035).",
    });
  } else if (contractReference.length > 60) {
    errors.push({
      field: "contractReference",
      message: "Mã tham chiếu hợp đồng không được vượt quá 60 ký tự.",
    });
  }

  if (!supplier) {
    errors.push({
      field: "supplier",
      message: "Vui lòng nhập tên nhà cung cấp hoặc đối tác thương mại.",
    });
  }

  if (!CONTRACT_TRADE_TYPES.includes(input.tradeType as ContractTradeType)) {
    errors.push({
      field: "tradeType",
      message: "Loại hình giao dịch phải là Nhập khẩu hoặc Xuất khẩu.",
    });
  }

  if (!CONTRACT_CURRENCIES.includes(input.currency as ContractCurrency)) {
    errors.push({
      field: "currency",
      message: "Đồng tiền ngoại tệ chưa được hỗ trợ trong danh mục hợp đồng.",
    });
  }

  const amountErr = validatePositive(
    input.contractAmount,
    "contractAmount",
    "Giá trị hợp đồng ngoại tệ"
  );
  if (amountErr) errors.push(amountErr);

  if (!isValidIsoDate(input.signingDate)) {
    errors.push({
      field: "signingDate",
      message: "Ngày ký hợp đồng phải đúng định dạng YYYY-MM-DD hợp lệ.",
    });
  }

  if (!isValidIsoDate(input.paymentDueDate)) {
    errors.push({
      field: "paymentDueDate",
      message: "Ngày đến hạn thanh toán phải đúng định dạng YYYY-MM-DD hợp lệ.",
    });
  }

  if (
    isValidIsoDate(input.signingDate) &&
    isValidIsoDate(input.paymentDueDate) &&
    input.paymentDueDate < input.signingDate
  ) {
    errors.push({
      field: "paymentDueDate",
      message: "Ngày đến hạn thanh toán không được sớm hơn ngày ký hợp đồng.",
    });
  }

  const budgetRateErr = validatePositive(
    input.budgetExchangeRate,
    "budgetExchangeRate",
    "Tỷ giá ngân sách"
  );
  if (budgetRateErr) errors.push(budgetRateErr);

  if (input.actualPaymentRate !== null && input.actualPaymentRate !== undefined) {
    const actualRateErr = validatePositive(
      input.actualPaymentRate,
      "actualPaymentRate",
      "Tỷ giá thanh toán thực tế"
    );
    if (actualRateErr) errors.push(actualRateErr);
  }

  if (!CONTRACT_STATUSES.includes(input.status as ContractStatus)) {
    errors.push({
      field: "status",
      message: "Trạng thái hợp đồng không hợp lệ.",
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      contractReference,
      supplier,
      tradeType: input.tradeType,
      currency: input.currency,
      contractAmount: roundTo(input.contractAmount, 4),
      signingDate: input.signingDate,
      paymentDueDate: input.paymentDueDate,
      budgetExchangeRate: roundTo(input.budgetExchangeRate, 4),
      actualPaymentRate:
        input.actualPaymentRate !== null
          ? roundTo(input.actualPaymentRate, 4)
          : null,
      status: input.status,
      notes,
    },
  };
}

/**
 * Tính các chỉ số tài chính dẫn xuất và mức cảnh báo hạn thanh toán cho một hợp đồng.
 */
export function computeContractMetrics(
  contract: Contract,
  asOfDateIso?: string
): ContractMetrics {
  const todayIso = asOfDateIso ?? new Date().toISOString().slice(0, 10);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const dueMs = Date.parse(`${contract.paymentDueDate}T00:00:00Z`);
  const daysUntilDue = Number.isFinite(dueMs - todayMs)
    ? Math.round((dueMs - todayMs) / (24 * 60 * 60 * 1000))
    : 0;

  const budgetVnd = roundVnd(
    contract.contractAmount * contract.budgetExchangeRate
  );
  const actualVnd =
    contract.actualPaymentRate !== null
      ? roundVnd(contract.contractAmount * contract.actualPaymentRate)
      : null;

  const rateVarianceVnd = actualVnd !== null ? actualVnd - budgetVnd : null;
  const rateVariancePercent =
    contract.actualPaymentRate !== null && contract.budgetExchangeRate > 0
      ? roundTo(
          ((contract.actualPaymentRate - contract.budgetExchangeRate) /
            contract.budgetExchangeRate) *
            100,
          2
        )
      : null;

  let deadlineAlert: DeadlineAlertLevel;
  if (contract.status === "settled" || contract.status === "cancelled") {
    deadlineAlert = "completed";
  } else if (contract.status === "overdue" || daysUntilDue < 0) {
    deadlineAlert = "overdue";
  } else if (daysUntilDue <= 7) {
    deadlineAlert = "urgent";
  } else if (daysUntilDue <= 14) {
    deadlineAlert = "upcoming";
  } else {
    deadlineAlert = "normal";
  }

  return {
    budgetVnd,
    actualVnd,
    rateVarianceVnd,
    rateVariancePercent,
    daysUntilDue,
    deadlineAlert,
  };
}
