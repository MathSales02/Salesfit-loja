import type { Pool } from 'pg';
import { withTransaction } from '../db/transaction.js';
import { HttpError } from '../http/errors.js';
import { planAlreadyPurchased } from '../orders/orders.errors.js';
import type { OrderStatus } from '../orders/orders.repository.js';
import type { PaymentGateway, PaymentResult } from './gateway.js';
import * as payments from './payments.repository.js';

const orderStatusFor: Record<PaymentResult, OrderStatus> = {
  approved: 'paid',
  declined: 'failed',
  cancelled: 'cancelled',
};

export function createPaymentsService(pool: Pool, gateway: PaymentGateway) {
  return {
    /** Gera o PIX. Se já houver um pendente, não cria outro (idempotência). */
    async start(orderId: string): Promise<{ created: boolean }> {
      return withTransaction(pool, async (client) => {
        const order = await payments.lockOrder(client, orderId);
        if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');
        if (order.status === 'paid') {
          throw new HttpError(409, 'ORDER_ALREADY_PAID', 'Este pedido já foi pago.');
        }
        if (order.status === 'cancelled') {
          throw new HttpError(409, 'ORDER_CANCELLED', 'Este pedido foi cancelado. Faça um novo pedido.');
        }
        if (order.alreadyPurchased) throw planAlreadyPurchased();
        if (await payments.findPendingPayment(client, orderId)) return { created: false };

        const pix = await gateway.createPix({ amountCents: order.amountCents, reference: orderId });
        await payments.insertPayment(client, {
          orderId,
          gateway: gateway.name,
          gatewayPaymentId: pix.id,
          pixCode: pix.pixCode,
          amountCents: order.amountCents,
        });
        // Um pedido que falhou volta a ficar pendente na nova tentativa.
        await payments.updateOrderStatus(client, orderId, 'pending');
        return { created: true };
      });
    },

    /** Encerra o pagamento pendente. Pagamento já encerrado nunca muda de estado. */
    async settle(orderId: string, result: PaymentResult): Promise<void> {
      await withTransaction(pool, async (client) => {
        const order = await payments.lockOrder(client, orderId);
        if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');

        // Dois pedidos podem ter sido abertos em abas diferentes: só um deles pode ser pago.
        if (result === 'approved' && order.alreadyPurchased) throw planAlreadyPurchased();

        const payment = await payments.findPendingPayment(client, orderId);
        if (!payment) {
          throw new HttpError(409, 'NO_PENDING_PAYMENT', 'Este pedido não tem pagamento pendente.');
        }
        if (payment.gateway !== gateway.name) {
          throw new HttpError(409, 'GATEWAY_MISMATCH', 'Este pagamento foi criado em outro gateway.');
        }

        await gateway.settle(payment.gatewayPaymentId, result);
        await payments.updatePaymentStatus(client, payment.id, result);
        await payments.updateOrderStatus(client, orderId, orderStatusFor[result]);
      });
    },
  };
}

export type PaymentsService = ReturnType<typeof createPaymentsService>;
