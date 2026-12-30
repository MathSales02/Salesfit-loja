import { describe, expect, it } from 'vitest';
import type { Plan } from '../src/api/client';
import { monthlySaving } from '../src/lib/plans';

const plan = (durationMonths: number, priceCents: number): Plan => ({
  id: String(durationMonths),
  name: '',
  description: '',
  features: [],
  durationMonths,
  priceCents,
});

describe('monthlySaving', () => {
  const one = plan(1, 9900);
  const three = plan(3, 24900);
  const six = plan(6, 44900);
  const plans = [one, three, six];

  it('compara o valor mensal com o plano de 1 mês, sem arredondar para cima', () => {
    expect(plans.map((item) => monthlySaving(item, plans))).toEqual([0, 16, 24]);
  });

  it('não anuncia economia sem base de comparação ou quando o plano sai mais caro', () => {
    expect(monthlySaving(six, [six])).toBe(0);
    expect(monthlySaving(plan(3, 60000), [one])).toBe(0);
  });
});
