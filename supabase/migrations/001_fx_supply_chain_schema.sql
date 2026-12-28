-- ============================================================================
-- FX Supply Chain — Lược đồ cơ sở dữ liệu Supabase & Chính sách bảo mật RLS
-- Tuân thủ Supabase Postgres Best Practices:
--   - Dùng (select auth.uid()) trong mọi RLS policy để tối ưu hiệu năng truy vấn
--   - Dùng TO authenticated (không dùng auth.role() đã lỗi thời)
--   - Cả USING và WITH CHECK trên mọi UPDATE policy để chặn chuyển quyền sở hữu dòng
--   - Đặt search_path = '' và thu hồi quyền EXECUTE của PUBLIC/anon/authenticated
--     trên trigger function SECURITY DEFINER
-- ============================================================================

create extension if not exists "pgcrypto";

-- Hàm dùng chung tự động cập nhật cột updated_at (SECURITY INVOKER, search_path rỗng)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. BẢNG HỒ SƠ NGƯỜI DÙNG (public.profiles)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  company_name text not null default '',
  role_title text not null default 'Quản lý Tài chính XNK',
  default_currency text not null default 'USD'
    check (default_currency in ('USD', 'EUR', 'CNY', 'JPY', 'KRW')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

-- Trigger tự khởi tạo hồ sơ khi người dùng đăng ký (chỉ hệ thống auth gọi, thu hồi quyền PUBLIC)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, company_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles
  for delete
  to authenticated
  using ((select auth.uid()) = id);

-- ============================================================================
-- 2. BẢNG HỢP ĐỒNG NGOẠI THƯƠNG (public.contracts)
-- ============================================================================
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  contract_reference text not null,
  supplier text not null,
  trade_type text not null check (trade_type in ('import', 'export')),
  currency text not null check (currency in ('USD', 'EUR', 'CNY', 'JPY', 'KRW')),
  contract_amount numeric(18, 4) not null check (contract_amount > 0),
  signing_date date not null,
  payment_due_date date not null,
  budget_exchange_rate numeric(18, 4) not null check (budget_exchange_rate > 0),
  actual_payment_rate numeric(18, 4) null
    check (actual_payment_rate is null or actual_payment_rate > 0),
  status text not null default 'active'
    check (status in ('draft', 'active', 'hedged', 'settled', 'overdue', 'cancelled')),
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contracts_due_after_signing check (payment_due_date >= signing_date),
  constraint contracts_unique_ref_per_user unique (user_id, contract_reference)
);

create index if not exists idx_contracts_user_due_date
  on public.contracts (user_id, payment_due_date asc);

create index if not exists idx_contracts_user_status
  on public.contracts (user_id, status);

drop trigger if exists trg_contracts_updated_at on public.contracts;
create trigger trg_contracts_updated_at
before update on public.contracts
for each row
execute function public.set_updated_at();

alter table public.contracts enable row level security;

drop policy if exists "Users can view own contracts" on public.contracts;
create policy "Users can view own contracts"
  on public.contracts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own contracts" on public.contracts;
create policy "Users can insert own contracts"
  on public.contracts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own contracts" on public.contracts;
create policy "Users can update own contracts"
  on public.contracts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own contracts" on public.contracts;
create policy "Users can delete own contracts"
  on public.contracts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. BẢNG LỊCH SỬ MÔ PHỎNG RỦI RO FX (public.simulation_history)
-- ============================================================================
create table if not exists public.simulation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  contract_currency text not null check (contract_currency in ('USD', 'EUR', 'CNY', 'JPY', 'KRW')),
  foreign_amount numeric(18, 4) not null check (foreign_amount > 0),
  baseline_rate numeric(18, 4) not null check (baseline_rate > 0),
  baseline_vnd numeric(20, 2) not null check (baseline_vnd > 0),
  custom_shock_percent numeric(6, 2) null
    check (custom_shock_percent is null or (custom_shock_percent >= -50 and custom_shock_percent <= 100)),
  best_case_vnd numeric(20, 2) not null,
  worst_case_vnd numeric(20, 2) not null,
  scenarios_json jsonb not null default '[]'::jsonb,
  notes text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_simulation_history_user_created
  on public.simulation_history (user_id, created_at desc);

alter table public.simulation_history enable row level security;

drop policy if exists "Users can view own simulations" on public.simulation_history;
create policy "Users can view own simulations"
  on public.simulation_history
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own simulations" on public.simulation_history;
create policy "Users can insert own simulations"
  on public.simulation_history
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own simulations" on public.simulation_history;
create policy "Users can update own simulations"
  on public.simulation_history
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own simulations" on public.simulation_history;
create policy "Users can delete own simulations"
  on public.simulation_history
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Cấp quyền truy cập Data API tường minh cho role authenticated (RLS vẫn kiểm soát từng dòng)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.contracts to authenticated;
grant select, insert, update, delete on public.simulation_history to authenticated;
