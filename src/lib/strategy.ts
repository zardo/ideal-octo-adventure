import type { Account, Plan } from "@/lib/supabase/types";

/**
 * Adventures withdrawal engine.
 *
 * Goal: sustain ~4% a.a. withdrawals (paid monthly) while keeping the portfolio
 * close to its target allocation. The recommendation is rebalancing-aware: it
 * funds each month's cash need by trimming whatever is *overweight*, so spending
 * and rebalancing happen in the same move — and it protects a cash buffer so we
 * are never forced to sell volatile assets in a bad month.
 */

/** Months of withdrawals we like to keep parked in liquid cash. */
export const CASH_BUFFER_MONTHS = 12;

export interface Position {
  account: Account;
  balanceCents: number;
  /** Target weight from the active plan, in basis points (2500 = 25%). */
  targetPctBps: number;
}

export interface PositionAnalysis extends Position {
  currentPctBps: number;
  targetValueCents: number;
  /** balance − target. Positive = overweight (a source); negative = underweight. */
  driftCents: number;
}

export interface PortfolioAnalysis {
  totalCents: number;
  items: PositionAnalysis[];
  /** Capital-weighted expected nominal return, in bps. */
  weightedReturnBps: number;
  /** Capital-weighted liquidity, in days. */
  weightedLiquidityDays: number;
  cashCents: number;
}

export function analyzePortfolio(positions: Position[]): PortfolioAnalysis {
  const totalCents = positions.reduce((s, p) => s + p.balanceCents, 0);
  let weightedReturn = 0;
  let weightedLiquidity = 0;
  let cashCents = 0;

  const items: PositionAnalysis[] = positions.map((p) => {
    const targetValueCents = Math.round((totalCents * p.targetPctBps) / 10000);
    const currentPctBps = totalCents > 0 ? Math.round((p.balanceCents / totalCents) * 10000) : 0;
    if (totalCents > 0) {
      const w = p.balanceCents / totalCents;
      weightedReturn += w * p.account.expected_return_annual_bps;
      weightedLiquidity += w * p.account.liquidity_days;
    }
    if (p.account.is_reserve || p.account.asset_class === "caixa") {
      cashCents += p.balanceCents;
    }
    return {
      ...p,
      currentPctBps,
      targetValueCents,
      driftCents: p.balanceCents - targetValueCents,
    };
  });

  return {
    totalCents,
    items,
    weightedReturnBps: Math.round(weightedReturn),
    weightedLiquidityDays: Math.round(weightedLiquidity),
    cashCents,
  };
}

export interface WithdrawalTarget {
  annualCents: number;
  monthlyCents: number;
  basisCents: number;
  basisLabel: string;
}

/**
 * The monthly withdrawal amount under the plan's rule.
 * `basis = 'initial'` → fixed 4% of the planned capital (the classic rule, optionally
 * inflation-adjusted via `inflationFactor`). `basis = 'current'` → 4% of today's portfolio.
 */
export function withdrawalTarget(
  plan: Plan,
  currentPortfolioCents: number,
  inflationFactor = 1
): WithdrawalTarget {
  const usingCurrent = plan.withdrawal_basis === "current";
  const basisCents = usingCurrent ? currentPortfolioCents : plan.total_capital_cents;
  const factor = usingCurrent ? 1 : plan.inflation_adjust ? inflationFactor : 1;
  const annualCents = Math.round((basisCents * plan.withdrawal_rate_bps * factor) / 10000);
  return {
    annualCents,
    monthlyCents: Math.round(annualCents / 12),
    basisCents,
    basisLabel: usingCurrent ? "patrimônio atual" : "capital inicial planejado",
  };
}

export interface WithdrawalDraw {
  accountId: string;
  accountName: string;
  amountCents: number;
  reason: string;
}

export interface WithdrawalPlan {
  draws: WithdrawalDraw[];
  totalDrawnCents: number;
  shortfallCents: number;
  bufferFloorCents: number;
  cashAfterCents: number;
  bufferWarning: string | null;
  refillSuggestionCents: number;
}

/**
 * Recommend where to pull `amountCents` from this month.
 *
 * Order of preference:
 *   1. Overweight, liquid, non-cash positions — trimming them rebalances toward target.
 *   2. The cash buffer — but only down to a floor of CASH_BUFFER_MONTHS of spending.
 *   3. Anything else liquid, lowest expected-return first, to preserve growth assets.
 *   4. The buffer below its floor, as a last resort (flagged with a warning).
 */
export function recommendWithdrawal(
  positions: Position[],
  amountCents: number,
  monthlyWithdrawalCents: number
): WithdrawalPlan {
  const analysis = analyzePortfolio(positions);
  const bufferFloorCents = monthlyWithdrawalCents * CASH_BUFFER_MONTHS;

  const isCash = (a: Account) => a.is_reserve || a.asset_class === "caixa";

  const overweightSources = analysis.items
    .filter((p) => !isCash(p.account) && p.driftCents > 0 && p.balanceCents > 0)
    .map((p) => ({ p, cap: Math.min(p.driftCents, p.balanceCents) }))
    .sort(
      (a, b) =>
        a.p.account.liquidity_days - b.p.account.liquidity_days ||
        b.cap - a.cap
    );

  const cashSorted = analysis.items
    .filter((p) => isCash(p.account) && p.balanceCents > 0)
    .sort((a, b) => a.account.liquidity_days - b.account.liquidity_days);

  const otherSources = analysis.items
    .filter((p) => !isCash(p.account) && p.driftCents <= 0 && p.balanceCents > 0)
    .sort(
      (a, b) =>
        a.account.liquidity_days - b.account.liquidity_days ||
        a.account.expected_return_annual_bps - b.account.expected_return_annual_bps
    );

  const cashTotal = cashSorted.reduce((s, p) => s + p.balanceCents, 0);
  const cashDrawableAboveFloor = Math.max(0, cashTotal - bufferFloorCents);

  const draws: WithdrawalDraw[] = [];
  let remaining = amountCents;

  const take = (
    available: number,
    accountId: string,
    accountName: string,
    reason: string
  ) => {
    if (remaining <= 0 || available <= 0) return;
    const amount = Math.min(remaining, available);
    if (amount <= 0) return;
    draws.push({ accountId, accountName, amountCents: amount, reason });
    remaining -= amount;
  };

  // 1. Trim overweight positions (rebalance + fund spending in one move).
  for (const { p, cap } of overweightSources) {
    take(
      cap,
      p.account.id,
      p.account.name,
      `Acima do alvo em ${centsToReais(p.driftCents)} — vender aqui reaproxima a carteira da meta`
    );
  }

  // 2. Use cash, but only the slice above the buffer floor.
  let cashBudget = cashDrawableAboveFloor;
  for (const p of cashSorted) {
    if (remaining <= 0 || cashBudget <= 0) break;
    const avail = Math.min(p.balanceCents, cashBudget);
    const before = remaining;
    take(avail, p.account.id, p.account.name, "Caixa/liquidez acima do colchão de reserva");
    cashBudget -= before - remaining;
  }

  // 3. Other liquid positions, preserving the highest-growth assets for last.
  for (const p of otherSources) {
    take(
      p.balanceCents,
      p.account.id,
      p.account.name,
      "Posição líquida de menor retorno esperado — preserva os ativos de maior crescimento"
    );
  }

  // 4. Last resort: dip into the buffer below its floor.
  let bufferWarning: string | null = null;
  if (remaining > 0) {
    for (const p of cashSorted) {
      const alreadyDrawn = draws
        .filter((d) => d.accountId === p.account.id)
        .reduce((s, d) => s + d.amountCents, 0);
      const avail = p.balanceCents - alreadyDrawn;
      take(avail, p.account.id, p.account.name, "⚠️ Uso do colchão de reserva abaixo do piso recomendado");
    }
    if (draws.some((d) => d.reason.startsWith("⚠️"))) {
      bufferWarning =
        "A retirada deste mês consome o colchão de liquidez abaixo do piso de " +
        `${CASH_BUFFER_MONTHS} meses. Considere repor o caixa vendendo posições sobrealocadas.`;
    }
  }

  const totalDrawnCents = amountCents - Math.max(0, remaining);
  const cashDrawn = draws
    .filter((d) => cashSorted.some((c) => c.account.id === d.accountId))
    .reduce((s, d) => s + d.amountCents, 0);
  const cashAfterCents = cashTotal - cashDrawn;

  // If the buffer ends below its floor, suggest a refill from overweight slack
  // we didn't already spend.
  const refillNeeded = Math.max(0, bufferFloorCents - cashAfterCents);

  return {
    draws,
    totalDrawnCents,
    shortfallCents: Math.max(0, remaining),
    bufferFloorCents,
    cashAfterCents,
    bufferWarning,
    refillSuggestionCents: refillNeeded,
  };
}

function centsToReais(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
