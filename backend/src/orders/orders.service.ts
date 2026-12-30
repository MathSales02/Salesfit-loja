import { HttpError } from '../http/errors.js';
import type { PlansRepository } from '../plans/plans.repository.js';
import type { OrderSummary, OrdersRepository } from './orders.repository.js';
import type { CreateOrderInput } from './orders.schema.js';
import { planStillActive } from './renewal.js';

export function createOrdersService(orders: OrdersRepository, plans: PlansRepository) {
  async function get(id: string): Promise<OrderSummary> {
    const order = await orders.findById(id);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');
    return order;
  }

  async function create(
    input: CreateOrderInput,
    idempotencyKey?: string,
  ): Promise<{ order: OrderSummary; created: boolean }> {
    const plan = await plans.findById(input.planId);
    if (!plan) throw new HttpError(404, 'PLAN_NOT_FOUND', 'Plano não encontrado.');

    const newOrder = {
      ...input,
      amountCents: plan.priceCents,
      durationMonths: plan.durationMonths,
      idempotencyKey,
    };
    const active = await orders.hasActivePlan(input.customer.cpf, plan.id);
    const createdId = active ? undefined : await orders.create(newOrder);
    if (createdId) return { order: await get(createdId), created: true };

    // Reenvio da mesma compra devolve o pedido original, mesmo que ele já esteja pago.
    const repeatedId = await orders.findRepeated(newOrder);
    if (!repeatedId && active) throw planStillActive();
    if (!repeatedId) {
      throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Esta chave já foi usada com outros dados.');
    }
    return { order: await get(repeatedId), created: false };
  }

  return { get, create };
}

export type OrdersService = ReturnType<typeof createOrdersService>;
