import { fxServerCache } from "./cache";

/**
 * Dịch vụ máy chủ (server-only) lấy tỷ giá mua/bán thực tế từ nguồn XML công khai của Vietcombank.
 * - Không sử dụng dữ liệu giả khi gặp sự cố mạng; trả về lỗi rõ ràng để UI xử lý minh bạch.
 * - Bộ nhớ đệm TTL 15 phút để tối ưu tốc độ và tránh gọi quá nhiều lần.
 */

const VCB_XML_URL =
  "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
const REQUEST_TIMEOUT_MS = 10_000;
const VCB_CACHE_TTL_SECONDS = 60 * 15; // 15 phút

const CORE_XNK_ORDER = ["USD", "EUR", "CNY", "JPY", "KRW"] as const;

export interface VcbExrateRow {
  currencyCode: string;
  currencyName: string;
  buyCash: number | null;
  buyTransfer: number | null;
  sell: number | null;
  spreadVnd: number | null;
  spreadPercent: number | null;
  isCoreXnk: boolean;
}

export interface VcbRatesResponse {
  source: string;
  sourceUrl: string;
  updatedAtText: string | null;
  retrievedAt: string;
  cached: boolean;
  cacheTtlSeconds: number;
  rates: VcbExrateRow[];
}

function parseVcbNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned || cleaned === "-") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractXmlAttribute(tag: string, attr: string): string {
  const regex = new RegExp(`${attr}="([^"]*)"`, "i");
  const match = tag.match(regex);
  return match ? match[1].trim() : "";
}

export function parseVcbXml(xmlText: string): {
  updatedAtText: string | null;
  rates: VcbExrateRow[];
} {
  const dateMatch = xmlText.match(/<DateTime>([\s\S]*?)<\/DateTime>/i);
  const updatedAtText = dateMatch ? dateMatch[1].trim() : null;

  const coreSet = new Set<string>(CORE_XNK_ORDER);
  const rows: VcbExrateRow[] = [];
  const exrateRegex = /<Exrate\b[^>]*\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = exrateRegex.exec(xmlText)) !== null) {
    const tag = match[0];
    const currencyCode = extractXmlAttribute(tag, "CurrencyCode").toUpperCase();
    if (!currencyCode) continue;

    const currencyName = extractXmlAttribute(tag, "CurrencyName");
    const buyCash = parseVcbNumber(extractXmlAttribute(tag, "Buy"));
    const buyTransfer = parseVcbNumber(extractXmlAttribute(tag, "Transfer"));
    const sell = parseVcbNumber(extractXmlAttribute(tag, "Sell"));

    let spreadVnd: number | null = null;
    let spreadPercent: number | null = null;
    if (sell !== null && buyTransfer !== null && buyTransfer > 0) {
      spreadVnd = Number((sell - buyTransfer).toFixed(2));
      spreadPercent = Number((((sell - buyTransfer) / buyTransfer) * 100).toFixed(2));
    }

    rows.push({
      currencyCode,
      currencyName,
      buyCash,
      buyTransfer,
      sell,
      spreadVnd,
      spreadPercent,
      isCoreXnk: coreSet.has(currencyCode),
    });
  }

  // Sắp xếp 5 đồng tiền XNK trọng điểm lên đầu, các đồng tiền còn lại theo thứ tự bảng chữ cái
  rows.sort((a, b) => {
    const aIdx = CORE_XNK_ORDER.indexOf(
      a.currencyCode as (typeof CORE_XNK_ORDER)[number]
    );
    const bIdx = CORE_XNK_ORDER.indexOf(
      b.currencyCode as (typeof CORE_XNK_ORDER)[number]
    );
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return a.currencyCode.localeCompare(b.currencyCode);
  });

  return { updatedAtText, rates: rows };
}

export async function getVcbCommercialRates(options?: {
  forceRefresh?: boolean;
}): Promise<VcbRatesResponse> {
  const cacheKey = "vcb:xml:exrates:v1";

  if (!options?.forceRefresh) {
    const cached = fxServerCache.get<VcbRatesResponse>(cacheKey);
    if (cached) {
      return {
        ...cached.value,
        cached: true,
      };
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(VCB_XML_URL, {
      method: "GET",
      headers: {
        Accept: "application/xml, text/xml, */*",
        "User-Agent": "FX-Supply-Chain/1.0 (+https://vercel.app)",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(
        `Vietcombank XML trả về mã lỗi HTTP ${response.status}.`
      );
    }

    const xmlText = await response.text();
    const parsed = parseVcbXml(xmlText);

    if (parsed.rates.length === 0) {
      throw new Error(
        "Không đọc được dữ liệu tỷ giá từ nguồn XML công khai của Vietcombank."
      );
    }

    const payload: VcbRatesResponse = {
      source: "Vietcombank (XML Công khai)",
      sourceUrl: VCB_XML_URL,
      updatedAtText: parsed.updatedAtText,
      retrievedAt: new Date().toISOString(),
      cached: false,
      cacheTtlSeconds: VCB_CACHE_TTL_SECONDS,
      rates: parsed.rates,
    };

    fxServerCache.set(cacheKey, payload, VCB_CACHE_TTL_SECONDS);
    return payload;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "Hết thời gian chờ kết nối tới nguồn tỷ giá công khai của Vietcombank."
      );
    }
    throw error instanceof Error
      ? error
      : new Error("Không thể tải tỷ giá mua/bán từ Vietcombank.");
  } finally {
    clearTimeout(timeout);
  }
}
