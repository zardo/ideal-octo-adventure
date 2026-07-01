import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { PlanForm } from "@/components/planning/plan-form";
import { createPlan } from "../actions";

export default function NewPlanPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planejamento"
        title="Novo plano"
        description="Defina o capital, a regra de retirada e o status do cenário."
      />
      <Card className="max-w-2xl">
        <CardContent className="pt-5">
          <PlanForm action={createPlan} />
        </CardContent>
      </Card>
    </div>
  );
}
