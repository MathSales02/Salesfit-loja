import { z } from 'zod';
import { HttpError } from '../http/errors.js';
import { isValidCpf } from './cpf.js';

// O preço não é aceito do navegador: ele sempre vem do plano salvo no banco.
export const createOrderSchema = z.object({
  planId: z.string('Escolha um plano.').min(1, 'Escolha um plano.').max(50, 'Plano inválido.'),
  customer: z.object(
    {
      name: z
        .string('Informe seu nome.')
        .trim()
        .min(3, 'Informe seu nome completo.')
        .max(120, 'Nome muito longo.'),
      email: z
        .string('Informe seu e-mail.')
        .trim()
        .toLowerCase()
        .max(254, 'E-mail muito longo.')
        .pipe(z.email('E-mail inválido.')),
      cpf: z
        .string('Informe seu CPF.')
        .transform((value) => value.replace(/[.\-\s]/g, ''))
        .refine(isValidCpf, 'CPF inválido.'),
    },
    'Informe os dados do cliente.',
  ),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export function parseOrderId(value: unknown): string {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new HttpError(400, 'INVALID_ORDER_ID', 'Código do pedido inválido.');
  return id.data;
}

export function parseIdempotencyKey(value: unknown): string | undefined {
  const key = z.uuid().optional().safeParse(value);
  if (!key.success) {
    throw new HttpError(400, 'INVALID_IDEMPOTENCY_KEY', 'O cabeçalho Idempotency-Key precisa ser um UUID.');
  }
  return key.data;
}
