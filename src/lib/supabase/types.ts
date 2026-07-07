// Hand-written database types. Keep in sync with supabase/migrations.

export type AssetClass =
  | "caixa"
  | "renda_fixa_pos"
  | "renda_fixa_pre"
  | "renda_fixa_inflacao"
  | "multimercado"
  | "acoes_br"
  | "acoes_global"
  | "fii"
  | "internacional"
  | "cripto"
  | "previdencia"
  | "outro";

export type PlanStatus = "draft" | "active" | "archived";
export type WithdrawalBasis = "initial" | "current";

export type InflowStatus = "previsto" | "recebido" | "cancelado";
export type LiabilityStatus = "em_aberto" | "quitado" | "cancelado";
export type DeploymentStatus = "planejado" | "aplicado" | "resgatado" | "cancelado";

export type Account = {
  id: string;
  name: string;
  institution: string | null;
  asset_class: AssetClass;
  expected_return_annual_bps: number;
  liquidity_days: number;
  risk_level: number;
  tax_treatment: string | null;
  is_reserve: boolean;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Plan = {
  id: string;
  name: string;
  total_capital_cents: number;
  withdrawal_rate_bps: number;
  withdrawal_basis: WithdrawalBasis;
  inflation_adjust: boolean;
  status: PlanStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type PlanAllocation = {
  id: string;
  plan_id: string;
  account_id: string;
  target_pct_bps: number;
  notes: string | null;
}

export type MonthlyReport = {
  id: string;
  month: string; // YYYY-MM-01
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type AccountBalance = {
  id: string;
  report_id: string;
  account_id: string;
  balance_cents: number;
  contributed_cents: number;
  withdrawn_cents: number;
}

export type Inflow = {
  id: string;
  label: string;
  gross_cents: number;
  ir_rate_bps: number;
  ir_cents: number;
  expected_date: string; // YYYY-MM-DD
  received_date: string | null;
  status: InflowStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Liability = {
  id: string;
  label: string;
  principal_cents: number;
  interest_rate_bps: number;
  due_date: string | null;
  settled_date: string | null;
  status: LiabilityStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Deployment = {
  id: string;
  account_id: string | null;
  plan_id: string | null;
  label: string | null;
  amount_cents: number;
  planned_date: string; // YYYY-MM-DD
  executed_date: string | null;
  lockup_until: string | null;
  status: DeploymentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
}

type TableDef<T> = {
  Row: T;
  Insert: Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<Profile>;
      accounts: TableDef<Account>;
      plans: TableDef<Plan>;
      plan_allocations: TableDef<PlanAllocation>;
      monthly_reports: TableDef<MonthlyReport>;
      account_balances: TableDef<AccountBalance>;
      inflows: TableDef<Inflow>;
      liabilities: TableDef<Liability>;
      deployments: TableDef<Deployment>;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
