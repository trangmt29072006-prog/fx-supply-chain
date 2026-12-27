import type { SupabaseClient } from "@supabase/supabase-js";
import type { RiskScenarioOutcome } from "@/lib/calculations/riskSimulator";
import type { ContractCurrency } from "@/lib/contracts/types";
import type {
  SimulationHistoryInput,
  SimulationHistoryRecord,
  SimulationHistoryRepository,
} from "./types";
import { validateSimulationHistoryInput } from "./validation";

export interface SupabaseSimulationRow {
  id: string;
  user_id: string;
  title: string;
  contract_currency: ContractCurrency;
  foreign_amount: number;
  baseline_rate: number;
  baseline_vnd: number;
  custom_shock_percent: number | null;
  best_case_vnd: number;
  worst_case_vnd: number;
  scenarios_json: RiskScenarioOutcome[];
  notes: string | null;
  created_at: string;
}

export function mapSimulationRowToDomain(
  row: SupabaseSimulationRow
): SimulationHistoryRecord {
  return {
    id: row.id,
    title: row.title,
    contractCurrency: row.contract_currency,
    foreignAmount: Number(row.foreign_amount),
    baselineRate: Number(row.baseline_rate),
    baselineVnd: Number(row.baseline_vnd),
    customShockPercent:
      row.custom_shock_percent !== null
        ? Number(row.custom_shock_percent)
        : null,
    bestCaseVnd: Number(row.best_case_vnd),
    worstCaseVnd: Number(row.worst_case_vnd),
    scenarios: Array.isArray(row.scenarios_json) ? row.scenarios_json : [],
    notes: row.notes ?? "",
    createdAt: row.created_at,
  };
}

export function createSupabaseSimulationRepository(
  client: SupabaseClient,
  userId: string
): SimulationHistoryRepository {
  return {
    backendName: "supabase",

    async list(): Promise<SimulationHistoryRecord[]> {
      const { data, error } = await client
        .from("simulation_history")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        throw new Error(
          `Không thể tải lịch sử mô phỏng từ Supabase: ${error.message}`
        );
      }

      return ((data ?? []) as SupabaseSimulationRow[]).map(
        mapSimulationRowToDomain
      );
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

      const norm = check.normalized;
      const { data, error } = await client
        .from("simulation_history")
        .insert({
          user_id: userId,
          title: norm.title,
          contract_currency: norm.contractCurrency,
          foreign_amount: norm.foreignAmount,
          baseline_rate: norm.baselineRate,
          baseline_vnd: norm.baselineVnd,
          custom_shock_percent: norm.customShockPercent,
          best_case_vnd: norm.bestCaseVnd,
          worst_case_vnd: norm.worstCaseVnd,
          scenarios_json: norm.scenarios,
          notes: norm.notes ?? null,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          `Không thể lưu lịch sử mô phỏng lên Supabase: ${error?.message ?? "Lỗi không xác định"}`
        );
      }

      return mapSimulationRowToDomain(data as SupabaseSimulationRow);
    },

    async delete(id: string): Promise<boolean> {
      const { data, error } = await client
        .from("simulation_history")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (error) {
        throw new Error(
          `Không thể xóa lịch sử mô phỏng trên Supabase: ${error.message}`
        );
      }

      return Array.isArray(data) && data.length > 0;
    },
  };
}
