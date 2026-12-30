import express from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './http/errors.js';
import { createOrdersRepository } from './orders/orders.repository.js';
import { createOrdersRouter } from './orders/orders.routes.js';
import { createOrdersService } from './orders/orders.service.js';
import type { PaymentGateway } from './payments/gateway.js';
import { createPaymentsRouter } from './payments/payments.routes.js';
import { createPaymentsService } from './payments/payments.service.js';
import { createPlansRepository } from './plans/plans.repository.js';
import { createPlansRouter } from './plans/plans.routes.js';

export interface AppDependencies {
  pool: Pool;
  gateway: PaymentGateway;
  simulationEnabled: boolean;
}

/** Monta a aplicação sem abrir porta, para os testes usarem o próprio banco e gateway. */
export function createApp({ pool, gateway, simulationEnabled }: AppDependencies) {
  const plans = createPlansRepository(pool);
  const orders = createOrdersService(createOrdersRepository(pool), plans);
  const payments = createPaymentsService(pool, gateway);

  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/config', (_req, res) => {
    res.json({ gateway: gateway.name, simulationEnabled });
  });
  app.get('/api/openapi.json', (_req, res) => {
    res.json(openapi);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use('/api/plans', createPlansRouter(plans));
  app.use('/api/orders', createOrdersRouter(orders));
  app.use('/api/orders', createPaymentsRouter(payments, orders, { simulationEnabled }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
