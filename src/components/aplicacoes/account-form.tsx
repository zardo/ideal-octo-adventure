import Link from "next/link";
import { Field } from "@/components/ui/field";
import { Input, Textarea, Select } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { ASSET_CLASSES, TAX_TREATMENTS } from "@/lib/asset-classes";
import type { Account } from "@/lib/supabase/types";

const RISK_LABELS: Record<number, string> = {
  1: "1 — Muito baixo",
  2: "2 — Baixo",
  3: "3 — Médio",
  4: "4 — Alto",
  5: "5 — Muito alto",
};

interface AccountFormProps {
  account?: Account;
  action: (formData: FormData) => void;
}

export function AccountForm({ account, action }: AccountFormProps) {
  return (
    <form action={action} className="space-y-5">
      {account && <input type="hidden" name="id" value={account.id} />}

      <Field label="Nome" htmlFor="name">
        <Input id="name" name="name" required defaultValue={account?.name} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Instituição" htmlFor="institution">
          <Input
            id="institution"
            name="institution"
            defaultValue={account?.institution ?? ""}
          />
        </Field>

        <Field label="Classe de ativo" htmlFor="asset_class">
          <Select
            id="asset_class"
            name="asset_class"
            defaultValue={account?.asset_class ?? ASSET_CLASSES[0].value}
          >
            {ASSET_CLASSES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Retorno esperado" htmlFor="expected_return_pct" hint="% ao ano">
          <Input
            id="expected_return_pct"
            name="expected_return_pct"
            type="number"
            step="0.1"
            defaultValue={account ? account.expected_return_annual_bps / 100 : ""}
          />
        </Field>

        <Field
          label="Liquidez (dias)"
          htmlFor="liquidity_days"
          hint="0 = D+0, resgate imediato"
        >
          <Input
            id="liquidity_days"
            name="liquidity_days"
            type="number"
            defaultValue={account?.liquidity_days ?? ""}
          />
        </Field>

        <Field label="Nível de risco" htmlFor="risk_level">
          <Select
            id="risk_level"
            name="risk_level"
            defaultValue={account?.risk_level ?? 3}
          >
            {[1, 2, 3, 4, 5].map((level) => (
              <option key={level} value={level}>
                {RISK_LABELS[level]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Tributação" htmlFor="tax_treatment">
          <Select
            id="tax_treatment"
            name="tax_treatment"
            defaultValue={account?.tax_treatment ?? ""}
          >
            <option value="">—</option>
            {TAX_TREATMENTS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="is_reserve"
          name="is_reserve"
          type="checkbox"
          defaultChecked={account?.is_reserve ?? false}
          className="h-4 w-4 rounded border-line-strong accent-[var(--color-accent)]"
        />
        <label htmlFor="is_reserve" className="text-sm text-ink">
          Faz parte do colchão de liquidez
        </label>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="is_active"
          name="is_active"
          type="checkbox"
          defaultChecked={account?.is_active ?? true}
          className="h-4 w-4 rounded border-line-strong accent-[var(--color-accent)]"
        />
        <label htmlFor="is_active" className="text-sm text-ink">
          Ativa
        </label>
      </div>

      <Field label="Observações" htmlFor="notes">
        <Textarea id="notes" name="notes" defaultValue={account?.notes ?? ""} />
      </Field>

      <div className="flex items-center gap-2 pt-1">
        <SubmitButton>{account ? "Salvar" : "Criar aplicação"}</SubmitButton>
        <Link href="/aplicacoes" className={buttonVariants({ variant: "secondary" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
