"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccounts } from "@/lib/queries";
import { parseMoneyInput } from "@/lib/format";
import type { PlanStatus, WithdrawalBasis } from "@/lib/supabase/types";

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export async function createPlan(formData: FormData) {
  const supabase = await createClient();

  const { data } = await supabase
    .from("plans")
    .insert({
      name: String(formData.get("name")),
      total_capital_cents: parseMoneyInput(String(formData.get("total_capital"))),
      withdrawal_rate_bps: Math.round(Number(formData.get("rate_pct")) * 100),
      withdrawal_basis: String(formData.get("withdrawal_basis")) as WithdrawalBasis,
      inflation_adjust: formData.get("inflation_adjust") === "on",
      status: String(formData.get("status")) as PlanStatus,
      notes: emptyToNull(String(formData.get("notes"))),
    })
    .select("id")
    .single();

  revalidatePath("/planning");
  redirect(`/planning/${data?.id}`);
}

export async function updatePlan(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase
    .from("plans")
    .update({
      name: String(formData.get("name")),
      total_capital_cents: parseMoneyInput(String(formData.get("total_capital"))),
      withdrawal_rate_bps: Math.round(Number(formData.get("rate_pct")) * 100),
      withdrawal_basis: String(formData.get("withdrawal_basis")) as WithdrawalBasis,
      inflation_adjust: formData.get("inflation_adjust") === "on",
      status: String(formData.get("status")) as PlanStatus,
      notes: emptyToNull(String(formData.get("notes"))),
    })
    .eq("id", id);

  revalidatePath("/planning");
  revalidatePath(`/planning/${id}`);
  redirect(`/planning/${id}`);
}

export async function deletePlan(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase.from("plans").delete().eq("id", id);

  revalidatePath("/planning");
  redirect("/planning");
}

export async function setActivePlan(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase.from("plans").update({ status: "active" }).eq("id", id);

  revalidatePath("/planning");
  revalidatePath("/");
  redirect(`/planning/${id}`);
}

export async function saveAllocations(formData: FormData) {
  const supabase = await createClient();
  const planId = String(formData.get("plan_id"));

  const accounts = await getAccounts(supabase);

  const rows = accounts.map((account) => ({
    plan_id: planId,
    account_id: account.id,
    target_pct_bps: Math.round(Number(formData.get(`alloc_${account.id}`) || 0) * 100),
  }));

  if (rows.length > 0) {
    await supabase
      .from("plan_allocations")
      .upsert(rows, { onConflict: "plan_id,account_id" });
  }

  revalidatePath(`/planning/${planId}`);
  revalidatePath("/");
  redirect(`/planning/${planId}`);
}
