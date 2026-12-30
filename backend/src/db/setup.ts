import pg from 'pg';
import { createDatabaseIfMissing } from './createDatabase.js';
import { migrate } from './migrate.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Defina DATABASE_URL no .env.');

await createDatabaseIfMissing(databaseUrl);

const pool = new pg.Pool({ connectionString: databaseUrl });
try {
  const applied = await migrate(pool);
  console.log(applied.length ? `Migrations aplicadas: ${applied.join(', ')}` : 'Banco já atualizado.');
} finally {
  await pool.end();
}
