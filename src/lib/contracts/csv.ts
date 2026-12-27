import {
  CONTRACT_STATUS_LABELS,
  TRADE_TYPE_LABELS,
  type Contract,
} from "./types";
import { computeContractMetrics } from "./validation";

const FORMULA_INJECTION_PREFIX = /^[=+\-@\t\r]/;

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Chống CSV formula injection khi mở bằng Excel
  if (typeof value === "string" && FORMULA_INJECTION_PREFIX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Tạo nội dung báo cáo CSV (có UTF-8 BOM để hiển thị tiếng Việt chuẩn trên Microsoft Excel).
 */
export function exportContractsToCsv(
  contracts: Contract[],
  asOfDateIso?: string
): string {
  const headers = [
    "Mã hợp đồng",
    "Nhà cung cấp / Đối tác",
    "Loại hình",
    "Ngoại tệ",
    "Giá trị hợp đồng",
    "Ngày ký",
    "Hạn thanh toán",
    "Tỷ giá ngân sách (VND)",
    "Giá trị ngân sách (VND)",
    "Tỷ giá thanh toán thực tế (VND)",
    "Giá trị thực tế (VND)",
    "Chênh lệch VND (Thực tế - Ngân sách)",
    "Trạng thái",
    "Ghi chú",
  ];

  const rows = contracts.map((contract) => {
    const metrics = computeContractMetrics(contract, asOfDateIso);
    return [
      contract.contractReference,
      contract.supplier,
      TRADE_TYPE_LABELS[contract.tradeType],
      contract.currency,
      contract.contractAmount,
      contract.signingDate,
      contract.paymentDueDate,
      contract.budgetExchangeRate,
      metrics.budgetVnd,
      contract.actualPaymentRate ?? "",
      metrics.actualVnd ?? "",
      metrics.rateVarianceVnd ?? "",
      CONTRACT_STATUS_LABELS[contract.status],
      contract.notes ?? "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}
