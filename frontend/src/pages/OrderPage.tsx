import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError, type Order } from '../api/client';
import { Button, buttonStyles } from '../components/Button';
import { Alert, LoadError, Loading } from '../components/Feedback';
import { formatCents, formatDate } from '../lib/format';
import { useLoad } from '../lib/useLoad';
import { useOrder } from '../lib/useOrder';
import type { RenewalState } from './CheckoutPage';

type View = Order['status'] | 'unstarted';

const views: Record<View, { title: string; text: string; tone: string }> = {
  unstarted: {
    title: 'O PIX ainda não foi gerado',
    text: 'Seu pedido está salvo, mas o serviço de pagamento não respondeu.',
    tone: 'border-bad',
  },
  pending: {
    title: 'Pague com PIX para concluir',
    text: 'Em uma compra real, você pagaria este código no app do banco. Esta página se atualiza sozinha.',
    tone: 'border-brand',
  },
  paid: {
    title: 'Pagamento confirmado',
    text: 'Guarde o endereço desta página: é por ela que você renova o plano.',
    tone: 'border-ok',
  },
  failed: {
    title: 'Pagamento recusado',
    text: 'Nada foi cobrado. Você pode gerar um novo PIX para o mesmo pedido.',
    tone: 'border-bad',
  },
  cancelled: {
    title: 'Pedido cancelado',
    text: 'Nada foi cobrado. Se mudar de ideia, faça um novo pedido.',
    tone: 'border-muted',
  },
};

function PixCode({ code }: { code: string }) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Código copiado.');
    } catch {
      setMessage('Não foi possível copiar. Selecione o código acima.');
    }
  }

  return (
    <div>
      <p className="mb-2 font-bold">Código PIX de teste (não pode ser pago)</p>
      <code className="block rounded-2xl bg-raised p-4 break-all select-all">{code}</code>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button onClick={copy}>Copiar código</Button>
        <span role="status">{message}</span>
      </div>
    </div>
  );
}

export function OrderPage() {
  const { orderId = '' } = useParams();
  const { order, error, setOrder, refresh } = useOrder(orderId);
  const { data: config } = useLoad(api.config);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  async function run(action: () => Promise<Order>) {
    setBusy(true);
    setActionError('');
    try {
      setOrder(await action());
    } catch (cause) {
      setActionError((cause as ApiError).message);
      // O estado pode ter mudado em outra aba: busca o atual.
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    if (!error) return <Loading label="Carregando pedido" />;
    if (error.status === 404 || error.status === 400) {
      return (
        <div className="py-16">
          <h1 className="text-4xl">Pedido não encontrado</h1>
          <p className="my-5 text-lg text-muted">Confira o endereço ou faça um novo pedido.</p>
          <Link to="/" className={buttonStyles.primary}>
            Ver os planos
          </Link>
        </div>
      );
    }
    return <LoadError message={error.message} onRetry={refresh} />;
  }

  const view: View = order.status === 'pending' && !order.payment ? 'unstarted' : order.status;
  const { title, text, tone } = views[view];

  return (
    <div className="max-w-2xl space-y-8 pt-6">
      <title>{`${title} | SalesFit`}</title>
      <div role="status" className={`border-l-8 pl-5 ${tone}`}>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-3 text-lg text-muted">{text}</p>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y border-line py-5">
        <dt className="text-muted">Plano</dt>
        <dd className="font-bold">{order.planName}</dd>
        <dt className="text-muted">Valor</dt>
        <dd className="font-bold tabular-nums">{formatCents(order.amountCents)}</dd>
        {order.startsAt && order.expiresAt && (
          <>
            <dt className="text-muted">Período</dt>
            <dd className="font-bold">
              {formatDate(order.startsAt)} a {formatDate(order.expiresAt)}
            </dd>
          </>
        )}
        <dt className="text-muted">Pedido</dt>
        <dd className="break-all">{order.id}</dd>
      </dl>

      {actionError && <Alert>{actionError}</Alert>}
      {error && <Alert>{`${error.message} O estado mostrado pode estar desatualizado.`}</Alert>}

      {view === 'pending' && order.payment && (
        <>
          <PixCode code={order.payment.pixCode} />
          {config?.simulationEnabled && (
            <section className="rounded-3xl border-2 border-dashed border-line bg-surface p-5">
              <h2 className="text-lg">Simular a resposta do banco</h2>
              <p className="mt-1 mb-4 text-muted">
                Disponível só em ambiente de testes.{' '}
                {config.gateway === 'mock' ? 'Simulação local, sem gateway externo.' : 'Gateway: Juntos Se Faz (sandbox).'}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => run(() => api.simulatePayment(order.id, 'approved'))}
                >
                  Aprovar pagamento
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => run(() => api.simulatePayment(order.id, 'declined'))}
                >
                  Recusar pagamento
                </Button>
              </div>
            </section>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => api.cancelPayment(order.id))}
            className="min-h-11 text-bad underline underline-offset-4 disabled:opacity-60"
          >
            Cancelar pedido
          </button>
        </>
      )}

      {(view === 'failed' || view === 'unstarted') && (
        <Button disabled={busy} onClick={() => run(() => api.startPayment(order.id))}>
          {busy ? 'Gerando PIX…' : view === 'failed' ? 'Gerar novo PIX' : 'Gerar PIX'}
        </Button>
      )}

      {order.renewableFrom && !order.canRenew && new Date(order.renewableFrom) > new Date() && (
        <p>Você poderá renovar este plano a partir de {formatDate(order.renewableFrom)}.</p>
      )}

      {(view === 'paid' || view === 'cancelled') && (
        <div className="flex flex-wrap gap-3">
          {order.canRenew && order.expiresAt && (
            <Link
              to={`/checkout/${order.planId}`}
              state={{ currentPlanEndsAt: order.expiresAt } satisfies RenewalState}
              className={buttonStyles.primary}
            >
              Renovar plano
            </Link>
          )}
          <Link to="/" className={buttonStyles.secondary}>
            Ver os planos
          </Link>
        </div>
      )}
    </div>
  );
}
