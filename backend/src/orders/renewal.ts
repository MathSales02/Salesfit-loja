import { HttpError } from '../http/errors.js';

/** A renovação é liberada nos últimos dias do plano, ou depois que ele vence. */
export const RENEWAL_WINDOW_DAYS = 7;

export const planStillActive = () =>
  new HttpError(
    409,
    'PLAN_STILL_ACTIVE',
    `Este CPF já tem este plano ativo. A renovação é liberada nos últimos ${RENEWAL_WINDOW_DAYS} dias.`,
  );
