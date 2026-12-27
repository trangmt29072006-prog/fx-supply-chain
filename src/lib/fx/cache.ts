/**
 * Bộ nhớ đệm TTL (Time-To-Live) dùng chung cho lớp dịch vụ tỷ giá.
 * Giúp hạn chế gọi lặp lại tới Frankfurter API v2 trong cùng khoảng thời gian hiệu lực.
 */

export interface CacheEntry<T> {
  value: T;
  retrievedAt: string;
  expiresAt: number;
  ttlSeconds: number;
}

export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): CacheEntry<T> | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry;
  }

  set<T>(key: string, value: T, ttlSeconds: number): CacheEntry<T> {
    const entry: CacheEntry<T> = {
      value,
      retrievedAt: new Date().toISOString(),
      expiresAt: Date.now() + ttlSeconds * 1000,
      ttlSeconds,
    };
    this.store.set(key, entry);
    return entry;
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

// Lưu cache trên globalThis để tránh reset liên tục khi Next.js hot-reload ở môi trường dev.
const globalForFxCache = globalThis as unknown as {
  __fxSupplyChainCache?: TtlCache;
};

export const fxServerCache =
  globalForFxCache.__fxSupplyChainCache ?? new TtlCache();

if (!globalForFxCache.__fxSupplyChainCache) {
  globalForFxCache.__fxSupplyChainCache = fxServerCache;
}
