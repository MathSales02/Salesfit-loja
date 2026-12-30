import type { PoolClient } from 'pg';
import type { OrderStatus } from '../orders/orders.repository.js';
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
  /** O mesmo CPF já pagou este plano em outro pedido. */
  alreadyPurchased: boolean;
}

/**
 * FOR UPDATE trava todos os pedidos do mesmo CPF para o mesmo plano: requisições simultâneas esperam a vez.
 * A ordem fixa evita que duas transações fiquem esperando uma pela outra (deadlock).
 */
export async function lockOrder(client: PoolClient, orderId: string): Promise<LockedOrder | undefined> {
  const { rows } = await client.query<Omit<LockedOrder, 'alreadyPurchased'>>(
    `SELECT id, status, amount_cents AS "amountCents"
     FROM orders
     WHERE (customer_cpf, plan_id) = (SELECT customer_cpf, plan_id FROM orders WHERE id = $1)
     ORDER BY id
     FOR UPDATE`,
    [orderId],
  );
  const order = rows.find((row) => row.id === orderId);
  if (!order) return undefined;
  return { ...order, alreadyPurchased: rows.some((row) => row.id !== orderId && row.status === 'paid') };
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

export async function updateOrderStatus(client: PoolClient, orderId: string, status: OrderStatus) {
  await client.query('UPDATE orders SET status = $2, updated_at = now() WHERE id = $1', [orderId, status]);
}
