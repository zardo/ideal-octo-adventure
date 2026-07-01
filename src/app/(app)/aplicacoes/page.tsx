import Link from "next/link";
import { Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getAccounts } from "@/lib/queries";
import { assetClassMeta } from "@/lib/asset-classes";
import { formatBps } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, THead, TH, TR, TD } from "@/components/ui/table";

export default async function AplicacoesPage() {
  const supabase = await createClient();
  const accounts = await getAccounts(supabase, true);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Carteira"
        title="Aplicações"
        description="Onde o dinheiro fica investido."
        actions={
          <Link href="/aplicacoes/new">
            <Button>Nova aplicação</Button>
          </Link>
        }
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-8" />}
          title="Nenhuma aplicação cadastrada"
          description="Cadastre onde o dinheiro vai ficar (Tesouro, CDB, FIIs, ações…) para montar a carteira."
          action={
            <Link href="/aplicacoes/new">
              <Button>Nova aplicação</Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Aplicação</TH>
                <TH>Classe</TH>
                <TH className="text-right">Retorno esp.</TH>
                <TH className="text-right">Liquidez</TH>
                <TH>Risco</TH>
                <TH>Reserva</TH>
                <TH>Status</TH>
                <TH className="text-right">Ações</TH>
              </TR>
            </THead>
            <tbody>
              {accounts.map((account) => {
                const meta = assetClassMeta(account.asset_class);
                return (
                  <TR key={account.id} className={account.is_active ? undefined : "opacity-60"}>
                    <TD>
                      <span className="block font-medium text-ink">{account.name}</span>
                      {account.institution && (
                        <span className="block text-xs text-ink-faint">{account.institution}</span>
                      )}
                    </TD>
                    <TD>
                      <span className="inline-flex items-center gap-2 text-ink-soft">
                        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </TD>
                    <TD className="tnum text-right">
                      {formatBps(account.expected_return_annual_bps)}
                    </TD>
                    <TD className="tnum text-right">
                      {account.liquidity_days === 0 ? "Imediata" : `D+${account.liquidity_days}`}
                    </TD>
                    <TD>
                      <Badge tone="neutral">{account.risk_level}</Badge>
                    </TD>
                    <TD>
                      {account.is_reserve && <Badge tone="accent">Reserva</Badge>}
                    </TD>
                    <TD>
                      {account.is_active ? (
                        <Badge tone="positive">Ativa</Badge>
                      ) : (
                        <Badge tone="neutral">Inativa</Badge>
                      )}
                    </TD>
                    <TD className="text-right">
                      <Link
                        href={`/aplicacoes/${account.id}/edit`}
                        className="text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
                      >
                        Editar
                      </Link>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
