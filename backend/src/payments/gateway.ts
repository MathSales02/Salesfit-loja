export type PaymentResult = 'approved' | 'declined' | 'cancelled';

export interface CreatePixInput {
  amountCents: number;
  /** Código do pedido, para localizar o pagamento no gateway. */
  reference: string;
}

/**
 * Contrato entre a aplicação e qualquer gateway.
 * Trocar de fornecedor significa escrever outra implementação desta interface.
 */
export interface PaymentGateway {
  readonly name: string;
  createPix(input: CreatePixInput): Promise<{ id: string; pixCode: string }>;
  /** Pede a mudança e só termina bem se o gateway confirmar o novo estado. */
  settle(paymentId: string, result: PaymentResult): Promise<void>;
}

export class GatewayError extends Error {}
