import { fxServerCache } from "./cache";
import {
  FX_SOURCE_DETAIL,
  FX_SOURCE_NAME,
  TARGET_CURRENCY_CODES,
  type FxCurrenciesResponse,
  type FxHistoryPoint,
  type FxHistoryResponse,
  type FxLatestRatesResponse,
  type PairSupportResult,
  type ReferenceRateQuote,
  type SupportedCurrency,
  type TargetCurrencyCode,
  type TargetCurrencyVerification,
} from "./types";

/**
 * Lớp dịch vụ máy chủ (server-only) kết nối Frankfurter API v2.
 * - Luôn kiểm tra danh sách tiền tệ được hỗ trợ (/v2/currencies) trước khi truy vấn cặp tỷ giá.
 * - Không bao giờ tự bịa số liệu cho cặp tiền chưa hỗ trợ hoặc khi API gặp sự cố.
 * - Sử dụng TTL cache để giảm số lần gọi API bên ngoài.
 */

const DEFAULT_FRANKFURTER_BASE_URL = "https://api.frankfurter.dev/v2";
const REQUEST_TIMEOUT_MS = 10_000;

const CURRENCIES_TTL_SECONDS = 60 * 60 * 12; // 12 giờ
const LATEST_RATE_TTL_SECONDS = 60 * 15; // 15 phút
const HISTORY_TTL_SECONDS = 60 * 30; // 30 phút

const TARGET_VIETNAMESE_NAMES: Record<TargetCurrencyCode, string> = {
  USD: "Đô la Mỹ",
  VND: "Đồng Việt Nam",
  CNY: "Nhân dân tệ",
  EUR: "Đồng Euro",
  JPY: "Yên Nhật",
  KRW: "Won Hàn Quốc",
};

interface RawFrankfurterCurrency {
  iso_code: string;
  name: string;
  symbol?: string | null;
  type: string;
  start_date: string;
  end_date: string;
}

interface RawFrankfurterRate {
  date: string;
  base: string;
  quote: string;
  rate: number;
}

function getApiBaseUrl(): string {
  const configured = process.env.FRANKFURTER_API_BASE_URL?.trim();
  if (!configured) return DEFAULT_FRANKFURTER_BASE_URL;
  return configured.replace(/\/+$/, "");
}

function normalizeCurrencyCode(code: string): string {
  return code.trim().toUpperCase();
}

function formatDateIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortVietnameseDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function subtractDaysIso(referenceIsoDate: string, days: number): string {
  const parsed = new Date(`${referenceIsoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() - days);
    return formatDateIso(fallback);
  }
  parsed.setUTCDate(parsed.getUTCDate() - days);
  return formatDateIso(parsed);
}

async function fetchJson<T>(pathAndQuery: string): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage?: string;
}> {
  const url = `${getApiBaseUrl()}${pathAndQuery}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
        errorMessage: `Frankfurter API v2 trả về mã lỗi HTTP ${response.status}.`,
      };
    }

    const json = (await response.json()) as T;
    return { ok: true, status: response.status, data: json };
  } catch (error) {
    const isAbort =
      error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      status: 0,
      data: null,
      errorMessage: isAbort
        ? "Hết thời gian chờ kết nối tới Frankfurter API v2."
        : "Không thể kết nối tới Frankfurter API v2. Vui lòng kiểm tra kết nối mạng.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 1. Lấy danh sách toàn bộ đồng tiền được Frankfurter API v2 hỗ trợ
 *    và kiểm tra rõ trạng thái hỗ trợ của USD, VND, CNY, EUR, JPY, KRW.
 */
export async function getSupportedCurrencies(options?: {
  forceRefresh?: boolean;
}): Promise<FxCurrenciesResponse> {
  const cacheKey = "frankfurter:v2:currencies";

  if (!options?.forceRefresh) {
    const cached = fxServerCache.get<SupportedCurrency[]>(cacheKey);
    if (cached) {
      return buildCurrenciesResponse(cached.value, cached.retrievedAt, true);
    }
  }

  const res = await fetchJson<RawFrankfurterCurrency[]>("/currencies");
  if (!res.ok || !Array.isArray(res.data)) {
    throw new Error(
      res.errorMessage ??
        "Không thể tải danh sách tiền tệ được hỗ trợ từ Frankfurter API v2."
    );
  }

  const normalized: SupportedCurrency[] = res.data.map((item) => ({
    isoCode: normalizeCurrencyCode(item.iso_code),
    name: item.name,
    symbol: item.symbol ?? null,
    type: item.type,
    startDate: item.start_date,
    endDate: item.end_date,
  }));

  const saved = fxServerCache.set(cacheKey, normalized, CURRENCIES_TTL_SECONDS);
  return buildCurrenciesResponse(saved.value, saved.retrievedAt, false);
}

function buildCurrenciesResponse(
  currencies: SupportedCurrency[],
  retrievedAt: string,
  cached: boolean
): FxCurrenciesResponse {
  const byCode = new Map(currencies.map((c) => [c.isoCode, c]));

  const targetVerification: TargetCurrencyVerification[] =
    TARGET_CURRENCY_CODES.map((code) => {
      const found = byCode.get(code);
      return {
        code,
        vietnameseName: TARGET_VIETNAMESE_NAMES[code],
        supported: Boolean(found),
        officialName: found?.name ?? null,
        startDate: found?.startDate ?? null,
        endDate: found?.endDate ?? null,
      };
    });

  return {
    currencies,
    totalCount: currencies.length,
    targetVerification,
    metadata: {
      source: FX_SOURCE_NAME,
      sourceDetail: FX_SOURCE_DETAIL,
      rateKind: "reference",
      observationDate: byCode.get("VND")?.endDate ?? byCode.get("USD")?.endDate ?? null,
      retrievedAt,
      cached,
      cacheTtlSeconds: CURRENCIES_TTL_SECONDS,
    },
  };
}

/**
 * 2. Kiểm tra trước xem một cặp tiền tệ (base/quote) có nằm trong danh sách hỗ trợ không.
 */
export async function checkPairSupport(
  rawBase: string,
  rawQuote: string,
  options?: { forceRefresh?: boolean }
): Promise<PairSupportResult> {
  const base = normalizeCurrencyCode(rawBase);
  const quote = normalizeCurrencyCode(rawQuote);
  const pair = `${base}/${quote}`;

  if (!/^[A-Z0-9]{2,10}$/.test(base) || !/^[A-Z0-9]{2,10}$/.test(quote)) {
    return {
      pair,
      base,
      quote,
      supported: false,
      reason: "Mã tiền tệ không đúng định dạng ISO hợp lệ.",
    };
  }

  if (base === quote) {
    return {
      pair,
      base,
      quote,
      supported: false,
      reason: "Đồng tiền yết giá và đồng tiền định giá phải khác nhau.",
    };
  }

  const catalog = await getSupportedCurrencies({
    forceRefresh: options?.forceRefresh,
  });
  const supportedSet = new Set(catalog.currencies.map((c) => c.isoCode));

  const missing: string[] = [];
  if (!supportedSet.has(base)) missing.push(base);
  if (!supportedSet.has(quote)) missing.push(quote);

  if (missing.length > 0) {
    return {
      pair,
      base,
      quote,
      supported: false,
      reason: `Mã tiền tệ ${missing.join(", ")} không có trong danh sách hỗ trợ của Frankfurter API v2 (/v2/currencies).`,
    };
  }

  return {
    pair,
    base,
    quote,
    supported: true,
  };
}

/**
 * 3. Lấy tỷ giá tham chiếu mới nhất cho một cặp tiền tệ (kèm biến động 7 ngày thực tế).
 */
export async function getLatestReferenceRate(
  rawBase: string,
  rawQuote: string,
  options?: { forceRefresh?: boolean; provider?: string }
): Promise<{
  quote: ReferenceRateQuote;
  retrievedAt: string;
  cached: boolean;
}> {
  const base = normalizeCurrencyCode(rawBase);
  const quote = normalizeCurrencyCode(rawQuote);
  const pair = `${base}/${quote}`;
  const providerSuffix = options?.provider
    ? `:provider=${options.provider.trim().toUpperCase()}`
    : "";
  const cacheKey = `frankfurter:v2:latest:${pair}${providerSuffix}`;

  if (!options?.forceRefresh) {
    const cached = fxServerCache.get<ReferenceRateQuote>(cacheKey);
    if (cached) {
      return {
        quote: cached.value,
        retrievedAt: cached.retrievedAt,
        cached: true,
      };
    }
  }

  // Luôn kiểm tra danh sách đồng tiền được hỗ trợ trước khi gọi endpoint tỷ giá
  const support = await checkPairSupport(base, quote);
  if (!support.supported) {
    return {
      quote: {
        pair,
        base,
        quote,
        status: "unsupported",
        rate: null,
        previousRate7d: null,
        change7dPercent: null,
        observationDate: null,
        reason: support.reason,
      },
      retrievedAt: new Date().toISOString(),
      cached: false,
    };
  }

  const providerQuery = options?.provider
    ? `?providers=${encodeURIComponent(options.provider.trim().toUpperCase())}`
    : "";

  const latestRes = await fetchJson<RawFrankfurterRate>(
    `/rate/${encodeURIComponent(base)}/${encodeURIComponent(quote)}${providerQuery}`
  );

  if (latestRes.status === 404 || latestRes.status === 422) {
    return {
      quote: {
        pair,
        base,
        quote,
        status: "unsupported",
        rate: null,
        previousRate7d: null,
        change7dPercent: null,
        observationDate: null,
        reason: options?.provider
          ? `Nhà cung cấp ${options.provider.toUpperCase()} không công bố cặp tỷ giá ${pair} trên Frankfurter API v2.`
          : `Cặp tỷ giá ${pair} hiện chưa có dữ liệu trên Frankfurter API v2.`,
      },
      retrievedAt: new Date().toISOString(),
      cached: false,
    };
  }

  if (!latestRes.ok || !latestRes.data || typeof latestRes.data.rate !== "number") {
    throw new Error(
      latestRes.errorMessage ?? `Không thể tải tỷ giá tham chiếu cho cặp ${pair}.`
    );
  }

  const latestData = latestRes.data;
  const from7d = subtractDaysIso(latestData.date, 7);
  const histQuery = new URLSearchParams({
    base,
    quotes: quote,
    from: from7d,
    to: latestData.date,
  });
  if (options?.provider) {
    histQuery.set("providers", options.provider.trim().toUpperCase());
  }

  let previousRate7d: number | null = null;
  let change7dPercent: number | null = null;

  const histRes = await fetchJson<RawFrankfurterRate[]>(
    `/rates?${histQuery.toString()}`
  );

  if (histRes.ok && Array.isArray(histRes.data) && histRes.data.length >= 2) {
    const sorted = [...histRes.data].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const earliest = sorted[0];
    if (earliest && typeof earliest.rate === "number" && earliest.rate > 0) {
      previousRate7d = earliest.rate;
      change7dPercent = Number(
        (((latestData.rate - earliest.rate) / earliest.rate) * 100).toFixed(2)
      );
    }
  }

  const record: ReferenceRateQuote = {
    pair,
    base,
    quote,
    status: "available",
    rate: latestData.rate,
    previousRate7d,
    change7dPercent,
    observationDate: latestData.date,
  };

  const saved = fxServerCache.set(cacheKey, record, LATEST_RATE_TTL_SECONDS);
  return {
    quote: saved.value,
    retrievedAt: saved.retrievedAt,
    cached: false,
  };
}

/**
 * 4. Lấy nhiều cặp tỷ giá tham chiếu mới nhất song song (có dùng cache cho từng cặp).
 */
export async function getLatestReferenceRatesBatch(
  pairs: Array<{ base: string; quote: string }>,
  options?: { forceRefresh?: boolean; provider?: string }
): Promise<FxLatestRatesResponse> {
  // Đảm bảo catalog tiền tệ được kiểm tra/warm cache trước 1 lần duy nhất
  await getSupportedCurrencies({ forceRefresh: options?.forceRefresh });

  const results = await Promise.all(
    pairs.map((p) => getLatestReferenceRate(p.base, p.quote, options))
  );

  const quotes = results.map((r) => r.quote);
  const allCached = results.length > 0 && results.every((r) => r.cached);

  const latestObservation =
    quotes
      .map((q) => q.observationDate)
      .filter((d): d is string => Boolean(d))
      .sort()
      .at(-1) ?? null;

  const latestRetrievedAt =
    results
      .map((r) => r.retrievedAt)
      .sort()
      .at(-1) ?? new Date().toISOString();

  return {
    quotes,
    metadata: {
      source: FX_SOURCE_NAME,
      sourceDetail: FX_SOURCE_DETAIL,
      rateKind: "reference",
      observationDate: latestObservation,
      retrievedAt: latestRetrievedAt,
      cached: allCached,
      cacheTtlSeconds: LATEST_RATE_TTL_SECONDS,
    },
  };
}

/**
 * 5. Lấy chuỗi lịch sử tỷ giá tham chiếu cho một cặp tiền tệ được hỗ trợ.
 */
export async function getHistoricalReferenceRates(
  rawBase: string,
  rawQuote: string,
  rawDays = 30,
  options?: { forceRefresh?: boolean; provider?: string }
): Promise<FxHistoryResponse> {
  const base = normalizeCurrencyCode(rawBase);
  const quote = normalizeCurrencyCode(rawQuote);
  const pair = `${base}/${quote}`;
  const days = Math.min(Math.max(Math.round(rawDays), 7), 365);
  const providerSuffix = options?.provider
    ? `:provider=${options.provider.trim().toUpperCase()}`
    : "";
  const cacheKey = `frankfurter:v2:history:${pair}:${days}d${providerSuffix}`;

  if (!options?.forceRefresh) {
    const cached = fxServerCache.get<FxHistoryResponse>(cacheKey);
    if (cached) {
      return {
        ...cached.value,
        metadata: {
          ...cached.value.metadata,
          cached: true,
        },
      };
    }
  }

  const support = await checkPairSupport(base, quote);
  if (!support.supported) {
    return {
      pair,
      base,
      quote,
      days,
      status: "unsupported",
      points: [],
      latestRate: null,
      periodChangePercent: null,
      periodMin: null,
      periodMax: null,
      reason: support.reason,
      metadata: {
        source: FX_SOURCE_NAME,
        sourceDetail: FX_SOURCE_DETAIL,
        rateKind: "reference",
        observationDate: null,
        retrievedAt: new Date().toISOString(),
        cached: false,
        cacheTtlSeconds: HISTORY_TTL_SECONDS,
      },
    };
  }

  // Lấy ngày quan sát mới nhất của cặp tiền để làm mốc kết thúc chuỗi lịch sử chính xác
  const latestResult = await getLatestReferenceRate(base, quote, options);
  if (latestResult.quote.status !== "available" || !latestResult.quote.observationDate) {
    return {
      pair,
      base,
      quote,
      days,
      status: latestResult.quote.status,
      points: [],
      latestRate: null,
      periodChangePercent: null,
      periodMin: null,
      periodMax: null,
      reason: latestResult.quote.reason,
      metadata: {
        source: FX_SOURCE_NAME,
        sourceDetail: FX_SOURCE_DETAIL,
        rateKind: "reference",
        observationDate: null,
        retrievedAt: latestResult.retrievedAt,
        cached: false,
        cacheTtlSeconds: HISTORY_TTL_SECONDS,
      },
    };
  }

  const endDate = latestResult.quote.observationDate;
  const startDate = subtractDaysIso(endDate, days);
  const query = new URLSearchParams({
    base,
    quotes: quote,
    from: startDate,
    to: endDate,
  });
  if (options?.provider) {
    query.set("providers", options.provider.trim().toUpperCase());
  }

  const histRes = await fetchJson<RawFrankfurterRate[]>(
    `/rates?${query.toString()}`
  );

  if (histRes.status === 404 || histRes.status === 422) {
    return {
      pair,
      base,
      quote,
      days,
      status: "unsupported",
      points: [],
      latestRate: null,
      periodChangePercent: null,
      periodMin: null,
      periodMax: null,
      reason: `Không có chuỗi dữ liệu lịch sử cho cặp ${pair} trên Frankfurter API v2.`,
      metadata: {
        source: FX_SOURCE_NAME,
        sourceDetail: FX_SOURCE_DETAIL,
        rateKind: "reference",
        observationDate: endDate,
        retrievedAt: new Date().toISOString(),
        cached: false,
        cacheTtlSeconds: HISTORY_TTL_SECONDS,
      },
    };
  }

  if (!histRes.ok || !Array.isArray(histRes.data)) {
    throw new Error(
      histRes.errorMessage ?? `Không thể tải dữ liệu lịch sử cho cặp ${pair}.`
    );
  }

  const sorted = [...histRes.data]
    .filter((item) => typeof item.rate === "number" && Number.isFinite(item.rate))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) {
    return {
      pair,
      base,
      quote,
      days,
      status: "unavailable",
      points: [],
      latestRate: null,
      periodChangePercent: null,
      periodMin: null,
      periodMax: null,
      reason: `Chưa có bản ghi lịch sử nào cho cặp ${pair} trong ${days} ngày gần nhất.`,
      metadata: {
        source: FX_SOURCE_NAME,
        sourceDetail: FX_SOURCE_DETAIL,
        rateKind: "reference",
        observationDate: endDate,
        retrievedAt: new Date().toISOString(),
        cached: false,
        cacheTtlSeconds: HISTORY_TTL_SECONDS,
      },
    };
  }

  // Tính trung bình kỳ quan sát thực tế từ chính dữ liệu API trả về
  const sum = sorted.reduce((acc, p) => acc + p.rate, 0);
  const periodAverage = Number((sum / sorted.length).toFixed(4));

  const points: FxHistoryPoint[] = sorted.map((item) => ({
    date: item.date,
    displayDate: formatShortVietnameseDate(item.date),
    rate: item.rate,
    average: periodAverage,
  }));

  const rates = points.map((p) => p.rate);
  const firstRate = points[0].rate;
  const lastRate = points[points.length - 1].rate;
  const periodChangePercent =
    firstRate > 0
      ? Number((((lastRate - firstRate) / firstRate) * 100).toFixed(2))
      : null;

  const responsePayload: FxHistoryResponse = {
    pair,
    base,
    quote,
    days,
    status: "available",
    points,
    latestRate: lastRate,
    periodChangePercent,
    periodMin: Math.min(...rates),
    periodMax: Math.max(...rates),
    metadata: {
      source: FX_SOURCE_NAME,
      sourceDetail: FX_SOURCE_DETAIL,
      rateKind: "reference",
      observationDate: points[points.length - 1].date,
      retrievedAt: new Date().toISOString(),
      cached: false,
      cacheTtlSeconds: HISTORY_TTL_SECONDS,
    },
  };

  fxServerCache.set(cacheKey, responsePayload, HISTORY_TTL_SECONDS);
  return responsePayload;
}
