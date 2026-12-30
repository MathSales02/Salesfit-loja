import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { GatewayError } from '../src/payments/gateway.js';
import { createMockGateway } from '../src/payments/mockGateway.js';
import { customer, useTestDatabase } from './helpers.js';

const pool = useTestDatabase();
const gateway = createMockGateway();
const app = createApp({ pool, gateway, simulationEnabled: true });
const createPix = vi.spyOn(gateway, 'createPix');
const settle = vi.spyOn(gateway, 'settle');

let url: string;

beforeEach(async () => {
  vi.clearAllMocks();
  const order = await request(app).post('/api/orders').send({ planId: 'essencial', customer }).expect(201);
  url = `/api/orders/${order.body.id}`;
});

const start = () => request(app).post(`${url}/payments`);
const simulate = (result: string) => request(app).post(`${url}/payments/simulate`).send({ result });
const status = async () => (await request(app).get(url).expect(200)).body.status;

describe('pagamentos', () => {
  it('gera o PIX com o valor do pedido e só fica pago após a aprovação', async () => {
    const started = await start().expect(201);
    expect(started.body).toMatchObject({ status: 'pending', payment: { status: 'pending' } });
    expect(started.body.payment.pixCode).toContain('PIX_SIMULADO');
    expect(createPix).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 9900 }));

    const paid = await simulate('approved').expect(200);
    expect(paid.body).toMatchObject({ status: 'paid', payment: { status: 'approved' } });
  });

  it('requisições simultâneas geram um único PIX', async () => {
    // Gateway lento: sem a trava no pedido, as três requisições chegariam até ele.
    createPix.mockImplementation(async ({ reference }) => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return { id: `lento_${reference}_${createPix.mock.calls.length}`, pixCode: 'PIX_SIMULADO' };
    });
    const results = await Promise.all([start(), start(), start()]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 200, 201]);
    expect(createPix).toHaveBeenCalledTimes(1);
    createPix.mockReset();
  });

  it('permite tentar de novo após uma recusa', async () => {
    await start().expect(201);
    expect((await simulate('declined').expect(200)).body.status).toBe('failed');
    expect((await start().expect(201)).body.status).toBe('pending');
    expect((await simulate('approved').expect(200)).body.status).toBe('paid');
  });

  it('pedido pago ou cancelado não muda mais', async () => {
    await start();
    await simulate('approved').expect(200);
    await simulate('declined').expect(409);
    await request(app).post(`${url}/payments/cancel`).expect(409);
    await start().expect(409);
    expect(await status()).toBe('paid');
  });

  it('cancela e impede aprovação posterior', async () => {
    await start();
    expect((await request(app).post(`${url}/payments/cancel`).expect(200)).body.status).toBe('cancelled');
    await simulate('approved').expect(409);
    await start().expect(409);
    expect(await status()).toBe('cancelled');
  });

  it('não aprova sem pagamento iniciado', async () => {
    await simulate('approved').expect(409);
    expect(await status()).toBe('pending');
  });

  it('falha do gateway responde 502 e não altera o pedido', async () => {
    createPix.mockRejectedValueOnce(new GatewayError('fora do ar'));
    await start().expect(502);
    expect((await request(app).get(url)).body.payment).toBeNull();

    await start().expect(201);
    settle.mockRejectedValueOnce(new GatewayError('fora do ar'));
    await simulate('approved').expect(502);
    expect(await status()).toBe('pending');
  });

  it('com a simulação desligada, a rota de aprovação não existe', async () => {
    const production = createApp({ pool, gateway, simulationEnabled: false });
    await start();
    await request(production).post(`${url}/payments/simulate`).send({ result: 'approved' }).expect(404);
    expect(await status()).toBe('pending');
  });
});
