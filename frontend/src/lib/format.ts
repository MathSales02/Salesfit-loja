const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatCents = (cents: number) => currency.format(cents / 100);

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' });

export const formatDate = (iso: string) => date.format(new Date(iso));

export const formatMonths = (months: number) => (months === 1 ? '1 mês' : `${months} meses`);
