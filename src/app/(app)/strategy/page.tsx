import Link from "next/link";
import { ArrowDownToLine, Wallet, TrendingUp, PiggyBank } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePlan,
  getAccounts,
  getAllocations,
  getLatestReport,
  getBalances,
  buildPositions,
} from "@/lib/queries";
import {
  analyzePortfolio,
  withdrawalTarget,
  recommendWithdrawal,
  CASH_BUFFER_MONTHS,
  type PositionAnalysis,
} from "@/lib/strategy";
import { assetClassMeta } from "@/lib/asset-classes";
import {
  formatMoney,
  formatMoneyCompact,
  formatMoneySigned,
  formatBps,
  formatPct,
  formatMonth,
  parseMoneyInput,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";

export default async function StrategyPage({
  searchParams,
}: {
  searchParams: Promise<{ amount?: string }>;
}) {
  const sp = await searchParams;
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

  // Map account id -> position analysis for quick lookups in the draws table.
  const byId = new Map(analysis.items.map((p) => [p.account.id, p]));

  if (!plan || analysis.totalCents === 0) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Retiradas"
          title="Estratégia de retirada"
          description="Como financiar a retirada deste mês mantendo a carteira perto da meta."
        />
        <EmptyState
          icon={<ArrowDownToLine className="size-8" />}
          title={!plan ? "Defina um plano de alocação" : "Registre os saldos do mês"}
          description={
            !plan
              ? "A estratégia de retirada precisa de uma carteira-alvo. Crie um plano no Planejamento para começar."
              : "Sem saldos registrados não há de onde calcular a retirada. Registre o saldo das aplicações em Acompanhamento."
          }
          action={
            <Link href={!plan ? "/planning" : "/tracking"}>
              <Button>{!plan ? "Ir para o Planejamento" : "Registrar saldos"}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const target = withdrawalTarget(plan, analysis.totalCents);
  const amountCents = sp.amount ? parseMoneyInput(sp.amount) : target.monthlyCents;
  const rec = recommendWithdrawal(positions, amountCents, target.monthlyCents);

  const bufferOk = rec.cashAfterCents >= rec.bufferFloorCents;

  // Rebalancing view: largest absolute drift first; only meaningful rows.
  const nearZeroThreshold = analysis.totalCents * 0.005;
  const rebalanceRows = analysis.items
    .filter((p) => p.balanceCents > 0 || p.targetPctBps > 0)
    .sort((a, b) => b.driftCents - a.driftCents);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Retiradas"
        title="Estratégia de retirada"
        description={`Como financiar a retirada deste mês mantendo a carteira perto da meta. Base de saldos: ${
          latestReport ? formatMonth(latestReport.month) : "—"
        }.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Retirada do mês"
          value={formatMoney(amountCents)}
          sub={`meta ${formatBps(plan.withdrawal_rate_bps)} a.a.`}
          icon={<ArrowDownToLine className="size-4" />}
        />
        <Stat
          label="Patrimônio"
          value={formatMoneyCompact(analysis.totalCents)}
          sub={formatMoney(analysis.totalCents)}
          icon={<Wallet className="size-4" />}
        />
        <Stat
          label="Colchão de liquidez"
          value={formatMoney(rec.cashAfterCents)}
          sub={`piso ${formatMoney(rec.bufferFloorCents)} (${CASH_BUFFER_MONTHS} meses)`}
          tone={bufferOk ? "positive" : "negative"}
          icon={<PiggyBank className="size-4" />}
        />
        <Stat
          label="Retorno ponderado"
          value={formatBps(analysis.weightedReturnBps)}
          sub={`liquidez média ${analysis.weightedLiquidityDays} dias`}
          tone="positive"
          icon={<TrendingUp className="size-4" />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Valor a retirar</CardTitle>
          <CardDescription>
            Ajuste para uma retirada pontual ou volte à meta de {formatBps(plan.withdrawal_rate_bps)} ao ano.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="get" className="flex flex-wrap items-end gap-3">
            <Field label="Valor (R$)" htmlFor="amount" className="w-48">
              <Input
                id="amount"
                name="amount"
                type="text"
                inputMode="decimal"
                defaultValue={String(amountCents / 100)}
              />
            </Field>
            <Button type="submit">Recalcular</Button>
            <Link href="/strategy">
              <Button type="button" variant="ghost">
                Usar meta de {formatBps(plan.withdrawal_rate_bps)}
              </Button>
            </Link>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>De onde retirar</CardTitle>
          <CardDescription>
            Prioriza trimar posições sobrealocadas — financia o gasto e rebalanceia no mesmo movimento.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {rec.draws.length === 0 ? (
            <p className="text-sm text-ink-faint">Nenhuma fonte de retirada disponível.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Aplicação</TH>
                  <TH className="text-right">Valor</TH>
                  <TH>Motivo</TH>
                </TR>
              </THead>
              <tbody>
                {rec.draws.map((d, i) => {
                  const pos = byId.get(d.accountId);
                  const meta = pos ? assetClassMeta(pos.account.asset_class) : null;
                  return (
                    <TR key={`${d.accountId}-${i}`}>
                      <TD>
                        <span className="flex items-center gap-2">
                          {meta && (
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dot}`} />
                          )}
                          <span className="text-ink">{d.accountName}</span>
                        </span>
                      </TD>
                      <TD className="tnum text-right font-medium">{formatMoney(d.amountCents)}</TD>
                      <TD className="text-sm text-ink-faint">{d.reason}</TD>
                    </TR>
                  );
                })}
              </tbody>
              <tfoot>
                <TR className="hover:bg-transparent">
                  <TD className="text-xs font-medium uppercase tracking-wide text-ink-faint">
                    Total
                  </TD>
                  <TD className="tnum text-right font-semibold text-ink">
                    {formatMoney(rec.totalDrawnCents)}
                  </TD>
                  <TD />
                </TR>
              </tfoot>
            </Table>
          )}

          {rec.shortfallCents > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
              <Badge tone="warning">Liquidez insuficiente</Badge>
              <span>
                Faltam {formatMoney(rec.shortfallCents)} — não há liquidez suficiente; considere
                resgatar posições de menor liquidez.
              </span>
            </div>
          )}

          {rec.bufferWarning && (
            <div className="rounded-lg border border-line bg-[var(--color-warning-soft)] p-3 text-sm text-ink-soft">
              {rec.bufferWarning}
            </div>
          )}

          {rec.refillSuggestionCents > 0 && (
            <p className="text-sm text-ink-faint">
              Sugestão: repor {formatMoney(rec.refillSuggestionCents)} no caixa vendendo posições
              sobrealocadas nos próximos meses.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Desvio da carteira (rebalanceamento)</CardTitle>
          <CardDescription>Posição atual vs. alvo do plano, por aplicação.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <THead>
              <TR>
                <TH>Aplicação</TH>
                <TH className="text-right">Atual</TH>
                <TH className="text-right">Alvo</TH>
                <TH className="text-right">Desvio</TH>
                <TH className="text-right">Ação</TH>
              </TR>
            </THead>
            <tbody>
              {rebalanceRows.map((p) => (
                <RebalanceRow key={p.account.id} p={p} nearZeroThreshold={nearZeroThreshold} />
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function RebalanceRow({
  p,
  nearZeroThreshold,
}: {
  p: PositionAnalysis;
  nearZeroThreshold: number;
}) {
  const meta = assetClassMeta(p.account.asset_class);
  const onTarget = Math.abs(p.driftCents) < nearZeroThreshold;
  const overweight = p.driftCents > 0;

  return (
    <TR>
      <TD>
        <span className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dot}`} />
          <span className="text-ink">{p.account.name}</span>
        </span>
      </TD>
      <TD className="tnum text-right text-ink-soft">{formatPct(p.currentPctBps / 10000)}</TD>
      <TD className="tnum text-right text-ink-faint">{formatPct(p.targetPctBps / 10000)}</TD>
      <TD className="tnum text-right text-ink-soft">{formatMoneySigned(p.driftCents)}</TD>
      <TD className="text-right">
        {onTarget ? (
          <Badge tone="positive">No alvo</Badge>
        ) : overweight ? (
          <span className="inline-flex items-center gap-1.5">
            <Badge tone="neutral">Vender</Badge>
            <span className="tnum text-xs text-ink-faint">
              {formatMoney(Math.abs(p.driftCents))}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <Badge tone="accent">Comprar/Aportar</Badge>
            <span className="tnum text-xs text-ink-faint">
              {formatMoney(Math.abs(p.driftCents))}
            </span>
          </span>
        )}
      </TD>
    </TR>
  );
}
