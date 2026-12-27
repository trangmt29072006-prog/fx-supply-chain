/**
 * Tiện ích làm tròn số thập phân an toàn, kiểm tra dữ liệu đầu vào
 * và định dạng tiền tệ chuẩn tiếng Việt cho bộ máy tính toán tài chính.
 */

export interface ValidationFailure {
  field: string;
  message: string;
}

/**
 * Làm tròn số đến đúng `decimals` chữ số thập phân, tránh lỗi -0 và sai số dấu phẩy động phổ biến.
 */
export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Làm tròn số tiền VND về đơn vị đồng nguyên (0 chữ số thập phân theo chuẩn kế toán Việt Nam).
 */
export function roundVnd(value: number): number {
  return roundTo(value, 0);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Kiểm tra số thực không âm (>= 0). Ngăn NaN, Infinity và số âm.
 */
export function validateNonNegative(
  value: number,
  field: string,
  label: string
): ValidationFailure | null {
  if (!isFiniteNumber(value)) {
    return { field, message: `${label} phải là một số hợp lệ.` };
  }
  if (value < 0) {
    return { field, message: `${label} không được là số âm.` };
  }
  return null;
}

/**
 * Kiểm tra số thực dương (> 0). Dùng cho tỷ giá, giá trị hợp đồng, số lượng.
 */
export function validatePositive(
  value: number,
  field: string,
  label: string
): ValidationFailure | null {
  if (!isFiniteNumber(value)) {
    return { field, message: `${label} phải là một số hợp lệ.` };
  }
  if (value <= 0) {
    return { field, message: `${label} phải lớn hơn 0.` };
  }
  return null;
}

/**
 * Kiểm tra phần trăm trong khoảng cho phép [min, max].
 */
export function validatePercentageRange(
  value: number,
  field: string,
  label: string,
  min: number,
  max: number
): ValidationFailure | null {
  if (!isFiniteNumber(value)) {
    return { field, message: `${label} phải là một số hợp lệ.` };
  }
  if (value < min || value > max) {
    return {
      field,
      message: `${label} phải nằm trong khoảng từ ${min}% đến ${max}%.`,
    };
  }
  return null;
}

/**
 * Số chữ số thập phân phù hợp cho từng mã tiền tệ khi hiển thị số tiền.
 */
export function getCurrencyDisplayDecimals(currency: string): number {
  const code = currency.trim().toUpperCase();
  if (code === "VND" || code === "JPY" || code === "KRW") return 0;
  return 2;
}

/**
 * Định dạng số tiền VND theo chuẩn Việt Nam (dấu chấm ngăn hàng nghìn, dấu phẩy thập phân).
 */
export function formatVnd(
  amount: number,
  options?: { decimals?: number; includeSymbol?: boolean }
): string {
  if (!Number.isFinite(amount)) return "—";
  const decimals = options?.decimals ?? 0;
  const includeSymbol = options?.includeSymbol ?? true;
  const formatted = roundTo(amount, decimals).toLocaleString("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return includeSymbol ? `${formatted} ₫` : formatted;
}

/**
 * Định dạng số tiền ngoại tệ hoặc VND theo độ chính xác phù hợp.
 */
export function formatCurrencyAmount(
  amount: number,
  currency: string,
  overrideDecimals?: number
): string {
  if (!Number.isFinite(amount)) return "—";
  const code = currency.trim().toUpperCase();
  const decimals = overrideDecimals ?? getCurrencyDisplayDecimals(code);
  const formatted = roundTo(amount, decimals).toLocaleString("vi-VN", {
    minimumFractionDigits: decimals === 0 ? 0 : 2,
    maximumFractionDigits: decimals,
  });

  if (code === "VND") return `${formatted} ₫`;
  return `${formatted} ${code}`;
}

/**
 * Định dạng tỷ giá hối đoái với độ chính xác thích hợp để tránh mất chữ số có nghĩa.
 */
export function formatExchangeRate(rate: number, quoteCurrency?: string): string {
  if (!Number.isFinite(rate)) return "—";
  const quote = quoteCurrency?.trim().toUpperCase();

  if (quote === "VND") {
    if (rate >= 1000) {
      return roundTo(rate, 2).toLocaleString("vi-VN", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
    }
    return roundTo(rate, 4).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }

  if (rate >= 100) {
    return roundTo(rate, 2).toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (rate >= 1) {
    return roundTo(rate, 4).toLocaleString("vi-VN", {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }
  return roundTo(rate, 6).toLocaleString("vi-VN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
}

/**
 * Định dạng phần trăm theo chuẩn tiếng Việt (VD: +2,00%, -1,50%).
 */
export function formatPercentVi(
  percent: number,
  options?: { includePlusSign?: boolean; decimals?: number }
): string {
  if (!Number.isFinite(percent)) return "—";
  const decimals = options?.decimals ?? 2;
  const includePlusSign = options?.includePlusSign ?? true;
  const rounded = roundTo(percent, decimals);
  const sign = rounded > 0 && includePlusSign ? "+" : "";
  return `${sign}${rounded.toLocaleString("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}
