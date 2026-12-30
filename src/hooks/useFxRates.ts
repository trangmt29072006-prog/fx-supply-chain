"use client";

import * as React from "react";
import {
  fetchHistoricalReferenceRates,
  fetchLatestReferenceRates,
  fetchSupportedCurrencies,
} from "@/lib/fx/client";
import type {
  FxCurrenciesResponse,
  FxHistoryResponse,
  FxLatestRatesResponse,
} from "@/lib/fx/types";
import type { BanksRatesResponse } from "@/lib/fx/banksService";
import type { VcbRatesResponse } from "@/lib/fx/vcbService";

interface AsyncHookState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Hook tải danh sách tiền tệ được Frankfurter API v2 hỗ trợ (bao gồm kiểm chứng USD, VND, CNY, EUR, JPY, KRW).
 */
export function useFxSupportedCurrencies(): AsyncHookState<FxCurrenciesResponse> {
  const [data, setData] = React.useState<FxCurrenciesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const isForceRefresh = refreshTick > 0;

    setLoading(true);
    setError(null);

    fetchSupportedCurrencies({ forceRefresh: isForceRefresh })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải danh sách tiền tệ được hỗ trợ."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const refresh = React.useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}

/**
 * Hook tải tỷ giá tham chiếu mới nhất cho danh sách cặp ngoại tệ.
 */
export function useFxLatestRates(
  pairs: string[],
  provider?: string
): AsyncHookState<FxLatestRatesResponse> {
  const pairsKey = pairs.join(",");
  const [data, setData] = React.useState<FxLatestRatesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const isForceRefresh = refreshTick > 0;

    setLoading(true);
    setError(null);

    fetchLatestReferenceRates(pairsKey.split(",").filter(Boolean), {
      forceRefresh: isForceRefresh,
      provider,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải tỷ giá tham chiếu mới nhất."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pairsKey, provider, refreshTick]);

  const refresh = React.useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}

/**
 * Hook tải chuỗi lịch sử tỷ giá tham chiếu theo cặp ngoại tệ và số ngày quan sát.
 */
export function useFxHistory(
  base: string,
  quote: string,
  days = 30,
  provider?: string
): AsyncHookState<FxHistoryResponse> {
  const [data, setData] = React.useState<FxHistoryResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    if (!base || !quote) return;

    let cancelled = false;
    const isForceRefresh = refreshTick > 0;

    setLoading(true);
    setError(null);

    fetchHistoricalReferenceRates(base, quote, days, {
      forceRefresh: isForceRefresh,
      provider,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải lịch sử tỷ giá tham chiếu."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [base, quote, days, provider, refreshTick]);

  const refresh = React.useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}

/**
 * Hook tải tỷ giá mua/bán trực tiếp từ Vietcombank XML thông qua API nội bộ /api/fx/vcb.
 */
export function useVcbRates(): AsyncHookState<VcbRatesResponse> {
  const [data, setData] = React.useState<VcbRatesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const isForceRefresh = refreshTick > 0;
    const url = isForceRefresh ? "/api/fx/vcb?refresh=1" : "/api/fx/vcb";

    setLoading(true);
    setError(null);

    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as VcbRatesResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            body.error || "Không thể tải tỷ giá trực tiếp từ Vietcombank."
          );
        }
        return body;
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải tỷ giá trực tiếp từ Vietcombank."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const refresh = React.useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}

/**
 * Hook tải tỷ giá 100% LIVE từ các ngân hàng thương mại Việt Nam qua /api/fx/banks (cache 15 phút, ?refresh=1).
 */
export function useCommercialBankRates(): AsyncHookState<BanksRatesResponse> {
  const [data, setData] = React.useState<BanksRatesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const isForceRefresh = refreshTick > 0;
    const url = isForceRefresh ? "/api/fx/banks?refresh=1" : "/api/fx/banks";

    setLoading(true);
    setError(null);

    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as BanksRatesResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            body.error ||
              "Không thể tải tỷ giá trực tiếp từ các ngân hàng thương mại."
          );
        }
        return body;
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải tỷ giá trực tiếp từ các ngân hàng thương mại."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const refresh = React.useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { data, loading, error, refresh };
}
