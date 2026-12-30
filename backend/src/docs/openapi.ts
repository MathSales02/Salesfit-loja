const json = (schema: object, example?: unknown) => ({
  content: { 'application/json': { schema, ...(example ? { example } : {}) } },
});
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const error = (description: string) => ({ description, ...json(ref('Error')) });
const orderId = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};
const orderResponse = (description: string) => ({ description, ...json(ref('Order')) });

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'SalesFit API',
    version: '1.0.0',
    description: 'Planos de consultoria fitness, pedidos e pagamento PIX em ambiente de testes.',
  },
  paths: {
    '/api/health': {
      get: { tags: ['Sistema'], summary: 'Indica se a API está no ar', responses: { 200: { description: 'No ar' } } },
    },
    '/api/config': {
      get: {
        tags: ['Sistema'],
        summary: 'Gateway em uso e se a simulação está ligada',
        responses: { 200: { description: 'Configuração pública', ...json(ref('Config')) } },
      },
    },
    '/api/plans': {
      get: {
        tags: ['Planos'],
        summary: 'Lista os planos ativos',
        responses: { 200: { description: 'Planos', ...json({ type: 'array', items: ref('Plan') }) } },
      },
    },
    '/api/plans/{id}': {
      get: {
        tags: ['Planos'],
        summary: 'Consulta um plano',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, example: 'evolucao' }],
        responses: { 200: { description: 'Plano', ...json(ref('Plan')) }, 404: error('Plano não encontrado') },
      },
    },
    '/api/orders': {
      post: {
        tags: ['Pedidos'],
        summary: 'Cria um pedido',
        description:
          'O valor vem do plano salvo no banco; preço enviado na requisição é ignorado. Também é a rota de renovação: basta criar outro pedido do mesmo plano nos últimos 7 dias ou depois do vencimento.',
        parameters: [
          {
            name: 'Idempotency-Key',
            in: 'header',
            description: 'UUID opcional. Repetir a chave com os mesmos dados devolve o mesmo pedido.',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: { required: true, ...json(ref('CreateOrder')) },
        responses: {
          201: orderResponse('Pedido criado'),
          200: orderResponse('Requisição repetida: pedido já existente'),
          400: error('Dados inválidos'),
          404: error('Plano não encontrado'),
          409: error('CPF com este plano ativo, ou chave já usada com outros dados'),
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Pedidos'],
        summary: 'Consulta o pedido e o pagamento mais recente',
        parameters: [orderId],
        responses: {
          200: orderResponse('Pedido'),
          400: error('Código inválido'),
          404: error('Pedido não encontrado'),
        },
      },
    },
    '/api/orders/{id}/payments': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Gera o PIX do pedido',
        parameters: [orderId],
        responses: {
          201: orderResponse('PIX gerado'),
          200: orderResponse('Já havia um PIX pendente'),
          404: error('Pedido não encontrado'),
          409: error('Pedido já pago ou cancelado, ou CPF com este plano ativo'),
          502: error('Falha no gateway'),
        },
      },
    },
    '/api/orders/{id}/payments/cancel': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Cancela o pagamento pendente e o pedido',
        parameters: [orderId],
        responses: {
          200: orderResponse('Cancelado'),
          404: error('Pedido não encontrado'),
          409: error('Sem pagamento pendente'),
          502: error('Falha no gateway'),
        },
      },
    },
    '/api/orders/{id}/payments/simulate': {
      post: {
        tags: ['Pagamentos'],
        summary: 'SOMENTE TESTES: aprova ou recusa o pagamento',
        description: 'Só existe com PAYMENT_SIMULATION_ENABLED=true.',
        parameters: [orderId],
        requestBody: {
          required: true,
          ...json({
            type: 'object',
            required: ['result'],
            properties: { result: { type: 'string', enum: ['approved', 'declined'] } },
          }),
        },
        responses: {
          200: orderResponse('Estado atualizado'),
          400: error('Resultado inválido'),
          404: error('Pedido não encontrado ou simulação desligada'),
          409: error('Sem pagamento pendente, ou CPF com este plano ativo'),
          502: error('Falha no gateway'),
        },
      },
    },
  },
  components: {
    schemas: {
      Config: {
        type: 'object',
        properties: {
          gateway: { type: 'string', enum: ['juntossefaz', 'mock'] },
          simulationEnabled: { type: 'boolean' },
        },
      },
      Plan: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'evolucao' },
          name: { type: 'string', example: 'Evolução' },
          description: { type: 'string' },
          features: { type: 'array', items: { type: 'string' } },
          durationMonths: { type: 'integer', example: 3 },
          priceCents: { type: 'integer', example: 24900 },
        },
      },
      CreateOrder: {
        type: 'object',
        required: ['planId', 'customer'],
        properties: {
          planId: { type: 'string', example: 'evolucao' },
          customer: {
            type: 'object',
            required: ['name', 'email', 'cpf'],
            properties: {
              name: { type: 'string', example: 'Ana Teste' },
              email: { type: 'string', format: 'email', example: 'ana@example.com' },
              cpf: { type: 'string', example: '529.982.247-25' },
            },
          },
        },
      },
      Order: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          planId: { type: 'string', example: 'evolucao' },
          planName: { type: 'string', example: 'Evolução' },
          amountCents: { type: 'integer', example: 24900 },
          status: { type: 'string', enum: ['pending', 'paid', 'cancelled', 'failed'] },
          createdAt: { type: 'string', format: 'date-time' },
          startsAt: { type: 'string', format: 'date-time', nullable: true },
          expiresAt: { type: 'string', format: 'date-time', nullable: true },
          renewableFrom: { type: 'string', format: 'date-time', nullable: true },
          canRenew: { type: 'boolean', description: 'Se o plano deste pedido já pode ser renovado' },
          payment: {
            type: 'object',
            nullable: true,
            properties: {
              status: { type: 'string', enum: ['pending', 'approved', 'declined', 'cancelled'] },
              pixCode: { type: 'string' },
            },
          },
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Verifique os dados enviados.' },
              fields: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { field: { type: 'string' }, message: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
  },
};
