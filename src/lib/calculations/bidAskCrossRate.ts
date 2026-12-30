import { roundTo } from "./validation";

export type CrossRateQuotingType =
  | "direct_direct" // Biết A/C và B/C
  | "indirect_indirect" // Biết C/A và C/B
  | "mixed_direct_indirect"; // Biết A/C và C/B

export type BusinessTradeDirection = "sell_A_for_B" | "sell_B_for_A";

export interface BidAskCrossRateInput {
  quotingType: CrossRateQuotingType;
  currencyA: string; // Đồng tiền yết giá (Base)
  currencyB: string; // Đồng tiền định giá (Quote)
  currencyC: string; // Đồng tiền trung gian (Pivot)
  pair1Bid: number;
  pair1Ask: number;
  pair2Bid: number;
  pair2Ask: number;
}

export interface BidAskCrossRateValidationError {
  field:
    | "currencyA"
    | "currencyB"
    | "currencyC"
    | "pair1Bid"
    | "pair1Ask"
    | "pair2Bid"
    | "pair2Ask";
  message: string;
}

export interface BidAskCrossRateSuccess {
  ok: true;
  quotingType: CrossRateQuotingType;
  currencyA: string;
  currencyB: string;
  currencyC: string;
  pair1Label: string;
  pair2Label: string;
  targetPairLabel: string;
  rawBid: number;
  rawAsk: number;
  displayDecimals: 2 | 4;
  bid: number;
  ask: number;
  spreadAbs: number;
  spreadPercent: number;
  bidFormulaSymbolic: string;
  askFormulaSymbolic: string;
  bidFormulaSubstituted: string;
  askFormulaSubstituted: string;
}

export interface BidAskCrossRateError {
  ok: false;
  errors: BidAskCrossRateValidationError[];
  message: string;
}

export type BidAskCrossRateResult =
  | BidAskCrossRateSuccess
  | BidAskCrossRateError;

export interface BidAskQuickExample {
  id: string;
  label: string;
  shortTitle: string;
  quotingType: CrossRateQuotingType;
  currencyA: string;
  currencyB: string;
  currencyC: string;
  pair1Bid: string;
  pair1Ask: string;
  pair2Bid: string;
  pair2Ask: string;
  description: string;
}

export const BID_ASK_ASK_LT_BID_ERROR =
  "Tỷ giá bán luôn phải lớn hơn hoặc bằng tỷ giá mua";

export const BID_ASK_QUICK_EXAMPLES: readonly BidAskQuickExample[] = [
  {
    id: "ex-direct",
    label: "Ví dụ 1 (Trực tiếp)",
    shortTitle: "GBP/USD qua VND",
    quotingType: "direct_direct",
    currencyA: "GBP",
    currencyB: "USD",
    currencyC: "VND",
    pair1Bid: "34120",
    pair1Ask: "34165",
    pair2Bid: "21210",
    pair2Ask: "21240",
    description:
      "GBP/VND (34.120 – 34.165) & USD/VND (21.210 – 21.240) → tìm GBP/USD",
  },
  {
    id: "ex-indirect",
    label: "Ví dụ 2 (Gián tiếp)",
    shortTitle: "AUD/USD qua GBP",
    quotingType: "indirect_indirect",
    currencyA: "AUD",
    currencyB: "USD",
    currencyC: "GBP",
    pair1Bid: "1.5150",
    pair1Ask: "1.5187",
    pair2Bid: "1.6195",
    pair2Ask: "1.6210",
    description:
      "GBP/AUD (1,5150 – 1,5187) & GBP/USD (1,6195 – 1,6210) → tìm AUD/USD",
  },
  {
    id: "ex-mixed",
    label: "Ví dụ 3 (Hỗn hợp)",
    shortTitle: "GBP/JPY qua USD",
    quotingType: "mixed_direct_indirect",
    currencyA: "GBP",
    currencyB: "JPY",
    currencyC: "USD",
    pair1Bid: "1.5245",
    pair1Ask: "1.5275",
    pair2Bid: "91.65",
    pair2Ask: "92.95",
    description:
      "GBP/USD (1,5245 – 1,5275) & USD/JPY (91,65 – 92,95) → tìm GBP/JPY",
  },
] as const;

export function formatBidAskNumber(value: number, decimals?: number): string {
  if (!Number.isFinite(value)) return "—";
  const d =
    decimals !== undefined ? decimals : Math.abs(value) >= 100 ? 2 : 4;
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function formatInputRateVi(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) >= 1000) {
    return value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  }
  if (Math.abs(value) >= 10) {
    return value.toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export function getPairLabels(
  quotingType: CrossRateQuotingType,
  currencyA: string,
  currencyB: string,
  currencyC: string
): { pair1Label: string; pair2Label: string } {
  const a = currencyA.trim().toUpperCase() || "A";
  const b = currencyB.trim().toUpperCase() || "B";
  const c = currencyC.trim().toUpperCase() || "C";

  switch (quotingType) {
    case "direct_direct":
      return { pair1Label: `${a}/${c}`, pair2Label: `${b}/${c}` };
    case "indirect_indirect":
      return { pair1Label: `${c}/${a}`, pair2Label: `${c}/${b}` };
    case "mixed_direct_indirect":
      return { pair1Label: `${a}/${c}`, pair2Label: `${c}/${b}` };
  }
}

/**
 * Tính tỷ giá chéo Bid – Ask theo đúng 3 công thức chuẩn thị trường ngoại hối:
 * 1) Hai đồng yết giá trực tiếp (A/C và B/C):
 *    Bid(A/B) = Bid(A/C) / Ask(B/C) ; Ask(A/B) = Ask(A/C) / Bid(B/C)
 * 2) Hai đồng yết giá gián tiếp (C/A và C/B):
 *    Bid(A/B) = Bid(C/B) / Ask(C/A) ; Ask(A/B) = Ask(C/B) / Bid(C/A)
 * 3) Một trực tiếp & một gián tiếp (A/C và C/B):
 *    Bid(A/B) = Bid(A/C) × Bid(C/B) ; Ask(A/B) = Ask(A/C) × Ask(C/B)
 */
export function calculateBidAskCrossRate(
  input: BidAskCrossRateInput
): BidAskCrossRateResult {
  const errors: BidAskCrossRateValidationError[] = [];
  const a = input.currencyA.trim().toUpperCase();
  const b = input.currencyB.trim().toUpperCase();
  const c = input.currencyC.trim().toUpperCase();

  if (!a) {
    errors.push({ field: "currencyA", message: "Vui lòng nhập mã đồng tiền A." });
  }
  if (!b) {
    errors.push({ field: "currencyB", message: "Vui lòng nhập mã đồng tiền B." });
  }
  if (!c) {
    errors.push({ field: "currencyC", message: "Vui lòng nhập mã đồng trung gian C." });
  }
  if (a && b && a === b) {
    errors.push({
      field: "currencyB",
      message: "Đồng tiền yết giá (A) và đồng tiền định giá (B) phải khác nhau.",
    });
  }
  if (a && c && a === c) {
    errors.push({
      field: "currencyC",
      message: "Đồng tiền trung gian (C) phải khác đồng tiền A.",
    });
  }
  if (b && c && b === c) {
    errors.push({
      field: "currencyC",
      message: "Đồng tiền trung gian (C) phải khác đồng tiền B.",
    });
  }

  const { pair1Label, pair2Label } = getPairLabels(
    input.quotingType,
    a || "A",
    b || "B",
    c || "C"
  );

  if (!Number.isFinite(input.pair1Bid) || input.pair1Bid <= 0) {
    errors.push({
      field: "pair1Bid",
      message: `Tỷ giá mua (${pair1Label}) phải lớn hơn 0.`,
    });
  }
  if (!Number.isFinite(input.pair1Ask) || input.pair1Ask <= 0) {
    errors.push({
      field: "pair1Ask",
      message: `Tỷ giá bán (${pair1Label}) phải lớn hơn 0.`,
    });
  }
  if (
    Number.isFinite(input.pair1Bid) &&
    Number.isFinite(input.pair1Ask) &&
    input.pair1Bid > 0 &&
    input.pair1Ask > 0 &&
    input.pair1Ask < input.pair1Bid
  ) {
    errors.push({
      field: "pair1Ask",
      message: `${BID_ASK_ASK_LT_BID_ERROR} (${pair1Label}).`,
    });
  }

  if (!Number.isFinite(input.pair2Bid) || input.pair2Bid <= 0) {
    errors.push({
      field: "pair2Bid",
      message: `Tỷ giá mua (${pair2Label}) phải lớn hơn 0.`,
    });
  }
  if (!Number.isFinite(input.pair2Ask) || input.pair2Ask <= 0) {
    errors.push({
      field: "pair2Ask",
      message: `Tỷ giá bán (${pair2Label}) phải lớn hơn 0.`,
    });
  }
  if (
    Number.isFinite(input.pair2Bid) &&
    Number.isFinite(input.pair2Ask) &&
    input.pair2Bid > 0 &&
    input.pair2Ask > 0 &&
    input.pair2Ask < input.pair2Bid
  ) {
    errors.push({
      field: "pair2Ask",
      message: `${BID_ASK_ASK_LT_BID_ERROR} (${pair2Label}).`,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, message: errors[0].message };
  }

  let rawBid: number;
  let rawAsk: number;
  let bidFormulaSymbolic: string;
  let askFormulaSymbolic: string;
  let bidFormulaSubstituted: string;
  let askFormulaSubstituted: string;

  const p1BidStr = formatInputRateVi(input.pair1Bid);
  const p1AskStr = formatInputRateVi(input.pair1Ask);
  const p2BidStr = formatInputRateVi(input.pair2Bid);
  const p2AskStr = formatInputRateVi(input.pair2Ask);

  switch (input.quotingType) {
    case "direct_direct": {
      rawBid = input.pair1Bid / input.pair2Ask;
      rawAsk = input.pair1Ask / input.pair2Bid;
      bidFormulaSymbolic = `Bid(${a}/${b}) = Mua(${pair1Label}) ÷ Bán(${pair2Label})`;
      askFormulaSymbolic = `Ask(${a}/${b}) = Bán(${pair1Label}) ÷ Mua(${pair2Label})`;
      bidFormulaSubstituted = `${p1BidStr} ÷ ${p2AskStr}`;
      askFormulaSubstituted = `${p1AskStr} ÷ ${p2BidStr}`;
      break;
    }
    case "indirect_indirect": {
      rawBid = input.pair2Bid / input.pair1Ask;
      rawAsk = input.pair2Ask / input.pair1Bid;
      bidFormulaSymbolic = `Bid(${a}/${b}) = Mua(${pair2Label}) ÷ Bán(${pair1Label})`;
      askFormulaSymbolic = `Ask(${a}/${b}) = Bán(${pair2Label}) ÷ Mua(${pair1Label})`;
      bidFormulaSubstituted = `${p2BidStr} ÷ ${p1AskStr}`;
      askFormulaSubstituted = `${p2AskStr} ÷ ${p1BidStr}`;
      break;
    }
    case "mixed_direct_indirect": {
      rawBid = input.pair1Bid * input.pair2Bid;
      rawAsk = input.pair1Ask * input.pair2Ask;
      bidFormulaSymbolic = `Bid(${a}/${b}) = Mua(${pair1Label}) × Mua(${pair2Label})`;
      askFormulaSymbolic = `Ask(${a}/${b}) = Bán(${pair1Label}) × Bán(${pair2Label})`;
      bidFormulaSubstituted = `${p1BidStr} × ${p2BidStr}`;
      askFormulaSubstituted = `${p1AskStr} × ${p2AskStr}`;
      break;
    }
  }

  const displayDecimals: 2 | 4 =
    Math.abs(rawBid) >= 100 || Math.abs(rawAsk) >= 100 ? 2 : 4;
  const bid = roundTo(rawBid, displayDecimals);
  const ask = roundTo(rawAsk, displayDecimals);
  const spreadAbs = roundTo(rawAsk - rawBid, displayDecimals);
  const spreadPercent =
    rawBid > 0 ? roundTo(((rawAsk - rawBid) / rawBid) * 100, 2) : 0;

  return {
    ok: true,
    quotingType: input.quotingType,
    currencyA: a,
    currencyB: b,
    currencyC: c,
    pair1Label,
    pair2Label,
    targetPairLabel: `${a}/${b}`,
    rawBid,
    rawAsk,
    displayDecimals,
    bid,
    ask,
    spreadAbs,
    spreadPercent,
    bidFormulaSymbolic,
    askFormulaSymbolic,
    bidFormulaSubstituted: `${bidFormulaSubstituted} = ${formatBidAskNumber(bid, displayDecimals)}`,
    askFormulaSubstituted: `${askFormulaSubstituted} = ${formatBidAskNumber(ask, displayDecimals)}`,
  };
}

export interface BusinessCrossConversionResult {
  valid: boolean;
  inputAmount: number;
  outputAmount: number;
  inputCurrency: string;
  outputCurrency: string;
  appliedRateLabel: string;
  appliedRateValue: number;
  formulaText: string;
}

/**
 * Quy đổi thử cho doanh nghiệp theo chiều giao dịch ngân hàng:
 * - Doanh nghiệp bán [amount] A lấy B => ngân hàng MUA A => nhân với Tỷ giá mua (Bid) A/B.
 * - Doanh nghiệp bán [amount] B để mua A => ngân hàng BÁN A => chia cho Tỷ giá bán (Ask) A/B.
 */
export function convertBusinessCrossAmount(params: {
  amount: number;
  direction: BusinessTradeDirection;
  cross: BidAskCrossRateSuccess;
}): BusinessCrossConversionResult {
  const { amount, direction, cross } = params;
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;

  if (direction === "sell_A_for_B") {
    const outputAmount = roundTo(safeAmount * cross.rawBid, 2);
    return {
      valid: safeAmount > 0,
      inputAmount: safeAmount,
      outputAmount,
      inputCurrency: cross.currencyA,
      outputCurrency: cross.currencyB,
      appliedRateLabel: `Tỷ giá mua (Bid) ${cross.targetPairLabel}`,
      appliedRateValue: cross.bid,
      formulaText: `${safeAmount.toLocaleString("vi-VN")} ${cross.currencyA} × ${formatBidAskNumber(cross.bid, cross.displayDecimals)} = ${outputAmount.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cross.currencyB}`,
    };
  }

  const outputAmount =
    cross.rawAsk > 0 ? roundTo(safeAmount / cross.rawAsk, 2) : 0;
  return {
    valid: safeAmount > 0 && cross.rawAsk > 0,
    inputAmount: safeAmount,
    outputAmount,
    inputCurrency: cross.currencyB,
    outputCurrency: cross.currencyA,
    appliedRateLabel: `Tỷ giá bán (Ask) ${cross.targetPairLabel}`,
    appliedRateValue: cross.ask,
    formulaText: `${safeAmount.toLocaleString("vi-VN")} ${cross.currencyB} ÷ ${formatBidAskNumber(cross.ask, cross.displayDecimals)} = ${outputAmount.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cross.currencyA}`,
  };
}
