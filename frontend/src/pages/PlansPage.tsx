import { useState } from 'react';
import { api, type Plan } from '../api/client';
import { LoadError, Loading } from '../components/Feedback';
import { PlanCard } from '../components/PlanCard';
import { PlanDialog } from '../components/PlanDialog';
import { monthlySaving } from '../lib/plans';
import { useLoad } from '../lib/useLoad';

function PlansCatalog({ plans }: { plans: Plan[] }) {
  const [selected, setSelected] = useState<Plan>();

  return (
    <>
      <div className="mt-5 mb-6 text-center md:mt-8 md:mb-8 md:text-left">
        <h1 className="text-2xl md:text-4xl">Escolha seu plano</h1>
        <p className="mt-1 text-sm text-muted md:mt-2 md:text-lg">Consultoria fitness com pagamento único.</p>
      </div>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} onOpen={() => setSelected(plan)} />
        ))}
      </ul>
      {selected && (
        <PlanDialog
          plan={selected}
          saving={monthlySaving(selected, plans)}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  );
}

export function PlansPage() {
  const { data: plans, error, retry } = useLoad(api.plans);

  return (
    <>
      <title>Planos | SalesFit</title>
      {error && <LoadError message={error.message} onRetry={retry} />}
      {!plans && !error && <Loading label="Carregando planos" />}
      {plans?.length === 0 && <p className="py-16">Nenhum plano disponível no momento.</p>}
      {plans && plans.length > 0 && <PlansCatalog plans={plans} />}
    </>
  );
}
