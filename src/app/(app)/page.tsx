import Link from "next/link";
import { Wallet, Target, LineChart, ArrowDownToLine, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePlan,
  getAccounts,
  getAllocations,
  getLatestReport,
  getBalances,
  buildPositions,
} from "@/lib/queries";
import { analyzePortfolio, withdrawalTarget } from "@/lib/strategy";
import { ASSET_CLASSES } from "@/lib/asset-classes";
import { formatMoney, formatMoneyCompact, formatBps, formatPct, formatMonth } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AllocationBar } from "@/components/ui/allocation-bar";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const supabase = await createClient();
  const [plan, accounts, latestReport] = await Promise.all([
    getActivePlan(supabase),
    getAccounts(supabase),
    getLatestReport(supabase),
  ]);

  const allocations = plan ? await getAllocations(supabase, plan.id) : [];
  const balances = latestReport ? await getBalances(supabase, latestReport.id) : [];
  const positions = buildPositions(accounts, allocations, balances);
  const analysis = analyzePortfolio(positions);

  const portfolioCents = analysis.totalCents;
  const target = plan ? withdrawalTarget(plan, portfolioCents) : null;

  // Aggregate current vs target by asset class for the allocation view.
  const byClass = ASSET_CLASSES.map((meta) => {
    const items = analysis.items.filter((p) => p.account.asset_class === meta.value);
    const current = items.reduce((s, p) => s + p.balanceCents, 0);
    const targetBps = items.reduce((s, p) => s + p.targetPctBps, 0);
    return { meta, current, targetBps };
  }).filter((x) => x.current > 0 || x.targetBps > 0);

  if (!plan && accounts.length === 0) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Adventures"
          title="Bem-vindos ao Adventures"
          description="Planejem a alocação dos ~R$ 12,5M e acompanhem o resultado mês a mês, com foco em retiradas sustentáveis de 4% ao ano."
        />
        <EmptyState
          icon={<Wallet className="size-8" />}
          title="Comece cadastrando as aplicações"
          description="Cadastre onde o dinheiro vai ficar (Tesouro, CDB, FIIs, ações…), monte um plano de alocação e registre os saldos mensais."
          action={
            <Link href="/aplicacoes/new">
              <Button>Cadastrar aplicação</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Visão Geral"
        title={plan?.name ?? "Adventures"}
        description={
          latestReport
            ? `Última atualização de saldos: ${formatMonth(latestReport.month)}.`
            : "Ainda sem saldos registrados — registre o primeiro mês em Acompanhamento."
        }
        actions={
          <Link href="/strategy">
            <Button variant="secondary">
              <ArrowDownToLine /> Plano de retirada
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Patrimônio atual"
          value={portfolioCents > 0 ? formatMoneyCompact(portfolioCents) : "—"}
          sub={portfolioCents > 0 ? formatMoney(portfolioCents) : "Sem saldos registrados"}
          icon={<Wallet className="size-4" />}
        />
        {plan && (
          <Stat
            label="Capital planejado"
            value={formatMoneyCompact(plan.total_capital_cents)}
            sub={`Meta de retirada ${formatBps(plan.withdrawal_rate_bps)} a.a.`}
            icon={<Target className="size-4" />}
            tone="accent"
          />
        )}
        {target && (
          <Stat
            label="Retirada mensal"
            value={formatMoney(target.monthlyCents)}
            sub={`${formatMoney(target.annualCents)} / ano · base: ${target.basisLabel}`}
            icon={<ArrowDownToLine className="size-4" />}
          />
        )}
        <Stat
          label="Retorno ponderado"
          value={portfolioCents > 0 ? formatBps(analysis.weightedReturnBps) : "—"}
          sub={`Liquidez média ${analysis.weightedLiquidityDays} dias`}
          icon={<TrendingUp className="size-4" />}
          tone="positive"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Alocação por classe</CardTitle>
            <CardDescription>Atual vs. meta do plano ativo</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {byClass.length === 0 ? (
              <p className="text-sm text-ink-faint">Defina a alocação-alvo no Planejamento.</p>
            ) : (
              byClass.map(({ meta, current, targetBps }) => {
                const currentPct = portfolioCents > 0 ? current / portfolioCents : 0;
                const targetPct = targetBps / 10000;
                const drift = currentPct - targetPct;
                return (
                  <div key={meta.value} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-ink">
                        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                      <span className="tnum text-ink-soft">
                        {formatPct(currentPct)}{" "}
                        <span className="text-ink-faint">/ {formatPct(targetPct)}</span>
                      </span>
                    </div>
                    <AllocationBar
                      segments={[
                        { label: "atual", pct: currentPct, hex: meta.hex },
                        { label: "resto", pct: Math.max(0, 1 - currentPct), hex: "#eef0f2" },
                      ]}
                    />
                    {Math.abs(drift) > 0.02 && (
                      <p className="text-xs text-ink-faint">
                        {drift > 0 ? "Acima" : "Abaixo"} da meta em {formatPct(Math.abs(drift))}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Atalhos</CardTitle>
            <CardDescription>Rotinas do Adventures</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <QuickLink href="/planning" icon={<Target className="size-4" />} title="Planejamento" desc="Defina a carteira-alvo e simule retiradas" />
            <QuickLink href="/tracking" icon={<LineChart className="size-4" />} title="Acompanhamento" desc="Registre os saldos do mês" />
            <QuickLink href="/strategy" icon={<ArrowDownToLine className="size-4" />} title="Retiradas" desc="De onde retirar este mês" />
            <QuickLink href="/aplicacoes" icon={<Wallet className="size-4" />} title="Aplicações" desc="Cadastro de produtos e contas" />
          </CardContent>
        </Card>
      </div>

      {target && analysis.cashCents > 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Badge tone="accent">Colchão de liquidez</Badge>
              {formatMoney(analysis.cashCents)} em caixa/reserva
            </div>
            <p className="tnum text-sm text-ink-faint">
              ≈ {target.monthlyCents > 0 ? Math.floor(analysis.cashCents / target.monthlyCents) : 0} meses de retiradas
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function QuickLink({ href, icon, title, desc }: { href: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-line-strong hover:bg-surface-muted"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block truncate text-xs text-ink-faint">{desc}</span>
      </span>
    </Link>
  );
}
