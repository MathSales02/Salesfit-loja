import { afterEach, describe, expect, it, vi } from 'vitest';
import { GatewayError } from '../src/payments/gateway.js';
import { createJuntosSeFazGateway } from '../src/payments/juntosSeFazGateway.js';

const gateway = createJuntosSeFazGateway({ apiUrl: 'https://gateway.test/v1', token: 'token-de-teste' });

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('adaptador Juntos Se Faz', () => {
  it('envia o valor em reais e o token no cabeçalho', async () => {
    const fetchMock = stubFetch(201, { id: 'payments_1', status: 'pending', amount: 249.9, pix_code: 'PIX' });
    await expect(gateway.createPix({ amountCents: 24990, reference: 'pedido-1' })).resolves.toEqual({
      id: 'payments_1',
      pixCode: 'PIX',
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://gateway.test/v1/payments');
    expect(init!.headers).toMatchObject({ Authorization: 'Bearer token-de-teste' });
    expect(JSON.parse(init!.body as string)).toEqual({
      amount: 249.9,
      currency: 'BRL',
      method: 'pix',
      reference: 'pedido-1',
    });
  });

  it('recusa um PIX registrado com valor diferente', async () => {
    stubFetch(201, { id: 'payments_1', status: 'pending', amount: 1, pix_code: 'PIX' });
    await expect(gateway.createPix({ amountCents: 24990, reference: 'x' })).rejects.toThrow('valor diferente');
  });

  it('só aceita a aprovação se o gateway confirmar o mesmo pagamento', async () => {
    const fetchMock = stubFetch(200, { id: 'payments_1', status: 'approved' });
    await expect(gateway.settle('payments_1', 'approved')).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]![0]).toBe('https://gateway.test/v1/payments/payments_1/approve');

    await expect(gateway.settle('payments_2', 'approved')).rejects.toThrow(GatewayError);
    stubFetch(200, { id: 'payments_1', status: 'pending' });
    await expect(gateway.settle('payments_1', 'approved')).rejects.toThrow(GatewayError);
  });

  it('transforma erros HTTP, de rede e de formato em GatewayError', async () => {
    const input = { amountCents: 100, reference: 'x' };
    stubFetch(401, { error: 'invalid_token' });
    await expect(gateway.createPix(input)).rejects.toThrow(GatewayError);
    stubFetch(201, { inesperado: true });
    await expect(gateway.createPix(input)).rejects.toThrow(GatewayError);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('rede')));
    await expect(gateway.createPix(input)).rejects.toThrow(GatewayError);
  });
});
