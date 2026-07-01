# Adventures

App de finanças pessoais do Lucas & Adri. Planejamento de alocação do capital
(~R$ 12,5M) e acompanhamento mensal, com foco em **retiradas sustentáveis de 4% ao ano**.

## Stack

- **Framework:** Next.js 16 (App Router, TypeScript, React 19)
- **Banco/Backend:** Supabase (PostgreSQL + Auth + RLS)
- **UI:** Tailwind CSS v4, tema claro/moderno, componentes próprios
- **Auth:** Google OAuth, restrito a duas contas Gmail (defesa em profundidade)

## Rotinas

| Rota | O que faz |
|------|-----------|
| `/` | **Visão Geral** — patrimônio, meta de retirada 4%, alocação atual × meta |
| `/aplicacoes` | **Aplicações** — cadastro dos produtos (Tesouro, CDB, FIIs, ações…) com retorno esperado, liquidez, risco e tributação |
| `/planning` | **Planejamento** — planos de carteira-alvo, projeção de renda e resultado vs. retiradas |
| `/tracking` | **Acompanhamento** — saldos, aportes e retiradas mês a mês; resultado do período |
| `/strategy` | **Retiradas** — recomenda de qual aplicação retirar no mês, mantendo a carteira na meta e preservando o colchão de liquidez |

## Estratégia de retirada (motor)

`src/lib/strategy.ts` calcula a retirada mensal (4% a.a. ÷ 12, sobre o capital
inicial ou o patrimônio atual) e recomenda as fontes nesta ordem:

1. **Posições sobrealocadas e líquidas** — vender aqui financia a retirada *e*
   reaproxima a carteira da meta no mesmo movimento.
2. **Caixa/reserva**, apenas acima de um piso de `CASH_BUFFER_MONTHS` (12) meses
   de retiradas.
3. **Demais posições líquidas**, das de menor retorno esperado para as maiores,
   preservando os ativos de crescimento.
4. **Colchão abaixo do piso**, como último recurso (com alerta) — e sugere a
   reposição do caixa via venda de posições sobrealocadas.

## Como rodar

1. Copie `.env.local.example` para `.env.local` e preencha as credenciais do Supabase.
2. Rode as migrations em `supabase/migrations/` no projeto Supabase (SQL Editor ou `supabase db push`):
   - `001_initial_schema.sql` — tabelas + RLS com allowlist de e-mails.
   - `002_seed_example.sql` — *opcional*: carteira de exemplo para R$ 12,5M a 4% (só roda se não houver aplicações).
3. No dashboard do Supabase:
   - **Auth → Providers → Google:** habilite e cole o Client ID/Secret do Google OAuth.
   - **Auth → URL Configuration:** adicione `${NEXT_PUBLIC_SITE_URL}/auth/callback` em Redirect URLs.
4. No Google Cloud Console (OAuth consent screen): tipo **External**, modo *Testing* ou *Production*. Como são contas Gmail pessoais, não há restrição de domínio no IdP — o controle de acesso é feito no app (veja abaixo).
5. `npm install && npm run dev`

## Variáveis de ambiente

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (ex.: `http://localhost:3000` em dev)
- `SUPABASE_URL` / `SUPABASE_ANON_KEY` — aliases server-side opcionais.

## Restrição de acesso (defesa em profundidade)

Apenas `zardolucas2@gmail.com` e `adrianehahn@gmail.com` entram. Três camadas
independentes rejeitam qualquer outra conta:

1. **Callback OAuth** (`src/app/auth/callback/route.ts`) — faz `signOut` e redireciona contas fora da allowlist.
2. **Middleware** (`src/lib/supabase/middleware.ts`) — encerra a sessão de qualquer e-mail não autorizado a cada request.
3. **Postgres RLS** — toda policy chama `is_allowed_user()`, que compara `auth.jwt() ->> 'email'` com a allowlist.

A lista vive em `src/lib/auth.ts` (app) e na função `is_allowed_user()` (banco) —
para mudar quem tem acesso, atualize os dois lugares.

## Estrutura

```
src/
  app/
    login/                 Login Google
    auth/callback/         Handler do OAuth
    (app)/
      layout.tsx           Shell autenticado (sidebar)
      page.tsx             Visão geral
      aplicacoes/          CRUD de aplicações
      planning/            Planos + alocação-alvo
      tracking/            Saldos mensais
      strategy/            Recomendação de retirada
  components/
    ui/                    Primitivos (Button, Card, Table, Stat, …)
    layout/                Sidebar, user menu
    aplicacoes/ planning/ tracking/   Formulários por módulo
  lib/
    supabase/              client / server / middleware / env / types
    strategy.ts            Motor de retiradas (4%)
    queries.ts             Acessos de leitura
    format.ts              Moeda/data BRL · asset-classes.ts · auth.ts
supabase/
  migrations/              SQL (schema + seed)
```
