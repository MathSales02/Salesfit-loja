import { z } from 'zod';

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3333),
    DATABASE_URL: z.string().min(1),
    PAYMENT_GATEWAY: z.enum(['juntossefaz', 'mock']),
    JUNTOSSEFAZ_API_URL: z.url().default('https://www.juntosefaz.com.br/gateway/api/v1'),
    JUNTOSSEFAZ_TOKEN: z.string().trim().default(''),
    // Desligado por padrão: ligado, permite aprovar pagamentos pela tela.
    PAYMENT_SIMULATION_ENABLED: z.stringbool().default(false),
  })
  .refine((env) => env.PAYMENT_GATEWAY === 'mock' || env.JUNTOSSEFAZ_TOKEN !== '', {
    path: ['JUNTOSSEFAZ_TOKEN'],
  });

const result = envSchema.safeParse(process.env);

if (!result.success) {
  // Mostra só o nome das variáveis, nunca os valores.
  const names = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Variáveis de ambiente ausentes ou inválidas: ${names}. Veja o .env.example.`);
}

export const env = result.data;
