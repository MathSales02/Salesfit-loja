import type { Pool } from 'pg';

export interface Plan {
  id: string;
  name: string;
  description: string;
  features: string[];
  durationMonths: number;
  priceCents: number;
}

const columns = `id, name, description, features,
  duration_months AS "durationMonths", price_cents AS "priceCents"`;

export function createPlansRepository(pool: Pool) {
  return {
    async list(): Promise<Plan[]> {
      const { rows } = await pool.query<Plan>(
        `SELECT ${columns} FROM plans WHERE active ORDER BY price_cents`,
      );
      return rows;
    },

    async findById(id: string): Promise<Plan | undefined> {
      const { rows } = await pool.query<Plan>(
        `SELECT ${columns} FROM plans WHERE id = $1 AND active`,
        [id],
      );
      return rows[0];
    },
  };
}

export type PlansRepository = ReturnType<typeof createPlansRepository>;
