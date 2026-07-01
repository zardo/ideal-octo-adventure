import { notFound } from "next/navigation";
import { Wallet, ArrowDownToLine, TrendingUp, Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPlan, getAccounts, getAllocations } from "@/lib/queries";
import { assetClassMeta } from "@/lib/asset-classes";
import { formatMoney, formatMoneyCompact, formatBps } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";
import { AllocationBar } from "@/components/ui/allocation-bar";
import { SubmitButton } from "@/components/ui/submit-button";
import { PlanForm } from "@/components/planning/plan-form";
import { updatePlan, deletePlan, setActivePlan, saveAllocations } from "../actions";
import type { PlanStatus } from "@/lib/supabase/types";

const STATUS_LABEL: Record<PlanStatus, string> = {
  active: "Ativo",
  draft: "Rascunho",
  archived: "Arquivado",
};

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const plan = await getPlan(supabase, id);
  if (!plan) notFound();

  const [accounts, allocations] = await Promise.all([
    getAccounts(supabase),
    getAllocations(supabase, id),
  ]);

  const bpsByAccount = new Map(allocations.map((a) => [a.account_id, a.target_pct_bps]));

  // Projection (based on saved target weights).
  const annualWithdrawal = (plan.total_capital_cents * plan.withdrawal_rate_bps) / 10000;
  const monthlyWithdrawal = annualWithdrawal / 12;
  const weightedReturnBps = accounts.reduce((sum, account) => {
    const bps = bpsByAccount.get(account.id) ?? 0;
    return sum + (bps / 10000) * account.expected_return_annual_bps;
  }, 0);
  const projectedAnnualReturnCents = (plan.total_capital_cents * weightedReturnBps) / 10000;
  const netAnnualCents = projectedAnnualReturnCents - annualWithdrawal;

  const totalBps = accounts.reduce((sum, account) => sum + (bpsByAccount.get(account.id) ?? 0), 0);

  const segments = accounts
    .map((account) => {
      const bps = bpsByAccount.get(account.id) ?? 0;
      return { label: account.name, pct: bps / 10000, hex: assetClassMeta(account.asset_class).hex };
    })
    .filter((s) => s.pct > 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Plano"
        title={plan.name}
        description={`Status: ${STATUS_LABEL[plan.status]} · Retirada ${formatBps(plan.withdrawal_rate_bps)} a.a.`}
        actions={
          plan.status !== "active" ? (
            <form action={setActivePlan}>
              <input type="hidden" name="id" value={plan.id} />
              <SubmitButton variant="secondary" size="sm">
                Tornar ativo
              </SubmitButton>
            </form>
          ) : (
            <Badge tone="positive">Ativo</Badge>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Capital"
          value={formatMoneyCompact(plan.total_capital_cents)}
          sub={formatMoney(plan.total_capital_cents)}
          icon={<Wallet className="size-4" />}
        />
        <Stat
          label="Retirada mensal"
          value={formatMoney(monthlyWithdrawal)}
          sub={`${formatMoney(annualWithdrawal)} / ano`}
          icon={<ArrowDownToLine className="size-4" />}
        />
        <Stat
          label="Retorno esperado"
          value={formatBps(weightedReturnBps)}
          sub="Ponderado pela alocação-alvo"
          tone="positive"
          icon={<TrendingUp className="size-4" />}
        />
        <Stat
          label="Resultado projetado − retiradas"
          value={formatMoney(netAnnualCents)}
          sub="ao ano"
          tone={netAnnualCents >= 0 ? "positive" : "negative"}
          icon={<Scale className="size-4" />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Alocação-alvo</CardTitle>
          <CardDescription>
            Defina o percentual de cada aplicação. A soma deve fechar em 100%.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={saveAllocations} className="space-y-4">
            <input type="hidden" name="plan_id" value={plan.id} />
            <Table>
              <THead>
                <tr>
                  <TH>Aplicação</TH>
                  <TH className="text-right">Retorno esp.</TH>
                  <TH className="text-right">% alvo</TH>
                  <TH className="text-right">Valor alvo</TH>
                </tr>
              </THead>
              <tbody>
                {accounts.map((account) => {
                  const bps = bpsByAccount.get(account.id) ?? 0;
                  const meta = assetClassMeta(account.asset_class);
                  const targetValueCents = (plan.total_capital_cents * bps) / 10000;
                  return (
                    <TR key={account.id}>
                      <TD>
                        <span className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                          <span className="font-medium text-ink">{account.name}</span>
                          <span className="text-xs text-ink-faint">{meta.label}</span>
                        </span>
                      </TD>
                      <TD className="tnum text-right text-ink-soft">
                        {formatBps(account.expected_return_annual_bps)}
                      </TD>
                      <TD className="text-right">
                        <Input
                          name={`alloc_${account.id}`}
                          type="number"
                          step="0.1"
                          defaultValue={bps ? bps / 100 : ""}
                          className="ml-auto w-24 text-right"
                        />
                      </TD>
                      <TD className="tnum text-right text-ink-soft">
                        {formatMoney(targetValueCents)}
                      </TD>
                    </TR>
                  );
                })}
                {accounts.length === 0 && (
                  <TR>
                    <TD colSpan={4} className="text-center text-sm text-ink-faint">
                      Cadastre aplicações para definir a alocação-alvo.
                    </TD>
                  </TR>
                )}
              </tbody>
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-ink-soft">
                <span>Soma alvo:</span>
                {totalBps === 10000 ? (
                  <Badge tone="positive">100%</Badge>
                ) : (
                  <Badge tone="warning">
                    Soma {formatBps(totalBps)} — ajuste para 100%
                  </Badge>
                )}
              </div>
              <SubmitButton>Salvar alocação</SubmitButton>
            </div>
          </form>

          {segments.length > 0 && <AllocationBar segments={segments} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configurações do plano</CardTitle>
          <CardDescription>Capital, regra de retirada e status.</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <PlanForm plan={plan} action={updatePlan} />
        </CardContent>
      </Card>

      <form action={deletePlan}>
        <input type="hidden" name="id" value={plan.id} />
        <SubmitButton variant="danger" size="sm">
          Excluir plano
        </SubmitButton>
      </form>
    </div>
  );
}
