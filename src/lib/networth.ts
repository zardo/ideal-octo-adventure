import type { AccountBalance } from "@/lib/supabase/types";

export type FlowRow = Pick<
  AccountBalance,
  "account_id" | "balance_cents" | "contributed_cents" | "withdrawn_cents"
>;

/**
 * Effective end-of-month balance per account, per report.
 *
 * The month sheet lets you record three things per account: the actual saldo
 * (balance read from the broker), aportes (contributions) and retiradas
 * (withdrawals). When you enter an explicit saldo we trust it. When you don't —
 * e.g. you're just simulating aportes month over month — we carry the previous
 * month's effective balance forward and apply that month's net flow
 * (aportes − retiradas). This way patrimônio and the withdrawal engine reflect
 * a pure aportes/retiradas simulation without forcing you to type a saldo.
 *
 * `reportsAsc` MUST be ordered oldest → newest.
 * Returns a map of reportId → (accountId → effective balance in cents).
 */
export function computeEffectiveBalances(
  reportsAsc: { id: string }[],
  balancesByReportId: Map<string, FlowRow[]>
): Map<string, Map<string, number>> {
  const perReport = new Map<string, Map<string, number>>();
  const running = new Map<string, number>(); // accountId → effective balance so far

  for (const report of reportsAsc) {
    const rows = balancesByReportId.get(report.id) ?? [];
    for (const row of rows) {
      if (row.balance_cents > 0) {
        // Explicit saldo anchors the running balance.
        running.set(row.account_id, row.balance_cents);
      } else if (row.contributed_cents !== 0 || row.withdrawn_cents !== 0) {
        // No saldo, but there's a flow: carry forward + net flow.
        const prev = running.get(row.account_id) ?? 0;
        running.set(row.account_id, prev + row.contributed_cents - row.withdrawn_cents);
      }
      // else: empty row → keep prior running balance (carry forward).
    }
    // Snapshot the running state as of this month.
    perReport.set(report.id, new Map(running));
  }

  return perReport;
}

/** Sum of a report's effective balances. */
export function totalEffective(map: Map<string, number> | undefined): number {
  if (!map) return 0;
  let sum = 0;
  for (const value of map.values()) sum += value;
  return sum;
}
