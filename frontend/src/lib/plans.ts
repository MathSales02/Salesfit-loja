import type { Plan } from '../api/client';

const monthlyCents = (plan: Plan) => plan.priceCents / plan.durationMonths;

/** Quanto o plano custa a menos por mês, em %, comparado ao plano de 1 mês. */
export function monthlySaving(plan: Plan, plans: Plan[]): number {
  const base = plans.find((item) => item.durationMonths === 1);
  if (!base) return 0;
  return Math.max(0, Math.floor((1 - monthlyCents(plan) / monthlyCents(base)) * 100));
}
