import { useState } from 'react';
import { api, type Plan } from '../api/client';
import { Barbell } from '../components/Barbell';
import { Button } from '../components/Button';
import { LoadError, Loading } from '../components/Feedback';
import { PlanCard } from '../components/PlanCard';
import { PlanDialog } from '../components/PlanDialog';
import { formatCents, formatMonths } from '../lib/format';
import { monthlySaving } from '../lib/plans';
import { useLoad } from '../lib/useLoad';

function SavingBanner({ plan, saving, onOpen }: { plan: Plan; saving: number; onOpen: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-[32px] bg-linear-to-br from-white via-mist to-brand-bright/50 p-6 shadow-card md:p-12">
      <div className="relative z-10 max-w-60 md:max-w-md">
        <p className="text-3xl leading-tight font-bold text-brand md:text-5xl">Pague {saving}% menos por mês</p>
        <p className="mt-2 text-lg font-semibold md:text-2xl">no plano {plan.name}</p>
        <p className="mt-2 text-ink/80">
          {formatMonths(plan.durationMonths)} por {formatCents(plan.priceCents)}, comparado ao plano de 1 mês.
        </p>
        <Button onClick={onOpen} className="mt-6">
          Ver plano
        </Button>
      </div>
      <Barbell
        months={plan.durationMonths}
        className="absolute -right-28 -bottom-3 w-60 -rotate-30 md:-right-20 md:w-80 lg:top-1/2 lg:right-8 lg:bottom-auto lg:w-96 lg:-translate-y-1/2 lg:-rotate-12"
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
      <h1 className="mt-10 mb-5 text-2xl md:mt-14 md:text-3xl">Escolha seu plano</h1>
      <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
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
