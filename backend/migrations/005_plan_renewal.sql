-- Período contratado. A duração é copiada do plano, como o preço: mudar o plano não altera pedidos antigos.
ALTER TABLE orders
  ADD COLUMN duration_months integer,
  ADD COLUMN starts_at timestamptz,
  ADD COLUMN expires_at timestamptz;

UPDATE orders o SET duration_months = p.duration_months FROM plans p WHERE p.id = o.plan_id;
UPDATE orders
SET starts_at = updated_at, expires_at = updated_at + make_interval(months => duration_months)
WHERE status = 'paid';

ALTER TABLE orders
  ALTER COLUMN duration_months SET NOT NULL,
  ADD CHECK (duration_months > 0),
  ADD CHECK (status <> 'paid' OR (starts_at IS NOT NULL AND expires_at > starts_at));

-- Antes: uma compra por plano para sempre. Agora: o mesmo CPF não pode ter dois períodos
-- pagos do mesmo plano que se sobreponham. É a última barreira contra pagamento duplicado.
DROP INDEX orders_one_paid_plan_per_cpf;
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE orders ADD CONSTRAINT orders_no_overlapping_periods
  EXCLUDE USING gist (customer_cpf WITH =, plan_id WITH =, tstzrange(starts_at, expires_at) WITH &&)
  WHERE (status = 'paid');
