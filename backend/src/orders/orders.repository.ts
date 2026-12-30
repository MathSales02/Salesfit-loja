import type { Pool } from 'pg';
import type { CreateOrderInput } from './orders.schema.js';
import { RENEWAL_WINDOW_DAYS } from './renewal.js';

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'failed';

/** Dados devolvidos pela API. Nome, e-mail e CPF ficam de fora de propósito. */
export interface OrderSummary {
  id: string;
  planId: string;
  planName: string;
  amountCents: number;
  status: OrderStatus;
  createdAt: Date;
  /** Período contratado. Só existe depois do pagamento. */
  startsAt: Date | null;
  expiresAt: Date | null;
  /** Dia em que a renovação é liberada. */
  renewableFrom: Date | null;
  /** Falso também quando o plano já foi renovado por outro pedido. */
  canRenew: boolean;
  /** Tentativa de pagamento mais recente. */
  payment: { status: string; pixCode: string } | null;
}

export interface NewOrder extends CreateOrderInput {
  amountCents: number;
  durationMonths: number;
  idempotencyKey: string | undefined;
}

export function createOrdersRepository(pool: Pool) {
  return {
    /** Devolve undefined se a chave de idempotência já tiver sido usada. */
    async create({ planId, customer, amountCents, durationMonths, idempotencyKey }: NewOrder): Promise<string | undefined> {
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO orders (plan_id, customer_name, customer_email, customer_cpf, amount_cents, duration_months, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING id`,
        [planId, customer.name, customer.email, customer.cpf, amountCents, durationMonths, idempotencyKey],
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

    /** Plano pago que ainda não entrou no prazo de renovação. */
    async hasActivePlan(cpf: string, planId: string): Promise<boolean> {
      const { rowCount } = await pool.query(
        `SELECT 1 FROM orders
         WHERE customer_cpf = $1 AND plan_id = $2 AND status = 'paid'
           AND expires_at > now() + make_interval(days => $3)`,
        [cpf, planId, RENEWAL_WINDOW_DAYS],
      );
      return Boolean(rowCount);
    },

    async findById(id: string): Promise<OrderSummary | undefined> {
      const { rows } = await pool.query<OrderSummary>(
        `SELECT o.id, o.plan_id AS "planId", p.name AS "planName",
                o.amount_cents AS "amountCents", o.status, o.created_at AS "createdAt",
                o.starts_at AS "startsAt", o.expires_at AS "expiresAt",
                o.expires_at - make_interval(days => $2) AS "renewableFrom",
                o.status = 'paid' AND NOT EXISTS (
                  SELECT 1 FROM orders active
                  WHERE active.customer_cpf = o.customer_cpf AND active.plan_id = o.plan_id
                    AND active.status = 'paid' AND active.expires_at > now() + make_interval(days => $2)
                ) AS "canRenew",
                (SELECT json_build_object('status', pay.status, 'pixCode', pay.pix_code)
                 FROM payments pay WHERE pay.order_id = o.id
                 ORDER BY pay.created_at DESC LIMIT 1) AS payment
         FROM orders o
         JOIN plans p ON p.id = o.plan_id
         WHERE o.id = $1`,
        [id, RENEWAL_WINDOW_DAYS],
      );
      return rows[0];
    },
  };
}

export type OrdersRepository = ReturnType<typeof createOrdersRepository>;
