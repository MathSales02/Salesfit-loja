import type { Plan } from '../api/client';
import { formatCents, formatMonths } from '../lib/format';
import { Barbell } from './Barbell';

interface Props {
  plan: Plan;
  saving: number;
  onOpen: () => void;
}

export function PlanCard({ plan, saving, onOpen }: Props) {
  return (
    <li className="group relative flex gap-4 rounded-3xl bg-white p-4 shadow-card md:flex-col md:p-5">
      <div className="flex w-28 shrink-0 items-center justify-center rounded-2xl bg-mist md:h-44 md:w-full">
        <Barbell months={plan.durationMonths} className="w-24 md:w-48" />
      </div>
      {saving > 0 && (
        <span className="absolute top-2 left-2 rounded-full bg-brand px-2 py-1 text-xs font-semibold text-white md:top-3 md:left-3 md:px-3 md:text-sm">
          {saving}% menos/mês
        </span>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="text-xl">
          {/* O ::after cobre o cartão inteiro, então qualquer ponto dele abre os detalhes. */}
          <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-3xl"
          >
            {plan.name}
          </button>
        </h2>
        <p className="mt-1 text-muted">{formatMonths(plan.durationMonths)} de consultoria</p>
        <div className="mt-auto flex items-center justify-between pt-4">
          <p className="text-xl font-bold tabular-nums">{formatCents(plan.priceCents)}</p>
          <span
            aria-hidden
            className="flex size-11 items-center justify-center rounded-full bg-brand text-white transition-colors group-hover:bg-brand-dark"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M10 4v12M4 10h12" />
            </svg>
          </span>
        </div>
      </div>
    </li>
  );
}
