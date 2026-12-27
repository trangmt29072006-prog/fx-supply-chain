import type { RiskScenarioOutcome } from "@/lib/calculations/riskSimulator";
import type { ContractCurrency } from "@/lib/contracts/types";

export interface SimulationHistoryRecord {
  id: string;
  title: string;
  contractCurrency: ContractCurrency;
  foreignAmount: number;
  baselineRate: number;
  baselineVnd: number;
  customShockPercent: number | null;
  bestCaseVnd: number;
  worstCaseVnd: number;
  scenarios: RiskScenarioOutcome[];
  notes?: string;
  createdAt: string;
}

export interface SimulationHistoryInput {
  title: string;
  contractCurrency: ContractCurrency;
  foreignAmount: number;
  baselineRate: number;
  baselineVnd: number;
  customShockPercent: number | null;
  bestCaseVnd: number;
  worstCaseVnd: number;
  scenarios: RiskScenarioOutcome[];
  notes?: string;
}

export interface SimulationHistoryRepository {
  readonly backendName: "local" | "supabase";
  list(): Promise<SimulationHistoryRecord[]>;
  create(input: SimulationHistoryInput): Promise<SimulationHistoryRecord>;
  delete(id: string): Promise<boolean>;
}
