import { TrendingUp, Wallet, Landmark, ArrowDownUp, Receipt, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getActivePlan,
  getPlans,
  getAccounts,
  getAllocations,
  getInflows,
  getLiabilities,
  getDeployments,
} from "@/lib/queries";
import { withdrawalTarget } from "@/lib/strategy";
import { projectCapital } from "@/lib/projection";
import {
  formatMoney,
  formatMoneyCompact,
  formatBps,
  formatMonthShort,
  formatDate,
  currentMonthISO,
  todayISO,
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
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";
import {
  createInflow,
  markInflowReceived,
  deleteInflow,
  createLiability,
  markLiabilitySettled,
  deleteLiability,
  createDeployment,
  markDeploymentExecuted,
  deleteDeployment,
  deployFromPlan,
} from "./actions";

const HORIZON_MONTHS = 18;

export default async function CapitalPage() {
  const supabase = await createClient();
  const [plan, plans, accounts, inflows, liabilities, deployments] = await Promise.all([
    getActivePlan(supabase),
    getPlans(supabase),
    getAccounts(supabase),
    getInflows(supabase),
    getLiabilities(supabase),
    getDeployments(supabase),
  ]);

  const allocations = plan ? await getAllocations(supabase, plan.id) : [];
  const accountById = new Map(accounts.map((a) => [a.id, a]));

  // The plan's product mix defines the expected yield of deployed capital.
  const planReturnBps = allocations.reduce((sum, a) => {
    const acc = accountById.get(a.account_id);
    return acc ? sum + (a.target_pct_bps / 10000) * acc.expected_return_annual_bps : sum;
  }, 0);

  const monthlyWithdrawal = plan ? withdrawalTarget(plan, 0).monthlyCents : 0;

  const projection = projectCapital({
    startMonth: currentMonthISO(),
    horizonMonths: HORIZON_MONTHS,
    openingCashCents: 0,
    openingDeployedCents: 0,
    inflows: inflows.map((i) => ({
      grossCents: i.gross_cents,
      irCents: i.ir_cents,
      expectedDate: i.expected_date,
      receivedDate: i.received_date,
      status: i.status,
    })),
    liabilities: liabilities.map((l) => ({
      principalCents: l.principal_cents,
      dueDate: l.due_date,
      settledDate: l.settled_date,
      status: l.status,
    })),
    deployments: deployments.map((d) => ({
      amountCents: d.amount_cents,
      plannedDate: d.planned_date,
      executedDate: d.executed_date,
      status: d.status,
    })),
    monthlyWithdrawalCents: monthlyWithdrawal,
    deployedReturnBps: Math.round(planReturnBps),
  });

  const activePlans = plans.filter((p) => p.status !== "archived");
  const investAccounts = accounts.filter((a) => a.asset_class !== "caixa");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Capital"
        title="Planejamento de capital"
        description="Entradas escalonadas (líquidas de IR), passivos a liquidar e aplicações no tempo — com o rendimento mês a mês do capital aplicado."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={`Rendimento em ${HORIZON_MONTHS} meses`}
          value={formatMoneyCompact(projection.totalIncomeCents)}
          sub={`retorno do plano ${formatBps(Math.round(planReturnBps))} a.a.`}
          tone="positive"
          icon={<TrendingUp className="size-4" />}
        />
        <Stat
          label="Patrimônio líquido projetado"
          value={formatMoneyCompact(projection.endingNetWorthCents)}
          sub={`ao fim de ${HORIZON_MONTHS} meses`}
          icon={<Wallet className="size-4" />}
        />
        <Stat
          label="Passivos em aberto"
          value={formatMoneyCompact(
            liabilities.filter((l) => l.status === "em_aberto").reduce((s, l) => s + l.principal_cents, 0)
          )}
          sub={`${liabilities.filter((l) => l.status === "em_aberto").length} em aberto`}
          icon={<Landmark className="size-4" />}
        />
        <Stat
          label="Caixa mínimo"
          value={formatMoneyCompact(projection.minCashCents)}
          sub={
            projection.firstShortfallMonth
              ? `aperto em ${formatMonthShort(projection.firstShortfallMonth)}`
              : "sem aperto de liquidez"
          }
          tone={projection.firstShortfallMonth ? "negative" : "default"}
          icon={<ArrowDownUp className="size-4" />}
        />
      </div>

      {/* Projection — rendimento in the spotlight */}
      <Card>
        <CardHeader>
          <CardTitle>Projeção mês a mês</CardTitle>
          <CardDescription>
            Rendimento do capital aplicado em destaque; fluxo de caixa (entradas, IR em M+1, dívidas,
            aportes) ao lado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <TR>
                  <TH>Mês</TH>
                  <TH className="text-right">Aplicado</TH>
                  <TH className="text-right">Rendimento</TH>
                  <TH className="text-right">Entradas</TH>
                  <TH className="text-right">IR pago</TH>
                  <TH className="text-right">Dívida</TH>
                  <TH className="text-right">Aportes</TH>
                  <TH className="text-right">Caixa</TH>
                  <TH className="text-right">Patrim. líq.</TH>
                </TR>
              </THead>
              <tbody>
                {projection.months.map((m) => (
                  <TR key={m.month}>
                    <TD className="whitespace-nowrap font-medium text-ink">
                      {formatMonthShort(m.month)}
                    </TD>
                    <TD className="tnum text-right text-ink-soft">
                      {m.deployedBalanceCents > 0 ? formatMoney(m.deployedBalanceCents) : "—"}
                    </TD>
                    <TD className="tnum text-right font-semibold text-[color:var(--color-positive)]">
                      {m.deployedIncomeCents > 0 ? (
                        <>
                          {formatMoney(m.deployedIncomeCents)}
                          <span className="ml-1 text-xs font-normal text-ink-faint">
                            {formatBps(m.monthlyYieldBps)}
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </TD>
                    <TD className="tnum text-right text-ink-soft">
                      {m.inflowGrossCents > 0 ? formatMoney(m.inflowGrossCents) : "—"}
                    </TD>
                    <TD className="tnum text-right text-ink-faint">
                      {m.irPaidCents > 0 ? `−${formatMoney(m.irPaidCents)}` : "—"}
                    </TD>
                    <TD className="tnum text-right text-ink-faint">
                      {m.debtPaidCents > 0 ? `−${formatMoney(m.debtPaidCents)}` : "—"}
                    </TD>
                    <TD className="tnum text-right text-ink-faint">
                      {m.deployedCents > 0 ? formatMoney(m.deployedCents) : "—"}
                    </TD>
                    <TD
                      className={`tnum text-right ${
                        m.liquidityShort ? "text-[color:var(--color-negative)]" : "text-ink-soft"
                      }`}
                    >
                      {formatMoney(m.closingCashCents)}
                    </TD>
                    <TD className="tnum text-right font-medium text-ink">
                      {formatMoney(m.netWorthCents)}
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Recebíveis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="size-4 text-ink-soft" /> Recebíveis
          </CardTitle>
          <CardDescription>Entradas de capital e o IR incidente (pago no mês seguinte).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {inflows.length > 0 && (
            <Table>
              <THead>
                <TR>
                  <TH>Descrição</TH>
                  <TH className="text-right">Bruto</TH>
                  <TH className="text-right">IR</TH>
                  <TH className="text-right">Líquido</TH>
                  <TH>Data</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Ações</TH>
                </TR>
              </THead>
              <tbody>
                {inflows.map((i) => (
                  <TR key={i.id}>
                    <TD className="text-ink">{i.label}</TD>
                    <TD className="tnum text-right text-ink-soft">{formatMoney(i.gross_cents)}</TD>
                    <TD className="tnum text-right text-ink-faint">
                      {i.ir_cents > 0 ? `−${formatMoney(i.ir_cents)}` : "—"}
                    </TD>
                    <TD className="tnum text-right font-medium text-ink">
                      {formatMoney(i.gross_cents - i.ir_cents)}
                    </TD>
                    <TD className="whitespace-nowrap text-ink-soft">
                      {formatDate(i.received_date ?? i.expected_date)}
                    </TD>
                    <TD>
                      <Badge tone={i.status === "recebido" ? "positive" : "neutral"}>
                        {i.status}
                      </Badge>
                    </TD>
                    <TD className="text-right">
                      <div className="flex justify-end gap-1">
                        {i.status !== "recebido" && (
                          <form action={markInflowReceived}>
                            <input type="hidden" name="id" value={i.id} />
                            <SubmitButton variant="ghost" size="sm">
                              Recebido
                            </SubmitButton>
                          </form>
                        )}
                        <form action={deleteInflow}>
                          <input type="hidden" name="id" value={i.id} />
                          <SubmitButton variant="ghost" size="sm">
                            Excluir
                          </SubmitButton>
                        </form>
                      </div>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          )}

          <form
            action={createInflow}
            className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <Field label="Descrição" htmlFor="in_label" className="lg:col-span-2">
              <Input id="in_label" name="label" required placeholder="Ex.: Tranche 2" />
            </Field>
            <Field label="Bruto" htmlFor="in_gross">
              <MoneyInput id="in_gross" name="gross" />
            </Field>
            <Field label="IR" htmlFor="in_ir">
              <MoneyInput id="in_ir" name="ir" />
            </Field>
            <Field label="Data prevista" htmlFor="in_date">
              <Input id="in_date" name="expected_date" type="date" defaultValue={todayISO()} />
            </Field>
            <Field label="Status" htmlFor="in_status">
              <Select id="in_status" name="status" defaultValue="previsto">
                <option value="previsto">Previsto</option>
                <option value="recebido">Recebido</option>
              </Select>
            </Field>
            <div className="flex items-end lg:col-span-6">
              <SubmitButton size="sm">
                <Plus className="size-4" /> Adicionar recebível
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Passivos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Landmark className="size-4 text-ink-soft" /> Passivos
          </CardTitle>
          <CardDescription>Empréstimos a liquidar (quitação em parcela única).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {liabilities.length > 0 && (
            <Table>
              <THead>
                <TR>
                  <TH>Descrição</TH>
                  <TH className="text-right">Saldo</TH>
                  <TH className="text-right">Custo a.a.</TH>
                  <TH>Vencimento</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Ações</TH>
                </TR>
              </THead>
              <tbody>
                {liabilities.map((l) => (
                  <TR key={l.id}>
                    <TD className="text-ink">{l.label}</TD>
                    <TD className="tnum text-right text-ink-soft">{formatMoney(l.principal_cents)}</TD>
                    <TD className="tnum text-right text-ink-faint">
                      {l.interest_rate_bps > 0 ? formatBps(l.interest_rate_bps) : "—"}
                    </TD>
                    <TD className="whitespace-nowrap text-ink-soft">
                      {l.settled_date ? formatDate(l.settled_date) : l.due_date ? formatDate(l.due_date) : "—"}
                    </TD>
                    <TD>
                      <Badge tone={l.status === "quitado" ? "positive" : "warning"}>{l.status}</Badge>
                    </TD>
                    <TD className="text-right">
                      <div className="flex justify-end gap-1">
                        {l.status === "em_aberto" && (
                          <form action={markLiabilitySettled}>
                            <input type="hidden" name="id" value={l.id} />
                            <SubmitButton variant="ghost" size="sm">
                              Quitado
                            </SubmitButton>
                          </form>
                        )}
                        <form action={deleteLiability}>
                          <input type="hidden" name="id" value={l.id} />
                          <SubmitButton variant="ghost" size="sm">
                            Excluir
                          </SubmitButton>
                        </form>
                      </div>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          )}

          <form
            action={createLiability}
            className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Field label="Descrição" htmlFor="li_label" className="lg:col-span-2">
              <Input id="li_label" name="label" required placeholder="Ex.: Empréstimo X" />
            </Field>
            <Field label="Saldo devedor" htmlFor="li_principal">
              <MoneyInput id="li_principal" name="principal" />
            </Field>
            <Field label="Custo (% a.a.)" htmlFor="li_interest">
              <Input id="li_interest" name="interest_pct" type="number" step="0.1" defaultValue="0" />
            </Field>
            <Field label="Vencimento" htmlFor="li_due">
              <Input id="li_due" name="due_date" type="date" />
            </Field>
            <div className="flex items-end lg:col-span-5">
              <SubmitButton size="sm">
                <Plus className="size-4" /> Adicionar passivo
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Aplicações planejadas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowDownUp className="size-4 text-ink-soft" /> Aplicações planejadas
          </CardTitle>
          <CardDescription>
            Distribua o caixa em produtos ao longo do tempo. Use um plano para fatiar de uma vez.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Deploy from a plan */}
          <form
            action={deployFromPlan}
            className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-surface-muted p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Field label="Plano" htmlFor="dp_plan">
              <Select id="dp_plan" name="plan_id" defaultValue={plan?.id ?? ""}>
                {activePlans.length === 0 && <option value="">Nenhum plano</option>}
                {activePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Valor a aplicar" htmlFor="dp_amount">
              <MoneyInput id="dp_amount" name="amount" />
            </Field>
            <Field label="Data" htmlFor="dp_date">
              <Input id="dp_date" name="planned_date" type="date" defaultValue={todayISO()} />
            </Field>
            <div className="flex items-end">
              <SubmitButton size="sm" variant="secondary">
                Fatiar pelo plano
              </SubmitButton>
            </div>
          </form>

          {deployments.length > 0 && (
            <Table>
              <THead>
                <TR>
                  <TH>Produto</TH>
                  <TH className="text-right">Valor</TH>
                  <TH>Data</TH>
                  <TH>Carência</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Ações</TH>
                </TR>
              </THead>
              <tbody>
                {deployments.map((d) => {
                  const acc = d.account_id ? accountById.get(d.account_id) : null;
                  return (
                    <TR key={d.id}>
                      <TD className="text-ink">{acc?.name ?? d.label ?? "—"}</TD>
                      <TD className="tnum text-right text-ink-soft">{formatMoney(d.amount_cents)}</TD>
                      <TD className="whitespace-nowrap text-ink-soft">
                        {formatDate(d.executed_date ?? d.planned_date)}
                      </TD>
                      <TD className="whitespace-nowrap text-ink-faint">
                        {d.lockup_until ? formatDate(d.lockup_until) : "—"}
                      </TD>
                      <TD>
                        <Badge tone={d.status === "aplicado" ? "positive" : "accent"}>{d.status}</Badge>
                      </TD>
                      <TD className="text-right">
                        <div className="flex justify-end gap-1">
                          {d.status === "planejado" && (
                            <form action={markDeploymentExecuted}>
                              <input type="hidden" name="id" value={d.id} />
                              <SubmitButton variant="ghost" size="sm">
                                Aplicado
                              </SubmitButton>
                            </form>
                          )}
                          <form action={deleteDeployment}>
                            <input type="hidden" name="id" value={d.id} />
                            <SubmitButton variant="ghost" size="sm">
                              Excluir
                            </SubmitButton>
                          </form>
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
          )}

          {/* Manual deployment */}
          <form
            action={createDeployment}
            className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <Field label="Produto" htmlFor="de_account" className="lg:col-span-2">
              <Select id="de_account" name="account_id" defaultValue="">
                <option value="">— selecione —</option>
                {investAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Valor" htmlFor="de_amount">
              <MoneyInput id="de_amount" name="amount" />
            </Field>
            <Field label="Data" htmlFor="de_date">
              <Input id="de_date" name="planned_date" type="date" defaultValue={todayISO()} />
            </Field>
            <Field label="Carência" htmlFor="de_lockup">
              <Input id="de_lockup" name="lockup_until" type="date" />
            </Field>
            <div className="flex items-end lg:col-span-5">
              <SubmitButton size="sm">
                <Plus className="size-4" /> Adicionar aplicação
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
