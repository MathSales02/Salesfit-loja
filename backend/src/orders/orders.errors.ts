import { HttpError } from '../http/errors.js';

export const planAlreadyPurchased = () =>
  new HttpError(409, 'PLAN_ALREADY_PURCHASED', 'Este CPF já comprou este plano. Escolha outro plano.');
