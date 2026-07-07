/**
 * Adventures capital-flow projection.
 *
 * Turns the event tables (inflows, liabilities, deployments) plus the plan's
 * monthly withdrawal into a month-by-month runway. The headline metric is the
 * monthly RENDIMENTO (income earned on deployed capital) — as tranches get
 * deployed over time the earning base grows, so the monthly income ramps up.
 * Cash flow is tracked too (secondary): inflows land gross, IR is paid the
 * following month (M+1), debts are settled lump-sum, deployments move cash into
 * investments.
 *
 * Pure and deterministic: the caller passes the start month (no Date.now here).
 */

export interface InflowEvent {
  grossCents: number;
  irCents: number;
  /** Realized date wins over the expected date once the money is in. */
  expectedDate: string; // YYYY-MM-DD
  receivedDate?: string | null;
  status: "previsto" | "recebido" | "cancelado";
}

export interface LiabilityEvent {
  principalCents: number;
  dueDate?: string | null;
  settledDate?: string | null;
  status: "em_aberto" | "quitado" | "cancelado";
}

export interface DeploymentEvent {
  amountCents: number;
  plannedDate: string;
  executedDate?: string | null;
  status: "planejado" | "aplicado" | "resgatado" | "cancelado";
}

export interface ProjectionInput {
  /** First month of the runway, "YYYY-MM" or "YYYY-MM-DD". */
  startMonth: string;
  /** How many months to project (inclusive of the start month). */
  horizonMonths: number;
  /** Cash already sitting uncommitted at the start (cents). */
  openingCashCents: number;
  /** Capital already deployed at the start (cents). */
  openingDeployedCents: number;
  inflows: InflowEvent[];
  liabilities: LiabilityEvent[];
  deployments: DeploymentEvent[];
  /** Living-expense withdrawal per month (cents), e.g. the 4% rule / 12. */
  monthlyWithdrawalCents: number;
  /** Nominal return on deployed capital (bps a.a.) — drives the monthly rendimento. */
  deployedReturnBps?: number;
  /** Cash floor to flag a liquidity squeeze (cents). Default 0. */
  cashFloorCents?: number;
}

export interface ProjectionMonth {
  month: string; // YYYY-MM-01
  // Rendimento (the star): income earned on deployed capital this month.
  deployedIncomeCents: number;
  deployedBalanceCents: number; // deployed capital at month end (incl. income)
  monthlyYieldBps: number; // income / opening deployed, in bps
  // Cash flow (secondary).
  openingCashCents: number;
  inflowGrossCents: number;
  irProvisionedCents: number; // IR accrued on this month's inflows (memo)
  irPaidCents: number; // IR actually leaving cash this month (from M-1 inflows)
  debtPaidCents: number;
  deployedCents: number; // cash moved into investments this month
  withdrawalCents: number;
  closingCashCents: number;
  // Balance sheet.
  outstandingDebtCents: number;
  outstandingIrCents: number;
  netWorthCents: number; // cash + deployed − debt − IR owed
  liquidityShort: boolean;
}

export interface ProjectionResult {
  months: ProjectionMonth[];
  firstShortfallMonth: string | null;
  minCashCents: number;
  totalIncomeCents: number; // cumulative rendimento over the horizon
  endingNetWorthCents: number;
}

/** "2026-07-02" | "2026-07" → "2026-07". */
function monthKey(date: string): string {
  return date.slice(0, 7);
}

/** Add n months to a "YYYY-MM" key, returning "YYYY-MM". */
function addMonths(key: string, n: number): string {
  const [y, m] = key.split("-").map(Number);
  const zero = y * 12 + (m - 1) + n;
  const yy = Math.floor(zero / 12);
  const mm = (zero % 12) + 1;
  return `${yy}-${String(mm).padStart(2, "0")}`;
}

function inflowMonth(e: InflowEvent): string {
  return monthKey(e.receivedDate ?? e.expectedDate);
}
function liabilityMonth(e: LiabilityEvent): string | null {
  const d = e.settledDate ?? e.dueDate;
  return d ? monthKey(d) : null;
}
function deploymentMonth(e: DeploymentEvent): string {
  return monthKey(e.executedDate ?? e.plannedDate);
}

export function projectCapital(input: ProjectionInput): ProjectionResult {
  const start = monthKey(input.startMonth);
  const floor = input.cashFloorCents ?? 0;
  const monthlyReturn = (input.deployedReturnBps ?? 0) / 10000 / 12;

  // Inflows: gross lands in the effective month; IR is paid the FOLLOWING month.
  const grossBy = new Map<string, number>();
  const irProvBy = new Map<string, number>();
  const irPaidBy = new Map<string, number>();
  for (const e of input.inflows) {
    if (e.status === "cancelado") continue;
    const k = inflowMonth(e);
    grossBy.set(k, (grossBy.get(k) ?? 0) + e.grossCents);
    irProvBy.set(k, (irProvBy.get(k) ?? 0) + e.irCents);
    const payK = addMonths(k, 1);
    irPaidBy.set(payK, (irPaidBy.get(payK) ?? 0) + e.irCents);
  }

  // Debt settlements (lump-sum) bucketed by their effective month.
  const debtBy = new Map<string, number>();
  let unscheduledDebt = 0;
  for (const e of input.liabilities) {
    if (e.status === "cancelado") continue;
    if (e.status === "quitado") {
      if (e.settledDate) {
        const k = monthKey(e.settledDate);
        debtBy.set(k, (debtBy.get(k) ?? 0) + e.principalCents);
      }
      continue;
    }
    const k = liabilityMonth(e);
    if (k) debtBy.set(k, (debtBy.get(k) ?? 0) + e.principalCents);
    else unscheduledDebt += e.principalCents; // no date → outstanding, unscheduled
  }

  const deployBy = new Map<string, number>();
  for (const e of input.deployments) {
    if (e.status === "cancelado") continue;
    const k = deploymentMonth(e);
    deployBy.set(k, (deployBy.get(k) ?? 0) + e.amountCents);
  }

  let outstandingDebt = input.liabilities
    .filter((e) => e.status === "em_aberto")
    .reduce((s, e) => s + e.principalCents, 0);

  let cash = input.openingCashCents;
  let deployed = input.openingDeployedCents;
  let outstandingIr = 0;

  const months: ProjectionMonth[] = [];
  let firstShortfall: string | null = null;
  let minCash = cash;
  let totalIncome = 0;

  for (let i = 0; i < input.horizonMonths; i++) {
    const key = addMonths(start, i);
    const monthISO = `${key}-01`;

    // Rendimento accrues on the opening deployed balance, then new deploys land.
    const openingDeployed = deployed;
    const income = Math.round(openingDeployed * monthlyReturn);
    const deployedThis = deployBy.get(key) ?? 0;
    deployed = openingDeployed + income + deployedThis;
    totalIncome += income;

    const opening = cash;
    const gross = grossBy.get(key) ?? 0;
    const irProvisioned = irProvBy.get(key) ?? 0;
    const irPaid = irPaidBy.get(key) ?? 0;
    const debtPaid = debtBy.get(key) ?? 0;
    const withdrawal = input.monthlyWithdrawalCents;

    cash = opening + gross - irPaid - debtPaid - deployedThis - withdrawal;
    outstandingDebt = Math.max(0, outstandingDebt - debtPaid);
    outstandingIr = Math.max(0, outstandingIr + irProvisioned - irPaid);

    const netWorth = cash + deployed - outstandingDebt - unscheduledDebt - outstandingIr;
    const short = cash < floor;
    if (short && firstShortfall === null) firstShortfall = monthISO;
    if (cash < minCash) minCash = cash;

    months.push({
      month: monthISO,
      deployedIncomeCents: income,
      deployedBalanceCents: deployed,
      monthlyYieldBps: openingDeployed > 0 ? Math.round((income / openingDeployed) * 10000) : 0,
      openingCashCents: opening,
      inflowGrossCents: gross,
      irProvisionedCents: irProvisioned,
      irPaidCents: irPaid,
      debtPaidCents: debtPaid,
      deployedCents: deployedThis,
      withdrawalCents: withdrawal,
      closingCashCents: cash,
      outstandingDebtCents: outstandingDebt + unscheduledDebt,
      outstandingIrCents: outstandingIr,
      netWorthCents: netWorth,
      liquidityShort: short,
    });
  }

  return {
    months,
    firstShortfallMonth: firstShortfall,
    minCashCents: minCash,
    totalIncomeCents: totalIncome,
    endingNetWorthCents: months.length
      ? months[months.length - 1].netWorthCents
      : cash + deployed,
  };
}
