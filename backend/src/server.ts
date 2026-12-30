import pg from 'pg';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { createJuntosSeFazGateway } from './payments/juntosSeFazGateway.js';
import { createMockGateway } from './payments/mockGateway.js';

const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
// Sem isto, uma queda do banco com a conexão ociosa derrubaria o processo.
pool.on('error', (error) => console.error('Conexão com o banco perdida:', error.message));

const gateway =
  env.PAYMENT_GATEWAY === 'mock'
    ? createMockGateway()
    : createJuntosSeFazGateway({ apiUrl: env.JUNTOSSEFAZ_API_URL, token: env.JUNTOSSEFAZ_TOKEN });

createApp({ pool, gateway, simulationEnabled: env.PAYMENT_SIMULATION_ENABLED }).listen(env.PORT, (error) => {
  if (error) throw error;
  console.log(`API em http://localhost:${env.PORT}/api (gateway: ${gateway.name})`);
  console.log(`Documentação em http://localhost:${env.PORT}/api/docs`);
});
