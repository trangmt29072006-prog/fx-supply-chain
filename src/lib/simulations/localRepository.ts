import type { KeyValueStorage } from "@/lib/contracts/localRepository";
import type {
  SimulationHistoryInput,
  SimulationHistoryRecord,
  SimulationHistoryRepository,
} from "./types";
import { validateSimulationHistoryInput } from "./validation";

const SIMULATION_STORAGE_KEY = "fx_supply_chain_simulation_history_v1";

const DEMO_SEED_SIMULATIONS: SimulationHistoryRecord[] = [
  {
    id: "sim-demo-1",
    title: "Kịch bản L/C linh kiện Q1 — USD +3,5% (DEMO)",
    contractCurrency: "USD",
    foreignAmount: 85000,
    baselineRate: 26016,
    baselineVnd: 2211360000,
    customShockPercent: 3.5,
    bestCaseVnd: 2100792000,
    worstCaseVnd: 2321928000,
    scenarios: [],
    notes: "Bản ghi lịch sử minh họa cho Chế độ DEMO không cần tài khoản Supabase.",
    createdAt: "2026-12-26T09:30:00.000Z",
  },
  {
    id: "sim-demo-2",
    title: "Nhập khẩu thiết bị Đức — EUR +4,5% (DEMO)",
    contractCurrency: "EUR",
    foreignAmount: 42000,
    baselineRate: 27825,
    baselineVnd: 1168650000,
    customShockPercent: 4.5,
    bestCaseVnd: 1110217500,
    worstCaseVnd: 1227082500,
    scenarios: [],
    notes: "Bản ghi lịch sử minh họa cho Chế độ DEMO.",
    createdAt: "2026-12-25T14:15:00.000Z",
  },
];

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `sim-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `sim-${Date.now().toString(36)}`;
}

export function createLocalSimulationRepository(
  storage?: KeyValueStorage
): SimulationHistoryRepository {
  let memoryFallback: SimulationHistoryRecord[] | null = null;

  function getActiveStorage(): KeyValueStorage | null {
    if (storage) return storage;
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    return null;
  }

  function readAll(): SimulationHistoryRecord[] {
    const active = getActiveStorage();
    if (!active) {
      if (!memoryFallback) {
        memoryFallback = DEMO_SEED_SIMULATIONS.map((s) => ({ ...s }));
      }
      return memoryFallback.map((s) => ({ ...s }));
    }

    try {
      const raw = active.getItem(SIMULATION_STORAGE_KEY);
      if (!raw) {
        active.setItem(
          SIMULATION_STORAGE_KEY,
          JSON.stringify(DEMO_SEED_SIMULATIONS)
        );
        return DEMO_SEED_SIMULATIONS.map((s) => ({ ...s }));
      }
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? (parsed as SimulationHistoryRecord[])
        : DEMO_SEED_SIMULATIONS.map((s) => ({ ...s }));
    } catch {
      return DEMO_SEED_SIMULATIONS.map((s) => ({ ...s }));
    }
  }

  function writeAll(items: SimulationHistoryRecord[]): void {
    const active = getActiveStorage();
    if (!active) {
      memoryFallback = items.map((s) => ({ ...s }));
      return;
    }
    active.setItem(SIMULATION_STORAGE_KEY, JSON.stringify(items));
  }

  return {
    backendName: "local",

    async list(): Promise<SimulationHistoryRecord[]> {
      return readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async create(
      input: SimulationHistoryInput
    ): Promise<SimulationHistoryRecord> {
      const check = validateSimulationHistoryInput(input);
      if (!check.valid || !check.normalized) {
        throw new Error(
          check.errors[0]?.message ?? "Thông số lưu lịch sử mô phỏng chưa hợp lệ."
        );
      }

      const created: SimulationHistoryRecord = {
        id: generateId(),
        ...check.normalized,
        createdAt: new Date().toISOString(),
      };

      const existing = readAll();
      writeAll([created, ...existing].slice(0, 30));
      return created;
    },

    async delete(id: string): Promise<boolean> {
      const existing = readAll();
      const next = existing.filter((item) => item.id !== id);
      if (next.length === existing.length) return false;
      writeAll(next);
      return true;
    },
  };
}

export const localSimulationRepository = createLocalSimulationRepository();
