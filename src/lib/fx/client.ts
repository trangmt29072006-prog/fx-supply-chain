import type {
  FxCurrenciesResponse,
  FxHistoryResponse,
  FxLatestRatesResponse,
} from "./types";

/**
 * Lớp gọi API phía trình duyệt (client-side) chỉ giao tiếp với các Next.js Route Handlers
 * nội bộ (/api/fx/*), giúp tách biệt hoàn toàn logic gọi mạng khỏi UI components và
 * tránh lặp lại yêu cầu không cần thiết nhờ cache ngắn hạn phía client.
 */

interface ClientCacheItem<T> {
  data: T;
  expiresAt: number;
}

const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút phía trình duyệt
const clientCache = new Map<string, ClientCacheItem<unknown>>();

async function fetchInternalApi<T>(
  url: string,
  options?: { forceRefresh?: boolean }
): Promise<T> {
  if (!options?.forceRefresh) {
    const hit = clientCache.get(url) as ClientCacheItem<T> | undefined;
    if (hit && Date.now() < hit.expiresAt) {
      return hit.data;
    }
  }

  const finalUrl = options?.forceRefresh
    ? `${url}${url.includes("?") ? "&" : "?"}refresh=1`
    : url;

  const response = await fetch(finalUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok || !payload) {
    throw new Error(
      payload?.error ??
        `Không thể tải dữ liệu tỷ giá tham chiếu (HTTP ${response.status}).`
    );
  }

  clientCache.set(url, {
    data: payload,
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
  });

  return payload;
}

export function fetchSupportedCurrencies(options?: {
  forceRefresh?: boolean;
}): Promise<FxCurrenciesResponse> {
  return fetchInternalApi<FxCurrenciesResponse>("/api/fx/currencies", options);
}

export function fetchLatestReferenceRates(
  pairs: string[],
  options?: { forceRefresh?: boolean; provider?: string }
): Promise<FxLatestRatesResponse> {
  const params = new URLSearchParams({ pairs: pairs.join(",") });
  if (options?.provider) {
    params.set("provider", options.provider);
  }
  return fetchInternalApi<FxLatestRatesResponse>(
    `/api/fx/latest?${params.toString()}`,
    options
  );
}

export function fetchHistoricalReferenceRates(
  base: string,
  quote: string,
  days = 30,
  options?: { forceRefresh?: boolean; provider?: string }
): Promise<FxHistoryResponse> {
  const params = new URLSearchParams({
    base: base.trim().toUpperCase(),
    quote: quote.trim().toUpperCase(),
    days: String(days),
  });
  if (options?.provider) {
    params.set("provider", options.provider);
  }
  return fetchInternalApi<FxHistoryResponse>(
    `/api/fx/history?${params.toString()}`,
    options
  );
}

/**
 * Định dạng số tỷ giá tham chiếu phù hợp theo độ lớn từng đồng tiền (VND, JPY, KRW, USD...).
 */
export function formatReferenceRate(rate: number | null, quote?: string): string {
  if (rate === null || !Number.isFinite(rate)) return "—";

  if (quote === "VND") {
    if (rate >= 1000) {
      return rate.toLocaleString("vi-VN", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
    }
    return rate.toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }

  return rate.toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export function formatObservationDateVi(isoDate: string | null): string {
  if (!isoDate) return "Chưa có dữ liệu";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatRetrievedTimeVi(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "Chưa đồng bộ";
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  return parsed.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
