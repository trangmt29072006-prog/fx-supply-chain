import type { SupabaseClient } from "@supabase/supabase-js";
import { localContractRepository } from "./localRepository";
import { createSupabaseContractRepository } from "./supabaseRepository";
import type { ContractRepository } from "./types";

export * from "./types";
export * from "./validation";
export * from "./csv";
export * from "./seed";
export * from "./localRepository";
export * from "./supabaseRepository";

/**
 * Chọn repository phù hợp theo trạng thái đăng nhập Supabase và Chế độ Trình diễn DEMO:
 * - Khi bật Chế độ Trình diễn DEMO -> luôn dùng localContractRepository (không cần tài khoản Supabase).
 * - Khi người dùng đã đăng nhập Supabase -> dùng SupabaseContractRepository (lưu trữ đám mây + RLS).
 * - Khi chưa đăng nhập hoặc chưa cấu hình Supabase -> dùng localContractRepository ở chế độ DEMO cục bộ.
 */
export function resolveContractRepository(params?: {
  supabaseClient?: SupabaseClient | null;
  userId?: string | null;
  demoPresentationActive?: boolean;
}): ContractRepository {
  if (
    !params?.demoPresentationActive &&
    params?.supabaseClient &&
    params?.userId
  ) {
    return createSupabaseContractRepository(
      params.supabaseClient,
      params.userId
    );
  }

  return localContractRepository;
}

export function getContractRepository(): ContractRepository {
  return localContractRepository;
}
