-- Adventures — initial schema
-- Personal finance planning + tracking for a two-person household.
-- Access is restricted to two Gmail accounts at the RLS layer (is_allowed_user()).

-- ---------------------------------------------------------------------------
-- Allowlist helper (defense in depth alongside app middleware + Google OAuth)
-- ---------------------------------------------------------------------------
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'zardolucas2@gmail.com',
    'adrianehahn@gmail.com'
  );
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Accounts (aplicações) — the vehicles where money sits
-- ---------------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  institution text,
  asset_class text not null default 'outro' check (asset_class in (
    'caixa','renda_fixa_pos','renda_fixa_pre','renda_fixa_inflacao',
    'multimercado','acoes_br','acoes_global','fii','internacional',
    'cripto','previdencia','outro'
  )),
  expected_return_annual_bps integer not null default 0,  -- 1100 = 11% a.a.
  liquidity_days integer not null default 0,              -- 0 = D+0
  risk_level integer not null default 1 check (risk_level between 1 and 5),
  tax_treatment text,
  is_reserve boolean not null default false,              -- part of the cash buffer
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Plans (planning scenarios) + target allocations
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  total_capital_cents bigint not null default 0,
  withdrawal_rate_bps integer not null default 400,       -- 4,00% a.a.
  withdrawal_basis text not null default 'initial' check (withdrawal_basis in ('initial','current')),
  inflation_adjust boolean not null default true,
  status text not null default 'draft' check (status in ('draft','active','archived')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_allocations (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  target_pct_bps integer not null default 0,              -- 2500 = 25%
  notes text,
  unique (plan_id, account_id)
);

-- ---------------------------------------------------------------------------
-- Tracking — one report per month, one balance row per account
-- ---------------------------------------------------------------------------
create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(),
  month date not null unique,                             -- always first-of-month
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.account_balances (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.monthly_reports (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  balance_cents bigint not null default 0,                -- end-of-month balance
  contributed_cents bigint not null default 0,            -- aportes no mês
  withdrawn_cents bigint not null default 0,              -- retiradas no mês
  unique (report_id, account_id)
);

create index on public.plan_allocations (plan_id);
create index on public.account_balances (report_id);
create index on public.account_balances (account_id);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_accounts before update on public.accounts
  for each row execute function public.touch_updated_at();
create trigger touch_plans before update on public.plans
  for each row execute function public.touch_updated_at();
create trigger touch_monthly_reports before update on public.monthly_reports
  for each row execute function public.touch_updated_at();
create trigger touch_profiles before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security — every table gated by the email allowlist
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.plans enable row level security;
alter table public.plan_allocations enable row level security;
alter table public.monthly_reports enable row level security;
alter table public.account_balances enable row level security;

create policy "allowed_all_profiles" on public.profiles
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_accounts" on public.accounts
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_plans" on public.plans
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_plan_allocations" on public.plan_allocations
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_monthly_reports" on public.monthly_reports
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_account_balances" on public.account_balances
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
