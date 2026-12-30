import { useState } from 'react';
import { api, type Plan } from '../api/client';
import { Barbell } from '../components/Barbell';
import { Button } from '../components/Button';
import { LoadError, Loading } from '../components/Feedback';
import { PlanCard } from '../components/PlanCard';
import { PlanDialog } from '../components/PlanDialog';
import { monthlySaving } from '../lib/plans';
import { useLoad } from '../lib/useLoad';

function SavingBanner({ plan, saving, onOpen }: { plan: Plan; saving: number; onOpen: () => void }) {
  return (
    <section className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-linear-to-br from-surface via-surface to-brand/30 p-4 md:block md:rounded-[32px] md:p-12">
      <div className="relative z-10 min-w-0 flex-1 md:max-w-md">
        <p className="text-lg leading-tight min-[360px]:text-xl font-bold text-balance text-brand md:text-5xl md:leading-tight">Pague {saving}% menos por mês</p>
        <p className="mt-1 text-sm md:mt-2 md:text-lg">
          no plano {plan.name}, comparado ao de 1 mês
        </p>
      </div>
      <Button onClick={onOpen} className="relative z-10 shrink-0 px-4! md:mt-6 md:px-6!">
        Ver plano
      </Button>
      <Barbell
        months={plan.durationMonths}
        className="absolute -right-20 -bottom-3 hidden w-80 -rotate-30 md:block lg:top-1/2 lg:right-8 lg:bottom-auto lg:w-96 lg:-translate-y-1/2 lg:-rotate-12"
      />
    </section>
  );
}

function PlansCatalog({ plans }: { plans: Plan[] }) {
  const [selected, setSelected] = useState<Plan>();
  const savings = plans.map((plan) => monthlySaving(plan, plans));
  const bestSaving = Math.max(...savings);
  const bestPlan = plans[savings.indexOf(bestSaving)];

  return (
    <>
      {bestPlan && bestSaving > 0 && (
        <SavingBanner plan={bestPlan} saving={bestSaving} onOpen={() => setSelected(bestPlan)} />
      )}
      <h1 className="mt-5 text-xl md:mt-14 md:text-3xl">Escolha seu plano</h1>
      <p className="mb-3 text-sm text-muted md:mt-1 md:mb-5 md:text-base">Consultoria fitness online</p>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-6">
        {plans.map((plan, index) => (
          <PlanCard key={plan.id} plan={plan} saving={savings[index] ?? 0} onOpen={() => setSelected(plan)} />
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
