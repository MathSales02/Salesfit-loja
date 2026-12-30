import type { Pool } from 'pg';
import type { CreateOrderInput } from './orders.schema.js';

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'failed';

/** Dados devolvidos pela API. Nome, e-mail e CPF ficam de fora de propósito. */
export interface OrderSummary {
  id: string;
  planId: string;
  planName: string;
  amountCents: number;
  status: OrderStatus;
  createdAt: Date;
  /** Tentativa de pagamento mais recente. */
  payment: { status: string; pixCode: string } | null;
}

export interface NewOrder extends CreateOrderInput {
  amountCents: number;
  idempotencyKey: string | undefined;
}

export function createOrdersRepository(pool: Pool) {
  return {
    /** Devolve undefined se a chave de idempotência já tiver sido usada. */
    async create({ planId, customer, amountCents, idempotencyKey }: NewOrder): Promise<string | undefined> {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO orders (plan_id, customer_name, customer_email, customer_cpf, amount_cents, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING id`,
        [planId, customer.name, customer.email, customer.cpf, amountCents, idempotencyKey],
      );
      return rows[0]?.id;
    },

    /** Procura o pedido da chave, desde que os dados enviados sejam os mesmos. */
    async findRepeated({ planId, customer, idempotencyKey }: NewOrder): Promise<string | undefined> {
      const { rows } = await pool.query<{ id: string }>(
        `SELECT id FROM orders
         WHERE idempotency_key = $1 AND plan_id = $2
           AND customer_name = $3 AND customer_email = $4 AND customer_cpf = $5`,
        [idempotencyKey, planId, customer.name, customer.email, customer.cpf],
      );
      return rows[0]?.id;
    },

    async hasPurchased(cpf: string, planId: string): Promise<boolean> {
      const { rowCount } = await pool.query(
        `SELECT 1 FROM orders WHERE customer_cpf = $1 AND plan_id = $2 AND status = 'paid'`,
        [cpf, planId],
      );
      return Boolean(rowCount);
    },

    async findById(id: string): Promise<OrderSummary | undefined> {
      const { rows } = await pool.query<OrderSummary>(
        `SELECT o.id, o.plan_id AS "planId", p.name AS "planName",
                o.amount_cents AS "amountCents", o.status, o.created_at AS "createdAt",
                (SELECT json_build_object('status', pay.status, 'pixCode', pay.pix_code)
                 FROM payments pay WHERE pay.order_id = o.id
                 ORDER BY pay.created_at DESC LIMIT 1) AS payment
         FROM orders o
         JOIN plans p ON p.id = o.plan_id
         WHERE o.id = $1`,
        [id],
      );
      return rows[0];
    },
  };
}

export type OrdersRepository = ReturnType<typeof createOrdersRepository>;
