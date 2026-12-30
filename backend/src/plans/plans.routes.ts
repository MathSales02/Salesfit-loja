import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import type { PlansRepository } from './plans.repository.js';

export function createPlansRouter(plans: PlansRepository) {
  const router = Router();

  router.get('/', async (_req, res) => {
    res.json(await plans.list());
  });

  router.get('/:id', async (req, res) => {
    const plan = await plans.findById(req.params.id);
    if (!plan) throw new HttpError(404, 'PLAN_NOT_FOUND', 'Plano não encontrado.');
    res.json(plan);
  });

  return router;
}
