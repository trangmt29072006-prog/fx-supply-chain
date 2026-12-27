import { INITIAL_SEED_CONTRACTS } from "./seed";
import type { Contract, ContractInput, ContractRepository } from "./types";
import { validateContractInput } from "./validation";

const STORAGE_KEY = "fx_supply_chain_contracts_v1";

function generateContractId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ct-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `ct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneContracts(items: Contract[]): Contract[] {
  return items.map((item) => ({ ...item }));
}

function sortByDueDate(items: Contract[]): Contract[] {
  return [...items].sort((a, b) =>
    a.paymentDueDate.localeCompare(b.paymentDueDate)
  );
}

/**
 * Tầng lưu trữ cục bộ linh hoạt: nhận một Storage adapter (window.localStorage trên trình duyệt
 * hoặc bộ nhớ RAM khi kiểm thử tự động bằng Vitest).
 */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createLocalContractRepository(
  storage?: KeyValueStorage,
  seed: Contract[] = INITIAL_SEED_CONTRACTS
): ContractRepository {
  let memoryFallback: Contract[] | null = null;

  function getActiveStorage(): KeyValueStorage | null {
    if (storage) return storage;
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    return null;
  }

  function readAll(): Contract[] {
    const activeStorage = getActiveStorage();
    if (!activeStorage) {
      if (!memoryFallback) {
        memoryFallback = cloneContracts(seed);
      }
      return cloneContracts(memoryFallback);
    }

    try {
      const raw = activeStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = cloneContracts(seed);
        activeStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        const seeded = cloneContracts(seed);
        activeStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return parsed as Contract[];
    } catch {
      return cloneContracts(seed);
    }
  }

  function writeAll(items: Contract[]): void {
    const activeStorage = getActiveStorage();
    if (!activeStorage) {
      memoryFallback = cloneContracts(items);
      return;
    }
    activeStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  return {
    backendName: "local",

    async list(): Promise<Contract[]> {
      return sortByDueDate(readAll());
    },

    async getById(id: string): Promise<Contract | null> {
      const items = readAll();
      return items.find((item) => item.id === id) ?? null;
    },

    async create(input: ContractInput): Promise<Contract> {
      const validation = validateContractInput(input);
      if (!validation.valid || !validation.normalized) {
        throw new Error(
          validation.errors[0]?.message ?? "Dữ liệu hợp đồng không hợp lệ."
        );
      }

      const items = readAll();
      const duplicate = items.some(
        (c) =>
          c.contractReference.toLowerCase() ===
          validation.normalized!.contractReference.toLowerCase()
      );
      if (duplicate) {
        throw new Error(
          `Mã hợp đồng "${validation.normalized.contractReference}" đã tồn tại. Vui lòng dùng mã khác.`
        );
      }

      const now = new Date().toISOString();
      const created: Contract = {
        id: generateContractId(),
        ...validation.normalized,
        createdAt: now,
        updatedAt: now,
      };

      writeAll([created, ...items]);
      return created;
    },

    async update(id: string, input: ContractInput): Promise<Contract> {
      const validation = validateContractInput(input);
      if (!validation.valid || !validation.normalized) {
        throw new Error(
          validation.errors[0]?.message ?? "Dữ liệu hợp đồng không hợp lệ."
        );
      }

      const items = readAll();
      const existingIndex = items.findIndex((item) => item.id === id);
      if (existingIndex === -1) {
        throw new Error("Không tìm thấy hợp đồng cần cập nhật.");
      }

      const duplicate = items.some(
        (c) =>
          c.id !== id &&
          c.contractReference.toLowerCase() ===
            validation.normalized!.contractReference.toLowerCase()
      );
      if (duplicate) {
        throw new Error(
          `Mã hợp đồng "${validation.normalized.contractReference}" đã được dùng bởi hợp đồng khác.`
        );
      }

      const updated: Contract = {
        ...items[existingIndex],
        ...validation.normalized,
        updatedAt: new Date().toISOString(),
      };

      const next = [...items];
      next[existingIndex] = updated;
      writeAll(next);
      return updated;
    },

    async delete(id: string): Promise<boolean> {
      const items = readAll();
      const filtered = items.filter((item) => item.id !== id);
      if (filtered.length === items.length) {
        return false;
      }
      writeAll(filtered);
      return true;
    },

    async resetDemoSeed(): Promise<Contract[]> {
      const seeded = cloneContracts(seed);
      writeAll(seeded);
      return sortByDueDate(seeded);
    },
  };
}

export const localContractRepository = createLocalContractRepository();
