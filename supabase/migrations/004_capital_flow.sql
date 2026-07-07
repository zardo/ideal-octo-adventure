-- Adventures — capital-flow planning.
--
-- The allocation model (plans + plan_allocations) describes a *static* target mix.
-- Reality here is a *flow of capital over time*: money arrives in tranches (net of
-- IR), loans get settled, and capital is deployed into products over several months
-- and stays locked for a horizon. These three event tables model that timeline.
--
-- Design: each event carries a PLANNED date and, once it happens, a REALIZED date.
-- The same row is first a forecast and then an actual — that's what makes planning
-- and tracking the same surface (no separate reconciliation table). Amounts in cents.

-- ---------------------------------------------------------------------------
-- Inflows (recebíveis) — capital coming in, with the IR that eats into it.
-- ---------------------------------------------------------------------------
create table public.inflows (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  gross_cents bigint not null default 0,            -- valor bruto recebido/previsto
  ir_rate_bps integer not null default 0,           -- alíquota de IR de referência (1500 = 15%)
  ir_cents bigint not null default 0,               -- IR provisionado (autoritativo); líquido = bruto - ir
  expected_date date not null,                      -- previsão de entrada
  received_date date,                               -- data efetiva (null = ainda previsto)
  status text not null default 'previsto' check (status in ('previsto','recebido','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inflows_ir_not_above_gross check (ir_cents >= 0 and ir_cents <= gross_cents)
);

-- ---------------------------------------------------------------------------
-- Liabilities (passivos) — loans/debts to settle; reduce net worth and consume cash.
-- ---------------------------------------------------------------------------
create table public.liabilities (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  principal_cents bigint not null default 0,        -- saldo devedor a liquidar
  interest_rate_bps integer not null default 0,     -- custo a.a. (informativo)
  due_date date,                                    -- prazo previsto p/ liquidar
  settled_date date,                                -- data efetiva de quitação (null = em aberto)
  status text not null default 'em_aberto' check (status in ('em_aberto','quitado','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Deployments (aplicações planejadas) — cash → invested, on a date, with a lock-up.
-- ---------------------------------------------------------------------------
create table public.deployments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.accounts (id) on delete set null,  -- em qual produto
  plan_id uuid references public.plans (id) on delete set null,        -- cenário (opcional)
  label text,
  amount_cents bigint not null default 0,
  planned_date date not null,                       -- quando pretende aplicar
  executed_date date,                               -- data efetiva (null = planejado)
  lockup_until date,                                -- carência/vencimento (perfil de liquidez)
  status text not null default 'planejado' check (status in ('planejado','aplicado','resgatado','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.inflows (expected_date);
create index on public.liabilities (due_date);
create index on public.deployments (planned_date);
create index on public.deployments (account_id);

-- updated_at triggers (reuse the existing helper from 001)
create trigger touch_inflows before update on public.inflows
  for each row execute function public.touch_updated_at();
create trigger touch_liabilities before update on public.liabilities
  for each row execute function public.touch_updated_at();
create trigger touch_deployments before update on public.deployments
  for each row execute function public.touch_updated_at();

-- Row Level Security — same email allowlist as every other table
alter table public.inflows enable row level security;
alter table public.liabilities enable row level security;
alter table public.deployments enable row level security;

create policy "allowed_all_inflows" on public.inflows
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_liabilities" on public.liabilities
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());
create policy "allowed_all_deployments" on public.deployments
  for all using (public.is_allowed_user()) with check (public.is_allowed_user());

-- ---------------------------------------------------------------------------
-- Seed: only the facts stated by the household (edit freely; IR/tranches TBD).
-- Runs once, when there are no inflows yet.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.inflows) then
    return;
  end if;

  insert into public.inflows (label, gross_cents, ir_rate_bps, ir_cents, expected_date, received_date, status, notes)
  values
    ('Recebimento inicial', 1005000000, 0, 0, date '2026-07-02', date '2026-07-02', 'recebido',
     'Ajustar o IR incidente (informar alíquota/valor); líquido = bruto − IR.'),
    ('Recebimentos futuros (envelope)', 1250000000, 0, 0, date '2026-10-01', null, 'previsto',
     'Dividir em tranches conforme o cronograma real de recebimento; informar IR de cada uma.');
end $$;
