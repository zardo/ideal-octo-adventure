import { notFound } from "next/navigation";
import { Wallet, ArrowUpToLine, ArrowDownToLine, TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getReport,
  getReports,
  getAccounts,
  getBalances,
  getActivePlan,
  getAllocations,
} from "@/lib/queries";
import { computeEffectiveBalances } from "@/lib/networth";
import { assetClassMeta } from "@/lib/asset-classes";
import { formatMoney, formatMoneySigned, formatMonth, formatPct } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";
import { saveBalances, deleteReport } from "../actions";

export default async function MesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const report = await getReport(supabase, id);
  if (!report) notFound();

  const [accounts, reports, plan] = await Promise.all([
    getAccounts(supabase),
    getReports(supabase),
    getActivePlan(supabase),
  ]);

  // Load every month's flows so effective balances can carry forward.
  const reportsAsc = [...reports].sort((a, b) => (a.month < b.month ? -1 : 1));
  const balancesEntries = await Promise.all(
    reportsAsc.map(async (r) => [r.id, await getBalances(supabase, r.id)] as const)
  );
  const balancesByReportId = new Map(balancesEntries);
  const effective = computeEffectiveBalances(reportsAsc, balancesByReportId);

  const balances = balancesByReportId.get(id) ?? [];

  // Greatest month strictly before this report's month.
  const prevReport = reports
    .filter((r) => r.month < report.month)
    .sort((a, b) => (a.month < b.month ? 1 : -1))[0];

  const effThis = effective.get(id) ?? new Map<string, number>();
  const effPrev = prevReport
    ? effective.get(prevReport.id) ?? new Map<string, number>()
    : new Map<string, number>();
  const allocations = plan ? await getAllocations(supabase, plan.id) : [];

  const balanceByAccount = new Map(balances.map((b) => [b.account_id, b]));
  const targetByAccount = new Map(allocations.map((a) => [a.account_id, a.target_pct_bps]));

  const hasPrev = Boolean(prevReport);

  const accountRows = accounts.map((account) => {
    const current = balanceByAccount.get(account.id);
    const b = current?.balance_cents ?? 0; // explicit saldo, drives the input
    const c = current?.contributed_cents ?? 0;
    const w = current?.withdrawn_cents ?? 0;
    const eff = effThis.get(account.id) ?? 0; // effective, drives stats/%
    const prevEff = effPrev.get(account.id) ?? 0;
    // Investment result: effective − prevEffective − contributed + withdrawn.
    const result = eff - prevEff - c + w;
    const targetBps = targetByAccount.get(account.id) ?? 0;
    return { account, b, c, w, eff, result, targetBps };
  });

  const totalBalance = accountRows.reduce((s, r) => s + r.eff, 0);
  const totalContributed = accountRows.reduce((s, r) => s + r.c, 0);
  const totalWithdrawn = accountRows.reduce((s, r) => s + r.w, 0);
  const totalResult = accountRows.reduce((s, r) => s + r.result, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Mês"
        title={formatMonth(report.month)}
        description="Registre o saldo de fim de mês, aportes e retiradas de cada aplicação."
      />

      <form action={saveBalances} className="space-y-6">
        <input type="hidden" name="report_id" value={report.id} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Patrimônio total"
            value={formatMoney(totalBalance)}
            icon={<Wallet className="size-4" />}
          />
          <Stat
            label="Aportes"
            value={formatMoney(totalContributed)}
            icon={<ArrowUpToLine className="size-4" />}
          />
          <Stat
            label="Retiradas"
            value={formatMoney(totalWithdrawn)}
            icon={<ArrowDownToLine className="size-4" />}
          />
          <Stat
            label="Resultado do mês"
            value={hasPrev ? formatMoneySigned(totalResult) : "—"}
            sub={hasPrev ? "vs mês anterior" : "Sem mês anterior"}
            tone={hasPrev ? (totalResult >= 0 ? "positive" : "negative") : "default"}
            icon={<TrendingUp className="size-4" />}
          />
        </div>

        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Aplicação</TH>
                <TH className="text-right">Saldo</TH>
                <TH className="text-right">Aporte</TH>
                <TH className="text-right">Retirada</TH>
                <TH className="text-right">Resultado</TH>
                <TH className="text-right">% atual / alvo</TH>
              </TR>
            </THead>
            <tbody>
              {accountRows.map(({ account, b, c, w, eff, result, targetBps }) => {
                const meta = assetClassMeta(account.asset_class);
                const currentPct = totalBalance > 0 ? eff / totalBalance : 0;
                const targetPct = targetBps / 10000;
                return (
                  <TR key={account.id}>
                    <TD>
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                        {account.name}
                      </span>
                      <span className="block pl-[18px] text-xs text-ink-faint">
                        {meta.label}
                      </span>
                    </TD>
                    <TD className="text-right">
                      <MoneyInput
                        name={`bal_${account.id}`}
                        defaultValue={b ? (b / 100).toString() : ""}
                        className="w-32"
                      />
                    </TD>
                    <TD className="text-right">
                      <MoneyInput
                        name={`contrib_${account.id}`}
                        defaultValue={c ? (c / 100).toString() : ""}
                        className="w-32"
                      />
                    </TD>
                    <TD className="text-right">
                      <MoneyInput
                        name={`wd_${account.id}`}
                        defaultValue={w ? (w / 100).toString() : ""}
                        className="w-32"
                      />
                    </TD>
                    <TD className="tnum text-right">
                      {hasPrev ? (
                        <span
                          className={
                            result >= 0
                              ? "text-[color:var(--color-positive)]"
                              : "text-[color:var(--color-negative)]"
                          }
                        >
                          {formatMoneySigned(result)}
                        </span>
                      ) : (
                        <span className="text-ink-faint">—</span>
                      )}
                    </TD>
                    <TD className="tnum text-right text-xs text-ink-soft">
                      {formatPct(currentPct)}{" "}
                      <span className="text-ink-faint">/ {formatPct(targetPct)}</span>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        </Card>

        <div className="max-w-2xl">
          <Field label="Observações" htmlFor="note">
            <Textarea id="note" name="note" defaultValue={report.note ?? ""} />
          </Field>
        </div>

        <SubmitButton>Salvar saldos</SubmitButton>
      </form>

      <div className="max-w-2xl space-y-2 border-t border-line pt-6">
        <form action={deleteReport}>
          <input type="hidden" name="id" value={report.id} />
          <SubmitButton variant="danger" size="sm">
            Excluir mês
          </SubmitButton>
        </form>
        <p className="text-xs text-ink-faint">
          A exclusão é permanente e remove todos os saldos registrados neste mês.
        </p>
      </div>
    </div>
  );
}
