import { Router } from 'express';
import { z } from 'zod';
import { parseOrderId } from '../orders/orders.schema.js';
import type { OrdersService } from '../orders/orders.service.js';
import type { PaymentsService } from './payments.service.js';

const simulateSchema = z.object({
  result: z.enum(['approved', 'declined'], 'Use "approved" ou "declined".'),
});

export function createPaymentsRouter(
  payments: PaymentsService,
  orders: OrdersService,
  options: { simulationEnabled: boolean },
) {
  const router = Router();

  router.post('/:id/payments', async (req, res) => {
    const id = parseOrderId(req.params.id);
    const { created } = await payments.start(id);
    res.status(created ? 201 : 200).json(await orders.get(id));
  });

  router.post('/:id/payments/cancel', async (req, res) => {
    const id = parseOrderId(req.params.id);
    await payments.settle(id, 'cancelled');
    res.json(await orders.get(id));
  });

  // Fora do ambiente de testes esta rota nem existe: ninguém aprova o próprio pagamento.
  if (options.simulationEnabled) {
    router.post('/:id/payments/simulate', async (req, res) => {
      const id = parseOrderId(req.params.id);
      const { result } = simulateSchema.parse(req.body);
      await payments.settle(id, result);
      res.json(await orders.get(id));
    });
  }

  return router;
}
