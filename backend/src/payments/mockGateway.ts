import { randomUUID } from 'node:crypto';
import type { PaymentGateway } from './gateway.js';

/** SIMULAÇÃO LOCAL: não acessa a internet e nenhum código gerado pode ser pago. */
export function createMockGateway(): PaymentGateway {
  return {
    name: 'mock',
    async createPix() {
      const id = `mock_${randomUUID()}`;
      return { id, pixCode: `PIX_SIMULADO_NAO_PAGAVEL_${id}` };
    },
    async settle() {},
  };
}
