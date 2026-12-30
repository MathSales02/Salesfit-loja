import type { Plan } from '../api/client';
import { formatCents, formatMonths } from '../lib/format';
import { Dumbbell } from './Dumbbell';

interface Props {
  plan: Plan;
  saving: number;
  onOpen: () => void;
}

export function PlanCard({ plan, saving, onOpen }: Props) {
  return (
    <li className="group relative flex items-center gap-3 rounded-2xl bg-surface p-3 active:bg-raised md:flex-col md:items-stretch md:gap-4 md:rounded-3xl md:p-5">
      <div className="hidden w-14 shrink-0 items-center justify-center self-stretch rounded-xl bg-raised min-[360px]:flex min-[390px]:w-20 md:h-44 md:w-full md:rounded-2xl">
        <Dumbbell months={plan.durationMonths} className="w-13 min-[390px]:w-19 md:w-52" />
      </div>

      <div className="min-w-0 flex-1">
        <h2 className="text-lg leading-6 md:text-xl">
          {/* O ::after cobre o cartão inteiro, então qualquer ponto dele abre os detalhes. */}
          <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-2xl md:after:rounded-3xl"
          >
            {plan.name}
          </button>
        </h2>
        <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-sm text-muted md:text-base">
          {formatMonths(plan.durationMonths)}
          {saving > 0 && (
            <span className="rounded-full bg-raised px-1.5 py-0.5 text-xs font-semibold text-brand">
              {saving}% menos/mês
            </span>
          )}
        </p>
        <p className="mt-1 text-lg font-bold tabular-nums md:mt-5 md:text-xl">{formatCents(plan.priceCents)}</p>
      </div>
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand transition-colors group-hover:bg-brand-hover md:absolute md:right-5 md:bottom-5"
      >
        <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M10 4v12M4 10h12" />
        </svg>
      </span>
    </li>
  );
}
