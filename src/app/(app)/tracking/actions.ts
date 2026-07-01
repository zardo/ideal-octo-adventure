"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccounts } from "@/lib/queries";
import { parseMoneyInput } from "@/lib/format";

export async function createReport(formData: FormData) {
  const supabase = await createClient();
  // Value comes from <input type="month"> ("2026-04") or already "YYYY-MM-01".
  const month = `${String(formData.get("month")).slice(0, 7)}-01`;

  const { data, error } = await supabase
    .from("monthly_reports")
    .insert({ month, note: null })
    .select("id")
    .single();

  let id = data?.id;

  // A report for this month already exists (unique violation) — reuse it.
  if (error || !id) {
    const { data: existing } = await supabase
      .from("monthly_reports")
      .select("id")
      .eq("month", month)
      .single();
    id = existing?.id;
  }

  revalidatePath("/tracking");
  redirect(`/tracking/${id}`);
}

export async function saveBalances(formData: FormData) {
  const supabase = await createClient();
  const reportId = String(formData.get("report_id"));
  const accounts = await getAccounts(supabase);

  const rows = accounts.map((account) => ({
    report_id: reportId,
    account_id: account.id,
    balance_cents: parseMoneyInput(String(formData.get(`bal_${account.id}`) ?? "")),
    contributed_cents: parseMoneyInput(String(formData.get(`contrib_${account.id}`) ?? "")),
    withdrawn_cents: parseMoneyInput(String(formData.get(`wd_${account.id}`) ?? "")),
  }));

  if (rows.length > 0) {
    await supabase
      .from("account_balances")
      .upsert(rows, { onConflict: "report_id,account_id" });
  }

  const note = String(formData.get("note") ?? "").trim();
  await supabase
    .from("monthly_reports")
    .update({ note: note === "" ? null : note })
    .eq("id", reportId);

  revalidatePath(`/tracking/${reportId}`);
  revalidatePath("/tracking");
  revalidatePath("/");
  redirect(`/tracking/${reportId}`);
}

export async function deleteReport(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));

  await supabase.from("monthly_reports").delete().eq("id", id);

  revalidatePath("/tracking");
  redirect("/tracking");
}
