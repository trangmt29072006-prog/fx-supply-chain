/**
 * Dịch vụ lấy tỷ giá ngoại tệ trực tiếp từ nguồn XML công khai của Vietcombank.
 * Tuân thủ khuyến nghị của Vietcombank bằng bộ nhớ đệm TTL 5 phút (300 giây).
 */

export type VcbSupportedCode = "USD" | "EUR" | "CNY" | "JPY" | "KRW";

export interface VcbRateItem {
  code: VcbSupportedCode;
  nameVi: string;
  buyCash: number | null;
  buyTransfer: number | null;
  sell: number | null;
  spreadVnd: number | null;
  spreadPercent: number | null;
  spreadLevel: "low" | "medium" | "high" | "unknown";
}

export interface VcbExtendedRateItem {
  code: string;
  nameVi: string;
  buyCash: number | null;
  buyTransfer: number;
  sell: number;
}

export interface VcbRatesResponse {
  source: string;
  sourceUrl: string;
  isLive: boolean;
  cached: boolean;
  updatedAtVcb: string;
  updatedAtDisplayVi: string;
  retrievedAt: string;
  rates: VcbRateItem[];
  /** Danh sách mở rộng toàn bộ ngoại tệ Vietcombank có cả Mua chuyển khoản (Bid) và Bán (Ask) cho công cụ tỷ giá chéo */
  allRates?: VcbExtendedRateItem[];
}

const VCB_XML_URL =
  "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút theo hướng dẫn trong XML của Vietcombank

const CORE_CURRENCIES: ReadonlyArray<{
  code: VcbSupportedCode;
  nameVi: string;
}> = [
  { code: "USD", nameVi: "Đô la Mỹ" },
  { code: "EUR", nameVi: "Đồng Euro" },
  { code: "CNY", nameVi: "Nhân dân tệ" },
  { code: "JPY", nameVi: "Yên Nhật" },
  { code: "KRW", nameVi: "Won Hàn Quốc" },
];

interface CachedVcbEntry {
  expiresAt: number;
  payload: VcbRatesResponse;
}

let cachedEntry: CachedVcbEntry | null = null;

function parseVcbNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "0") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function classifySpreadLevel(
  spreadPercent: number | null
): VcbRateItem["spreadLevel"] {
  if (spreadPercent === null) return "unknown";
  if (spreadPercent <= 2.0) return "low";
  if (spreadPercent <= 5.0) return "medium";
  return "high";
}

function formatVcbDateTimeVi(rawDateTime: string): string {
  const trimmed = rawDateTime.trim();
  if (!trimmed) return "Chưa rõ thời điểm";

  // Định dạng phổ biến từ VCB XML: "12/28/2026 9:46:02 PM"
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const year = parsed.getFullYear();
    const hours = String(parsed.getHours()).padStart(2, "0");
    const minutes = String(parsed.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year} · ${hours}:${minutes}`;
  }

  return trimmed;
}

const VCB_CURRENCY_NAMES_VI: Record<string, string> = {
  USD: "Đô la Mỹ",
  EUR: "Đồng Euro",
  GBP: "Bảng Anh",
  AUD: "Đô la Úc",
  JPY: "Yên Nhật",
  CNY: "Nhân dân tệ",
  KRW: "Won Hàn Quốc",
  SGD: "Đô la Singapore",
  CAD: "Đô la Canada",
  CHF: "Franc Thụy Sĩ",
  HKD: "Đô la Hồng Kông",
  THB: "Baht Thái",
  MYR: "Ringgit Malaysia",
  DKK: "Krone Đan Mạch",
  NOK: "Krone Na Uy",
  SEK: "Krona Thụy Điển",
  INR: "Rupee Ấn Độ",
  KWD: "Dinar Kuwait",
  SAR: "Riyal Ả Rập Xê Út",
  RUB: "Rúp Nga",
};

const EXTENDED_PRIORITY_ORDER = [
  "EUR",
  "USD",
  "GBP",
  "AUD",
  "JPY",
  "CNY",
  "KRW",
  "SGD",
  "CAD",
  "CHF",
  "HKD",
  "THB",
];

export function parseVcbXml(xmlText: string): {
  updatedAtVcb: string;
  rates: VcbRateItem[];
  allRates: VcbExtendedRateItem[];
} {
  const dateTimeMatch = xmlText.match(/<DateTime>([\s\S]*?)<\/DateTime>/i);
  const updatedAtVcb = dateTimeMatch?.[1]?.trim() ?? "";

  const parsedMap = new Map<
    string,
    {
      nameRaw: string;
      buyCash: number | null;
      buyTransfer: number | null;
      sell: number | null;
    }
  >();

  const exrateRegex = /<Exrate\s+([^>]+?)\/>/gi;
  let match: RegExpExecArray | null = exrateRegex.exec(xmlText);

  while (match !== null) {
    const attrs = match[1];
    const getAttr = (name: string): string | undefined => {
      const m = attrs.match(new RegExp(`${name}="([^"]*)"`, "i"));
      return m?.[1];
    };

    const code = getAttr("CurrencyCode")?.trim().toUpperCase();
    if (code) {
      parsedMap.set(code, {
        nameRaw: (getAttr("CurrencyName") ?? code).trim(),
        buyCash: parseVcbNumber(getAttr("Buy")),
        buyTransfer: parseVcbNumber(getAttr("Transfer")),
        sell: parseVcbNumber(getAttr("Sell")),
      });
    }
    match = exrateRegex.exec(xmlText);
  }

  const rates: VcbRateItem[] = CORE_CURRENCIES.map(({ code, nameVi }) => {
    const found = parsedMap.get(code);
    const buyCash = found?.buyCash ?? null;
    const buyTransfer = found?.buyTransfer ?? null;
    const sell = found?.sell ?? null;

    const baseBuy = buyTransfer ?? buyCash;
    const spreadVnd =
      sell !== null && baseBuy !== null
        ? Number((sell - baseBuy).toFixed(2))
        : null;
    const spreadPercent =
      sell !== null && baseBuy !== null && baseBuy > 0
        ? Number((((sell - baseBuy) / baseBuy) * 100).toFixed(2))
        : null;

    return {
      code,
      nameVi,
      buyCash,
      buyTransfer,
      sell,
      spreadVnd,
      spreadPercent,
      spreadLevel: classifySpreadLevel(spreadPercent),
    };
  });

  const allRates: VcbExtendedRateItem[] = [];
  for (const [code, item] of parsedMap.entries()) {
    if (item.buyTransfer !== null && item.sell !== null) {
      allRates.push({
        code,
        nameVi: VCB_CURRENCY_NAMES_VI[code] ?? item.nameRaw,
        buyCash: item.buyCash,
        buyTransfer: item.buyTransfer,
        sell: item.sell,
      });
    }
  }

  allRates.sort((a, b) => {
    const idxA = EXTENDED_PRIORITY_ORDER.indexOf(a.code);
    const idxB = EXTENDED_PRIORITY_ORDER.indexOf(b.code);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.code.localeCompare(b.code);
  });

  return { updatedAtVcb, rates, allRates };
}

export async function getVietcombankRates(options?: {
  forceRefresh?: boolean;
}): Promise<VcbRatesResponse> {
  const now = Date.now();
  if (!options?.forceRefresh && cachedEntry && cachedEntry.expiresAt > now) {
    return {
      ...cachedEntry.payload,
      cached: true,
    };
  }

  try {
    const response = await fetch(VCB_XML_URL, {
      method: "GET",
      headers: {
        Accept: "application/xml, text/xml;q=0.9, */*;q=0.8",
        "User-Agent": "FXSupplyChain/1.0 (+reference-rate-monitor)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(
        `Vietcombank XML phản hồi mã lỗi HTTP ${response.status}.`
      );
    }

    const xmlText = await response.text();
    const { updatedAtVcb, rates, allRates } = parseVcbXml(xmlText);

    const hasAnySell = rates.some((r) => r.sell !== null);
    if (!hasAnySell) {
      throw new Error(
        "Không đọc được dữ liệu tỷ giá hợp lệ từ nguồn XML của Vietcombank."
      );
    }

    const payload: VcbRatesResponse = {
      source: "Vietcombank XML",
      sourceUrl: VCB_XML_URL,
      isLive: true,
      cached: false,
      updatedAtVcb,
      updatedAtDisplayVi: formatVcbDateTimeVi(updatedAtVcb),
      retrievedAt: new Date().toISOString(),
      rates,
      allRates,
    };

    cachedEntry = {
      expiresAt: now + CACHE_TTL_MS,
      payload,
    };

    return payload;
  } catch (error) {
    // Nếu có cache cũ từ phiên gần nhất, trả về kèm trạng thái cached để tránh gián đoạn đột ngột
    if (cachedEntry) {
      return {
        ...cachedEntry.payload,
        cached: true,
      };
    }
    throw error;
  }
}
