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

describe('regra: o mesmo CPF não paga duas vezes o mesmo plano', () => {
  it('bloqueia um novo pedido depois da compra, mesmo com outro nome, e-mail ou formato de CPF', async () => {
    await settle(await openOrder()).expect(200);
    const res = await order({ customer: { name: 'Outro Nome', email: 'b@example.com', cpf: '52998224725' } });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PLAN_ALREADY_PURCHASED');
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

  it('o próprio banco recusa um segundo pedido pago', async () => {
    await settle(await openOrder()).expect(200);
    await expect(
      pool.query(
        `INSERT INTO orders (plan_id, customer_name, customer_email, customer_cpf, amount_cents, status)
         VALUES ('essencial', 'Ana', 'a@example.com', '52998224725', 9900, 'paid')`,
      ),
    ).rejects.toThrow('orders_one_paid_plan_per_cpf');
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
