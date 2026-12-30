import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createMockGateway } from '../src/payments/mockGateway.js';
import { customer, useTestDatabase } from './helpers.js';

const pool = useTestDatabase();
const gateway = createMockGateway();
const app = createApp({ pool, gateway, simulationEnabled: true });

const order = (body: object = {}) =>
  request(app).post('/api/orders').send({ planId: 'essencial', customer, ...body });
const pay = (id: string) => request(app).post(`/api/orders/${id}/payments`);
const settle = (id: string, result = 'approved') =>
  request(app).post(`/api/orders/${id}/payments/simulate`).send({ result });

async function openOrder(body?: object): Promise<string> {
  const { body: created } = await order(body).expect(201);
  await pay(created.id).expect(201);
  return created.id;
}

describe('regra: o mesmo CPF não paga duas vezes o plano que está ativo', () => {
  it('bloqueia um novo pedido depois da compra, mesmo com outro nome, e-mail ou formato de CPF', async () => {
    await settle(await openOrder()).expect(200);
    const res = await order({ customer: { name: 'Outro Nome', email: 'b@example.com', cpf: '52998224725' } });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PLAN_STILL_ACTIVE');
  });

  it('permite outro plano para o mesmo CPF e o mesmo plano para outro CPF', async () => {
    await settle(await openOrder()).expect(200);
    await settle(await openOrder({ planId: 'evolucao' })).expect(200);
    await settle(await openOrder({ customer: { ...customer, cpf: '111.444.777-35' } })).expect(200);
  });

  it('permite comprar de novo se a tentativa anterior foi recusada ou cancelada', async () => {
    await settle(await openOrder(), 'declined').expect(200);
    const cancelled = await openOrder();
    await request(app).post(`/api/orders/${cancelled}/payments/cancel`).expect(200);
    await settle(await openOrder()).expect(200);
  });

  it('com dois pedidos abertos, só um pode ser pago, mesmo ao mesmo tempo', async () => {
    const ids = [await openOrder(), await openOrder()];
    const askGateway = vi.spyOn(gateway, 'settle').mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 200)),
    );
    const results = await Promise.all(ids.map((id) => settle(id)));

    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(askGateway).toHaveBeenCalledTimes(1);
    const { rows } = await pool.query(`SELECT count(*)::int AS paid FROM orders WHERE status = 'paid'`);
    expect(rows[0].paid).toBe(1);
    askGateway.mockRestore();
  });

  it('não gera PIX para um pedido aberto antes da compra', async () => {
    const { body: waiting } = await order().expect(201);
    await settle(await openOrder()).expect(200);
    await pay(waiting.id).expect(409);
  });

  it('reenviar a mesma compra já paga devolve o pedido original', async () => {
    const key = randomUUID();
    const first = await order().set('Idempotency-Key', key).expect(201);
    await pay(first.body.id).expect(201);
    await settle(first.body.id).expect(200);
    const repeated = await order().set('Idempotency-Key', key).expect(200);
    expect(repeated.body.id).toBe(first.body.id);
  });

  it('o próprio banco recusa dois períodos pagos que se sobrepõem', async () => {
    await settle(await openOrder()).expect(200);
    await expect(
      pool.query(
        `INSERT INTO orders (plan_id, customer_name, customer_email, customer_cpf, amount_cents, status,
                             duration_months, starts_at, expires_at)
         VALUES ('essencial', 'Ana', 'a@example.com', '52998224725', 9900, 'paid',
                 1, now() + interval '5 days', now() + interval '1 month')`,
      ),
    ).rejects.toThrow('orders_no_overlapping_periods');
  });
});

describe('regra: renovação do plano', () => {
  const DAY = 24 * 60 * 60 * 1000;

  /** Paga um plano e muda as datas no banco para faltarem `daysLeft` dias. */
  async function paidOrderExpiringIn(daysLeft: number): Promise<string> {
    const id = await openOrder();
    await settle(id).expect(200);
    await pool.query(
      `UPDATE orders SET starts_at = now() + make_interval(days => $2) - interval '1 month',
                         expires_at = now() + make_interval(days => $2) WHERE id = $1`,
      [id, daysLeft],
    );
    return id;
  }
  const get = async (id: string) => (await request(app).get(`/api/orders/${id}`).expect(200)).body;

  it('o pagamento define o período conforme a duração do plano', async () => {
    const id = await openOrder({ planId: 'evolucao' });
    expect(await get(id)).toMatchObject({ startsAt: null, expiresAt: null, canRenew: false });

    const { body: paid } = await settle(id).expect(200);
    const expected = new Date(paid.startsAt);
    expected.setMonth(expected.getMonth() + 3);
    expect(Math.abs(Date.parse(paid.expiresAt) - expected.getTime())).toBeLessThan(4 * DAY);
    expect(Date.parse(paid.expiresAt) - Date.parse(paid.renewableFrom)).toBe(7 * DAY);
    expect(paid.canRenew).toBe(false);
  });

  it('com 8 dias restantes ainda bloqueia', async () => {
    const id = await paidOrderExpiringIn(8);
    expect((await get(id)).canRenew).toBe(false);
    await order().expect(409);
  });

  it('nos últimos 7 dias libera, e o novo período começa no fim do atual', async () => {
    const current = await paidOrderExpiringIn(6);
    expect((await get(current)).canRenew).toBe(true);

    const { body: renewed } = await settle(await openOrder()).expect(200);
    expect(renewed.startsAt).toBe((await get(current)).expiresAt);

    // Já renovado: volta a bloquear.
    expect((await get(current)).canRenew).toBe(false);
    await order().expect(409);
  });

  it('depois de vencido, o novo período começa no pagamento', async () => {
    await paidOrderExpiringIn(-10);
    const { body: renewed } = await settle(await openOrder()).expect(200);
    expect(Math.abs(Date.parse(renewed.startsAt) - Date.now())).toBeLessThan(DAY / 24);
  });

  it('duas renovações ao mesmo tempo: só uma é paga', async () => {
    await paidOrderExpiringIn(3);
    const ids = [await openOrder(), await openOrder()];
    const askGateway = vi.spyOn(gateway, 'settle').mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 200)),
    );
    const results = await Promise.all(ids.map((id) => settle(id)));
    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(askGateway).toHaveBeenCalledTimes(1);
    askGateway.mockRestore();
  });

  it('renova pelo preço atual do plano', async () => {
    await paidOrderExpiringIn(3);
    await pool.query("UPDATE plans SET price_cents = 10900 WHERE id = 'essencial'");
    try {
      expect((await order().expect(201)).body.amountCents).toBe(10900);
    } finally {
      await pool.query("UPDATE plans SET price_cents = 9900 WHERE id = 'essencial'");
    }
  });
});

describe('regra: o valor nunca vem do navegador', () => {
  it('ignora preço em qualquer lugar da requisição e cobra o valor do banco', async () => {
    const createPix = vi.spyOn(gateway, 'createPix');
    const fake = { amountCents: 1, priceCents: 1, amount: 0.01, price: 1 };
    const created = await order({ ...fake, plan: fake, customer: { ...customer, ...fake } }).expect(201);
    await request(app).post(`/api/orders/${created.body.id}/payments?amountCents=1`).send(fake).expect(201);
    expect(createPix).toHaveBeenCalledWith({ amountCents: 9900, reference: created.body.id });

    const paid = await settle(created.body.id).expect(200);
    expect(paid.body).toMatchObject({ status: 'paid', amountCents: 9900 });
    const { rows } = await pool.query('SELECT amount_cents FROM payments');
    expect(rows).toEqual([{ amount_cents: 9900 }]);
  });
});
