CREATE TABLE payments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           uuid NOT NULL REFERENCES orders (id),
  gateway            text NOT NULL,
  gateway_payment_id text NOT NULL,
  pix_code           text NOT NULL,
  amount_cents       integer NOT NULL CHECK (amount_cents > 0),
  status             text NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gateway, gateway_payment_id)
);

CREATE INDEX payments_order_idx ON payments (order_id, created_at DESC);

-- Garantias do próprio banco: no máximo um pagamento pendente e um aprovado por pedido.
CREATE UNIQUE INDEX payments_one_pending_per_order ON payments (order_id) WHERE status = 'pending';
CREATE UNIQUE INDEX payments_one_approved_per_order ON payments (order_id) WHERE status = 'approved';

-- Chave enviada pelo navegador: repetir a mesma requisição devolve o mesmo pedido.
ALTER TABLE orders ADD COLUMN idempotency_key uuid UNIQUE;
