"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAllocations } from "@/lib/queries";
import { parseMoneyInput, todayISO } from "@/lib/format";
import type { InflowStatus } from "@/lib/supabase/types";

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
function dateOrNull(value: FormDataEntryValue | null): string | null {
  const s = String(value ?? "").trim();
  return s === "" ? null : s.slice(0, 10);
}

function refresh() {
  revalidatePath("/capital");
  revalidatePath("/");
}

// --- Inflows (recebíveis) -------------------------------------------------
export async function createInflow(formData: FormData) {
  const supabase = await createClient();
  const gross = parseMoneyInput(String(formData.get("gross") ?? ""));
  const ir = Math.min(parseMoneyInput(String(formData.get("ir") ?? "")), gross);
  const expected = dateOrNull(formData.get("expected_date")) ?? todayISO();
  const status = (String(formData.get("status") || "previsto")) as InflowStatus;

  await supabase.from("inflows").insert({
    label: String(formData.get("label") || "Recebível"),
    gross_cents: gross,
    ir_cents: ir,
    ir_rate_bps: gross > 0 ? Math.round((ir / gross) * 10000) : 0,
    expected_date: expected,
    received_date: status === "recebido" ? expected : null,
    status,
    notes: emptyToNull(String(formData.get("notes") ?? "")),
  });
  refresh();
}

export async function markInflowReceived(formData: FormData) {
  const supabase = await createClient();
  await supabase
    .from("inflows")
    .update({ status: "recebido", received_date: todayISO() })
    .eq("id", String(formData.get("id")));
  refresh();
}

export async function deleteInflow(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("inflows").delete().eq("id", String(formData.get("id")));
  refresh();
}

// --- Liabilities (passivos) ----------------------------------------------
export async function createLiability(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("liabilities").insert({
    label: String(formData.get("label") || "Passivo"),
    principal_cents: parseMoneyInput(String(formData.get("principal") ?? "")),
    interest_rate_bps: Math.round(Number(formData.get("interest_pct") || 0) * 100),
    due_date: dateOrNull(formData.get("due_date")),
    status: "em_aberto",
    notes: emptyToNull(String(formData.get("notes") ?? "")),
  });
  refresh();
}

export async function markLiabilitySettled(formData: FormData) {
  const supabase = await createClient();
  await supabase
    .from("liabilities")
    .update({ status: "quitado", settled_date: todayISO() })
    .eq("id", String(formData.get("id")));
  refresh();
}

export async function deleteLiability(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("liabilities").delete().eq("id", String(formData.get("id")));
  refresh();
}

// --- Deployments (aplicações planejadas) ---------------------------------
export async function createDeployment(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("deployments").insert({
    account_id: emptyToNull(String(formData.get("account_id") ?? "")),
    plan_id: emptyToNull(String(formData.get("plan_id") ?? "")),
    label: emptyToNull(String(formData.get("label") ?? "")),
    amount_cents: parseMoneyInput(String(formData.get("amount") ?? "")),
    planned_date: dateOrNull(formData.get("planned_date")) ?? todayISO(),
    lockup_until: dateOrNull(formData.get("lockup_until")),
    status: "planejado",
    notes: emptyToNull(String(formData.get("notes") ?? "")),
  });
  refresh();
}

export async function markDeploymentExecuted(formData: FormData) {
  const supabase = await createClient();
  await supabase
    .from("deployments")
    .update({ status: "aplicado", executed_date: todayISO() })
    .eq("id", String(formData.get("id")));
  refresh();
}

export async function deleteDeployment(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("deployments").delete().eq("id", String(formData.get("id")));
  refresh();
}

/**
 * Fan a lump sum out into one deployment per product, following the target
 * weights of the chosen plan (ties migration 003's product mix to a real,
 * dated capital deployment).
 */
export async function deployFromPlan(formData: FormData) {
  const supabase = await createClient();
  const planId = String(formData.get("plan_id") || "");
  const amount = parseMoneyInput(String(formData.get("amount") ?? ""));
  const plannedDate = dateOrNull(formData.get("planned_date")) ?? todayISO();
  if (!planId || amount <= 0) {
    refresh();
    return;
  }

  const allocations = await getAllocations(supabase, planId);
  const rows = allocations
    .filter((a) => a.target_pct_bps > 0)
    .map((a) => ({
      account_id: a.account_id,
      plan_id: planId,
      amount_cents: Math.round((amount * a.target_pct_bps) / 10000),
      planned_date: plannedDate,
      status: "planejado" as const,
    }))
    .filter((r) => r.amount_cents > 0);

  if (rows.length > 0) await supabase.from("deployments").insert(rows);
  refresh();
}
