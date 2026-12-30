import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { Plan } from '../api/client';
import { formatCents, formatMonths } from '../lib/format';
import { Barbell } from './Barbell';
import { buttonStyles } from './Button';

interface Props {
  plan: Plan;
  saving: number;
  onClose: () => void;
}

/** Usa o <dialog> do navegador, que já prende o foco e bloqueia a página de trás. */
export function PlanDialog({ plan, saving, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Fechar antes de sair da tela devolve o foco ao cartão que abriu os detalhes.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      // Esc: quem remove a janela é o React, para o estado nunca ficar diferente da tela.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => !ref.current?.open && onClose()}
      // O alvo só é o próprio dialog quando o clique cai no fundo escuro.
      onClick={(event) => event.target === ref.current && onClose()}
      aria-labelledby="plan-title"
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-lg overflow-hidden rounded-t-[32px] bg-surface text-ink backdrop:bg-black/70 sm:my-auto sm:rounded-[32px]"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="grid grid-cols-[44px_1fr_44px] items-center px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-raised hover:bg-line"
          >
            <svg viewBox="0 0 20 20" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
          <p className="text-center text-lg font-semibold">Detalhes do plano</p>
        </div>

        <div className="overflow-y-auto px-6 pb-6">
          <div className="flex h-32 items-center justify-center rounded-2xl sm:h-48 sm:rounded-3xl bg-linear-to-br from-raised to-brand/25">
            <Barbell months={plan.durationMonths} className="w-44 sm:w-60" />
          </div>

          <h2 id="plan-title" className="mt-4 text-2xl sm:mt-6">
            {plan.name}
          </h2>
          <p className="mt-1 text-muted">{plan.description}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-2xl font-bold tabular-nums">{formatCents(plan.priceCents)}</p>
            {plan.durationMonths > 1 && (
              <p className="text-muted">{formatCents(plan.priceCents / plan.durationMonths)} por mês</p>
            )}
            {saving > 0 && (
              <span className="rounded-full bg-brand px-3 py-1 text-sm font-semibold text-on-brand">
                {saving}% menos/mês
              </span>
            )}
          </div>

          <h3 className="mt-5 text-lg font-semibold">
            Incluso por {formatMonths(plan.durationMonths)}
          </h3>
          <ul className="mt-3 space-y-3">
            {plan.features.map((feature) => (
              <li key={feature} className="flex items-center gap-3">
                <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 10.5l4 4 8-9" />
                </svg>
                {feature}
              </li>
            ))}
          </ul>

          <p className="mt-5 rounded-2xl bg-linear-to-r from-raised to-brand/15 p-4">
            Pagamento único por PIX, sem renovação automática. Você pode renovar nos últimos 7 dias do plano.
          </p>
        </div>

        <div className="border-t border-line px-6 py-4">
          <Link to={`/checkout/${plan.id}`} className={`${buttonStyles.primary} min-h-14 w-full text-lg`}>
            Contratar {plan.name}
          </Link>
        </div>
      </div>
    </dialog>
  );
}
