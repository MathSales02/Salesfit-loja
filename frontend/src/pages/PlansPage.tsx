import { Link } from 'react-router';
import { api, type Plan } from '../api/client';
import { buttonStyles } from '../components/Button';
import { LoadError, Loading } from '../components/Feedback';
import { WeekBars } from '../components/WeekBars';
import { formatCents, formatMonths } from '../lib/format';
import { useLoad } from '../lib/useLoad';

function PlanRow({ plan }: { plan: Plan }) {
  return (
    <li className="grid gap-6 border-t border-line py-8 md:grid-cols-[14rem_1fr_13rem] md:gap-10">
      <div>
        <WeekBars months={plan.durationMonths} />
        <p className="mt-3 text-muted">
          {formatMonths(plan.durationMonths)}, {plan.durationMonths * 4} semanas de treino
        </p>
      </div>
      <div>
        <h2 className="text-2xl">{plan.name}</h2>
        <p className="mt-1 text-lg text-muted">{plan.description}</p>
        <ul className="mt-4 list-disc space-y-1 pl-5 marker:text-ember">
          {plan.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </div>
      <div className="md:text-right">
        <p className="text-3xl font-extrabold tabular-nums">{formatCents(plan.priceCents)}</p>
        <p className="mb-5 text-muted">
          {plan.durationMonths === 1
            ? 'pagamento único'
            : `equivale a ${formatCents(plan.priceCents / plan.durationMonths)} por mês`}
        </p>
        <Link to={`/checkout/${plan.id}`} className={`${buttonStyles.primary} w-full`}>
          Assinar {plan.name}
        </Link>
      </div>
    </li>
  );
}

export function PlansPage() {
  const { data: plans, error, retry } = useLoad(api.plans);

  return (
    <>
      <title>Planos | SalesFit</title>
      <div className="max-w-2xl pt-8 pb-12 md:pt-14">
        <h1 className="text-4xl leading-[1.05] md:text-6xl">Treino com acompanhamento, no seu ritmo.</h1>
        <p className="mt-5 text-lg text-muted">
          Escolha por quanto tempo quer ser acompanhado. Você paga uma vez, por PIX, sem renovação automática.
        </p>
      </div>
      {error && <LoadError message={error.message} onRetry={retry} />}
      {!plans && !error && <Loading label="Carregando planos" />}
      {plans?.length === 0 && <p className="border-t border-line py-8">Nenhum plano disponível no momento.</p>}
      {plans && plans.length > 0 && (
        <ul className="border-b border-line">
          {plans.map((plan) => (
            <PlanRow key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
    </>
  );
}
