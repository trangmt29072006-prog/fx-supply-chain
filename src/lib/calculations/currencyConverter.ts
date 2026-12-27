import {
  formatCurrencyAmount,
  formatExchangeRate,
  getCurrencyDisplayDecimals,
  roundTo,
  validateNonNegative,
  validatePositive,
  type ValidationFailure,
} from "./validation";

/**
 * MODULE 1: BỘ QUY ĐỔI NGOẠI TỆ (CURRENCY CONVERTER)
 * - Quy ước chuẩn: mỗi bản ghi tỷ giá `{ base, quote, rate }` luôn mang nghĩa `1 base = rate quote`.
 * - Không bao giờ nhầm lẫn giữa đồng tiền gốc (base) và đồng tiền định giá (quote).
 * - Chỉ tính tỷ giá chéo (cross-rate) khi TẤT CẢ các cặp tỷ giá trung gian cần thiết đều sẵn có và hợp lệ (> 0).
 */

export interface RateRecord {
  base: string;
  quote: string;
  rate: number;
  observationDate: string | null;
  source: string;
}

export interface CurrencyConversionInput {
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  availableRates: RateRecord[];
  /** Thứ tự ưu tiên đồng tiền trung gian khi cần tính tỷ giá chéo */
  preferredPivots?: string[];
}

export type ConversionMethod = "identity" | "direct" | "inverse" | "cross";

export interface ConversionSuccess {
  ok: true;
  method: ConversionMethod;
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  effectiveRate: number;
  convertedAmount: number;
  pivotCurrency: string | null;
  source: string;
  observationDate: string | null;
  formula: string;
  steps: string[];
  usedRates: RateRecord[];
}

export interface ConversionError {
  ok: false;
  code: "INVALID_INPUT" | "RATE_UNAVAILABLE";
  errors: ValidationFailure[];
  message: string;
}

export type CurrencyConversionResult = ConversionSuccess | ConversionError;

function norm(code: string): string {
  return code.trim().toUpperCase();
}

function isValidRateRecord(record: RateRecord): boolean {
  return (
    Boolean(record.base?.trim()) &&
    Boolean(record.quote?.trim()) &&
    norm(record.base) !== norm(record.quote) &&
    typeof record.rate === "number" &&
    Number.isFinite(record.rate) &&
    record.rate > 0
  );
}

/**
 * Tìm tỷ giá quy đổi từ `currency` sang `pivot` (1 currency = X pivot) từ tập tỷ giá sẵn có.
 * Trả về tỷ giá chính xác cùng bản ghi gốc đã sử dụng.
 */
function resolveRateToPivot(
  currency: string,
  pivot: string,
  validRates: RateRecord[]
): { rateToPivot: number; usedRecord: RateRecord; direction: "direct" | "inverse" } | null {
  const direct = validRates.find(
    (r) => norm(r.base) === currency && norm(r.quote) === pivot
  );
  if (direct) {
    return { rateToPivot: direct.rate, usedRecord: direct, direction: "direct" };
  }

  const inverse = validRates.find(
    (r) => norm(r.base) === pivot && norm(r.quote) === currency
  );
  if (inverse) {
    return {
      rateToPivot: 1 / inverse.rate,
      usedRecord: inverse,
      direction: "inverse",
    };
  }

  return null;
}

/**
 * Chọn ngày quan sát bảo thủ nhất (cũ nhất trong các bản ghi được dùng) để không làm sai lệch tính thời sự.
 */
function pickConservativeObservationDate(records: RateRecord[]): string | null {
  const dates = records
    .map((r) => r.observationDate)
    .filter((d): d is string => Boolean(d))
    .sort();
  return dates[0] ?? null;
}

/**
 * Thực hiện quy đổi ngoại tệ thuần túy có xác thực đầu vào và thuyết minh công thức đầy đủ.
 */
export function convertCurrency(
  input: CurrencyConversionInput
): CurrencyConversionResult {
  const from = norm(input.fromCurrency);
  const to = norm(input.toCurrency);
  const errors: ValidationFailure[] = [];

  const amountErr = validateNonNegative(input.amount, "amount", "Số tiền quy đổi");
  if (amountErr) errors.push(amountErr);

  if (!from) {
    errors.push({
      field: "fromCurrency",
      message: "Vui lòng chọn đồng tiền nguồn.",
    });
  }
  if (!to) {
    errors.push({
      field: "toCurrency",
      message: "Vui lòng chọn đồng tiền đích.",
    });
  }

  if (errors.length > 0) {
    return {
      ok: false,
      code: "INVALID_INPUT",
      errors,
      message: errors[0].message,
    };
  }

  const targetDecimals = getCurrencyDisplayDecimals(to);

  // Trường hợp 1: Cùng một đồng tiền
  if (from === to) {
    const convertedAmount = roundTo(input.amount, targetDecimals);
    return {
      ok: true,
      method: "identity",
      amount: input.amount,
      fromCurrency: from,
      toCurrency: to,
      effectiveRate: 1,
      convertedAmount,
      pivotCurrency: null,
      source: "Cùng đồng tiền (tỷ giá 1:1)",
      observationDate: null,
      formula: `${formatCurrencyAmount(input.amount, from)} × 1 = ${formatCurrencyAmount(convertedAmount, to)}`,
      steps: [
        `Đồng tiền nguồn (${from}) và đồng tiền đích (${to}) giống nhau nên tỷ giá quy đổi bằng 1.`,
      ],
      usedRates: [],
    };
  }

  const validRates = input.availableRates.filter(isValidRateRecord);

  // Trường hợp 2: Có tỷ giá trực tiếp (base = from, quote = to)
  const directMatch = validRates.find(
    (r) => norm(r.base) === from && norm(r.quote) === to
  );
  if (directMatch) {
    const rateErr = validatePositive(directMatch.rate, "rate", "Tỷ giá");
    if (rateErr) {
      return {
        ok: false,
        code: "INVALID_INPUT",
        errors: [rateErr],
        message: rateErr.message,
      };
    }

    const rawConverted = input.amount * directMatch.rate;
    const convertedAmount = roundTo(rawConverted, targetDecimals);

    return {
      ok: true,
      method: "direct",
      amount: input.amount,
      fromCurrency: from,
      toCurrency: to,
      effectiveRate: directMatch.rate,
      convertedAmount,
      pivotCurrency: null,
      source: directMatch.source,
      observationDate: directMatch.observationDate,
      formula: `${formatCurrencyAmount(input.amount, from)} × ${formatExchangeRate(directMatch.rate, to)} = ${formatCurrencyAmount(convertedAmount, to)}`,
      steps: [
        `Áp dụng tỷ giá trực tiếp: 1 ${from} = ${formatExchangeRate(directMatch.rate, to)} ${to}.`,
        `Quy đổi: ${formatCurrencyAmount(input.amount, from)} × ${formatExchangeRate(directMatch.rate, to)} = ${formatCurrencyAmount(convertedAmount, to)}.`,
      ],
      usedRates: [directMatch],
    };
  }

  // Trường hợp 3: Có tỷ giá nghịch đảo (base = to, quote = from -> chia cho tỷ giá gốc)
  const inverseMatch = validRates.find(
    (r) => norm(r.base) === to && norm(r.quote) === from
  );
  if (inverseMatch) {
    const effectiveRate = roundTo(1 / inverseMatch.rate, 8);
    // Chia trực tiếp trên tỷ giá gốc để tránh sai số làm tròn trung gian
    const rawConverted = input.amount / inverseMatch.rate;
    const convertedAmount = roundTo(rawConverted, targetDecimals);

    return {
      ok: true,
      method: "inverse",
      amount: input.amount,
      fromCurrency: from,
      toCurrency: to,
      effectiveRate,
      convertedAmount,
      pivotCurrency: null,
      source: inverseMatch.source,
      observationDate: inverseMatch.observationDate,
      formula: `${formatCurrencyAmount(input.amount, from)} ÷ ${formatExchangeRate(inverseMatch.rate, from)} = ${formatCurrencyAmount(convertedAmount, to)}`,
      steps: [
        `Tỷ giá gốc sẵn có: 1 ${to} = ${formatExchangeRate(inverseMatch.rate, from)} ${from}.`,
        `Tỷ giá quy đổi ngược: 1 ${from} = 1 ÷ ${formatExchangeRate(inverseMatch.rate, from)} ≈ ${formatExchangeRate(effectiveRate, to)} ${to}.`,
        `Quy đổi: ${formatCurrencyAmount(input.amount, from)} ÷ ${formatExchangeRate(inverseMatch.rate, from)} = ${formatCurrencyAmount(convertedAmount, to)}.`,
      ],
      usedRates: [inverseMatch],
    };
  }

  // Trường hợp 4: Tính tỷ giá chéo (Cross-rate) qua đồng tiền trung gian khi ĐỦ cả 2 vế hợp lệ
  const preferred = (input.preferredPivots ?? ["VND", "USD", "EUR"]).map(norm);
  const discoveredPivots = new Set<string>(preferred);
  for (const r of validRates) {
    discoveredPivots.add(norm(r.base));
    discoveredPivots.add(norm(r.quote));
  }
  discoveredPivots.delete(from);
  discoveredPivots.delete(to);

  for (const pivot of discoveredPivots) {
    const fromLeg = resolveRateToPivot(from, pivot, validRates);
    const toLeg = resolveRateToPivot(to, pivot, validRates);

    if (fromLeg && toLeg && toLeg.rateToPivot > 0) {
      const rawCrossRate = fromLeg.rateToPivot / toLeg.rateToPivot;
      const effectiveRate = roundTo(rawCrossRate, 6);
      const rawConverted = input.amount * rawCrossRate;
      const convertedAmount = roundTo(rawConverted, targetDecimals);
      const usedRates = [fromLeg.usedRecord, toLeg.usedRecord];
      const source =
        fromLeg.usedRecord.source === toLeg.usedRecord.source
          ? fromLeg.usedRecord.source
          : `${fromLeg.usedRecord.source} & ${toLeg.usedRecord.source}`;

      return {
        ok: true,
        method: "cross",
        amount: input.amount,
        fromCurrency: from,
        toCurrency: to,
        effectiveRate,
        convertedAmount,
        pivotCurrency: pivot,
        source,
        observationDate: pickConservativeObservationDate(usedRates),
        formula: `(${formatExchangeRate(fromLeg.rateToPivot, pivot)} ÷ ${formatExchangeRate(toLeg.rateToPivot, pivot)}) × ${formatCurrencyAmount(input.amount, from)} = ${formatCurrencyAmount(convertedAmount, to)}`,
        steps: [
          `Không có tỷ giá trực tiếp ${from}/${to}; tính tỷ giá chéo qua đồng tiền trung gian ${pivot}.`,
          `Vế 1: 1 ${from} = ${formatExchangeRate(fromLeg.rateToPivot, pivot)} ${pivot}.`,
          `Vế 2: 1 ${to} = ${formatExchangeRate(toLeg.rateToPivot, pivot)} ${pivot}.`,
          `Tỷ giá chéo: 1 ${from} = ${formatExchangeRate(fromLeg.rateToPivot, pivot)} ÷ ${formatExchangeRate(toLeg.rateToPivot, pivot)} ≈ ${formatExchangeRate(effectiveRate, to)} ${to}.`,
          `Kết quả: ${formatCurrencyAmount(input.amount, from)} × ${formatExchangeRate(effectiveRate, to)} = ${formatCurrencyAmount(convertedAmount, to)}.`,
        ],
        usedRates,
      };
    }
  }

  return {
    ok: false,
    code: "RATE_UNAVAILABLE",
    errors: [
      {
        field: "rate",
        message: `Chưa đủ dữ liệu tỷ giá hợp lệ để quy đổi cặp ${from}/${to} (trực tiếp hoặc tỷ giá chéo).`,
      },
    ],
    message: `Chưa đủ dữ liệu tỷ giá hợp lệ để quy đổi cặp ${from}/${to}. Hệ thống không tự tạo tỷ giá giả.`,
  };
}
