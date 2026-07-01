-- Adventures — optional example seed.
-- A sensible starting point for deploying ~R$ 12,5M with a 4% a.a. withdrawal
-- target. Edit/delete freely once you've entered your real allocation.
-- Runs only when the database has no accounts yet, so it's safe to skip.

do $$
declare
  v_plan_id uuid;
begin
  if exists (select 1 from public.accounts) then
    return;
  end if;

  insert into public.accounts
    (name, institution, asset_class, expected_return_annual_bps, liquidity_days, risk_level, tax_treatment, is_reserve)
  values
    ('Reserva de Liquidez',   'Tesouro Selic',        'caixa',               1050, 1,   1, 'regressivo_rf', true),
    ('CDB Pós Liquidez',      'Banco/Corretora',      'renda_fixa_pos',      1130, 1,   1, 'regressivo_rf', false),
    ('Tesouro IPCA+ 2035',    'Tesouro Direto',       'renda_fixa_inflacao', 1180, 30,  2, 'regressivo_rf', false),
    ('CDB/LCA Prefixado',     'Banco/Corretora',      'renda_fixa_pre',      1220, 360, 2, 'isento',        false),
    ('Fundo Multimercado',    'Gestora',              'multimercado',        1200, 30,  3, 'come_cotas',    false),
    ('Carteira de FIIs',      'B3',                   'fii',                 1100, 2,   3, 'isento',        false),
    ('Ações Brasil',          'B3',                   'acoes_br',            1400, 2,   4, 'acoes_15',      false),
    ('ETF Global (S&P/MSCI)', 'B3 / Exterior',        'acoes_global',        1300, 3,   4, 'acoes_15',      false);

  insert into public.plans
    (name, total_capital_cents, withdrawal_rate_bps, withdrawal_basis, inflation_adjust, status, notes)
  values
    ('Plano 12,5M', 1250000000, 400, 'initial', true, 'active',
     'Carteira-alvo para retiradas de 4% a.a. com colchão de liquidez.')
  returning id into v_plan_id;

  insert into public.plan_allocations (plan_id, account_id, target_pct_bps)
  select v_plan_id, a.id, t.pct
  from (values
    ('Reserva de Liquidez',    800),
    ('CDB Pós Liquidez',      2200),
    ('Tesouro IPCA+ 2035',    2500),
    ('CDB/LCA Prefixado',      500),
    ('Fundo Multimercado',     800),
    ('Carteira de FIIs',      1000),
    ('Ações Brasil',           900),
    ('ETF Global (S&P/MSCI)', 1300)
  ) as t(name, pct)
  join public.accounts a on a.name = t.name;
end $$;
