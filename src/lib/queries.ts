import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Account,
  AccountBalance,
  MonthlyReport,
  Plan,
  PlanAllocation,
  Inflow,
  Liability,
  Deployment,
  Database,
} from "@/lib/supabase/types";
import type { Position } from "@/lib/strategy";
import { computeEffectiveBalances } from "@/lib/networth";

type DB = SupabaseClient<Database>;

export async function getAccounts(db: DB, includeInactive = false): Promise<Account[]> {
  let q = db.from("accounts").select("*").order("asset_class").order("name");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data } = await q;
  return (data as Account[]) ?? [];
}

export async function getAccount(db: DB, id: string): Promise<Account | null> {
  const { data } = await db.from("accounts").select("*").eq("id", id).maybeSingle();
  return (data as Account) ?? null;
}

export async function getPlans(db: DB): Promise<Plan[]> {
  const { data } = await db
    .from("plans")
    .select("*")
    .order("status")
    .order("created_at", { ascending: false });
  return (data as Plan[]) ?? [];
}

export async function getPlan(db: DB, id: string): Promise<Plan | null> {
  const { data } = await db.from("plans").select("*").eq("id", id).maybeSingle();
  return (data as Plan) ?? null;
}

/** The 'active' plan, or the most recent one if none is marked active. */
export async function getActivePlan(db: DB): Promise<Plan | null> {
  const { data: active } = await db
    .from("plans")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (active) return active as Plan;
  const { data } = await db
    .from("plans")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Plan) ?? null;
}

export async function getAllocations(db: DB, planId: string): Promise<PlanAllocation[]> {
  const { data } = await db.from("plan_allocations").select("*").eq("plan_id", planId);
  return (data as PlanAllocation[]) ?? [];
}

export async function getReports(db: DB): Promise<MonthlyReport[]> {
  const { data } = await db.from("monthly_reports").select("*").order("month", { ascending: false });
  return (data as MonthlyReport[]) ?? [];
}

export async function getReport(db: DB, id: string): Promise<MonthlyReport | null> {
  const { data } = await db.from("monthly_reports").select("*").eq("id", id).maybeSingle();
  return (data as MonthlyReport) ?? null;
}

export async function getLatestReport(db: DB): Promise<MonthlyReport | null> {
  const { data } = await db
    .from("monthly_reports")
    .select("*")
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as MonthlyReport) ?? null;
}

export async function getInflows(db: DB): Promise<Inflow[]> {
  const { data } = await db.from("inflows").select("*").order("expected_date");
  return (data as Inflow[]) ?? [];
}

export async function getLiabilities(db: DB): Promise<Liability[]> {
  const { data } = await db.from("liabilities").select("*").order("due_date", { nullsFirst: false });
  return (data as Liability[]) ?? [];
}

export async function getDeployments(db: DB): Promise<Deployment[]> {
  const { data } = await db.from("deployments").select("*").order("planned_date");
  return (data as Deployment[]) ?? [];
}

export async function getBalances(db: DB, reportId: string): Promise<AccountBalance[]> {
  const { data } = await db.from("account_balances").select("*").eq("report_id", reportId);
  return (data as AccountBalance[]) ?? [];
}

/**
 * Build current positions from effective balances + the plan's target weights.
 * Accounts with no recorded balance are treated as zero so they still surface
 * as under-allocated targets. `balanceByAccount` maps account id → effective
 * balance in cents (see getCurrentBalances / computeEffectiveBalances).
 */
export function buildPositions(
  accounts: Account[],
  allocations: PlanAllocation[],
  balanceByAccount: Map<string, number>
): Position[] {
  const targetByAccount = new Map(allocations.map((a) => [a.account_id, a.target_pct_bps]));
  return accounts.map((account) => ({
    account,
    balanceCents: balanceByAccount.get(account.id) ?? 0,
    targetPctBps: targetByAccount.get(account.id) ?? 0,
  }));
}

/**
 * The current portfolio: effective balance per account as of the latest month,
 * carrying aportes/retiradas forward when an explicit saldo wasn't recorded.
 */
export async function getCurrentBalances(
  db: DB
): Promise<{ report: MonthlyReport | null; balanceByAccount: Map<string, number> }> {
  const reports = await getReports(db); // desc by month
  if (reports.length === 0) return { report: null, balanceByAccount: new Map() };

  const reportsAsc = [...reports].reverse();
  const entries = await Promise.all(
    reportsAsc.map(async (r) => [r.id, await getBalances(db, r.id)] as const)
  );
  const balancesByReportId = new Map(entries);
  const perReport = computeEffectiveBalances(reportsAsc, balancesByReportId);

  const latest = reports[0];
  return { report: latest, balanceByAccount: perReport.get(latest.id) ?? new Map() };
}
