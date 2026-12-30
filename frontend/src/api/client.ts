export interface Plan {
  id: string;
  name: string;
  description: string;
  features: string[];
  durationMonths: number;
  priceCents: number;
}

export interface Order {
  id: string;
  planId: string;
  planName: string;
  amountCents: number;
  status: 'pending' | 'paid' | 'cancelled' | 'failed';
  createdAt: string;
  startsAt: string | null;
  expiresAt: string | null;
  renewableFrom: string | null;
  canRenew: boolean;
  payment: { status: string; pixCode: string } | null;
}

export interface AppConfig {
  gateway: string;
  simulationEnabled: boolean;
}

export interface Customer {
  name: string;
  email: string;
  cpf: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Erros por campo, como { 'customer.cpf': 'CPF inválido.' } */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
}

async function request<T>(path: string, { method = 'GET', body, headers }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError('Sem conexão com o servidor. Confira sua internet e tente de novo.', 0);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const fields = (payload?.error?.fields ?? []) as { field: string; message: string }[];
    throw new ApiError(
      payload?.error?.message ?? 'O servidor não respondeu como esperado. Tente de novo.',
      response.status,
      Object.fromEntries(fields.map((item) => [item.field, item.message])),
    );
  }
  if (payload === null) throw new ApiError('O servidor não respondeu como esperado.', response.status);
  return payload as T;
}

export const api = {
  config: () => request<AppConfig>('/config'),
  plans: () => request<Plan[]>('/plans'),
  plan: (id: string) => request<Plan>(`/plans/${encodeURIComponent(id)}`),
  order: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`),
  createOrder: (planId: string, customer: Customer, idempotencyKey: string) =>
    request<Order>('/orders', {
      method: 'POST',
      body: { planId, customer },
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  startPayment: (orderId: string) => request<Order>(`/orders/${orderId}/payments`, { method: 'POST' }),
  cancelPayment: (orderId: string) => request<Order>(`/orders/${orderId}/payments/cancel`, { method: 'POST' }),
  simulatePayment: (orderId: string, result: 'approved' | 'declined') =>
    request<Order>(`/orders/${orderId}/payments/simulate`, { method: 'POST', body: { result } }),
};
