import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { currentMonthISO } from "@/lib/format";
import { createReport } from "../actions";

export default function NovoMesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Acompanhamento"
        title="Novo mês"
        description="Escolha o mês de referência para registrar os saldos."
      />

      <Card className="max-w-md">
        <CardContent className="pt-5">
          <form action={createReport} className="space-y-4">
            <Field label="Mês de referência" htmlFor="month">
              <Input
                id="month"
                type="month"
                name="month"
                defaultValue={currentMonthISO().slice(0, 7)}
                required
              />
            </Field>
            <SubmitButton>Criar mês</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
