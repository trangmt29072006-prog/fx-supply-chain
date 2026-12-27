import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CONTRACT_CURRENCIES,
  type ContractCurrency,
} from "@/lib/contracts/types";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  companyName: string;
  roleTitle: string;
  defaultCurrency: ContractCurrency;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileUpdateInput {
  fullName: string;
  companyName: string;
  roleTitle: string;
  defaultCurrency: ContractCurrency;
}

export interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
  role_title: string | null;
  default_currency: string | null;
  created_at: string;
  updated_at: string;
}

export function mapProfileRowToDomain(row: SupabaseProfileRow): UserProfile {
  const rawCurrency = (row.default_currency ?? "USD").toUpperCase();
  const safeCurrency = CONTRACT_CURRENCIES.includes(
    rawCurrency as ContractCurrency
  )
    ? (rawCurrency as ContractCurrency)
    : "USD";

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name ?? "",
    companyName: row.company_name ?? "",
    roleTitle: row.role_title ?? "Quản lý Tài chính XNK",
    defaultCurrency: safeCurrency,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function validateProfileUpdateInput(input: UserProfileUpdateInput): {
  valid: boolean;
  error?: string;
  normalized?: UserProfileUpdateInput;
} {
  const fullName = input.fullName.trim();
  const companyName = input.companyName.trim();
  const roleTitle = input.roleTitle.trim() || "Quản lý Tài chính XNK";

  if (!fullName) {
    return { valid: false, error: "Vui lòng nhập họ và tên người dùng." };
  }
  if (!CONTRACT_CURRENCIES.includes(input.defaultCurrency)) {
    return { valid: false, error: "Ngoại tệ mặc định không hợp lệ." };
  }

  return {
    valid: true,
    normalized: {
      fullName,
      companyName,
      roleTitle,
      defaultCurrency: input.defaultCurrency,
    },
  };
}

export async function getUserProfile(
  client: SupabaseClient,
  userId: string
): Promise<UserProfile | null> {
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Không thể tải hồ sơ người dùng: ${error.message}`);
  }

  return data ? mapProfileRowToDomain(data as SupabaseProfileRow) : null;
}

export async function upsertUserProfile(
  client: SupabaseClient,
  userId: string,
  email: string,
  input: UserProfileUpdateInput
): Promise<UserProfile> {
  const check = validateProfileUpdateInput(input);
  if (!check.valid || !check.normalized) {
    throw new Error(check.error ?? "Thông tin hồ sơ không hợp lệ.");
  }

  const { data, error } = await client
    .from("profiles")
    .upsert(
      {
        id: userId,
        email,
        full_name: check.normalized.fullName,
        company_name: check.normalized.companyName,
        role_title: check.normalized.roleTitle,
        default_currency: check.normalized.defaultCurrency,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      `Không thể lưu hồ sơ người dùng: ${error?.message ?? "Lỗi không xác định"}`
    );
  }

  return mapProfileRowToDomain(data as SupabaseProfileRow);
}
