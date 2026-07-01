"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AssetClass } from "@/lib/supabase/types";

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export async function createAccount(formData: FormData) {
  const supabase = await createClient();

  await supabase.from("accounts").insert({
    name: String(formData.get("name")),
    institution: emptyToNull(String(formData.get("institution"))),
    asset_class: String(formData.get("asset_class")) as AssetClass,
    expected_return_annual_bps: Math.round(Number(formData.get("expected_return_pct")) * 100),
    liquidity_days: Number(formData.get("liquidity_days")),
    risk_level: Number(formData.get("risk_level")),
    tax_treatment: emptyToNull(String(formData.get("tax_treatment"))),
    is_reserve: formData.get("is_reserve") === "on",
    is_active: formData.get("is_active") === "on",
    notes: emptyToNull(String(formData.get("notes"))),
  });

  revalidatePath("/aplicacoes");
  redirect("/aplicacoes");
}

export async function updateAccount(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase
    .from("accounts")
    .update({
      name: String(formData.get("name")),
      institution: emptyToNull(String(formData.get("institution"))),
      asset_class: String(formData.get("asset_class")) as AssetClass,
      expected_return_annual_bps: Math.round(Number(formData.get("expected_return_pct")) * 100),
      liquidity_days: Number(formData.get("liquidity_days")),
      risk_level: Number(formData.get("risk_level")),
      tax_treatment: emptyToNull(String(formData.get("tax_treatment"))),
      is_reserve: formData.get("is_reserve") === "on",
      is_active: formData.get("is_active") === "on",
      notes: emptyToNull(String(formData.get("notes"))),
    })
    .eq("id", id);

  revalidatePath("/aplicacoes");
  revalidatePath(`/aplicacoes/${id}/edit`);
  redirect("/aplicacoes");
}

export async function deleteAccount(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase.from("accounts").delete().eq("id", id);

  revalidatePath("/aplicacoes");
  redirect("/aplicacoes");
}
