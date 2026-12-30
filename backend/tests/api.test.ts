import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createMockGateway } from '../src/payments/mockGateway.js';
import { customer, useTestDatabase } from './helpers.js';

const pool = useTestDatabase();
const app = createApp({ pool, gateway: createMockGateway(), simulationEnabled: false });

describe('planos', () => {
  it('lista os planos do mais barato ao mais caro', async () => {
    const res = await request(app).get('/api/plans').expect(200);
    expect(res.body.map((plan: { id: string }) => plan.id)).toEqual(['essencial', 'evolucao', 'performance']);
  });

  it('responde 404 para plano inexistente', async () => {
    const res = await request(app).get('/api/plans/nao-existe').expect(404);
    expect(res.body.error.code).toBe('PLAN_NOT_FOUND');
  });
});

describe('pedidos', () => {
  it('cria um pedido pendente e permite consultá-lo', async () => {
    const created = await request(app).post('/api/orders').send({ planId: 'evolucao', customer }).expect(201);
    expect(created.body).toMatchObject({ planId: 'evolucao', amountCents: 24900, status: 'pending' });

    const found = await request(app).get(created.headers.location!).expect(200);
    expect(found.body).toEqual(created.body);

    const { rows } = await pool.query('SELECT customer_email, customer_cpf FROM orders');
    expect(rows).toEqual([{ customer_email: 'ana@example.com', customer_cpf: '52998224725' }]);
  });

  it('ignora preço e status enviados pelo navegador', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ planId: 'essencial', customer, amountCents: 1, status: 'paid' })
      .expect(201);
    expect(res.body).toMatchObject({ amountCents: 9900, status: 'pending' });
  });

  it('não devolve dados pessoais', async () => {
    const res = await request(app).post('/api/orders').send({ planId: 'essencial', customer }).expect(201);
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'amountCents',
        'canRenew',
        'createdAt',
        'expiresAt',
        'id',
        'payment',
        'planId',
        'planName',
        'renewableFrom',
        'startsAt',
        'status',
      ],
    );
  });

  it('aponta cada campo inválido e não salva o pedido', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ planId: 'essencial', customer: { name: 'A', email: 'errado', cpf: '111.111.111-11' } })
      .expect(400);
    expect(res.body.error.fields.map((item: { field: string }) => item.field)).toEqual(
      ['customer.name', 'customer.email', 'customer.cpf'],
    );
    const { rows } = await pool.query('SELECT 1 FROM orders');
    expect(rows).toHaveLength(0);
  });

  it('recusa corpo ausente e JSON malformado', async () => {
    await request(app).post('/api/orders').expect(400);
    const res = await request(app)
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send('{"planId":')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('responde 404 para plano ou pedido inexistente e 400 para código inválido', async () => {
    await request(app).post('/api/orders').send({ planId: 'nao-existe', customer }).expect(404);
    await request(app).get('/api/orders/3f0f8d0e-5a55-4c1e-9d0a-0c5c6f1b2a33').expect(404);
    await request(app).get('/api/orders/123').expect(400);
  });

  it('repetir a mesma chave devolve o mesmo pedido', async () => {
    const key = randomUUID();
    const send = (planId: string) =>
      request(app).post('/api/orders').set('Idempotency-Key', key).send({ planId, customer });

    const results = await Promise.all([send('essencial'), send('essencial'), send('essencial')]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 200, 201]);
    expect(new Set(results.map((res) => res.body.id)).size).toBe(1);

    const changed = await send('evolucao').expect(409);
    expect(changed.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    await request(app)
      .post('/api/orders')
      .set('Idempotency-Key', 'abc')
      .send({ planId: 'essencial', customer })
      .expect(400);
  });
});
