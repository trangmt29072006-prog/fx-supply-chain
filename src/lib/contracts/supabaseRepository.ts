import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Contract,
  ContractCurrency,
  ContractInput,
  ContractRepository,
  ContractStatus,
  ContractTradeType,
} from "./types";
import { validateContractInput } from "./validation";

/**
 * Tầng lưu trữ Hợp đồng trên Supabase (public.contracts) thông qua @supabase/supabase-js.
 * - Mọi truy vấn đi kèm JWT của người dùng đang đăng nhập và được bảo vệ bởi Row Level Security (RLS).
 * - Gắn tường minh `user_id` khi tạo mới và lọc theo `user_id` khi đọc/sửa/xóa.
 */

export interface SupabaseContractRow {
  id: string;
  user_id?: string;
  contract_reference: string;
  supplier: string;
  trade_type: ContractTradeType;
  currency: ContractCurrency;
  contract_amount: number;
  signing_date: string;
  payment_due_date: string;
  budget_exchange_rate: number;
  actual_payment_rate: number | null;
  status: ContractStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function mapRowToContract(row: SupabaseContractRow): Contract {
  return {
    id: row.id,
    contractReference: row.contract_reference,
    supplier: row.supplier,
    tradeType: row.trade_type,
    currency: row.currency,
    contractAmount: Number(row.contract_amount),
    signingDate: row.signing_date,
    paymentDueDate: row.payment_due_date,
    budgetExchangeRate: Number(row.budget_exchange_rate),
    actualPaymentRate:
      row.actual_payment_rate !== null ? Number(row.actual_payment_rate) : null,
    status: row.status,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapInputToSupabaseRow(
  input: ContractInput
): Omit<SupabaseContractRow, "id" | "user_id" | "created_at" | "updated_at"> {
  return {
    contract_reference: input.contractReference,
    supplier: input.supplier,
    trade_type: input.tradeType,
    currency: input.currency,
    contract_amount: input.contractAmount,
    signing_date: input.signingDate,
    payment_due_date: input.paymentDueDate,
    budget_exchange_rate: input.budgetExchangeRate,
    actual_payment_rate: input.actualPaymentRate,
    status: input.status,
    notes: input.notes ?? null,
  };
}

function formatSupabaseContractError(
  error: { code?: string; message?: string },
  fallback: string,
  contractReference?: string
): Error {
  if (error.code === "23505" && contractReference) {
    return new Error(
      `Mã hợp đồng "${contractReference}" đã tồn tại trong tài khoản của bạn.`
    );
  }
  return new Error(error.message ? `${fallback}: ${error.message}` : fallback);
}

export function createSupabaseContractRepository(
  client: SupabaseClient,
  userId: string
): ContractRepository {
  return {
    backendName: "supabase",

    async list(): Promise<Contract[]> {
      const { data, error } = await client
        .from("contracts")
        .select("*")
        .eq("user_id", userId)
        .order("payment_due_date", { ascending: true });

      if (error) {
        throw formatSupabaseContractError(
          error,
          "Không thể tải danh sách hợp đồng từ Supabase"
        );
      }

      return ((data ?? []) as SupabaseContractRow[]).map(mapRowToContract);
    },

    async getById(id: string): Promise<Contract | null> {
      const { data, error } = await client
        .from("contracts")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();

      if (error) {
        throw formatSupabaseContractError(
          error,
          "Không thể tải chi tiết hợp đồng từ Supabase"
        );
      }

      return data ? mapRowToContract(data as SupabaseContractRow) : null;
    },

    async create(input: ContractInput): Promise<Contract> {
      const validation = validateContractInput(input);
      if (!validation.valid || !validation.normalized) {
        throw new Error(
          validation.errors[0]?.message ?? "Dữ liệu hợp đồng không hợp lệ."
        );
      }

      const payload = {
        user_id: userId,
        ...mapInputToSupabaseRow(validation.normalized),
      };

      const { data, error } = await client
        .from("contracts")
        .insert(payload)
        .select("*")
        .single();

      if (error || !data) {
        throw formatSupabaseContractError(
          error ?? {},
          "Không thể tạo hợp đồng trên Supabase",
          validation.normalized.contractReference
        );
      }

      return mapRowToContract(data as SupabaseContractRow);
    },

    async update(id: string, input: ContractInput): Promise<Contract> {
      const validation = validateContractInput(input);
      if (!validation.valid || !validation.normalized) {
        throw new Error(
          validation.errors[0]?.message ?? "Dữ liệu hợp đồng không hợp lệ."
        );
      }

      const { data, error } = await client
        .from("contracts")
        .update(mapInputToSupabaseRow(validation.normalized))
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (error || !data) {
        throw formatSupabaseContractError(
          error ?? {},
          "Không thể cập nhật hợp đồng trên Supabase",
          validation.normalized.contractReference
        );
      }

      return mapRowToContract(data as SupabaseContractRow);
    },

    async delete(id: string): Promise<boolean> {
      const { data, error } = await client
        .from("contracts")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (error) {
        throw formatSupabaseContractError(
          error,
          "Không thể xóa hợp đồng trên Supabase"
        );
      }

      return Array.isArray(data) && data.length > 0;
    },

    async resetDemoSeed(): Promise<Contract[]> {
      throw new Error(
        "Chức năng khôi phục dữ liệu mẫu chỉ áp dụng cho Chế độ DEMO cục bộ."
      );
    },
  };
}
