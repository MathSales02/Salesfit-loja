import { Router } from 'express';
import { createOrderSchema, parseIdempotencyKey, parseOrderId } from './orders.schema.js';
import type { OrdersService } from './orders.service.js';

export function createOrdersRouter(orders: OrdersService) {
  const router = Router();

  router.post('/', async (req, res) => {
    const idempotencyKey = parseIdempotencyKey(req.get('Idempotency-Key'));
    const { order, created } = await orders.create(createOrderSchema.parse(req.body), idempotencyKey);
    res.status(created ? 201 : 200).location(`/api/orders/${order.id}`).json(order);
  });

  router.get('/:id', async (req, res) => {
    res.json(await orders.get(parseOrderId(req.params.id)));
  });

  return router;
}
