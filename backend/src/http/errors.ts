import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { GatewayError } from '../payments/gateway.js';

/** Erro esperado, com mensagem que pode ser mostrada ao cliente. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = () => {
  throw new HttpError(404, 'ROUTE_NOT_FOUND', 'Rota não encontrada.');
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Verifique os dados enviados.',
        fields: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error instanceof GatewayError) {
    console.error('Falha no gateway:', error.message);
    res.status(502).json({
      error: { code: 'GATEWAY_ERROR', message: 'O serviço de pagamento não respondeu. Tente novamente.' },
    });
    return;
  }

  // Erros do express.json(): JSON malformado ou corpo grande demais.
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'JSON inválido.' } });
    return;
  }
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'BODY_TOO_LARGE', message: 'Dados grandes demais.' } });
    return;
  }

  // O detalhe fica só no log do servidor.
  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente.' } });
};
