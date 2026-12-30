const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatCents = (cents: number) => currency.format(cents / 100);

export const formatMonths = (months: number) => (months === 1 ? '1 mês' : `${months} meses`);
