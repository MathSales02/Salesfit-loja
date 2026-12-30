import type { PoolClient } from 'pg';
import type { OrderStatus } from '../orders/orders.repository.js';
import { RENEWAL_WINDOW_DAYS } from '../orders/renewal.js';
import type { PaymentResult } from './gateway.js';

export interface PendingPayment {
  id: string;
  gateway: string;
  gatewayPaymentId: string;
}

// Todas as funções recebem o client da transação aberta pelo service.

export interface LockedOrder {
  id: string;
  status: OrderStatus;
  amountCents: number;
  /** O mesmo CPF já tem este plano ativo por outro pedido, fora do prazo de renovação. */
  planStillActive: boolean;
}

/**
 * FOR UPDATE trava todos os pedidos do mesmo CPF para o mesmo plano: requisições simultâneas esperam a vez.
 * A ordem fixa evita que duas transações fiquem esperando uma pela outra (deadlock).
 */
export async function lockOrder(client: PoolClient, orderId: string): Promise<LockedOrder | undefined> {
  const { rows } = await client.query<Omit<LockedOrder, 'planStillActive'> & { active: boolean }>(
    `SELECT id, status, amount_cents AS "amountCents",
            status = 'paid' AND expires_at > now() + make_interval(days => $2) AS active
     FROM orders
     WHERE (customer_cpf, plan_id) = (SELECT customer_cpf, plan_id FROM orders WHERE id = $1)
     ORDER BY id
     FOR UPDATE`,
    [orderId, RENEWAL_WINDOW_DAYS],
  );
  const order = rows.find((row) => row.id === orderId);
  if (!order) return undefined;
  const { active: _, ...lockedOrder } = order;
  return { ...lockedOrder, planStillActive: rows.some((row) => row.id !== orderId && row.active) };
}

export async function findPendingPayment(client: PoolClient, orderId: string) {
  const { rows } = await client.query<PendingPayment>(
    `SELECT id, gateway, gateway_payment_id AS "gatewayPaymentId"
     FROM payments WHERE order_id = $1 AND status = 'pending'`,
    [orderId],
  );
  return rows[0];
}

export async function insertPayment(
  client: PoolClient,
  payment: { orderId: string; gateway: string; gatewayPaymentId: string; pixCode: string; amountCents: number },
) {
  await client.query(
    `INSERT INTO payments (order_id, gateway, gateway_payment_id, pix_code, amount_cents)
     VALUES ($1, $2, $3, $4, $5)`,
    [payment.orderId, payment.gateway, payment.gatewayPaymentId, payment.pixCode, payment.amountCents],
  );
}

export async function updatePaymentStatus(client: PoolClient, paymentId: string, status: PaymentResult) {
  await client.query('UPDATE payments SET status = $2, updated_at = now() WHERE id = $1', [paymentId, status]);
}

/**
 * Marca o pedido como pago e define o período.
 * Se o plano atual ainda não venceu, o novo período começa quando ele termina: ninguém perde dias.
 */
export async function activateOrder(client: PoolClient, orderId: string) {
  await client.query(
    `UPDATE orders o
     SET status = 'paid', updated_at = now(), starts_at = period.start,
         expires_at = period.start + make_interval(months => o.duration_months)
     FROM (
       SELECT GREATEST(now(), max(previous.expires_at)) AS start
       FROM orders current
       LEFT JOIN orders previous
         ON previous.customer_cpf = current.customer_cpf AND previous.plan_id = current.plan_id
        AND previous.status = 'paid'
       WHERE current.id = $1
     ) period
     WHERE o.id = $1`,
    [orderId],
  );
}

export async function updateOrderStatus(
  client: PoolClient,
  orderId: string,
  status: Exclude<OrderStatus, 'paid'>,
) {
  await client.query('UPDATE orders SET status = $2, updated_at = now() WHERE id = $1', [orderId, status]);
}
