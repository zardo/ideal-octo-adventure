import Link from "next/link";
import { LineChart, Wallet, ArrowDownToLine, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getReports, getBalances } from "@/lib/queries";
import { computeEffectiveBalances, totalEffective } from "@/lib/networth";
import {
  formatMoney,
  formatMoneyCompact,
  formatMoneySigned,
  formatMonth,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";

export default async function TrackingPage() {
  const supabase = await createClient();
  const reports = await getReports(supabase); // desc by month

  const balancesByReport = await Promise.all(
    reports.map((r) => getBalances(supabase, r.id))
  );

  // Effective balances carry aportes/retiradas forward when no saldo was typed.
  const balancesById = new Map(reports.map((r, i) => [r.id, balancesByReport[i]]));
  const effective = computeEffectiveBalances([...reports].reverse(), balancesById);

  // Totals per report, kept aligned with the (desc-sorted) reports array.
  const rows = reports.map((report, i) => {
    const balances = balancesByReport[i];
    const total = totalEffective(effective.get(report.id));
    const totalContributed = balances.reduce((s, b) => s + b.contributed_cents, 0);
    const totalWithdrawn = balances.reduce((s, b) => s + b.withdrawn_cents, 0);
    return { report, total, totalContributed, totalWithdrawn };
  });

  // delta vs the previous (older) month — the next item in the desc list.
  const withDelta = rows.map((row, i) => {
    const prev = rows[i + 1];
    const delta = prev ? row.total - prev.total : 0;
    const hasPrev = Boolean(prev);
    return { ...row, delta, hasPrev };
  });

  const latest = withDelta[0];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Acompanhamento"
        title="Resultado mensal"
        description="Saldos e retiradas registrados mês a mês."
        actions={
          <Link href="/tracking/new">
            <Button>Novo mês</Button>
          </Link>
        }
      />

      {reports.length === 0 ? (
        <EmptyState
          icon={<LineChart className="size-8" />}
          title="Nenhum mês registrado"
          description="Crie o primeiro mês para começar a registrar saldos, aportes e retiradas."
          action={
            <Link href="/tracking/new">
              <Button>Novo mês</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat
              label="Patrimônio atual"
              value={latest ? formatMoneyCompact(latest.total) : "—"}
              sub={latest ? formatMonth(latest.report.month) : undefined}
              icon={<Wallet className="size-4" />}
            />
            <Stat
              label="Variação último mês"
              value={latest && latest.hasPrev ? formatMoneySigned(latest.delta) : "—"}
              sub={latest && latest.hasPrev ? "vs mês anterior" : "Sem mês anterior"}
              tone={
                latest && latest.hasPrev
                  ? latest.delta >= 0
                    ? "positive"
                    : "negative"
                  : "default"
              }
              icon={<TrendingUp className="size-4" />}
            />
            <Stat
              label="Retiradas último mês"
              value={latest ? formatMoney(latest.totalWithdrawn) : "—"}
              sub={latest ? formatMonth(latest.report.month) : undefined}
              icon={<ArrowDownToLine className="size-4" />}
            />
          </div>

          <Card>
            <Table>
              <THead>
                <TR>
                  <TH>Mês</TH>
                  <TH className="text-right">Patrimônio</TH>
                  <TH className="text-right">Variação</TH>
                  <TH className="text-right">Aportes</TH>
                  <TH className="text-right">Retiradas</TH>
                  <TH className="text-right">Ações</TH>
                </TR>
              </THead>
              <tbody>
                {withDelta.map(
                  ({ report, total, totalContributed, totalWithdrawn, delta, hasPrev }) => (
                    <TR key={report.id}>
                      <TD>
                        <Link
                          href={`/tracking/${report.id}`}
                          className="font-medium text-ink underline-offset-4 hover:underline"
                        >
                          {formatMonth(report.month)}
                        </Link>
                      </TD>
                      <TD className="tnum text-right">{formatMoney(total)}</TD>
                      <TD className="tnum text-right">
                        {hasPrev ? (
                          <span
                            className={
                              delta >= 0
                                ? "text-[color:var(--color-positive)]"
                                : "text-[color:var(--color-negative)]"
                            }
                          >
                            {formatMoneySigned(delta)}
                          </span>
                        ) : (
                          <span className="text-ink-faint">—</span>
                        )}
                      </TD>
                      <TD className="tnum text-right">{formatMoney(totalContributed)}</TD>
                      <TD className="tnum text-right">{formatMoney(totalWithdrawn)}</TD>
                      <TD className="text-right">
                        <Link
                          href={`/tracking/${report.id}`}
                          className="text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
                        >
                          Abrir
                        </Link>
                      </TD>
                    </TR>
                  )
                )}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
