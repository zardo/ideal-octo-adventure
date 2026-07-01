import Link from "next/link";
import { Target } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPlans } from "@/lib/queries";
import { formatMoney, formatMoneyCompact, formatBps } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { BadgeProps } from "@/components/ui/badge";
import type { PlanStatus } from "@/lib/supabase/types";

const STATUS_META: Record<PlanStatus, { label: string; tone: BadgeProps["tone"] }> = {
  active: { label: "Ativo", tone: "positive" },
  draft: { label: "Rascunho", tone: "neutral" },
  archived: { label: "Arquivado", tone: "neutral" },
};

export default async function PlanningPage() {
  const supabase = await createClient();
  const plans = await getPlans(supabase);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planejamento"
        title="Planos de alocação"
        description="Cenários de carteira-alvo para o capital."
        actions={
          <Link href="/planning/new">
            <Button>Novo plano</Button>
          </Link>
        }
      />

      {plans.length === 0 ? (
        <EmptyState
          icon={<Target className="size-8" />}
          title="Nenhum plano ainda"
          description="Crie um cenário de carteira-alvo, defina a alocação por aplicação e simule as retiradas."
          action={
            <Link href="/planning/new">
              <Button>Novo plano</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {plans.map((plan) => {
            const status = STATUS_META[plan.status];
            const annual = (plan.total_capital_cents * plan.withdrawal_rate_bps) / 10000;
            return (
              <Link key={plan.id} href={`/planning/${plan.id}`} className="group">
                <Card className="h-full p-5 transition-colors group-hover:border-line-strong">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-ink">{plan.name}</h3>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  <p className="tnum mt-3 text-2xl font-semibold tracking-tight text-ink">
                    {formatMoneyCompact(plan.total_capital_cents)}
                  </p>
                  <p className="mt-1 text-xs text-ink-faint">
                    Retirada {formatBps(plan.withdrawal_rate_bps)} a.a.
                  </p>
                  <p className="tnum mt-0.5 text-xs text-ink-faint">
                    ≈ {formatMoney(annual / 12)}/mês
                  </p>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
