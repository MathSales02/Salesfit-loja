import { z } from 'zod';
import { GatewayError, type PaymentGateway, type PaymentResult } from './gateway.js';

const TIMEOUT_MS = 8000;

const createdSchema = z.object({
  id: z.string().min(1),
  status: z.literal('pending'),
  amount: z.number(),
  pix_code: z.string().min(1),
});
const settledSchema = z.object({ id: z.string(), status: z.string() });

const actions: Record<PaymentResult, string> = {
  approved: 'approve',
  declined: 'decline',
  cancelled: 'cancel',
};

export function createJuntosSeFazGateway(config: { apiUrl: string; token: string }): PaymentGateway {
  async function post<T>(path: string, body: object, schema: z.ZodType<T>): Promise<T> {
    let response: Response;
    let payload: unknown;
    try {
      response = await fetch(`${config.apiUrl}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      payload = await response.json();
    } catch (cause) {
      throw new GatewayError('Gateway fora do ar, lento ou com resposta ilegível.', { cause });
    }
    if (!response.ok) throw new GatewayError(`Gateway respondeu HTTP ${response.status}.`);

    const result = schema.safeParse(payload);
    if (!result.success) throw new GatewayError('Gateway respondeu em um formato inesperado.');
    return result.data;
  }

  return {
    name: 'juntossefaz',

    async createPix({ amountCents, reference }) {
      // O gateway trabalha em reais; aqui dentro usamos centavos inteiros.
      const payment = await post(
        '/payments',
        { amount: amountCents / 100, currency: 'BRL', method: 'pix', reference },
        createdSchema,
      );
      if (Math.round(payment.amount * 100) !== amountCents) {
        throw new GatewayError('Gateway registrou um valor diferente do pedido.');
      }
      return { id: payment.id, pixCode: payment.pix_code };
    },

    async settle(paymentId, result) {
      const path = `/payments/${encodeURIComponent(paymentId)}/${actions[result]}`;
      const payment = await post(path, {}, settledSchema);
      if (payment.id !== paymentId || payment.status !== result) {
        throw new GatewayError(`Gateway não confirmou o estado "${result}".`);
      }
    },
  };
}
