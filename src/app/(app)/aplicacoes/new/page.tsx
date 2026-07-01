import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { AccountForm } from "@/components/aplicacoes/account-form";
import { createAccount } from "../actions";

export default function NovaAplicacaoPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Carteira"
        title="Nova aplicação"
        description="Cadastre um produto ou conta onde o dinheiro fica investido."
      />
      <Card className="max-w-2xl">
        <CardContent className="pt-5">
          <AccountForm action={createAccount} />
        </CardContent>
      </Card>
    </div>
  );
}
