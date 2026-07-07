-- Adventures — 3 planos de alocação com produtos financeiros específicos.
--
-- Cenário de mercado usado como base (pesquisa em jul/2026):
--   • Selic 14,25% a.a. (Focus projeta ~14% no fim de 2026).
--   • IPCA 12m ~4,7%; projeção 2026 ~4,9% (acima do teto da meta).
--   • Tesouro IPCA+: juro REAL histórico de ~7,3%–8,5% a.a. (janela rara p/ "travar").
--   • Tesouro Prefixado 2029 ~14,7% a.a.; prefixado longo ~14,6%.
--   • Debêntures incentivadas / LCI-LCA: isentas de IR, IPCA+ ~6,5%–8% ou ~95%+ CDI.
--   • FIIs de crédito (papel) DY ~10%–14%; tijolo/logística ~7%–10%.
--   • ETFs de ações amplos: BOVA11 (Ibovespa, TER ~0,10%), IVVB11 (S&P 500, 0,23%),
--     WRLD11 (global all-cap).
--
-- Todos os três planos assumem R$ 12,5M e retirada de 4% a.a. (basis inicial,
-- corrigido pela inflação). A "agressividade" varia pela fatia em renda variável
-- (BR + global) e pela duration/risco de crédito da renda fixa.
--
-- Idempotente: só executa se os três planos ainda não existirem.
-- Os nomes dos produtos abaixo são distintos do seed 002, então convivem sem colidir.

do $$
declare
  v_cons uuid;
  v_mod  uuid;
  v_agr  uuid;
begin
  if exists (
    select 1 from public.plans
    where name in (
      'Conservador — Preservação',
      'Moderado — Equilíbrio',
      'Agressivo — Crescimento'
    )
  ) then
    return;
  end if;

  ------------------------------------------------------------------
  -- 1) Produtos específicos (accounts)
  --    expected_return em bps nominais (aprox.); liquidez em dias; risco 1..5.
  ------------------------------------------------------------------
  insert into public.accounts
    (name, institution, asset_class, expected_return_annual_bps, liquidity_days, risk_level, tax_treatment, is_reserve, notes)
  values
    ('Tesouro Selic 2029 (LFT)',                'Tesouro Direto',            'caixa',               1400,  1, 1, 'regressivo_rf', true,  'Colchão de liquidez; Selic + ~0,08% a.a., marcação estável.'),
    ('LCA 95% CDI (isenta)',                    'Banco/Corretora',          'renda_fixa_pos',      1330, 360, 1, 'isento',        false, 'Isenta de IR; carência ~12 meses; FGC até R$250k/emissor.'),
    ('CDB 110% CDI (2 anos)',                   'Banco/Corretora',          'renda_fixa_pos',      1540, 720, 2, 'regressivo_rf', false, 'Pós-fixado; FGC até R$250k/emissor; IR regressivo.'),
    ('Tesouro IPCA+ 2035 (NTN-B principal)',    'Tesouro Direto',           'renda_fixa_inflacao', 1230,  1, 3, 'regressivo_rf', false, 'Trava juro real ~IPCA+7,5% a.a.; liquidez diária D+1.'),
    ('Tesouro IPCA+ 2045 (juros semestrais)',   'Tesouro Direto',           'renda_fixa_inflacao', 1220,  1, 4, 'regressivo_rf', false, 'Duration longa; fluxo semestral; maior marcação a mercado.'),
    ('Debênture Incentivada IPCA+ (isenta)',    'Infra / Corretora',        'renda_fixa_inflacao', 1170,  5, 3, 'isento',        false, 'IPCA+ ~7% ISENTO de IR; crédito privado brownfield (energia/rodovia).'),
    ('Tesouro Prefixado 2029',                  'Tesouro Direto',           'renda_fixa_pre',      1470,  1, 3, 'regressivo_rf', false, 'Trava taxa nominal ~14,7% a.a.'),
    ('Tesouro Prefixado 2032 (juros semestrais)','Tesouro Direto',          'renda_fixa_pre',      1465,  1, 4, 'regressivo_rf', false, 'Prefixado longo com cupom semestral; mais sensível a juros.'),
    ('Fundo Multimercado Macro',                'Kinea / SPX / Legacy',     'multimercado',        1300, 30, 3, 'come_cotas',    false, 'Diversificação descorrelacionada; come-cotas semestral.'),
    ('KNCR11 (FII Crédito CDI)',                'B3',                        'fii',                 1400,  1, 2, 'isento',        false, 'CRIs pós-fixados em CDI; baixa volatilidade; DY isento.'),
    ('KNIP11 (FII Crédito IPCA)',               'B3',                        'fii',                 1270,  1, 3, 'isento',        false, 'CRIs indexados à inflação; proteção real; DY isento.'),
    ('KNRI11 (FII Lajes + Logística)',          'B3',                        'fii',                 1100,  2, 3, 'isento',        false, 'Tijolo AAA: lajes corporativas e galpões logísticos.'),
    ('BTLG11 (FII Logística)',                  'B3',                        'fii',                 1100,  2, 3, 'isento',        false, 'Galpões last-mile próximos a SP; contratos longos.'),
    ('XPML11 (FII Shoppings)',                  'B3',                        'fii',                 1150,  2, 3, 'isento',        false, '26 shoppings de alta qualidade; consumo defensivo.'),
    ('BOVA11 (ETF Ibovespa)',                   'B3',                        'acoes_br',            1500,  2, 4, 'acoes_15',      false, 'Ações BR amplas; TER ~0,10% a.a.'),
    ('IVVB11 (ETF S&P 500)',                    'B3',                        'acoes_global',        1300,  2, 4, 'acoes_15',      false, 'S&P 500 em BRL; TER 0,23% a.a.'),
    ('WRLD11 (ETF Global All-Cap)',             'B3',                        'acoes_global',        1250,  2, 4, 'acoes_15',      false, 'Ações globais (FTSE All-Cap) diversificadas.'),
    ('HASH11 (ETF Cripto)',                     'B3',                        'cripto',              2000,  2, 5, 'outro',         false, 'Cesta de criptoativos; posição satélite de alta volatilidade.');

  ------------------------------------------------------------------
  -- 2) Planos
  ------------------------------------------------------------------
  insert into public.plans
    (name, total_capital_cents, withdrawal_rate_bps, withdrawal_basis, inflation_adjust, status, notes)
  values
    ('Conservador — Preservação', 1250000000, 400, 'initial', true, 'draft',
     'Preservação real com baixa volatilidade. Aproveita o juro real alto de jul/2026 travando Tesouro IPCA+ e debêntures isentas. ~17% em renda variável (BOVA11 + IVVB11). Retorno-alvo ~IPCA+6% a.a.')
  returning id into v_cons;

  insert into public.plans
    (name, total_capital_cents, withdrawal_rate_bps, withdrawal_basis, inflation_adjust, status, notes)
  values
    ('Moderado — Equilíbrio', 1250000000, 400, 'initial', true, 'draft',
     'Equilíbrio entre renda e crescimento. ~29% em ações (BR + global) e ~14% em FIIs, com núcleo de renda fixa indexada à inflação. Retorno-alvo ~IPCA+7% a.a.')
  returning id into v_mod;

  insert into public.plans
    (name, total_capital_cents, withdrawal_rate_bps, withdrawal_basis, inflation_adjust, status, notes)
  values
    ('Agressivo — Crescimento', 1250000000, 400, 'initial', true, 'draft',
     'Crescimento de longo prazo, tolerância a oscilações. ~46% em ações (BR + global) + 5% cripto, duration mais longa na renda fixa. Retorno-alvo ~IPCA+8% a.a.')
  returning id into v_agr;

  ------------------------------------------------------------------
  -- 3) Alocações-alvo (bps; cada plano soma 10000 = 100%)
  ------------------------------------------------------------------

  -- Conservador — Preservação
  insert into public.plan_allocations (plan_id, account_id, target_pct_bps)
  select v_cons, a.id, t.pct
  from (values
    ('Tesouro Selic 2029 (LFT)',                1000),  -- 10%  ~2,5 anos de retiradas em caixa
    ('LCA 95% CDI (isenta)',                    1200),  -- 12%
    ('Tesouro IPCA+ 2035 (NTN-B principal)',    2500),  -- 25%  trava juro real
    ('Debênture Incentivada IPCA+ (isenta)',    1500),  -- 15%  real isento
    ('Tesouro Prefixado 2029',                   800),  --  8%
    ('KNCR11 (FII Crédito CDI)',                 800),  --  8%
    ('KNIP11 (FII Crédito IPCA)',                500),  --  5%
    ('BOVA11 (ETF Ibovespa)',                    700),  --  7%
    ('IVVB11 (ETF S&P 500)',                    1000)   -- 10%
  ) as t(name, pct)
  join public.accounts a on a.name = t.name;

  -- Moderado — Equilíbrio
  insert into public.plan_allocations (plan_id, account_id, target_pct_bps)
  select v_mod, a.id, t.pct
  from (values
    ('Tesouro Selic 2029 (LFT)',                 800),  --  8%
    ('CDB 110% CDI (2 anos)',                    700),  --  7%
    ('Tesouro IPCA+ 2035 (NTN-B principal)',    1800),  -- 18%
    ('Debênture Incentivada IPCA+ (isenta)',    1200),  -- 12%
    ('Tesouro Prefixado 2032 (juros semestrais)', 700), --  7%
    ('Fundo Multimercado Macro',                 500),  --  5%
    ('KNCR11 (FII Crédito CDI)',                 500),  --  5%
    ('KNRI11 (FII Lajes + Logística)',           500),  --  5%
    ('XPML11 (FII Shoppings)',                   400),  --  4%
    ('BOVA11 (ETF Ibovespa)',                   1000),  -- 10%
    ('IVVB11 (ETF S&P 500)',                    1200),  -- 12%
    ('WRLD11 (ETF Global All-Cap)',              700)   --  7%
  ) as t(name, pct)
  join public.accounts a on a.name = t.name;

  -- Agressivo — Crescimento
  insert into public.plan_allocations (plan_id, account_id, target_pct_bps)
  select v_agr, a.id, t.pct
  from (values
    ('Tesouro Selic 2029 (LFT)',                 500),  --  5%
    ('Tesouro IPCA+ 2045 (juros semestrais)',   1200),  -- 12%  duration longa
    ('Debênture Incentivada IPCA+ (isenta)',     800),  --  8%
    ('Tesouro Prefixado 2032 (juros semestrais)', 800), --  8%
    ('Fundo Multimercado Macro',                 500),  --  5%
    ('KNRI11 (FII Lajes + Logística)',           300),  --  3%
    ('BTLG11 (FII Logística)',                   300),  --  3%
    ('XPML11 (FII Shoppings)',                   500),  --  5%
    ('BOVA11 (ETF Ibovespa)',                   1800),  -- 18%
    ('IVVB11 (ETF S&P 500)',                    1500),  -- 15%
    ('WRLD11 (ETF Global All-Cap)',             1300),  -- 13%
    ('HASH11 (ETF Cripto)',                      500)   --  5%
  ) as t(name, pct)
  join public.accounts a on a.name = t.name;
end $$;
