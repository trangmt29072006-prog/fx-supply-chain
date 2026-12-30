/**
 * Dịch vụ tổng hợp tỷ giá ngoại tệ 100% LIVE từ các ngân hàng thương mại Việt Nam.
 * - Vietcombank: XML chính thức (tái sử dụng vcbService.ts).
 * - BIDV: JSON chính thức từ ServicesBIDV/ExchangeDetailServlet.
 * - VietinBank: Dữ liệu JSON nhúng trên trang tỷ giá chính thức vietinbank.vn.
 * - Techcombank: JSON chính thức từ techcombank.com AEM integration endpoint.
 * - Tùy chọn: Nếu biến môi trường ALLRATESTODAY_API_KEY được cấu hình, ưu tiên gọi
 *   https://allratestoday.com/api/v1/bank-rates/vn để đồng bộ tất cả ngân hàng trong 1 request.
 *
 * Nguyên tắc minh bạch tuyệt đối:
 * - Không bao giờ tự bịa hay chèn số liệu DEMO cho ngân hàng không kết nối được.
 * - Cache phía server 15 phút (900 giây), hỗ trợ làm mới ngay với ?refresh=1.
 */

import {
  getVietcombankRates,
  type VcbSupportedCode,
} from "@/lib/fx/vcbService";

export type CommercialBankId = "vcb" | "bidv" | "vietinbank" | "techcombank";

export type SpreadLevel = "low" | "medium" | "high" | "unknown";

export interface BankCurrencyRate {
  code: VcbSupportedCode;
  nameVi: string;
  buyCash: number | null;
  buyTransfer: number | null;
  sell: number | null;
  spreadVnd: number | null;
  spreadPercent: number | null;
  spreadLevel: SpreadLevel;
}

export interface CommercialBankData {
  id: CommercialBankId;
  name: string;
  shortCode: string;
  status: "live" | "unavailable";
  source: string;
  updatedAtDisplayVi: string;
  error?: string;
  rates: Record<VcbSupportedCode, BankCurrencyRate>;
}

export interface BanksRatesResponse {
  cached: boolean;
  cacheTtlSeconds: number;
  retrievedAt: string;
  updatedAtDisplayVi: string;
  liveCount: number;
  totalBanks: number;
  providerMode: "direct" | "allratestoday";
  banks: CommercialBankData[];
}

export const BANK_TARGET_CURRENCIES: ReadonlyArray<{
  code: VcbSupportedCode;
  nameVi: string;
}> = [
  { code: "USD", nameVi: "Đô la Mỹ" },
  { code: "EUR", nameVi: "Đồng Euro" },
  { code: "CNY", nameVi: "Nhân dân tệ" },
  { code: "JPY", nameVi: "Yên Nhật" },
  { code: "KRW", nameVi: "Won Hàn Quốc" },
];

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 phút
const FETCH_TIMEOUT_MS = 7500; // 7.5 giây mỗi nguồn

const STANDARD_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, text/xml, application/xml, text/html, */*",
  "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
};

interface CachedBanksEntry {
  expiresAt: number;
  payload: BanksRatesResponse;
}

let cachedBanksEntry: CachedBanksEntry | null = null;

function parseRateNumber(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/,/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "0") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function classifyBankSpreadLevel(
  spreadPercent: number | null
): SpreadLevel {
  if (spreadPercent === null) return "unknown";
  if (spreadPercent <= 2.0) return "low";
  if (spreadPercent <= 5.0) return "medium";
  return "high";
}

function makeCurrencyRate(
  code: VcbSupportedCode,
  nameVi: string,
  buyCash: number | null,
  buyTransfer: number | null,
  sell: number | null
): BankCurrencyRate {
  const hasBoth =
    buyTransfer !== null && sell !== null && buyTransfer > 0 && sell > 0;
  const spreadVnd = hasBoth
    ? Math.round((sell - buyTransfer) * 100) / 100
    : null;
  const spreadPercent =
    hasBoth && spreadVnd !== null
      ? Math.round((spreadVnd / buyTransfer) * 10000) / 100
      : null;

  return {
    code,
    nameVi,
    buyCash,
    buyTransfer,
    sell,
    spreadVnd,
    spreadPercent,
    spreadLevel: classifyBankSpreadLevel(spreadPercent),
  };
}

function createEmptyRatesMap(): Record<VcbSupportedCode, BankCurrencyRate> {
  const map = {} as Record<VcbSupportedCode, BankCurrencyRate>;
  for (const c of BANK_TARGET_CURRENCIES) {
    map[c.code] = makeCurrencyRate(c.code, c.nameVi, null, null, null);
  }
  return map;
}

function formatNowVi(date = new Date()): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} · ${hours}:${minutes}`;
}

function formatIsoToVi(rawIso: string | undefined): string {
  if (!rawIso) return formatNowVi();
  const parsed = new Date(rawIso);
  if (Number.isNaN(parsed.getTime())) return rawIso;

  // Một số ngân hàng (như Techcombank AEM) xuất giờ địa phương VN nhưng gắn hậu tố "Z" khiến giờ lệch +7 tiếng vào tương lai.
  if (parsed.getTime() > Date.now() + 10 * 60 * 1000) {
    const m = rawIso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (m) {
      return `${m[3]}/${m[2]}/${m[1]} · ${m[4]}:${m[5]}`;
    }
  }

  return formatNowVi(parsed);
}

function makeUnavailableBank(
  id: CommercialBankId,
  name: string,
  shortCode: string,
  source: string,
  error = "Chưa kết nối được nguồn live"
): CommercialBankData {
  return {
    id,
    name,
    shortCode,
    status: "unavailable",
    source,
    updatedAtDisplayVi: "Chưa kết nối",
    error,
    rates: createEmptyRatesMap(),
  };
}

/**
 * 1. Vietcombank — tái sử dụng dịch vụ XML chính thức đang hoạt động.
 */
async function fetchVietcombankBank(
  forceRefresh: boolean
): Promise<CommercialBankData> {
  try {
    const vcb = await getVietcombankRates({ forceRefresh });
    const rates = createEmptyRatesMap();
    let validCount = 0;

    for (const item of vcb.rates) {
      rates[item.code] = makeCurrencyRate(
        item.code,
        item.nameVi,
        item.buyCash,
        item.buyTransfer,
        item.sell
      );
      if (item.buyTransfer !== null && item.sell !== null) {
        validCount += 1;
      }
    }

    if (validCount === 0) {
      return makeUnavailableBank(
        "vcb",
        "Vietcombank",
        "VCB",
        "Vietcombank XML"
      );
    }

    return {
      id: "vcb",
      name: "Vietcombank",
      shortCode: "VCB",
      status: "live",
      source: "Vietcombank XML",
      updatedAtDisplayVi: vcb.updatedAtDisplayVi,
      rates,
    };
  } catch {
    return makeUnavailableBank("vcb", "Vietcombank", "VCB", "Vietcombank XML");
  }
}

/**
 * Parser thuần cho JSON chính thức của BIDV (`ServicesBIDV/ExchangeDetailServlet`).
 */
export function parseBidvPayload(payload: unknown): CommercialBankData {
  const obj = payload as {
    hour?: string;
    day_vi?: string;
    data?: Array<{
      currency?: string;
      muaTm?: string;
      muaCk?: string;
      ban?: string;
    }>;
  } | null;

  if (!obj || !Array.isArray(obj.data)) {
    return makeUnavailableBank("bidv", "BIDV", "BIDV", "BIDV");
  }

  const rates = createEmptyRatesMap();
  let validCount = 0;

  for (const target of BANK_TARGET_CURRENCIES) {
    // Khớp chính xác mã tiền tệ (bỏ qua các dòng mệnh giá nhỏ như USD(1-2-5))
    const row = obj.data.find(
      (item) => String(item.currency ?? "").trim().toUpperCase() === target.code
    );
    if (!row) continue;

    const buyCash = parseRateNumber(row.muaTm);
    const buyTransfer = parseRateNumber(row.muaCk);
    const sell = parseRateNumber(row.ban);
    rates[target.code] = makeCurrencyRate(
      target.code,
      target.nameVi,
      buyCash,
      buyTransfer,
      sell
    );
    if (buyTransfer !== null && sell !== null) {
      validCount += 1;
    }
  }

  if (validCount === 0) {
    return makeUnavailableBank("bidv", "BIDV", "BIDV", "BIDV");
  }

  const updatedAtDisplayVi =
    obj.day_vi && obj.hour
      ? `${obj.day_vi.trim()} · ${obj.hour.trim()}`
      : formatNowVi();

  return {
    id: "bidv",
    name: "BIDV",
    shortCode: "BIDV",
    status: "live",
    source: "BIDV",
    updatedAtDisplayVi,
    rates,
  };
}

async function fetchBidvBank(): Promise<CommercialBankData> {
  try {
    const res = await fetch(
      "https://bidv.com.vn/ServicesBIDV/ExchangeDetailServlet",
      {
        headers: STANDARD_HEADERS,
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      return makeUnavailableBank("bidv", "BIDV", "BIDV", "BIDV");
    }
    const json = await res.json();
    return parseBidvPayload(json);
  } catch {
    return makeUnavailableBank("bidv", "BIDV", "BIDV", "BIDV");
  }
}

/**
 * Parser thuần cho dữ liệu JSON nhúng trên trang tỷ giá chính thức của VietinBank.
 */
export function parseVietinBankHtml(html: string): CommercialBankData {
  if (!html) {
    return makeUnavailableBank("vietinbank", "VietinBank", "CTG", "VietinBank");
  }

  const unescaped = html.replace(/\\"/g, '"');
  const matches = unescaped.match(
    /\{[^{}]*"currency_code":"(?:USD|EUR|CNY|JPY|KRW)"[^{}]*"transfer_rate":[0-9.]+,[^{}]*"sell_rate":[0-9.]+[^{}]*\}/g
  );

  if (!matches || matches.length === 0) {
    return makeUnavailableBank("vietinbank", "VietinBank", "CTG", "VietinBank");
  }

  const rates = createEmptyRatesMap();
  const seen = new Set<VcbSupportedCode>();
  let latestApplyDate: string | undefined;

  for (const rawObj of matches) {
    try {
      const item = JSON.parse(rawObj) as {
        currency_code?: string;
        cash_rate_big?: number | string;
        transfer_rate?: number | string;
        sell_rate?: number | string;
        apply_date?: string;
      };
      const code = String(item.currency_code ?? "")
        .trim()
        .toUpperCase() as VcbSupportedCode;
      const meta = BANK_TARGET_CURRENCIES.find((c) => c.code === code);
      if (!meta || seen.has(code)) continue;

      const buyCash = parseRateNumber(item.cash_rate_big);
      const buyTransfer = parseRateNumber(item.transfer_rate);
      const sell = parseRateNumber(item.sell_rate);

      if (buyTransfer !== null && sell !== null) {
        rates[code] = makeCurrencyRate(
          code,
          meta.nameVi,
          buyCash,
          buyTransfer,
          sell
        );
        seen.add(code);
        if (!latestApplyDate && item.apply_date) {
          latestApplyDate = item.apply_date;
        }
      }
    } catch {
      // Bỏ qua khối JSON không hợp lệ nếu có
    }
  }

  if (seen.size === 0) {
    return makeUnavailableBank("vietinbank", "VietinBank", "CTG", "VietinBank");
  }

  return {
    id: "vietinbank",
    name: "VietinBank",
    shortCode: "CTG",
    status: "live",
    source: "VietinBank",
    updatedAtDisplayVi: formatIsoToVi(latestApplyDate),
    rates,
  };
}

async function fetchVietinBank(): Promise<CommercialBankData> {
  try {
    const res = await fetch(
      "https://www.vietinbank.vn/vn/ca-nhan/ty-gia-khcn",
      {
        headers: STANDARD_HEADERS,
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      return makeUnavailableBank(
        "vietinbank",
        "VietinBank",
        "CTG",
        "VietinBank"
      );
    }
    const html = await res.text();
    return parseVietinBankHtml(html);
  } catch {
    return makeUnavailableBank("vietinbank", "VietinBank", "CTG", "VietinBank");
  }
}

/**
 * Parser thuần cho JSON chính thức của Techcombank (AEM integration endpoint).
 */
export function parseTechcombankPayload(payload: unknown): CommercialBankData {
  const obj = payload as {
    exchangeRate?: {
      data?: Array<{
        sourceCurrency?: string;
        label?: string;
        bidRateTM?: string | number;
        bidRateCK?: string | number;
        askRate?: string | number;
        inputDate?: string;
      }>;
    };
  } | null;

  const list = obj?.exchangeRate?.data;
  if (!Array.isArray(list)) {
    return makeUnavailableBank(
      "techcombank",
      "Techcombank",
      "TCB",
      "Techcombank"
    );
  }

  const rates = createEmptyRatesMap();
  let validCount = 0;
  let latestInputDate: string | undefined;

  for (const target of BANK_TARGET_CURRENCIES) {
    // Techcombank tách USD thành USD (1,2), USD (5,10,20) và USD (50,100) — chọn dòng có đủ bidRateCK & askRate
    const row = list.find((item) => {
      const code = String(item.sourceCurrency ?? "").trim().toUpperCase();
      if (code !== target.code) return false;
      return (
        parseRateNumber(item.bidRateCK) !== null &&
        parseRateNumber(item.askRate) !== null
      );
    });

    if (!row) continue;

    const buyCash = parseRateNumber(row.bidRateTM);
    const buyTransfer = parseRateNumber(row.bidRateCK);
    const sell = parseRateNumber(row.askRate);
    rates[target.code] = makeCurrencyRate(
      target.code,
      target.nameVi,
      buyCash,
      buyTransfer,
      sell
    );
    if (buyTransfer !== null && sell !== null) {
      validCount += 1;
      if (!latestInputDate && row.inputDate) {
        latestInputDate = row.inputDate;
      }
    }
  }

  if (validCount === 0) {
    return makeUnavailableBank(
      "techcombank",
      "Techcombank",
      "TCB",
      "Techcombank"
    );
  }

  return {
    id: "techcombank",
    name: "Techcombank",
    shortCode: "TCB",
    status: "live",
    source: "Techcombank",
    updatedAtDisplayVi: formatIsoToVi(latestInputDate),
    rates,
  };
}

async function fetchTechcombank(): Promise<CommercialBankData> {
  try {
    const res = await fetch(
      "https://techcombank.com/content/techcombank/web/vn/vi/cong-cu-tien-ich/ty-gia/_jcr_content.exchange-rates.integration.json",
      {
        headers: STANDARD_HEADERS,
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      return makeUnavailableBank(
        "techcombank",
        "Techcombank",
        "TCB",
        "Techcombank"
      );
    }
    const json = await res.json();
    return parseTechcombankPayload(json);
  } catch {
    return makeUnavailableBank(
      "techcombank",
      "Techcombank",
      "TCB",
      "Techcombank"
    );
  }
}

/**
 * Tùy chọn ưu tiên: nếu cấu hình ALLRATESTODAY_API_KEY, gọi đồng bộ 1 request từ AllRatesToday.
 */
async function tryFetchAllRatesToday(
  apiKey: string
): Promise<Partial<Record<CommercialBankId, CommercialBankData>> | null> {
  try {
    const res = await fetch(
      "https://allratestoday.com/api/v1/bank-rates/vn",
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) return null;

    const json = (await res.json()) as {
      updated_at?: string;
      banks?: Array<{
        code?: string;
        slug?: string;
        name?: string;
        updated_at?: string;
        rates?: Array<{
          currency?: string;
          ccy?: string;
          buy_cash?: number | string;
          buy_transfer?: number | string;
          buy?: number | string;
          sell?: number | string;
        }>;
      }>;
    };

    if (!Array.isArray(json.banks)) return null;

    const bankMetaMap: Record<
      string,
      { id: CommercialBankId; name: string; shortCode: string }
    > = {
      vcb: { id: "vcb", name: "Vietcombank", shortCode: "VCB" },
      vietcombank: { id: "vcb", name: "Vietcombank", shortCode: "VCB" },
      bidv: { id: "bidv", name: "BIDV", shortCode: "BIDV" },
      ctg: { id: "vietinbank", name: "VietinBank", shortCode: "CTG" },
      vietinbank: { id: "vietinbank", name: "VietinBank", shortCode: "CTG" },
      tcb: { id: "techcombank", name: "Techcombank", shortCode: "TCB" },
      techcombank: { id: "techcombank", name: "Techcombank", shortCode: "TCB" },
    };

    const result: Partial<Record<CommercialBankId, CommercialBankData>> = {};

    for (const rawBank of json.banks) {
      const key = String(rawBank.slug ?? rawBank.code ?? rawBank.name ?? "")
        .trim()
        .toLowerCase();
      const meta = bankMetaMap[key];
      if (!meta || !Array.isArray(rawBank.rates)) continue;

      const rates = createEmptyRatesMap();
      let validCount = 0;

      for (const r of rawBank.rates) {
        const code = String(r.currency ?? r.ccy ?? "")
          .trim()
          .toUpperCase() as VcbSupportedCode;
        const target = BANK_TARGET_CURRENCIES.find((c) => c.code === code);
        if (!target) continue;

        const buyCash = parseRateNumber(r.buy_cash);
        const buyTransfer = parseRateNumber(r.buy_transfer ?? r.buy);
        const sell = parseRateNumber(r.sell);
        if (buyTransfer !== null && sell !== null) {
          rates[code] = makeCurrencyRate(
            code,
            target.nameVi,
            buyCash,
            buyTransfer,
            sell
          );
          validCount += 1;
        }
      }

      if (validCount > 0) {
        result[meta.id] = {
          id: meta.id,
          name: meta.name,
          shortCode: meta.shortCode,
          status: "live",
          source: "AllRatesToday API",
          updatedAtDisplayVi: formatIsoToVi(
            rawBank.updated_at ?? json.updated_at
          ),
          rates,
        };
      }
    }

    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

/**
 * Lấy bảng tỷ giá 100% LIVE từ 4 ngân hàng thương mại Việt Nam (cache 15 phút, hỗ trợ ?refresh=1).
 */
export async function getCommercialBanksRates(
  forceRefresh = false
): Promise<BanksRatesResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedBanksEntry && cachedBanksEntry.expiresAt > now) {
    return {
      ...cachedBanksEntry.payload,
      cached: true,
    };
  }

  const allRatesApiKey = process.env.ALLRATESTODAY_API_KEY?.trim();
  let allRatesMap: Partial<Record<CommercialBankId, CommercialBankData>> | null =
    null;

  if (allRatesApiKey) {
    allRatesMap = await tryFetchAllRatesToday(allRatesApiKey);
  }

  const [vcb, bidv, vietinbank, techcombank] = await Promise.all([
    allRatesMap?.vcb
      ? Promise.resolve(allRatesMap.vcb)
      : fetchVietcombankBank(forceRefresh),
    allRatesMap?.bidv ? Promise.resolve(allRatesMap.bidv) : fetchBidvBank(),
    allRatesMap?.vietinbank
      ? Promise.resolve(allRatesMap.vietinbank)
      : fetchVietinBank(),
    allRatesMap?.techcombank
      ? Promise.resolve(allRatesMap.techcombank)
      : fetchTechcombank(),
  ]);

  const banks: CommercialBankData[] = [vcb, bidv, vietinbank, techcombank];
  const liveCount = banks.filter((b) => b.status === "live").length;
  const retrievedAt = new Date().toISOString();

  const payload: BanksRatesResponse = {
    cached: false,
    cacheTtlSeconds: Math.round(CACHE_TTL_MS / 1000),
    retrievedAt,
    updatedAtDisplayVi: formatNowVi(),
    liveCount,
    totalBanks: banks.length,
    providerMode: allRatesMap ? "allratestoday" : "direct",
    banks,
  };

  if (liveCount > 0) {
    cachedBanksEntry = {
      expiresAt: now + CACHE_TTL_MS,
      payload,
    };
  }

  return payload;
}
