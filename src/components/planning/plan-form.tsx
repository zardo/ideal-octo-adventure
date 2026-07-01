import Link from "next/link";
import { Field } from "@/components/ui/field";
import { Input, Textarea, Select } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import type { Plan } from "@/lib/supabase/types";

interface PlanFormProps {
  plan?: Plan;
  action: (formData: FormData) => void;
}

export function PlanForm({ plan, action }: PlanFormProps) {
  return (
    <form action={action} className="space-y-5">
      {plan && <input type="hidden" name="id" value={plan.id} />}

      <Field label="Nome" htmlFor="name">
        <Input id="name" name="name" required defaultValue={plan?.name} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Capital total"
          htmlFor="total_capital"
          hint="Capital total a investir"
        >
          <MoneyInput
            id="total_capital"
            name="total_capital"
            defaultValue={plan ? (plan.total_capital_cents / 100).toString() : "12500000"}
          />
        </Field>

        <Field label="Taxa de retirada (% a.a.)" htmlFor="rate_pct">
          <Input
            id="rate_pct"
            name="rate_pct"
            type="number"
            step="0.1"
            defaultValue={plan ? plan.withdrawal_rate_bps / 100 : 4}
          />
        </Field>

        <Field label="Base da retirada" htmlFor="withdrawal_basis">
          <Select
            id="withdrawal_basis"
            name="withdrawal_basis"
            defaultValue={plan?.withdrawal_basis ?? "initial"}
          >
            <option value="initial">% do capital inicial (regra clássica)</option>
            <option value="current">% do patrimônio atual</option>
          </Select>
        </Field>

        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={plan?.status ?? "draft"}>
            <option value="draft">Rascunho</option>
            <option value="active">Ativo</option>
            <option value="archived">Arquivado</option>
          </Select>
        </Field>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="inflation_adjust"
          name="inflation_adjust"
          type="checkbox"
          defaultChecked={plan ? plan.inflation_adjust : true}
          className="h-4 w-4 rounded border-line-strong accent-[var(--color-accent)]"
        />
        <label htmlFor="inflation_adjust" className="text-sm text-ink">
          Corrigir retiradas pela inflação
        </label>
      </div>

      <Field label="Observações" htmlFor="notes">
        <Textarea id="notes" name="notes" defaultValue={plan?.notes ?? ""} />
      </Field>

      <div className="flex items-center gap-2 pt-1">
        <SubmitButton>{plan ? "Salvar" : "Criar plano"}</SubmitButton>
        <Link href="/planning" className={buttonVariants({ variant: "secondary" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
