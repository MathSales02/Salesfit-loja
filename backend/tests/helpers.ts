import pg from 'pg';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createDatabaseIfMissing } from '../src/db/createDatabase.js';
import { migrate } from '../src/db/migrate.js';

// CPF fictício, com dígitos verificadores válidos.
export const customer = { name: 'Ana Teste', email: 'Ana@Example.com', cpf: '529.982.247-25' };

export function useTestDatabase(): pg.Pool {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) {
    throw new Error('Defina TEST_DATABASE_URL com um banco cujo nome termine em _test.');
  }
  const pool = new pg.Pool({ connectionString: databaseUrl });

  beforeAll(async () => {
    await createDatabaseIfMissing(databaseUrl);
    await migrate(pool);
  });
  beforeEach(async () => {
    await pool.query('DELETE FROM payments');
    await pool.query('DELETE FROM orders');
  });
  afterAll(async () => {
    await pool.end();
  });

  return pool;
}
