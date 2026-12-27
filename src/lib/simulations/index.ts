import type { SupabaseClient } from "@supabase/supabase-js";
import { localSimulationRepository } from "./localRepository";
import { createSupabaseSimulationRepository } from "./supabaseRepository";
import type { SimulationHistoryRepository } from "./types";

export * from "./types";
export * from "./validation";
export * from "./localRepository";
export * from "./supabaseRepository";

export function resolveSimulationRepository(params?: {
  supabaseClient?: SupabaseClient | null;
  userId?: string | null;
  demoPresentationActive?: boolean;
}): SimulationHistoryRepository {
  if (
    !params?.demoPresentationActive &&
    params?.supabaseClient &&
    params?.userId
  ) {
    return createSupabaseSimulationRepository(
      params.supabaseClient,
      params.userId
    );
  }
  return localSimulationRepository;
}
