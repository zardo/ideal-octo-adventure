import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccount } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { AccountForm } from "@/components/aplicacoes/account-form";
import { updateAccount, deleteAccount } from "../../actions";

export default async function EditarAplicacaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const account = await getAccount(supabase, id);

  if (!account) notFound();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Carteira"
        title="Editar aplicação"
        description="Atualize os dados desta aplicação."
      />

      <Card className="max-w-2xl">
        <CardContent className="pt-5">
          <AccountForm account={account} action={updateAccount} />
        </CardContent>
      </Card>

      <div className="max-w-2xl space-y-2">
        <form action={deleteAccount}>
          <input type="hidden" name="id" value={account.id} />
          <SubmitButton variant="danger" size="sm">
            Excluir aplicação
          </SubmitButton>
        </form>
        <p className="text-xs text-ink-faint">
          A exclusão é permanente e remove a aplicação de planos e saldos relacionados.
        </p>
      </div>
    </div>
  );
}
