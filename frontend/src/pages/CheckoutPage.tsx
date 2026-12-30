import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError, type Customer, type Plan } from '../api/client';
import { Button } from '../components/Button';
import { Alert, LoadError, Loading } from '../components/Feedback';
import { validateCustomer, maskCpf, type CustomerErrors } from '../lib/customer';
import { formatCents, formatMonths } from '../lib/format';
import { useLoad } from '../lib/useLoad';

const fields = [
  { name: 'name', label: 'Nome completo', type: 'text', autoComplete: 'name', inputMode: 'text' },
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'email', inputMode: 'email' },
  { name: 'cpf', label: 'CPF', type: 'text', autoComplete: 'off', inputMode: 'numeric' },
] as const;

function CheckoutForm({ plan }: { plan: Plan }) {
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  // Mesma chave enquanto os dados não mudarem: reenviar não cria outro pedido.
  const idempotencyKey = useRef(crypto.randomUUID());
  const [customer, setCustomer] = useState<Customer>({ name: '', email: '', cpf: '' });
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function change(field: keyof Customer, value: string) {
    idempotencyKey.current = crypto.randomUUID();
    setCustomer((current) => ({ ...current, [field]: field === 'cpf' ? maskCpf(value) : value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function showErrors(found: CustomerErrors) {
    setErrors(found);
    const first = fields.find((field) => found[field.name]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name=${first.name}]`)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setFormError('');

    const found = validateCustomer(customer);
    if (Object.keys(found).length > 0) return showErrors(found);

    setSubmitting(true);
    try {
      const order = await api.createOrder(plan.id, customer, idempotencyKey.current);
      // Se o PIX falhar aqui, o pedido já existe e a próxima tela oferece gerar de novo.
      await api.startPayment(order.id).catch(() => undefined);
      navigate(`/pedido/${order.id}`, { replace: true });
    } catch (cause) {
      const error = cause as ApiError;
      setSubmitting(false);
      setFormError(error.message);
      showErrors({
        name: error.fields['customer.name'],
        email: error.fields['customer.email'],
        cpf: error.fields['customer.cpf'],
      });
    }
  }

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_20rem] md:gap-16">
      <form ref={formRef} onSubmit={submit} noValidate className="order-2 space-y-6 md:order-1">
        {fields.map(({ name, label, ...input }) => (
          <div key={name}>
            <label htmlFor={name} className="mb-2 block font-bold">
              {label}
            </label>
            <input
              id={name}
              name={name}
              value={customer[name]}
              onChange={(event) => change(name, event.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `${name}-error` : undefined}
              className="min-h-12 w-full rounded-2xl border border-muted/70 bg-white px-4 text-lg aria-invalid:border-2 aria-invalid:border-bad disabled:bg-mist"
              {...input}
            />
            {errors[name] && (
              <p id={`${name}-error`} className="mt-2 text-bad">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
        <p className="text-muted">
          Este é um ambiente de testes: use dados fictícios. Os CPFs 529.982.247-25 e
          111.444.777-35 funcionam, e cada um pode comprar cada plano uma vez.
        </p>
        {formError && <Alert>{formError}</Alert>}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'Gerando PIX…' : `Pagar ${formatCents(plan.priceCents)} com PIX`}
        </Button>
      </form>

      <aside className="order-1 self-start rounded-3xl bg-white p-6 shadow-card md:order-2">
        <h2 className="text-xl">Plano {plan.name}</h2>
        <p className="mt-1 text-muted">Acompanhamento por {formatMonths(plan.durationMonths)}</p>
        <p className="mt-6 text-3xl font-extrabold tabular-nums">{formatCents(plan.priceCents)}</p>
        <Link to="/" className="mt-4 inline-block py-2 underline underline-offset-4">
          Trocar de plano
        </Link>
      </aside>
    </div>
  );
}

export function CheckoutPage() {
  const { planId = '' } = useParams();
  const { data: plan, error, retry } = useLoad(useCallback(() => api.plan(planId), [planId]));

  return (
    <>
      <title>Checkout | SalesFit</title>
      <h1 className="pt-6 pb-8 text-4xl">Seus dados</h1>
      {error?.status === 404 && (
        <p className="text-lg">
          Este plano não está disponível.{' '}
          <Link to="/" className="underline underline-offset-4">
            Ver os planos
          </Link>
        </p>
      )}
      {error && error.status !== 404 && <LoadError message={error.message} onRetry={retry} />}
      {!plan && !error && <Loading label="Carregando plano" />}
      {plan && <CheckoutForm key={plan.id} plan={plan} />}
    </>
  );
}
